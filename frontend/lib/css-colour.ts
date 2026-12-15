/** Reads a theme colour token (`--chart-1` reads `--color-chart-1`) from computed styles. */
export function readCssColour(style: CSSStyleDeclaration, token: string, fallback = "#8a8a8a"): string {
  const name = token.startsWith("--color-") ? token : token.replace(/^--/, "--color-");
  return style.getPropertyValue(name).trim() || fallback;
}
