import React from 'react';
import { useSettings } from '../SettingsContext';
import styles from './SettingsPanel.module.css';

export function SettingsPanel() {
  const { settings, update } = useSettings();

  return (
    <div className={styles.wrap}>
      <h3 className={styles.title}>Settings</h3>
      <p className={styles.desc}>Choose which social networks to search for each attendee.</p>

      <label className={styles.row}>
        <input
          type="checkbox"
          checked={settings.enableLinkedIn}
          onChange={(e) => update({ enableLinkedIn: e.target.checked })}
        />
        LinkedIn
      </label>
      <label className={styles.row}>
        <input
          type="checkbox"
          checked={settings.enableGitHub}
          onChange={(e) => update({ enableGitHub: e.target.checked })}
        />
        GitHub
      </label>
      <label className={styles.row}>
        <input
          type="checkbox"
          checked={settings.enableTwitter}
          onChange={(e) => update({ enableTwitter: e.target.checked })}
        />
        X / Twitter
      </label>
    </div>
  );
}
