export function tagNames(records: readonly { tags: string[] }[]) {
  return [...new Set(records.flatMap((n) => n.tags))].sort((a, b) => a.localeCompare(b))
}
export function normalizeTag(raw: string) {
  return raw.trim().replace(/^#+/, '').trim().toLowerCase()
}
