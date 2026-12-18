import { useEffect, useRef, useState } from 'react'
import { faGithub } from '@fortawesome/free-brands-svg-icons'
import { faArrowRight, faGraduationCap, faHandHoldingHeart, faHouseLock, faUnlock } from '@fortawesome/free-solid-svg-icons'
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'
import { t } from '@shared/i18n'
import { IMAGES } from '../lib/icons'
import { Icon } from './ui'

/** Retenu sur l'appareil : la présentation ne s'affiche qu'à la première ouverture. */
const SEEN_KEY = 'pedtanca:welcome-seen'

function alreadySeen(): boolean {
  try {
    return localStorage.getItem(SEEN_KEY) === '1'
  } catch {
    return false
  }
}

const POINTS: { icon: IconDefinition; title: string; text: string }[] = [
  { icon: faGraduationCap, title: 'first_run_student_title', text: 'first_run_student_text' },
  { icon: faHandHoldingHeart, title: 'first_run_free_title', text: 'first_run_free_text' },
  { icon: faUnlock, title: 'first_run_open_title', text: 'first_run_open_text' },
  { icon: faHouseLock, title: 'first_run_private_title', text: 'first_run_private_text' }
]

/**
 * Présentation à la première ouverture : ce qu'est PedTanca, en mots simples,
 * pour des personnes peu habituées à l'informatique.
 */
export function FirstRunWelcome() {
  const [open, setOpen] = useState(() => !alreadySeen())
  const start = useRef<HTMLButtonElement>(null)

  const close = () => {
    try {
      localStorage.setItem(SEEN_KEY, '1')
    } catch {
      // Stockage indisponible : la présentation reviendra à la prochaine ouverture.
    }
    setOpen(false)
  }

  useEffect(() => {
    if (!open) return
    start.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  if (!open) return null

  return (
    <div className="first-run">
      <section className="first-run-card" role="dialog" aria-modal="true" aria-labelledby="first-run-title">
        <header className="first-run-head">
          <img className="first-run-logo" src={IMAGES.logo} alt="" />
          <div>
            <h1 id="first-run-title">{t('first_run_title')}</h1>
            <p className="first-run-lead">{t('first_run_lead')}</p>
          </div>
        </header>

        <ul className="first-run-points">
          {POINTS.map((point) => (
            <li key={point.title}>
              <span className="first-run-icon">
                <Icon icon={point.icon} />
              </span>
              <span>
                <strong>{t(point.title)}</strong>
                <span className="first-run-text">{t(point.text)}</span>
              </span>
            </li>
          ))}
        </ul>

        <footer className="first-run-actions">
          <button type="button" className="btn outline-secondary" onClick={() => void window.pm.openLink('repository')}>
            <Icon icon={faGithub} />
            {t('first_run_github')}
          </button>
          <button ref={start} type="button" className="btn lg" onClick={close}>
            {t('first_run_start')}
            <Icon icon={faArrowRight} />
          </button>
        </footer>
      </section>
    </div>
  )
}
