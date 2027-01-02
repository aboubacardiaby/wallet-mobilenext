// The newest page from the server on top of the older pages that are already loaded.
export function mergeNewest(loaded, newest) {
  const fresh = new Set(newest.map(tx => tx.id))
  return [...newest, ...loaded.filter(tx => !fresh.has(tx.id))]
}
