import { useEffect, useState } from 'react'
import type { AppInfo } from '@shared/api'
import { CHANGELOG } from '@shared/changelog'
import { LANGUAGES, t, type Language } from '@shared/i18n'
import type { Settings } from '@shared/schema'
import { useDialogs } from '../lib/dialogs'

/** Paramètres (SettingsContainer) : langue, sauvegarde, crédits et journal de bord. */
export function SettingsPage() {
  const dialogs = useDialogs()
  const [settings, setSettings] = useState<Settings | null>(null)
  const [info, setInfo] = useState<AppInfo | null>(null)

  useEffect(() => {
    void window.pm.getSettings().then(setSettings)
    void window.pm.appInfo().then(setInfo)
  }, [])

  const save = async () => {
    if (!settings) return
    const result = await window.pm.saveSettings(settings)
    if (result.ok) {
      void dialogs.message('success', t('edit_dialog_success_title'), [t('edit_dialog_success_message')])
    } else {
      void dialogs.message('danger', t('edit_dialog_error_title'), [t('edit_dialog_error_message')])
    }
  }

  const changelog = () => {
    const lines = CHANGELOG.flatMap((entry) => [`Version ${entry.version}`, ...entry.changes.map((change) => `• ${change}`), ''])
    void dialogs.message('primary', t('settings_changelogs_dialog_title'), lines)
  }

  return (
    <div className="settings">
      <div className="box">
        <label htmlFor="language">{t('select_lang')}</label>
        <select
          id="language"
          className="pm-select"
          value={settings?.language ?? 'fr'}
          onChange={(event) => settings && setSettings({ ...settings, language: event.target.value as Language })}
        >
          {Object.entries(LANGUAGES).map(([code, label]) => (
            <option key={code} value={code}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <div className="buttons">
        <div>
          <button type="button" className="pm-button success" disabled={!settings} onClick={() => void save()}>
            {t('save')}
          </button>
          <button
            type="button"
            className="pm-button success"
            onClick={() => void dialogs.message('primary', t('settings_credit_dialog_title'), [t('settings_credit_dialog_message')])}
          >
            {t('credit')}
          </button>
        </div>
        <div>
          <button type="button" className="pm-button" onClick={changelog}>
            {t('changelogs')}
          </button>
        </div>
      </div>
      {info && (
        <div className="data-folder muted">
          {t('settings_data_folder')} : {info.contestsDirectory} — v{info.version}
        </div>
      )}
    </div>
  )
}
