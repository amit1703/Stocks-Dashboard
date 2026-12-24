export const changeColor = (change: number | null): string => (!change ? '' : change > 0 ? 'text-pos' : 'text-neg');
