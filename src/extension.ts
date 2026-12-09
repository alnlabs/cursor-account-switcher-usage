import { randomBytes } from 'node:crypto'
import * as vscode from 'vscode'
import { receiveWebLogin } from './browser-login.ts'
import { deskHtml } from './desk.ts'
import { smartPick, type WorkAnswers } from './format.ts'
import { liveHandoffAllowed } from './handoff.ts'
import { accountIdFromAuth } from './jwt.ts'
import { toDeskState } from './present.ts'
import { rememberKeychain } from './switch.ts'
import {
  captureCurrentAccount,
  listAccounts,
  noteSwitched,
  readSecret,
  replaceLiveAuth,
  saveAuthAccount,
  readCurrentAuth,
  readModelSettings,
  removeAccount,
  updateAccount,
  writeModelSettings,
} from './store.ts'
import type { AccountView, DeskAccount, DeskState, UsageSnapshot } from './types.ts'
import { inspectUsage, profileForAccessToken, refreshAllUsage, refreshUsage } from './usage.ts'

class AccountDesk {
  private notice: string | null = null
  private busy = false
  private liveUsage: UsageSnapshot | null = null
  private loaded = false
  private inflight: Promise<void> | null = null
  private adding = false
  private loginAbort: AbortController | null = null
  private panel: vscode.WebviewPanel | null = null
  private panelWebview: vscode.Webview | null = null
  private statusBar: vscode.StatusBarItem
  private readonly sinks = new Set<(state: DeskState) => void>()

  constructor(private readonly context: vscode.ExtensionContext) {
    this.statusBar = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 100)
    this.statusBar.command = 'cursorAccounts.open'
    this.context.subscriptions.push(this.statusBar)
  }

  subscribe(sink: (state: DeskState) => void): vscode.Disposable {
    this.sinks.add(sink)
    sink(this.snapshot())
    return new vscode.Disposable(() => this.sinks.delete(sink))
  }

  publish(): void {
    let state: DeskState
    try {
      state = this.snapshot()
    } catch (error) {
      const message = error instanceof Error ? error.message : 'The account desk could not be read.'
      this.statusBar.text = '$(error) Account desk'
      this.statusBar.tooltip = message
      this.statusBar.show()
      return
    }
    this.statusBar.text = state.currentEmail ? `$(pass-filled) Using ${state.currentEmail}` : '$(account) Not signed in'
    this.statusBar.tooltip = state.currentEmail
      ? `Using ${state.currentEmail}. Open the account dashboard.`
      : 'Open the Cursor account dashboard'
    this.statusBar.show()
    for (const sink of this.sinks) sink(state)
  }

  fail(message: string): void {
    this.notice = message
    this.busy = false
    this.publish()
    void vscode.window.showErrorMessage(message)
  }

  dispose(): void {
    this.loginAbort?.abort()
    this.panel?.dispose()
    this.panel = null
    this.panelWebview = null
  }

  snapshot(): DeskState {
    const settings = readModelSettings()
    return toDeskState(listAccounts(), {
      notice: this.notice,
      busy: this.busy,
      liveUsage: this.liveUsage,
      picks: settings.models,
      modelMode: settings.mode,
    })
  }

  startLoad(force = false): void {
    if ((this.loaded || this.inflight) && !force) return
    this.loaded = true
    this.inflight = this.loadUsage().finally(() => {
      this.inflight = null
    })
  }

  show(): void {
    if (this.panel) {
      this.panel.reveal(vscode.ViewColumn.Active)
      return
    }
    const panel = vscode.window.createWebviewPanel(
      'cursorAccounts.desk',
      'Cursor Account Switcher and Usage',
      vscode.ViewColumn.Active,
      { enableScripts: true, retainContextWhenHidden: true },
    )
    this.panel = panel
    const attached = this.attach(panel.webview)
    panel.onDidDispose(() => {
      attached.dispose()
      this.panel = null
      this.panelWebview = null
    })
  }

  attach(webview: vscode.Webview): vscode.Disposable {
    this.panelWebview = webview
    webview.options = { enableScripts: true }
    const nonce = randomBytes(16).toString('hex')
    const html = deskHtml(nonce, webview.cspSource, this.snapshot())
    setTimeout(() => {
      webview.html = html
    }, 0)
    const subscription = this.subscribe((state) => {
      void webview.postMessage({ type: 'state', payload: state })
    })
    this.startLoad(false)
    const messages = webview.onDidReceiveMessage(
      (message: { type?: string; id?: string; ids?: string[]; answers?: WorkAnswers }) => {
        if (message?.type) void this.handle(message.type, message.id, message.ids, message.answers)
      },
    )
    return vscode.Disposable.from(subscription, messages)
  }

  async handle(type: string, id?: string, ids?: string[], answers?: WorkAnswers): Promise<void> {
    try {
      if (type === 'ready') this.publish()
      else if (type === 'save') await this.save()
      else if (type === 'add') await this.addAccount()
      else if (type === 'refresh') await this.refresh()
      else if (type === 'switch' && id) await this.switchTo(id)
      else if (type === 'remove' && id) await this.remove(id)
      else if (type === 'rename' && id) await this.rename(id)
      else if (type === 'model-mode' && id === 'auto') {
        writeModelSettings({ mode: 'auto', models: readModelSettings().models })
        this.publish()
      } else if (type === 'picks') {
        writeModelSettings({ mode: 'manual', models: ids ?? [] })
        this.publish()
      } else if (type === 'smart-pick') {
        const current = this.snapshot().accounts.find((account) => account.active)
        const result = smartPick(current?.models ?? [], answers ?? {})
        void this.panelWebview?.postMessage({ type: 'suggest', ids: result.ids, note: result.note })
      }
    } catch (error) {
      this.notice = error instanceof Error ? error.message : 'Something went wrong.'
      this.busy = false
      this.publish()
    }
  }

  async save(): Promise<boolean> {
    const current = listAccounts().current
    if (!current.loggedIn || !current.email) {
      throw new Error('Sign in to Cursor first, then save that account.')
    }
    const label = await vscode.window.showInputBox({
      title: 'Save Cursor account',
      prompt: 'Name this account on the desk',
      value: current.email.split('@')[0] || current.email,
      ignoreFocusOut: true,
    })
    if (label === undefined) return false
    const saved = captureCurrentAccount(label)
    this.notice = `Saved ${saved.email}.`
    this.publish()
    await this.refreshOne(saved.id)
    return true
  }

  async addAccount(): Promise<void> {
    if (this.adding) {
      this.notice = 'Confirm the web login and approve opening Cursor. It is saved here when that login arrives.'
      this.publish()
      return
    }
    const current = listAccounts()
    const email = current.current.email
    const alreadySaved = Boolean(
      email && current.accounts.some((account) => account.email.toLowerCase() === email.toLowerCase()),
    )
    if (current.current.loggedIn && email && !alreadySaved) {
      const choice = await vscode.window.showInformationMessage(
        `Save ${email} first. Continue opens the browser login and brings that session back without changing the account you are using now.`,
        { modal: true },
        'Save this account',
        'Use web login',
      )
      if (choice !== 'Save this account' && choice !== 'Use web login') return
      const saved = await this.save()
      if (choice === 'Save this account' || !saved) return
    } else {
      const choice = await vscode.window.showInformationMessage(
        email
          ? `${email} is already saved. Continue opens the browser login and brings that session back without signing this window out.`
          : 'Continue opens the browser login and saves that session here.',
        { modal: true },
        'Use web login',
      )
      if (choice !== 'Use web login') return
    }

    this.adding = true
    this.loginAbort?.abort()
    const controller = new AbortController()
    this.loginAbort = controller
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(5 * 60 * 1000)])
    this.notice = 'Confirm the account in the browser. This desk saves that session without changing the account you are using now.'
    this.publish()
    try {
      const session = await receiveWebLogin(async (url) => {
        const opened = await vscode.env.openExternal(vscode.Uri.parse(url))
        if (!opened) throw new Error('The browser did not open. Allow Cursor to open links, then choose Add account again.')
      }, signal)
      const profile = await profileForAccessToken(session.accessToken)
      const label = await vscode.window.showInputBox({
        title: 'Add Cursor account',
        prompt: `Name ${profile.email} on the desk`,
        value: profile.email.split('@')[0] || profile.email,
        ignoreFocusOut: true,
      })
      if (label === undefined) {
        this.notice = `${profile.email} was confirmed. Choose Add account again to save it.`
        return
      }
      const auth: Record<string, string> = {
        'cursorAuth/accessToken': session.accessToken,
        'cursorAuth/refreshToken': session.refreshToken,
        'cursorAuth/cachedEmail': profile.email,
      }
      if (profile.membershipType) auth['cursorAuth/stripeMembershipType'] = profile.membershipType
      if (profile.subscriptionStatus) auth['cursorAuth/stripeSubscriptionStatus'] = profile.subscriptionStatus
      const saved = saveAuthAccount(auth, label)
      if (profile.name) updateAccount(saved.id, { name: profile.name })
      this.notice = `Added ${saved.email}. The account you are using now stays signed in.`
      this.publish()
      await this.refreshOne(saved.id)
    } finally {
      controller.abort()
      if (this.loginAbort === controller) this.loginAbort = null
      this.adding = false
      this.publish()
    }
  }

  async refresh(): Promise<void> {
    this.startLoad(true)
    await this.inflight
  }

  private async loadUsage(): Promise<void> {
    const list = listAccounts()
    if (!list.current.loggedIn && list.accounts.length === 0) {
      this.notice = 'Sign in to Cursor, then this desk shows that account.'
      this.busy = false
      this.publish()
      return
    }
    this.busy = true
    this.notice = 'Loading usage.'
    this.publish()
    try {
      if (list.accounts.length > 0) await refreshAllUsage()
      const email = list.current.email?.toLowerCase() || ''
      const saved = Boolean(email && list.accounts.some((account) => account.email.toLowerCase() === email))
      if (list.current.loggedIn && !saved) {
        const auth = readCurrentAuth()
        this.liveUsage = auth ? await inspectUsage(auth) : null
        this.notice = this.liveUsage?.error ?? null
      } else {
        this.notice = null
      }
    } catch (error) {
      this.notice = error instanceof Error ? error.message : 'Usage could not be loaded.'
    } finally {
      this.busy = false
      this.publish()
    }
  }

  async switchTo(accountId: string): Promise<void> {
    const state = this.snapshot()
    const account = state.accounts.find((item) => item.id === accountId && item.saved)
    if (!account) throw new Error('Save that account before switching to it.')
    if (account.active) {
      this.notice = `You are already using ${account.email}.`
      this.publish()
      return
    }
    const using = state.currentEmail ? `You are using ${state.currentEmail}. ` : ''
    const choice = await vscode.window.showWarningMessage(
      `${using}Switch to ${account.label} (${account.email})?`,
      { modal: true },
      'Switch',
    )
    if (choice !== 'Switch') return
    this.busy = true
    this.notice = `Switching to ${account.email}.`
    this.publish()
    try {
      const adopted = (await this.canSwitchInPlace()) && (await this.adoptInPlace(account.id))
      if (!adopted) {
        this.notice = 'Cursor kept the current login.'
        return
      }
      await refreshAllUsage()
      this.liveUsage = null
      this.notice = `Using ${account.email}.`
    } catch (error) {
      this.notice = error instanceof Error ? error.message : 'The switch did not finish.'
    } finally {
      this.busy = false
      this.publish()
    }
  }

  private async canSwitchInPlace(): Promise<boolean> {
    const cursor = cursorHost()
    const legacyControlsPresent = typeof cursor?.getSpaceXMode === 'function'
    if (!legacyControlsPresent) return true
    if (!cursor?.checkFeatureGate) return false
    try {
      const killed = await cursor.checkFeatureGate('cursor_auth_login_link_gate_killswitch', {
        disableExposureLog: true,
      })
      return liveHandoffAllowed(Boolean(killed), cursor.getSpaceXMode?.())
    } catch {
      return false
    }
  }

  private async adoptInPlace(accountId: string): Promise<boolean> {
    const secret = readSecret(accountId)
    const auth = secret?.auth
    if (!auth?.['cursorAuth/accessToken'] || !auth['cursorAuth/refreshToken']) {
      throw new Error('That saved account has no login to switch to.')
    }
    const opened = await handoffSavedLogin(auth)
    if (!opened) return false
    const adopted = await waitForLiveAccount(accountId)
    if (!adopted) return false
    replaceLiveAuth(auth)
    rememberKeychain(auth)
    noteSwitched(accountId)
    return true
  }

  async switchFromPalette(): Promise<void> {
    const state = this.snapshot()
    const picked = await this.pickAccount(
      state.accounts.filter((account) => account.saved && !account.active),
      state.currentEmail ? `Switch from ${state.currentEmail}` : 'Switch Cursor account',
      'Switch to the account you pick',
      state.currentEmail
        ? `You are using ${state.currentEmail}. Add another account before switching.`
        : 'Add an account before switching.',
    )
    if (!picked) return
    await this.switchTo(picked)
  }

  async renameFromPalette(): Promise<void> {
    const picked = await this.pickAccount(
      this.snapshot().accounts.filter((account) => account.saved),
      'Rename account',
      'Account to rename',
      'Save an account before renaming it.',
    )
    if (!picked) return
    await this.rename(picked)
  }

  async removeFromPalette(): Promise<void> {
    const picked = await this.pickAccount(
      this.snapshot().accounts.filter((account) => account.saved),
      'Remove account',
      'Account to remove from this machine',
      'Save an account before removing it.',
    )
    if (!picked) return
    await this.remove(picked)
  }

  private async pickAccount(
    choices: DeskAccount[],
    title: string,
    placeHolder: string,
    empty: string,
  ): Promise<string | undefined> {
    if (choices.length === 0) {
      this.notice = empty
      this.publish()
      void vscode.window.showInformationMessage(empty)
      return
    }
    const picked = await vscode.window.showQuickPick(
      choices.map((account) => ({
        label: account.label,
        description: account.email,
        detail: `${account.plan} · ${account.periodStart} – ${account.periodEnd} · ${account.totalLabel} included`,
        accountId: account.id,
      })),
      { title, placeHolder },
    )
    return picked?.accountId
  }

  async remove(accountId: string): Promise<void> {
    const account = this.find(accountId)
    const choice = await vscode.window.showWarningMessage(
      `Remove ${account.email} from the desk? This only deletes the saved login on this machine.`,
      { modal: true },
      'Remove',
    )
    if (choice !== 'Remove') return
    removeAccount(account.id)
    this.notice = `Removed ${account.email}.`
    this.publish()
  }

  async rename(accountId: string): Promise<void> {
    const account = this.find(accountId)
    const label = await vscode.window.showInputBox({
      title: 'Rename account',
      value: account.label,
      prompt: account.email,
      ignoreFocusOut: true,
    })
    if (!label?.trim()) return
    updateAccount(account.id, { label })
    this.notice = `Renamed ${account.email} to ${label.trim()}.`
    this.publish()
  }

  private async refreshOne(accountId: string): Promise<void> {
    this.busy = true
    this.publish()
    try {
      await refreshUsage(accountId)
    } catch (error) {
      this.notice = error instanceof Error ? error.message : 'Usage could not be loaded.'
    } finally {
      this.busy = false
      this.publish()
    }
  }

  private find(accountId: string): AccountView {
    const account = listAccounts().accounts.find((item) => item.id === accountId)
    if (!account) throw new Error('That account is not saved.')
    return account
  }
}

export function activate(context: vscode.ExtensionContext): void {
  const desk = new AccountDesk(context)
  const run = (work: () => Promise<void> | void): (() => void) => {
    return () => {
      void Promise.resolve()
        .then(work)
        .catch((error: unknown) => {
          desk.fail(error instanceof Error ? error.message : 'Something went wrong.')
        })
    }
  }
  context.subscriptions.push(
    vscode.commands.registerCommand('cursorAccounts.open', () => desk.show()),
    vscode.commands.registerCommand('cursorAccounts.add', run(() => desk.handle('add'))),
    vscode.commands.registerCommand('cursorAccounts.save', run(() => desk.handle('save'))),
    vscode.commands.registerCommand('cursorAccounts.switch', run(() => desk.switchFromPalette())),
    vscode.commands.registerCommand('cursorAccounts.rename', run(() => desk.renameFromPalette())),
    vscode.commands.registerCommand('cursorAccounts.remove', run(() => desk.removeFromPalette())),
    vscode.commands.registerCommand('cursorAccounts.refresh', run(() => desk.handle('refresh'))),
    { dispose: () => desk.dispose() },
  )
  desk.publish()
  desk.startLoad()
}

interface CursorHost {
  checkFeatureGate?: (gate: string, options?: { disableExposureLog?: boolean }) => Promise<boolean> | boolean
  getSpaceXMode?: () => string
  getCursorAuthToken?: () => Promise<string | undefined> | string | undefined
}

function cursorHost(): CursorHost | undefined {
  return (vscode as unknown as { cursor?: CursorHost }).cursor
}

async function handoffSavedLogin(auth: Record<string, string>): Promise<boolean> {
  const accessToken = auth['cursorAuth/accessToken']
  const refreshToken = auth['cursorAuth/refreshToken']
  if (!accessToken || !refreshToken) return false
  const params = new URLSearchParams({
    route: 'login',
    accessToken,
    refreshToken,
  })
  const uri = vscode.Uri.parse(`cursor://cursorAuth?${params.toString()}`)
  try {
    return Boolean(await vscode.env.openExternal(uri))
  } catch {
    return false
  }
}

async function waitForLiveAccount(accountId: string): Promise<boolean> {
  const readToken = cursorHost()?.getCursorAuthToken
  const deadline = Date.now() + 8000
  while (Date.now() < deadline) {
    let hostToken: string | undefined
    if (readToken) {
      try {
        hostToken = await readToken()
      } catch {
        hostToken = undefined
      }
    }
    const tokens = [hostToken, readCurrentAuth()?.['cursorAuth/accessToken']]
    for (const token of tokens) {
      if (!token) continue
      try {
        if (accountIdFromAuth({ 'cursorAuth/accessToken': token }) === accountId) return true
      } catch {
        // This copy of the login is not readable yet.
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 200))
  }
  return false
}

export function deactivate(): void {}
