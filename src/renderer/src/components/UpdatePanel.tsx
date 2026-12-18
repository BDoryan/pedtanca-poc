import { useEffect, useState } from 'react'
import { faArrowRotateRight, faCircleCheck, faComments, faDesktop, faDownload, faRotate } from '@fortawesome/free-solid-svg-icons'
import { faGithub } from '@fortawesome/free-brands-svg-icons'
import type { UpdateStatus } from '@shared/api'
import { t } from '@shared/i18n'
import { analyticsAvailable, setConsent, track, useConsent } from '../lib/analytics'
import { Icon } from './ui'

function useUpdateStatus(): UpdateStatus | null {
  const [status, setStatus] = useState<UpdateStatus | null>(null)
  useEffect(() => {
    let active = true
    void window.pm.getUpdateStatus().then((initial) => {
      if (active) setStatus(initial)
    })
    const unsubscribe = window.pm.onUpdateChanged(setStatus)
    return () => {
      active = false
      unsubscribe()
    }
  }, [])
  return status
}

/** Bloc mis en avant quand une nouvelle version se télécharge, est prête ou est à télécharger. */
function UpdateNotice({ status }: { status: UpdateStatus }) {
  switch (status.state) {
    case 'downloading':
      return (
        <div className="update-notice" role="status">
          <div className="update-notice-title">
            <Icon icon={faDownload} />
            {t('update_downloading_title', { version: status.version })}
          </div>
          <div className="update-progress" aria-hidden="true">
            <span style={{ width: `${status.percent}%` }} />
          </div>
          <div className="update-notice-caption">{t('update_downloading', { percent: String(status.percent) })}</div>
        </div>
      )
    case 'ready':
      return (
        <div className="update-notice" role="status">
          <div className="update-notice-title">
            <Icon icon={faCircleCheck} />
            {t('update_ready_title', { version: status.version })}
          </div>
          <div className="update-notice-caption">
            {t(window.pm.platform === 'web' ? 'update_ready_caption_web' : 'update_ready_caption')}
          </div>
          <button type="button" className="btn warning sm block" onClick={() => void window.pm.installUpdate()}>
            <Icon icon={faArrowRotateRight} />
            {t('update_restart')}
          </button>
        </div>
      )
    case 'available':
      return (
        <div className="update-notice" role="status">
          <div className="update-notice-title">
            <Icon icon={faDownload} />
            {t('update_available_title', { version: status.version })}
          </div>
          <div className="update-notice-caption">{t('update_available_caption')}</div>
          <button type="button" className="btn warning sm block" onClick={() => void window.pm.installUpdate()}>
            <Icon icon={faDownload} />
            {t('update_download')}
          </button>
        </div>
      )
    default:
      return null
  }
}

const RESULT: Partial<Record<UpdateStatus['state'], string>> = {
  checking: 'update_checking',
  'up-to-date': 'update_up_to_date',
  error: 'update_error'
}

/** Version web : installation proposée par le navigateur (Chrome, Edge, Android). */
function useInstallAvailable(): boolean {
  const [available, setAvailable] = useState(false)
  useEffect(() => window.pm.onInstallAvailable?.(setAvailable), [])
  return available
}

/** Pied de la barre latérale : version installée et mise à jour automatique. */
export function UpdatePanel() {
  const status = useUpdateStatus()
  const installAvailable = useInstallAvailable()
  if (!status) return null
  const result = RESULT[status.state]
  const canCheck = ['idle', 'up-to-date', 'error'].includes(status.state)

  return (
    <section className="update-panel" aria-label={t('update_section')}>
      {installAvailable && (
        <button type="button" className="btn outline-light sm block" onClick={() => void window.pm.installApp?.()}>
          <Icon icon={faDesktop} />
          {t('install_app')}
        </button>
      )}
      <UpdateNotice status={status} />
      <button
        type="button"
        className="btn outline-light sm block"
        onClick={() => {
          track('feedback_opened')
          void window.pm.reportBug()
        }}
      >
        <Icon icon={faComments} />
        {t('report_bug')}
      </button>
      <div className="app-version">
        <span>
          {t('update_version', { version: status.current })}
          {result && ` · ${t(result)}`}
        </span>
        {status.state !== 'disabled' && (
          <button
            type="button"
            className={`icon-btn light${status.state === 'checking' ? ' spinning' : ''}`}
            title={t('update_check')}
            aria-label={t('update_check')}
            disabled={!canCheck}
            onClick={() => void window.pm.checkForUpdates()}
          >
            <Icon icon={faRotate} />
          </button>
        )}
      </div>
      <div className="app-credits">
        {t('created_by')}{' '}
        <button type="button" className="link" onClick={() => void window.pm.openLink('author')}>
          Doryan Bessiere
        </button>
        <span aria-hidden="true"> · </span>
        <button type="button" className="link" onClick={() => void window.pm.openLink('repository')}>
          <Icon icon={faGithub} />
          GitHub
        </button>
      </div>
      {analyticsAvailable && <ConsentToggle />}
    </section>
  )
}

/** Accord pour les statistiques anonymes, modifiable à tout moment. */
function ConsentToggle() {
  const consent = useConsent()
  return (
    <label className="app-consent" title={t('first_run_consent_text')}>
      <input
        type="checkbox"
        checked={consent === 'granted'}
        onChange={(event) => setConsent(event.target.checked ? 'granted' : 'denied')}
      />
      {t('analytics_toggle')}
    </label>
  )
}
