// Maps mindicador.cl indicator codes to i18n keys (chile.names.*). Unknown codes return null and the UI keeps the source name.
export const CHILE_INDICATOR_CODES = ['uf', 'ivp', 'dolar', 'dolar_intercambio', 'euro', 'ipc', 'utm', 'imacec', 'tpm', 'libra_cobre', 'tasa_desempleo', 'bitcoin'] as const

/** i18n key for an indicator code, or null when the code has no translation. */
export function chileIndicatorKey(codigo: string): string | null {
  return (CHILE_INDICATOR_CODES as readonly string[]).includes(codigo) ? `chile.names.${codigo}` : null
}
