/** A connection where nothing is fetched before it is asked for: Save-Data, or 2G. */
export function frugal(): boolean {
  const c = (navigator as { connection?: { saveData?: boolean; effectiveType?: string } }).connection
  return !!c && (!!c.saveData || /2g/.test(c.effectiveType ?? ''))
}
