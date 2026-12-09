/** Symbols as Yahoo writes them: letters, digits, `.` (BRK.B, BSANTANDER.SN), `^` (^GSPC), `=` (EURUSD=X), `-` (BTC-USD). */
export const SYMBOL_PATTERN = /^[A-Z0-9.^=-]{1,15}$/

/** True when the symbol (any case, surrounding spaces ignored) is one the API accepts. */
export function isValidSymbol(raw: string): boolean {
  return SYMBOL_PATTERN.test(raw.trim().toUpperCase())
}
