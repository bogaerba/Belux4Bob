import React from 'react';
import styles from './ConnectButton.module.css';

interface Props {
  profileUrl: string;
  isConnected: boolean;
  onConnect: () => void;
}

export function ConnectButton({ profileUrl, isConnected, onConnect }: Props) {
  const handleClick = () => {
    window.open(profileUrl, '_blank', 'noopener,noreferrer');
    // Mark as "visited" — user can then manually click Connect on LinkedIn
    onConnect();
  };

  if (isConnected) {
    return <span className={styles.done}>✓ Connection sent</span>;
  }

  return (
    <button className={`primary ${styles.btn}`} onClick={handleClick}>
      Open &amp; Connect ↗
    </button>
  );
}
