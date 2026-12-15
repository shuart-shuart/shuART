export interface MarginNoteMeasurement { id: string; anchorTop: number; height: number }

/** Stack collisions in the margin only; the prose keeps its natural height. */
export function placeMarginNotes(notes: MarginNoteMeasurement[], gap = 24) {
  const positions: Record<string, number> = {};
  let bottom = 0;
  for (const note of notes) {
    const top = Math.round(Math.max(0, note.anchorTop, bottom));
    positions[note.id] = top;
    bottom = top + Math.ceil(note.height) + gap;
  }
  return { positions, height: notes.length ? bottom - gap : 0 };
}
