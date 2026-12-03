const ALLOWED_EMBED_ORIGINS = [
  'https://www.youtube.com',
  'https://youtube.com',
  'https://www.youtube-nocookie.com',
  'https://player.vimeo.com',
]

/**
 * Turn a configured tour URL into a safe embed URL, or `null` when it is
 * missing, malformed, insecure, or from an unexpected origin. Autoplay is
 * always stripped so the tour never starts on its own.
 */
export function toEmbedUrl(raw: string | null): string | null {
  if (raw === null) {
    return null
  }

  let url: URL
  try {
    url = new URL(raw)
  } catch {
    return null
  }

  if (url.protocol !== 'https:') {
    return null
  }
  if (!ALLOWED_EMBED_ORIGINS.includes(url.origin)) {
    return null
  }

  url.searchParams.delete('autoplay')

  return url.toString()
}
