import React from 'react';
import { Attendee } from '../types';
import styles from './AttendeeList.module.css';

interface Props {
  attendees: Attendee[];
  connected: Set<string>;
  onSearch: (attendees: Attendee[]) => void;
  searching: boolean;
}

export function AttendeeList({ attendees, connected, onSearch, searching }: Props) {
  if (attendees.length === 0) return null;

  const connectedCount = attendees.filter((a) => connected.has(a.email)).length;

  return (
    <div className={styles.wrap}>
      <div className={styles.header}>
        <h3 className={styles.title}>
          Attendees ({attendees.length})
        </h3>
        <span className={styles.progress}>
          Connected: {connectedCount} / {attendees.length}
        </span>
        <button
          className="primary"
          onClick={() => onSearch(attendees)}
          disabled={searching}
        >
          {searching ? 'Searching…' : 'Find on Social Networks'}
        </button>
      </div>

      <ul className={styles.list}>
        {attendees.map((a) => (
          <li key={a.email} className={`${styles.item} ${connected.has(a.email) ? styles.done : ''}`}>
            <span className={styles.avatar}>{initials(a.displayName)}</span>
            <div className={styles.info}>
              <strong>{a.displayName}</strong>
              {a.organization && <span className={styles.org}>{a.organization}</span>}
              <span className={styles.email}>{a.email}</span>
            </div>
            {connected.has(a.email) && <span className={styles.tick}>✓</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}

function initials(name: string) {
  return name
    .split(' ')
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
}
