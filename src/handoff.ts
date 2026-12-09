export function liveHandoffAllowed(
  gateKilled: boolean,
  spaceXMode: string | undefined,
  legacyControlsPresent = true,
): boolean {
  // Current Cursor accepts cursor://cursorAuth without the old killswitch.
  if (!legacyControlsPresent) return true
  const mode = spaceXMode?.trim() || 'off'
  return gateKilled && mode === 'off'
}
