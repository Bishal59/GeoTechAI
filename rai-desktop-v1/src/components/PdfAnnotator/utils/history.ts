import { Annot } from "../../../types/types";
export const MAX_HISTORY = 50;

export function pushHistory(undo: Annot[][], current: Annot[]): Annot[][] {
  const snap = structuredClone(current) as Annot[]; // a single frame
  const next = [...undo, snap];
  return next.length > MAX_HISTORY ? next.slice(1) : next;
}
