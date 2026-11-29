import { useEffect, useRef } from 'react'
import type { LetterContent } from '../lib/letters-types'
import { Ticket } from './Ticket'
import { useSpotifyTrack } from '../hooks/useSpotifyTrack'
import './Letter.css'

interface LetterProps {
  day: number
  content: LetterContent
  /** Has this letter's coupon already been redeemed? */
  ticketUsed?: boolean
  onUseTicket?: (id: string) => void
  onClose: () => void
}

export function Letter({ day, content, ticketUsed = false, onUseTicket, onClose }: LetterProps) {
  const closeRef = useRef<HTMLButtonElement>(null)
  const { data: spotifyData, error: spotifyError } = useSpotifyTrack(content.spotify)

  // Escape closes, and focus lands on the close button so keyboard users
  // are inside the dialog straight away.
  useEffect(() => {
    closeRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div
      className="letter-backdrop"
      // Clicking the backdrop closes; clicks inside the card must not bubble here.
      onClick={onClose}
    >
      <div
        className="letter"
        role="dialog"
        aria-modal="true"
        aria-labelledby={`letter-title-${day}`}
        onClick={(e) => e.stopPropagation()}
      >
        <span className="letter-day">Day {day}</span>

        <h2 id={`letter-title-${day}`} className="letter-title">
          {content.title}
        </h2>

        <div className="letter-text">
          {content.image && (
            <img className="letter-image" src={content.image} alt="" loading="lazy" />
          )}

          {content.text.split('\n').map((line, i) => (
            <p key={i}>{line || ' '}</p>
          ))}

          {content.author && (
            <p className="letter-author">— {content.author}</p>
          )}

          {content.spotify && (
            <div className="letter-spotify-container">
              {spotifyError && (
                <a
                  href={content.spotify}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="letter-spotify-ticket ticket--error"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="letter-spotify-main">
                    <div className="letter-spotify-info">
                      <small>Track</small>
                      <b>Couldn&apos;t load this track.</b>
                      <span>Please try again later</span>
                    </div>
                    <em className="letter-spotify-stamp">VOID</em>
                  </div>
                  <div className="letter-spotify-stub">
                    <span>Unavailable</span>
                  </div>
                </a>
              )}
              {!spotifyError && !spotifyData && (
                <div className="letter-spotify-ticket letter-spotify-loading" aria-busy="true">
                  <div className="letter-spotify-main">
                    <div className="letter-spotify-cover-skeleton"></div>
                    <div className="letter-spotify-info">
                      <div className="letter-spotify-skeleton wide"></div>
                      <div className="letter-spotify-skeleton narrow"></div>
                    </div>
                  </div>
                  <div className="letter-spotify-stub">
                    <span>&nbsp;</span>
                  </div>
                </div>
              )}
              {spotifyData && (
                <a
                  href={content.spotify}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="letter-spotify-ticket"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="letter-spotify-main">
                    <img
                      src={spotifyData.thumbnail_url}
                      alt={spotifyData.title}
                      className="letter-spotify-cover"
                      width={84}
                      height={84}
                      loading="lazy"
                    />
                    <div className="letter-spotify-info">
                      <small>Track</small>
                      <b>{spotifyData.title}</b>
                      <span>{spotifyData.author_name}</span>
                    </div>
                  </div>
                  <div className="letter-spotify-stub">
                    <span>
                      <img
                        src="https://upload.wikimedia.org/wikipedia/commons/1/19/Spotify_logo_without_text.svg?utm_source=fr.wikipedia.org&utm_campaign=index&utm_content=original"
                        alt=""
                        className="letter-spotify-logo"
                        width={24}
                        height={24}
                        loading="lazy"
                      />
                      Open in Spotify
                    </span>
                  </div>
                </a>
              )}
            </div>
          )}
        </div>

        {/* The ticket stays in the letter after use — greyed, with a USED stamp —
            so the coupon can be reread. */}
        {content.ticket && onUseTicket && (
          <Ticket
            ticket={content.ticket}
            used={ticketUsed}
            onUse={onUseTicket}
          />
        )}

        <button
          ref={closeRef}
          type="button"
          className="letter-close"
          aria-label={`Close day ${day}`}
          onClick={onClose}
        >
          ✕
        </button>
      </div>
    </div>
  )
}