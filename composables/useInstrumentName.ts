/**
 * Display name of a market instrument. Names that read differently per language (GOLD, US 10Y...)
 * live in `markets.names`, keyed by the symbol without punctuation (GC=F -> GCF); anything else
 * (company names, indices) is shown as the data source gave it.
 */
export function useInstrumentName() {
  const { t, te } = useI18n()
  return (symbol: string, name: string): string => {
    const key = `markets.names.${symbol.replace(/[^A-Za-z0-9]/g, '')}`
    return te(key) ? t(key) : name
  }
}
