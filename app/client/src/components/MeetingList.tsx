import React from 'react';
import { Meeting } from '../types';
import styles from './MeetingList.module.css';

interface Props {
  meetings: Meeting[];
  loading: boolean;
  error: string | null;
  selectedId: string | null;
  onSelect: (meeting: Meeting) => void;
}

export function MeetingList({ meetings, loading, error, selectedId, onSelect }: Props) {
  if (loading) return <p className={styles.muted}>Loading meetings…</p>;
  if (error) return <p className={styles.error}>Error: {error}</p>;
  if (meetings.length === 0) return <p className={styles.muted}>No upcoming meetings found.</p>;

  return (
    <ul className={styles.list}>
      {meetings.map((m) => (
        <li
          key={m.id}
          className={`${styles.item} ${m.id === selectedId ? styles.selected : ''}`}
          onClick={() => onSelect(m)}
        >
          <strong className={styles.subject}>{m.subject}</strong>
          <span className={styles.time}>
            {formatDateTime(m.start)} — {formatTime(m.end)}
          </span>
          <span className={styles.count}>
            {m.attendees.length} attendee{m.attendees.length !== 1 ? 's' : ''}
          </span>
        </li>
      ))}
    </ul>
  );
}

function formatDateTime(iso: string) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString(undefined, {
    month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

function formatTime(iso: string) {
  if (!iso) return '—';
  return new Date(iso).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}
