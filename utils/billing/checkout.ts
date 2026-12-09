/**
 * Other ways to support Kalmate, listed under the Pro plan on the pricing page. They are plain external
 * links: none of them grants Pro. Pro comes only from a verified Flow or PayPal payment (utils/billing/service.ts)
 * or the free trial (utils/billing/trial.ts).
 */

/** A support link, as data. Text is looked up by `id` in `pricing.methods.<id>.*`, never stored here. */
export interface PaymentMethod {
  id: string
  icon: string
  color: string
  /** External page where the payment happens, if any. */
  url?: string
  /** Address shown for manual transfers, if any. */
  email?: string
  /** QR image path, if any. */
  qr?: string
}

const CONTACT_EMAIL = 'eanorambuena@uc.cl'

export const supportMethods: readonly PaymentMethod[] = [
  { id: 'buda', icon: '₿', color: '#00c853', url: 'https://www.buda.com/link/eanorambuena' },
  {
    id: 'mach',
    icon: 'M',
    color: '#00a3ff',
    url: 'https://app.soymach.com/rF2V/vv4l7jpk',
    email: CONTACT_EMAIL,
    qr: '/qr-mach.jpg',
  },
  { id: 'github', icon: '♥', color: '#ff69b4', url: 'https://github.com/sponsors/eanorambuena' },
]
