export const SITE_URL = 'https://kalmate.pages.dev'
export const SITE_NAME = 'Kalmate'
export const OG_IMAGE = `${SITE_URL}/og-image.png`
export const REPO_URL = 'https://github.com/eanorambuena/kalmate'

export function canonicalUrl(path: string = '/') {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  // No trailing slash except for the root, so /blog and /blog/ do not split signals.
  const clean = normalizedPath.length > 1 ? normalizedPath.replace(/\/+$/, '') : normalizedPath
  return new URL(clean, SITE_URL).toString()
}

/** Public, indexable routes (blog posts come from utils/blog.ts). Login and billing pages are left out on purpose. */
export const PUBLIC_ROUTES: Array<{ path: string; priority: string }> = [
  { path: '/', priority: '1.0' },
  { path: '/terminal', priority: '0.9' },
  { path: '/terminal/pipeline', priority: '0.8' },
  { path: '/terminal/screener', priority: '0.7' },
  { path: '/terminal/portfolio', priority: '0.7' },
  { path: '/terminal/alerts', priority: '0.7' },
  { path: '/terminal/pricing', priority: '0.7' },
  { path: '/blog', priority: '0.8' },
  { path: '/about', priority: '0.5' },
  { path: '/contact', priority: '0.4' },
  { path: '/conectar-claude', priority: '0.5' },
  { path: '/disclaimer', priority: '0.4' },
  { path: '/privacy', priority: '0.3' },
  { path: '/terms', priority: '0.3' },
]

export function escapeXml(s: string) {
  return s.replace(/[<>&'"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c]!))
}

/** Sitemap XML for the public routes plus published blog posts (future-dated posts are left out). */
export function buildSitemap(posts: Array<{ slug: string; date: string }>, now = new Date()): string {
  const published = posts.filter(p => new Date(`${p.date}T00:00:00Z`) <= now)
  const latest = published.map(p => p.date).sort().at(-1)
  const entries = [
    ...PUBLIC_ROUTES.map(r => ({ loc: canonicalUrl(r.path), priority: r.priority, lastmod: r.path === '/blog' ? latest : undefined })),
    ...published.map(p => ({ loc: canonicalUrl(`/blog/${p.slug}`), priority: '0.7', lastmod: p.date })),
  ]
  const body = entries.map(u => `  <url>
    <loc>${escapeXml(u.loc)}</loc>${u.lastmod ? `\n    <lastmod>${u.lastmod}</lastmod>` : ''}
    <priority>${u.priority}</priority>
  </url>`).join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${body}
</urlset>
`
}

export const ROBOTS_TXT = `User-agent: *
Allow: /
Disallow: /api/
Disallow: /billing/

Sitemap: ${SITE_URL}/sitemap.xml
`
