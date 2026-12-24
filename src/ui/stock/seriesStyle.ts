/**
 * Series colours in order, checked on --bg and --panel to stay apart for colour-blind readers in every
 * pair. None of them is the green or red that means "up" or "down".
 */
const SERIES_COLORS = ['#338ced', '#e76624', '#00a888'];

export const seriesColor = (index: number): string => SERIES_COLORS[index % SERIES_COLORS.length];
