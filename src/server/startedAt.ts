/** When this run of the site started. The same number until the site is stopped and started again. */
export const startedAt = (): number => Math.round(performance.timeOrigin);
