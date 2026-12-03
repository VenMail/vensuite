/** Keep unsuccessful deletions visible so they can be retried. */
export function retainUndeletedTrash(items, deletedIds) {
  const deleted = new Set(deletedIds);
  return items.filter(item => !item.id || !deleted.has(item.id));
}
