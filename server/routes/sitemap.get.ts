// Legacy URL kept for crawlers that already know it; /sitemap.xml is the canonical one.
export default defineEventHandler(event => sendRedirect(event, '/sitemap.xml', 301))
