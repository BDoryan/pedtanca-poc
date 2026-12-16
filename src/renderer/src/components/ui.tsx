import type { CSSProperties } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'
import type { ContestStatus } from '@engine/index'
import { statusLabel } from '../lib/format'

/** Icône Font Awesome décorative (le libellé du bouton porte le sens). */
export function Icon({ icon, size }: { icon: IconDefinition; size?: number }) {
  return <FontAwesomeIcon icon={icon} aria-hidden="true" style={size ? { fontSize: size } : undefined} />
}

/** Numéro dans une pastille bordeaux, comme les rangs du classement du site. */
export function Num({ value, size = 40, variant }: { value: number | string; size?: number; variant?: 'secondary' | 'outline' }) {
  return (
    <span className={`num${variant ? ` ${variant}` : ''}`} style={{ '--size': `${size}px` } as CSSProperties} aria-hidden="true">
      {value}
    </span>
  )
}

/** État du concours sous forme de badge. */
export function StatusBadge({ status }: { status: ContestStatus }) {
  return <span className={`badge ${status}`}>{statusLabel(status)}</span>
}
