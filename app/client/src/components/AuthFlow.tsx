import React from 'react';
import { AuthState } from '../types';
import styles from './AuthFlow.module.css';

interface Props {
  auth: AuthState;
  loading: boolean;
  onLogout: () => void;
}

export function AuthFlow({ auth, loading, onLogout }: Props) {
  if (loading) {
    return <p className={styles.muted}>Checking authentication…</p>;
  }

  const ibmOk = !!auth.ibm;
  const liOk = !!auth.linkedin;

  return (
    <div className={styles.wrap}>
      <h2 className={styles.title}>Sign In</h2>

      {/* Step 1 — IBM w3 SSO */}
      <div className={`${styles.step} ${ibmOk ? styles.done : ''}`}>
        <span className={styles.stepNum}>1</span>
        <div className={styles.stepBody}>
          <strong>IBM w3 Single Sign-On</strong>
          {ibmOk ? (
            <span className={styles.ok}>
              ✓ Signed in as {auth.ibm!.displayName} ({auth.ibm!.email})
            </span>
          ) : (
            <>
              <span className={styles.hint}>
                Sign in with your IBM intranet credentials via IBM w3 SSO.
              </span>
              <a className={`${styles.btn} ${styles.ibm}`} href="/api/auth/ibm">
                Sign in with IBM w3 SSO
              </a>
            </>
          )}
        </div>
      </div>

      {/* Step 2 — LinkedIn */}
      <div
        className={`${styles.step} ${liOk ? styles.done : ''} ${!ibmOk ? styles.disabled : ''}`}
      >
        <span className={styles.stepNum}>2</span>
        <div className={styles.stepBody}>
          <strong>LinkedIn</strong>
          {liOk ? (
            <span className={styles.ok}>✓ Signed in as {auth.linkedin!.name}</span>
          ) : (
            <a
              className={`${styles.btn} ${styles.li}`}
              href={ibmOk ? '/api/auth/linkedin' : '#'}
              aria-disabled={!ibmOk}
              tabIndex={ibmOk ? 0 : -1}
            >
              Sign in with LinkedIn
            </a>
          )}
        </div>
      </div>

      {ibmOk && (
        <button className={styles.logout} onClick={onLogout}>
          Sign out
        </button>
      )}
    </div>
  );
}
