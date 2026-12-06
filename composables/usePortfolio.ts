import type { PortfolioHolding } from '~/utils/types'
import { PORTFOLIO_KEY, browserStorage, buildHolding, newId, parseHoldings, readList, writeList } from '~/utils/privateData'

/** This browser's holdings (localStorage). Call load() on the client only, e.g. from onMounted. */
export function usePortfolio() {
  const holdings = ref<PortfolioHolding[]>([])

  function load() {
    holdings.value = readList(browserStorage(), PORTFOLIO_KEY, parseHoldings)
  }

  /** Returns the saved holding, or null when the input is invalid or storage refused the write. */
  function add(input: Record<string, unknown>): PortfolioHolding | null {
    const holding = buildHolding(input, newId(), new Date().toISOString())
    if (!holding) return null
    const next = [...holdings.value, holding]
    if (!writeList(browserStorage(), PORTFOLIO_KEY, next)) return null
    holdings.value = next
    return holding
  }

  function remove(id: string): boolean {
    const next = holdings.value.filter(h => h.id !== id)
    if (!writeList(browserStorage(), PORTFOLIO_KEY, next)) return false
    holdings.value = next
    return true
  }

  return { holdings, load, add, remove }
}
