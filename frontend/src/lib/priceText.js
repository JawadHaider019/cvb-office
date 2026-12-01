/**
 * Price placeholders for editable texts (ticker, FAQ, price note).
 * The admin writes {monatspreis} or {jahrespreis}; the page shows the current price,
 * so changing the price in the admin panel updates every text at once.
 */
export const formatEuro = (n) =>
  Number(n || 0).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const PRICE_PLACEHOLDER_HELP =
  'Tipp: {monatspreis} und {jahrespreis} werden automatisch durch den aktuellen Preis ersetzt (z. B. „{monatspreis} €“).';

export function fillPrices(text, priceSettings) {
  if (typeof text !== 'string' || !text.includes('{')) return text;
  return text
    .replace(/\{monatspreis\}/gi, formatEuro(priceSettings?.monthlyNet))
    .replace(/\{jahrespreis\}/gi, formatEuro(priceSettings?.yearlyNet));
}
