import { randomBytes } from 'node:crypto'
import * as vscode from 'vscode'
import { receiveWebLogin } from './browser-login.ts'
import { deskHtml } from './desk.ts'
import { smartPick, type WorkAnswers } from './format.ts'
import { toDeskState } from './present.ts'
import { allowanceWarnings, statusLine, warningThreshold } from './alerts.ts'
import {
  folderOffer,
  readFolderAccount,
  readFolderSnooze,
  signedInAccountId,
  writeFolderAccount,
  writeFolderSnooze,
} from './folders.ts'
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
  writeSecret,
} from './store.ts'
import type { AccountView, DeskAccount, DeskState, UsageSnapshot } from './types.ts'
import { ensureSavedLogin, inspectUsage, profileForAccessToken, refreshAllUsage, refreshUsage } from './usage.ts'
import { publishReloadRequest, watchOtherWindows } from './window-reload.ts'

class AccountDesk {
  private notice: string | null = null
  private busy = false
  private liveUsage: UsageSnapshot | null = null
  private loaded = false
  private inflight: Promise<void> | null = null
  private adding = false
  private offeringFolder = false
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
    const line = statusLine(state.currentEmail, this.usageWarnings())
    this.statusBar.text = line.text
    this.statusBar.tooltip = line.tooltip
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
    await this.warnAllowance()
  }

  async switchTo(accountId: string, confirmed = false): Promise<void> {
    const state = this.snapshot()
    const account = state.accounts.find((item) => item.id === accountId && item.saved)
    if (!account) throw new Error('Save that account before switching to it.')
    if (account.active) {
      this.rememberFolder(account.id)
      this.notice = `You are already using ${account.email}.`
      this.publish()
      return
    }
    if (!confirmed) {
      const using = state.currentEmail ? `You are using ${state.currentEmail}. ` : ''
      const choice = await vscode.window.showWarningMessage(
        `${using}Switch to ${account.label} (${account.email})? Every Cursor window will reload on that account. Terminal commands in those windows will stop.`,
        { modal: true },
        'Switch',
      )
      if (choice !== 'Switch') return
    }
    const secret = readSecret(account.id)
    if (!secret?.auth) throw new Error('That saved account has no login to switch to.')
    this.busy = true
    this.notice = `Checking the saved login for ${account.email}.`
    this.publish()
    const auth = await ensureSavedLogin(secret.auth)
    if (
      auth['cursorAuth/accessToken'] !== secret.auth['cursorAuth/accessToken'] ||
      auth['cursorAuth/refreshToken'] !== secret.auth['cursorAuth/refreshToken']
    ) {
      writeSecret(account.id, auth)
    }
    this.notice = `Reloading every window as ${account.email}.`
    this.publish()
    replaceLiveAuth(auth)
    rememberKeychain(auth)
    noteSwitched(account.id)
    this.rememberFolder(account.id)
    publishReloadRequest()
    await vscode.commands.executeCommand('workbench.action.reloadWindow')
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

  async offerFolderAccount(): Promise<void> {
    if (this.offeringFolder) return
    const folder = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath ?? null
    const list = listAccounts()
    const decision = folderOffer({
      folder,
      rememberedId: folder ? readFolderAccount(folder) : null,
      currentId: signedInAccountId(list.accounts, list.current.accountId),
      snooze: folder ? readFolderSnooze(folder) : null,
      savedIds: list.accounts.map((account) => account.id),
    })
    if (decision.kind === 'remember' && folder) {
      writeFolderAccount(folder, decision.accountId)
      return
    }
    if (decision.kind !== 'offer' || !folder) return
    const account = list.accounts.find((item) => item.id === decision.accountId)
    if (!account) return
    this.offeringFolder = true
    try {
      const choice = await vscode.window.showWarningMessage(
        `${account.label} (${account.email}) was the last account used in this folder. Switch to it? Every Cursor window will reload, and terminal commands in those windows will stop.`,
        { modal: true },
        'Switch',
      )
      if (choice === 'Switch') await this.switchTo(account.id, true)
      else {
        writeFolderSnooze(folder, {
          rememberedId: decision.accountId,
          currentId: signedInAccountId(list.accounts, list.current.accountId) || '',
        })
      }
    } finally {
      this.offeringFolder = false
    }
  }

  private rememberFolder(accountId: string): void {
    const folder = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath
    if (folder) writeFolderAccount(folder, accountId)
  }

  private usageWarnings() {
    const threshold = warningThreshold(vscode.workspace.getConfiguration('cursorAccounts').get<number>('usageWarningPercent'))
    return allowanceWarnings(
      listAccounts().accounts.map((account) => ({
        id: account.id,
        label: account.label,
        email: account.email,
        percent: account.usage?.totalPercentUsed ?? null,
        active: account.active,
        periodEnd: account.usage?.billingCycleEnd ?? null,
        onDemandCents: account.usage?.onDemandUsedCents ?? null,
        saved: true,
      })),
      threshold,
    )
  }

  private async warnAllowance(): Promise<void> {
    const warnings = this.usageWarnings()
    const seen = this.context.globalState.get<string[]>('cursorAccounts.allowanceWarned') ?? []
    const fresh = warnings.filter((warning) => !seen.includes(warning.key))
    if (!fresh.length) return
    await this.context.globalState.update(
      'cursorAccounts.allowanceWarned',
      [...seen, ...fresh.map((warning) => warning.key)].slice(-100),
    )
    const text = fresh
      .map((warning) => {
        const who = warning.active ? 'The account you are using' : warning.label
        const spend = warning.onDemand ? ' On-demand spend has started.' : ''
        return `${who}, ${warning.email}, has used ${Math.round(warning.percent)}% of included usage.${spend}`
      })
      .join(' ')
    const other = fresh.find((warning) => !warning.active)
    const choice = other
      ? await vscode.window.showWarningMessage(text, 'Switch', 'Open')
      : await vscode.window.showWarningMessage(text, 'Open')
    if (choice === 'Switch' && other) await this.switchTo(other.id)
    if (choice === 'Open') this.show()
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
  context.subscriptions.push(
    watchOtherWindows(() => {
      void vscode.commands.executeCommand('workbench.action.reloadWindow')
    }),
    vscode.workspace.onDidChangeWorkspaceFolders(() => {
      void desk.offerFolderAccount()
    }),
    vscode.workspace.onDidChangeConfiguration((event) => {
      if (event.affectsConfiguration('cursorAccounts.usageWarningPercent')) desk.publish()
    }),
  )
  desk.publish()
  desk.startLoad()
  void desk.offerFolderAccount()
}

export function deactivate(): void {}
