/**
 * Aturan PRD saat waktu habis: slot kosong diisi berurutan dari foto ke-1,
 * ke-2, dan seterusnya, lalu diulang bila foto lebih sedikit dari slot kosong.
 */
export function fillEmptySlots<T>(slots: (T | null)[]): (T | null)[] {
  const taken = slots.filter((s): s is T => s !== null)
  if (taken.length === 0) return [...slots]
  let next = 0
  return slots.map((s) => s ?? taken[next++ % taken.length])
}

export function firstEmptySlot(slots: unknown[]): number {
  return slots.findIndex((s) => s === null)
}
