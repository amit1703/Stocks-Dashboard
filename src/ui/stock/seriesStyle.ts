/**
 * Series colours in order. The first is the grey of the text, so that a chart of one series has no colour: its bars are
 * grey and only the last one is bright. A second and a third series are blue and orange, which stay apart for
 * colour-blind readers, also from the grey. None of them is the green or red that means "up" or "down".
 */
const SERIES_COLORS = ['#e3e1da', '#5b9be6', '#e08a4f'];

export const seriesColor = (index: number): string => SERIES_COLORS[index % SERIES_COLORS.length];
