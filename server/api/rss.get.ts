// RSS 2.0 feed of every blog post. Slugs, dates and categories come from utils/blog.ts and the
// English titles and excerpts from the `blog` i18n namespace, so the feed cannot drift from the blog.
import { blogPosts, sortPostsByDateDesc } from '../../utils/blog.ts'
import { SITE_URL } from '../../utils/seo.ts'
import blog from '../../i18n/locales/en/blog.ts'

/** Escapes text for XML element content and attribute values. */
export function xmlEscape(text: string): string {
  return text.replace(/[<>&'"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[c]!)
}

export function buildRss(): string {
  const posts = sortPostsByDateDesc(blogPosts)
  const text = blog.posts as Record<string, { title: string; excerpt: string }>
  const categories = blog.categories as Record<string, string>
  const items = posts.map((post) => {
    const url = `${SITE_URL}/blog/${post.slug}`
    const t = text[post.slug]
    return `
    <item>
      <title>${xmlEscape(t?.title ?? post.slug)}</title>
      <link>${url}</link>
      <description>${xmlEscape(t?.excerpt ?? '')}</description>
      <pubDate>${new Date(`${post.date}T00:00:00Z`).toUTCString()}</pubDate>
      <guid isPermaLink="true">${url}</guid>
      <category>${xmlEscape(categories[post.category] ?? post.category)}</category>
    </item>`
  }).join('')
  // The newest post's date, so the feed does not claim a change on every request.
  const lastBuild = posts[0] ? new Date(`${posts[0].date}T00:00:00Z`).toUTCString() : new Date(0).toUTCString()

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Kalmate Blog</title>
    <link>${SITE_URL}/blog</link>
    <description>${xmlEscape(blog.tagline)}</description>
    <language>en</language>
    <lastBuildDate>${lastBuild}</lastBuildDate>
    <atom:link href="${SITE_URL}/api/rss" rel="self" type="application/rss+xml"/>${items}
  </channel>
</rss>`
}

export default defineEventHandler((event) => {
  setHeader(event, 'Content-Type', 'application/rss+xml; charset=utf-8')
  return buildRss()
})
