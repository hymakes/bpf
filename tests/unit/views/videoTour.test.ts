import { describe, expect, it } from 'vitest'
import { toEmbedUrl } from '@/views/landing/videoTour'

describe('toEmbedUrl', () => {
  it('returns null when no URL is configured', () => {
    expect(toEmbedUrl(null)).toBeNull()
  })

  it('rejects malformed, insecure, and unexpected origins', () => {
    expect(toEmbedUrl('not a url')).toBeNull()
    expect(toEmbedUrl('http://www.youtube.com/embed/abc')).toBeNull()
    expect(toEmbedUrl('https://example.com/embed/abc')).toBeNull()
  })

  it('keeps an allowed embed URL and strips autoplay', () => {
    expect(
      toEmbedUrl('https://www.youtube.com/embed/abc123?autoplay=1&start=10'),
    ).toBe('https://www.youtube.com/embed/abc123?start=10')
    expect(toEmbedUrl('https://player.vimeo.com/video/123')).toBe(
      'https://player.vimeo.com/video/123',
    )
  })
})
