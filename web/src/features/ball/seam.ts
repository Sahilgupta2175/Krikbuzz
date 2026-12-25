/** 120 balls and 20 small gaps between overs */
export const SLOTS = 131;
/** Where legal ball number `slot` (from 0) sits along the seam, 0 to 1 */
export const uOf = (slot: number) => (slot + 0.5 + Math.floor(slot / 6) * 0.55 + 0.27) / SLOTS;
