import { useState } from 'react'
import { headshotUrl } from '../lib/api'

/** NBA headshot, falling back to the player's initials when the image is missing. */
export default function Headshot({ id, name = '', className = 'h-9 w-9' }) {
  const [failed, setFailed] = useState(false)
  const initials = name.split(' ').map((w) => w[0]).slice(0, 2).join('')
  if (failed || !id) {
    return (
      <span className={`${className} flex shrink-0 items-center justify-center rounded-full bg-lane-soft font-display font-bold text-lane`} aria-hidden="true">
        {initials}
      </span>
    )
  }
  return (
    <img
      src={headshotUrl(id)}
      alt=""
      loading="lazy"
      onError={() => setFailed(true)}
      className={`${className} shrink-0 rounded-full bg-lane-soft object-cover object-top`}
    />
  )
}
