export function liveHandoffAllowed(gateKilled: boolean, spaceXMode: string | undefined): boolean {
  const mode = spaceXMode?.trim() || 'off'
  return gateKilled && mode === 'off'
}
