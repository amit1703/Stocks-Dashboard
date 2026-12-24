/** Next.js passes the path segment still encoded; a malformed one is used as it is. */
export function tickerFromParam(param: string): string {
  try {
    return decodeURIComponent(param).toUpperCase();
  } catch {
    return param.toUpperCase();
  }
}
