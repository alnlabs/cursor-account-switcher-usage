import os from 'node:os'
import path from 'node:path'

export function storeHome(): string {
  return process.env.CURSOR_ACCOUNTS_HOME || path.join(os.homedir(), '.cursor-account-switcher')
}

export function picksFile(): string {
  return path.join(storeHome(), 'model-picks.json')
}

export function accountsFile(): string {
  return path.join(storeHome(), 'accounts.json')
}

export function secretsDir(): string {
  return path.join(storeHome(), 'secrets')
}

export function usageDir(): string {
  return path.join(storeHome(), 'usage')
}

export function secretFile(accountId: string): string {
  return path.join(secretsDir(), `${accountId}.json`)
}

export function usageFile(accountId: string): string {
  return path.join(usageDir(), `${accountId}.json`)
}

export function pendingSwitchFile(): string {
  return path.join(storeHome(), 'pending-switch.json')
}

export function lastSwitchFile(): string {
  return path.join(storeHome(), 'last-switch.json')
}

export function switchReadyFile(): string {
  return path.join(storeHome(), 'switch-ready')
}
