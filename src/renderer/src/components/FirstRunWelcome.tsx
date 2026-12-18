import { useEffect, useRef, useState } from 'react'
import { faGithub } from '@fortawesome/free-brands-svg-icons'
import { faArrowRight, faCookieBite, faGraduationCap, faHandHoldingHeart, faHouseLock, faUnlock } from '@fortawesome/free-solid-svg-icons'
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'
import { t } from '@shared/i18n'
import { setConsent, type Consent } from '../lib/analytics'
import { useDialogs } from '../lib/dialogs'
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

/** Le bandeau reste facultatif et n'empêche pas d'utiliser le tableau de bord. */
function ConsentBanner() {
  const dialogs = useDialogs()
  const [dismissed, setDismissed] = useState(false)
  const choose = (choice: Consent) => {
    setConsent(choice)
    // Même si le navigateur bloque le stockage, le bandeau doit pouvoir se fermer.
    setDismissed(true)
  }
  if (dismissed) return null

  const showDetails = () => {
    void dialogs.message(
      'primary',
      t('analytics_details_title'),
      [t('analytics_data'), t('analytics_privacy'), t('analytics_choice')],
      [{ label: t('close'), style: 'info' }]
    )
  }

  return (
    <section className="consent-banner" aria-labelledby="consent-title">
      <span className="consent-icon">
        <Icon icon={faCookieBite} size={26} />
      </span>
      <div className="consent-copy">
        <h2 id="consent-title">{t('analytics_title')}</h2>
        <p>
          {t('analytics_question')}{' '}
          <button type="button" className="consent-details" onClick={showDetails}>
            {t('analytics_more')}
          </button>
        </p>
      </div>
      <div className="consent-actions">
        <button type="button" className="btn outline-secondary" onClick={() => choose('denied')}>
          {t('analytics_decline')}
        </button>
        <button type="button" className="btn" onClick={() => choose('granted')}>
          {t('analytics_accept')}
        </button>
      </div>
    </section>
  )
}

/** La présentation ne revient pas si seule la question des statistiques reste en attente. */
export function FirstRunWelcome({ askConsent }: { askConsent: boolean }) {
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

  if (!open) return askConsent ? <ConsentBanner /> : null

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
