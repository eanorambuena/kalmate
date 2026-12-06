// Blog posts: slug, publish date (ISO) and category key. All visible text lives in the `blog` i18n namespace.
import { intlLocale } from './format.ts'
export type BlogCategory = 'education' | 'tutorial' | 'reference'

export interface BlogPostMeta {
  slug: string
  date: string
  category: BlogCategory
}

export const blogPosts: BlogPostMeta[] = [
  { slug: 'what-is-a-financial-terminal', date: '2026-06-15', category: 'education' },
  { slug: 'understanding-market-indicators', date: '2026-06-10', category: 'tutorial' },
  { slug: 'build-diversified-portfolio', date: '2026-06-05', category: 'education' },
  { slug: 'first-pipeline-tutorial', date: '2026-06-21', category: 'tutorial' },
  { slug: 'advanced-pipeline-mean-reversion', date: '2026-06-28', category: 'tutorial' },
  { slug: 'pipeline-nodes-reference', date: '2026-07-05', category: 'reference' },
]

export function formatBlogDate(iso: string, locale: string): string {
  return new Intl.DateTimeFormat(intlLocale(locale), { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`))
}

/** Newest first. Used by the blog index and the landing teaser. */
export function sortPostsByDateDesc<T extends { date: string }>(posts: T[]): T[] {
  return [...posts].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
}
