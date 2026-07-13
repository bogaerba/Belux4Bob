import React from 'react';
import { AttendeeSearchResult, SocialProfile } from '../types';
import { ConnectButton } from './ConnectButton';
import styles from './SocialMatchPanel.module.css';

interface Props {
  results: AttendeeSearchResult[];
  connected: Set<string>;
  onMarkConnected: (email: string) => void;
}

const NETWORK_LABEL: Record<string, string> = {
  linkedin: 'LinkedIn',
  github: 'GitHub',
  twitter: 'X / Twitter',
};

const CONFIDENCE_CLASS: Record<string, string> = {
  HIGH: styles.confHigh,
  MEDIUM: styles.confMedium,
  LOW: styles.confLow,
};

export function SocialMatchPanel({ results, connected, onMarkConnected }: Props) {
  if (results.length === 0) return null;

  return (
    <div className={styles.wrap}>
      <h3 className={styles.title}>Social Matches</h3>
      {results.map(({ attendee, profiles }) => (
        <div key={attendee.email} className={styles.attendeeBlock}>
          <div className={styles.attendeeName}>
            <strong>{attendee.displayName}</strong>
            {attendee.organization && (
              <span className={styles.org}> · {attendee.organization}</span>
            )}
          </div>

          {profiles.length === 0 ? (
            <p className={styles.noMatch}>No profiles found.</p>
          ) : (
            <div className={styles.cards}>
              {profiles.map((p) => (
                <ProfileCard
                  key={p.profileUrl}
                  profile={p}
                  isConnected={connected.has(attendee.email)}
                  onConnect={() => onMarkConnected(attendee.email)}
                />
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function ProfileCard({
  profile,
  isConnected,
  onConnect,
}: {
  profile: SocialProfile;
  isConnected: boolean;
  onConnect: () => void;
}) {
  return (
    <div className={styles.card}>
      {profile.pictureUrl && (
        <img className={styles.avatar} src={profile.pictureUrl} alt="" />
      )}
      <div className={styles.cardBody}>
        <div className={styles.cardTop}>
          <strong>{profile.name}</strong>
          <span className={styles.networkBadge}>{NETWORK_LABEL[profile.network] ?? profile.network}</span>
          <span className={`${styles.confidence} ${CONFIDENCE_CLASS[profile.confidence] ?? ''}`}>
            {profile.confidence}
          </span>
        </div>
        {profile.headline && <p className={styles.headline}>{profile.headline}</p>}
        <ConnectButton
          profileUrl={profile.profileUrl}
          isConnected={isConnected}
          onConnect={onConnect}
        />
      </div>
    </div>
  );
}
