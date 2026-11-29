import { useEffect, useState } from 'react'

export interface SpotifyOEmbed {
  type: string
  version: string
  title: string
  author_name: string
  author_url: string
  provider_name: string
  provider_url: string
  thumbnail_url: string
  thumbnail_width: number
  thumbnail_height: number
  html: string
  width: number
  height: number
  cache_age: string
}

/** Fetches Spotify oEmbed metadata for a track URL. Returns { data, error }. */
export function useSpotifyTrack(url: string | undefined) {
  const [data, setData] = useState<SpotifyOEmbed | null>(null)
  const [error, setError] = useState<Error | null>(null)

  useEffect(() => {
    if (!url) return
    const controller = new AbortController()

    fetch(`https://open.spotify.com/oembed?url=${encodeURIComponent(url)}`, {
      signal: controller.signal,
    })
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`)
        return r.json()
      })
      .then(setData)
      .catch((e) => {
        if (e.name !== 'AbortError') setError(e)
      })

    return () => controller.abort()
  }, [url])

  return { data, error }
}
