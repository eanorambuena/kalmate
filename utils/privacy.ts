// What the privacy policy says, in order. The words are in i18n `legal.privacy.<key>`; each paragraph is one of
// its keys and each item has a `b` (name) and a `t` (text), or a brand name that is the same in every language.
// Keep it in step with what the app stores and sends: migrations/, utils/store.ts, utils/billing/ and the cookies.
export interface PrivacySection {
  key: string
  before?: string[]
  items?: { key: string; brand?: string }[]
  after?: string[]
}

const items = (...keys: string[]) => keys.map(key => ({ key }))

export const PRIVACY_SECTIONS: PrivacySection[] = [
  { key: 'who', before: ['p1'] },
  { key: 'account', before: ['p1'], items: items('login', 'portfolio', 'plan'), after: ['p2'] },
  { key: 'payments', before: ['p1'], items: [{ key: 'flow', brand: 'Flow' }, { key: 'paypal', brand: 'PayPal' }] },
  { key: 'ai', before: ['p1', 'p2'] },
  { key: 'browser', before: ['p1'], items: items('session', 'settings', 'google', 'pipelines'), after: ['p2'] },
  { key: 'ads', before: ['p1', 'p2', 'p3'] },
  { key: 'usage', before: ['p1', 'p2'] },
  { key: 'providers', before: ['p1'], items: [{ key: 'cloudflare', brand: 'Cloudflare' }, { key: 'groq', brand: 'Groq' }, { key: 'pay', brand: 'Flow, PayPal' }, { key: 'google', brand: 'Google' }], after: ['p2', 'p3'] },
  { key: 'keep', items: items('account', 'session', 'counters', 'payments') },
  { key: 'rights', before: ['p1', 'p2', 'p3'] },
  { key: 'changes', before: ['p1'] },
]
