export interface RoomAccount {
  remainingCents: number | null
  quotaPercent: number | null
  label: string
  saved: boolean
}

export function byRoomLeft<T extends RoomAccount>(accounts: readonly T[]): T[] {
  return accounts
    .filter((account) => account.saved && (account.remainingCents != null || account.quotaPercent != null))
    .slice()
    .sort((left, right) => {
      if (left.remainingCents != null && right.remainingCents != null && left.remainingCents !== right.remainingCents) {
        return right.remainingCents - left.remainingCents
      }
      if (left.remainingCents == null && right.remainingCents != null) return 1
      if (left.remainingCents != null && right.remainingCents == null) return -1
      const leftUsed = left.quotaPercent ?? 101
      const rightUsed = right.quotaPercent ?? 101
      if (leftUsed !== rightUsed) return leftUsed - rightUsed
      return left.label.localeCompare(right.label)
    })
}
