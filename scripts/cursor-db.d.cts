export function cursorStateDbPath(): string
export function readCursorAuth(dbPath?: string): Record<string, string>
export function writeCursorAuth(
  dbPath: string,
  auth: Record<string, string>,
  mode?: 'replace' | 'merge',
): void
export function resolveNodeBinary(): string | null
export function rememberNodeBinary(binary: string): void
