/** Every word of the query has to occur somewhere in the fields. */
export function matches(query: string, ...fields: string[]): boolean {
  const text = fields.join('\n').toLowerCase();
  return query
    .toLowerCase()
    .split(/\s+/)
    .every((word) => text.includes(word));
}
