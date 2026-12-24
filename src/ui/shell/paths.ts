export const stockPath = (ticker: string) => `/stock/${encodeURIComponent(ticker.toUpperCase())}`;
