import type { PortfolioHolding } from '~/utils/types'
import { PORTFOLIO_KEY, browserStorage, buildHolding, newId, parseHoldings, readList, writeList } from '~/utils/privateData'

/** This browser's holdings (localStorage). Call load() on the client only, e.g. from onMounted. */
export function usePortfolio() {
  const holdings = ref<PortfolioHolding[]>([])

  function load() {
    holdings.value = readList(browserStorage(), PORTFOLIO_KEY, parseHoldings)
  }

  /**
   * Applies a change to the stored list. Re-reads storage first so a write from another open tab
   * is not overwritten by this tab's older copy.
   */
  function update(transform: (list: PortfolioHolding[]) => PortfolioHolding[]): boolean {
    const storage = browserStorage()
    const next = transform(readList(storage, PORTFOLIO_KEY, parseHoldings))
    if (!writeList(storage, PORTFOLIO_KEY, next)) return false
    holdings.value = next
    return true
  }

  /** Returns the saved holding, or null when the input is invalid or storage refused the write. */
  function add(input: Record<string, unknown>): PortfolioHolding | null {
    const holding = buildHolding(input, newId(), new Date().toISOString())
    if (!holding) return null
    return update(list => [...list, holding]) ? holding : null
  }

  function remove(id: string): boolean {
    return update(list => list.filter(h => h.id !== id))
  }

  return { holdings, load, add, remove }
}
