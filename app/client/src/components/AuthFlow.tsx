import React, { useRef, useState } from 'react';
import { AuthState } from '../types';
import styles from './AuthFlow.module.css';

interface Props {
  auth: AuthState;
  loading: boolean;
  onLogout: () => void;
  onAuthRefresh: () => void;
}

export function AuthFlow({ auth, loading, onLogout, onAuthRefresh }: Props) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [bypassError, setBypassError] = useState<string | null>(null);
  const [bypassLoading, setBypassLoading] = useState(false);

  if (loading) {
    return <p className={styles.muted}>Checking authentication…</p>;
  }

  const ibmOk = !!auth.ibm;
  const liOk = !!auth.linkedin;

  async function handleBypassFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setBypassError(null);
    setBypassLoading(true);

    try {
      const token = (await file.text()).trim();
      const res = await fetch('/api/auth/bypass-token', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      });
      const data = await res.json() as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setBypassError(data.error ?? 'Unknown error');
      } else {
        onAuthRefresh();
      }
    } catch (err) {
      setBypassError(String(err));
    } finally {
      setBypassLoading(false);
      // Reset so the same file can be re-selected after an error
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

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

              {/* Dev bypass — only shown when BYPASS_TOKEN_AUTH=true on the server */}
              {auth.bypassEnabled && (
                <div className={styles.bypass}>
                  <span className={styles.bypassLabel}>
                    Dev bypass — load token from file:
                  </span>
                  <label className={`${styles.btn} ${styles.bypassBtn}`}>
                    {bypassLoading ? 'Loading…' : 'Choose token file'}
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".txt,.jwt,*"
                      className={styles.hiddenInput}
                      disabled={bypassLoading}
                      onChange={handleBypassFile}
                    />
                  </label>
                  {bypassError && (
                    <span className={styles.bypassError}>{bypassError}</span>
                  )}
                </div>
              )}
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
