// Client calls to the billing routes. The server decides the plan; this only starts checkouts and
// cancellations, then refreshes the account so the page shows what the server now says.
export type BillingProviderName = 'flow' | 'paypal'

export type BillingFailure =
  | 'unavailable'
  | 'invalid'
  | 'emailInvalid'
  | 'alreadyPro'
  | 'checkoutInProgress'
  | 'cancelUnsupported'
  | 'providerUnavailable'
  | 'network'
  | 'signIn'
  | 'unknown'

/** A failed billing call, with a stable reason the page turns into friendly text. */
export class BillingError extends Error {
  readonly failure: BillingFailure

  constructor(failure: BillingFailure) {
    super(failure)
    this.failure = failure
  }
}

/** HTTP status of a $fetch error (ofetch exposes `statusCode`; some shapes use `response.status`). */
export function billingStatus(err: unknown): number | undefined {
  const e = err as { statusCode?: number; status?: number; response?: { status?: number } } | null
  return e?.statusCode ?? e?.status ?? e?.response?.status
}

/** The `data.code` the server attaches to its error (see server/utils/apiError.ts). */
function billingCode(err: unknown): string | undefined {
  type Body = { data?: { code?: string }; code?: string }
  const e = err as { data?: Body; response?: { _data?: Body } } | null
  return e?.data?.data?.code ?? e?.data?.code ?? e?.response?._data?.data?.code ?? e?.response?._data?.code
}

export function billingFailure(err: unknown): BillingFailure {
  const status = billingStatus(err)
  if (status == null) return 'network'
  if (status === 503) return 'unavailable'
  if (status === 502) return 'providerUnavailable'
  if (status === 400) return billingCode(err) === 'billingEmailInvalid' ? 'emailInvalid' : 'invalid'
  if (status === 401) return 'signIn'
  if (status === 409) {
    const code = billingCode(err)
    if (code === 'cancelUnsupported') return 'cancelUnsupported'
    if (code === 'checkoutInProgress') return 'checkoutInProgress'
    if (code === 'alreadyPro') return 'alreadyPro'
    return 'unknown'
  }
  return 'unknown'
}

/**
 * The error a billing call rejects with. A BillingError already carries its reason and is kept as it is;
 * anything else is mapped by billingFailure. (Re-mapping a BillingError would turn its reason into `network`.)
 */
export function toBillingError(err: unknown): BillingError {
  if (err instanceof BillingError) return err
  return new BillingError(billingFailure(err))
}

export function useBilling() {
  const account = useAccount()
  const busy = ref(false)
  const busyAction = ref<'' | 'checkout' | 'cancel'>('')

  /**
   * Starts a checkout and redirects to the provider. Resolves 'alreadyPro' when the server says the
   * account already has Pro. Calls made while a request is in flight are rejected, so double-clicks do nothing.
   */
  async function checkout(provider: BillingProviderName, email?: string): Promise<'redirect' | 'alreadyPro'> {
    if (busy.value) throw new BillingError('unknown')
    busy.value = true
    busyAction.value = 'checkout'
    let redirecting = false
    try {
      const body = provider === 'flow' ? { provider, email } : { provider }
      const res = await $fetch<{ url?: string; alreadyPro?: boolean }>('/api/billing/checkout', { method: 'POST', body })
      if (res.alreadyPro) {
        await account.refresh()
        return 'alreadyPro'
      }
      // No URL and no alreadyPro flag: the server answered something this client cannot act on.
      if (!res.url) throw new BillingError('unknown')
      // Stay busy while the browser leaves the page, so the buttons stay disabled.
      redirecting = true
      window.location.assign(res.url)
      return 'redirect'
    } catch (err) {
      if (err instanceof BillingError) throw err
      if (billingFailure(err) === 'alreadyPro') {
        await account.refresh()
        return 'alreadyPro'
      }
      throw toBillingError(err)
    } finally {
      if (!redirecting) {
        busy.value = false
        busyAction.value = ''
      }
    }
  }

  /** Cancels the subscription. Idempotent on the server; the account is refreshed afterwards. */
  async function cancel(): Promise<void> {
    if (busy.value) throw new BillingError('unknown')
    busy.value = true
    busyAction.value = 'cancel'
    try {
      await $fetch('/api/billing/cancel', { method: 'POST' })
    } catch (err) {
      throw new BillingError(billingFailure(err))
    } finally {
      busy.value = false
      busyAction.value = ''
      await account.refresh()
    }
  }

  return { busy, busyAction, checkout, cancel }
}
