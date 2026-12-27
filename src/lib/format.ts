const numberFormat = new Intl.NumberFormat("en-US");

export function formatSilver(value: number): string {
  return numberFormat.format(Math.round(value));
}

export function formatPercent(value: number, digits = 1): string {
  return `${value.toFixed(digits)}%`;
}
