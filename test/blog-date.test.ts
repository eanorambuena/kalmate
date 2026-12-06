import { test } from 'node:test'
import assert from 'node:assert/strict'
import { formatBlogDate, blogPosts } from '../utils/blog.ts'

test('formatBlogDate: long date in each language', () => {
  assert.equal(formatBlogDate('2026-06-15', 'en'), 'June 15, 2026')
  assert.equal(formatBlogDate('2026-06-15', 'es'), '15 de junio de 2026')
  assert.equal(formatBlogDate('2026-06-15', 'pt'), '15 de junho de 2026')
})

test('formatBlogDate: the day does not shift with the machine time zone', () => {
  const saved = process.env.TZ
  try {
    for (const tz of ['Pacific/Kiritimati', 'America/Santiago', 'Pacific/Pago_Pago']) {
      process.env.TZ = tz
      assert.equal(formatBlogDate('2026-01-01', 'en'), 'January 1, 2026')
    }
  } finally {
    if (saved === undefined) delete process.env.TZ
    else process.env.TZ = saved
  }
})

test('formatBlogDate: every post date is valid', () => {
  for (const p of blogPosts) assert.doesNotMatch(formatBlogDate(p.date, 'en'), /Invalid/)
})
