const PAGE = 1000

interface Pageable<T> extends PromiseLike<{ data: T[] | null; error: unknown }> {
  order: (col: string, opts?: { ascending?: boolean }) => Pageable<T>
  range: (from: number, to: number) => Pageable<T>
}

/**
 * Reads every row of a query instead of stopping at the API's ~1000-row cap.
 * Pass a factory so each page gets a fresh builder. Pages are ordered by id for a stable walk.
 * Resolves to { data, error } like a normal query; a failed page returns the error and no data.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function fetchAll<T = any>(
  build: () => unknown,
): Promise<{ data: T[] | null; error: unknown }> {
  const rows: T[] = []
  for (let from = 0; ; from += PAGE) {
    const q = (build() as Pageable<T>).order('id').range(from, from + PAGE - 1)
    const { data, error } = await q
    if (error) return { data: null, error }
    if (!data || data.length === 0) break
    rows.push(...data)
    if (data.length < PAGE) break
  }
  return { data: rows, error: null }
}
