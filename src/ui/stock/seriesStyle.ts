/**
 * Series colours in order, checked on --panel to stay apart for colour-blind readers in every pair.
 * --accent-2 and --accent-3 are not used here: --accent-2 is too close to --accent to tell two lines
 * apart, and --accent-3 is the green that means "up".
 */
const SERIES_COLORS = ['var(--accent)', '#e76624', '#00a888'];

export const seriesColor = (index: number): string => SERIES_COLORS[index % SERIES_COLORS.length];
