/** The figures of a text in one form: '$1,200.50' is 1200.5, and '75.0%' and '75 percent' are both 75%. */
export const figuresIn = (text: string): string[] => [...text.replace(/(?<=\d),(?=\d{3}(?!\d))/g, '')
  .matchAll(/(\d+(?:\.\d+)?)(\s*%|\s+percent\b|\s+אחוז(?:ים)?(?![א-ת]))?/g)]
  .map(([, number, percent]) => `${Number(number)}${percent ? '%' : ''}`);
