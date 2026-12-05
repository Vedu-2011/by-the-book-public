/** Counts distinct districts persisted across restarts; retry writes do not increase the count. */
export function savedDistrictCounter(initialIds: Iterable<string> = []) {
  const saved = new Set(initialIds);
  return {
    add(id: string) { saved.add(id); return saved.size; },
    get size() { return saved.size; },
  };
}
