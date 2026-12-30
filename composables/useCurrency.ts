import { fmtPrice, fmtSigned, priceDecimals } from '../utils/format'

/**
 * Locale-aware price formatting. Kalmate never converts between currencies, so every amount is
 * labeled with the currency it is quoted in (QuoteData.currency). An unknown currency (null)
 * shows the bare number rather than a guessed symbol.
 */
export function useCurrency() {
  const { locale } = useI18n()

  function formatPrice(value: number | undefined | null, currency?: string | null, decimals?: number): string {
    return fmtPrice(value, locale.value, currency, decimals)
  }

  function formatChange(value: number | undefined | null, currency?: string | null): string {
    if (value == null || isNaN(value)) return '-'
    return fmtSigned(value, locale.value, priceDecimals(currency))
  }

  /** An amount with its sign and currency, e.g. +US$90,70. */
  function formatSignedPrice(value: number | undefined | null, currency?: string | null): string {
    if (value == null || isNaN(value)) return '-'
    return (value > 0 ? '+' : value < 0 ? '-' : '') + formatPrice(Math.abs(value), currency)
  }

  function formatChangePercent(value: number | undefined | null): string {
    if (value == null || isNaN(value)) return '-'
    return fmtSigned(value, locale.value, 2) + '%'
  }

  return { formatPrice, formatChange, formatSignedPrice, formatChangePercent }
}
