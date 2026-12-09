import { buildSitemap } from '../../utils/seo'
import { blogPosts } from '../../utils/blog'

export default defineEventHandler((event) => {
  setHeader(event, 'Content-Type', 'application/xml; charset=utf-8')
  setHeader(event, 'Cache-Control', 'public, max-age=3600')
  return buildSitemap(blogPosts)
})
