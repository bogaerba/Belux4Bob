import React, { useState } from 'react';
import { SettingsProvider } from './SettingsContext';
import { useAuth, useMeetings, useSocialSearch, useConnected } from './hooks';
import { AuthFlow } from './components/AuthFlow';
import { MeetingList } from './components/MeetingList';
import { AttendeeList } from './components/AttendeeList';
import { SocialMatchPanel } from './components/SocialMatchPanel';
import { SettingsPanel } from './components/SettingsPanel';
import { Meeting, Attendee } from './types';
import styles from './App.module.css';

type Tab = 'meetings' | 'settings';

function Inner() {
  const { auth, loading: authLoading, refresh, logout } = useAuth();
  // Consider authenticated when signed in via IBM SSO (primary) or legacy MS.
  const isAuthenticated = !!auth.ibm || !!auth.microsoft;
  const { meetings, loading: meetingsLoading, error: meetingsError, reload } = useMeetings(isAuthenticated);
  const { results, loading: searching, error: searchError, search } = useSocialSearch();
  const { connected, markConnected } = useConnected();

  const [selectedMeeting, setSelectedMeeting] = useState<Meeting | null>(null);
  const [attendees, setAttendees] = useState<Attendee[]>([]);
  const [tab, setTab] = useState<Tab>('meetings');

  // When a meeting is selected load its attendees from the already-fetched meeting
  const handleSelectMeeting = (m: Meeting) => {
    setSelectedMeeting(m);
    setAttendees(m.attendees);
  };

  // Re-check auth on redirect back from OAuth provider (ibm | linkedin | microsoft)
  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.has('auth')) {
      refresh();
      window.history.replaceState({}, '', '/');
    }
  }, [refresh]);

  return (
    <div className={styles.layout}>
      {/* ── Sidebar ────────────────────────────────────────────────────── */}
      <aside className={styles.sidebar}>
        <div className={styles.logo}>📅 Social Connector</div>

        <nav className={styles.nav}>
          <button
            className={tab === 'meetings' ? styles.navActive : ''}
            onClick={() => setTab('meetings')}
          >
            Meetings
          </button>
          <button
            className={tab === 'settings' ? styles.navActive : ''}
            onClick={() => setTab('settings')}
          >
            Settings
          </button>
        </nav>

        {tab === 'settings' && <SettingsPanel />}
      </aside>

      {/* ── Main ───────────────────────────────────────────────────────── */}
      <main className={styles.main}>
        {/* Auth section */}
        {(!isAuthenticated || !auth.linkedin) && (
          <section className={styles.section}>
            <AuthFlow auth={auth} loading={authLoading} onLogout={logout} onAuthRefresh={refresh} />
          </section>
        )}

        {/* Meeting list */}
        {isAuthenticated && tab === 'meetings' && (
          <>
            <section className={styles.section}>
              <div className={styles.sectionHeader}>
                <h2 className={styles.sectionTitle}>Upcoming Meetings</h2>
                <button onClick={reload}>↻ Refresh</button>
              </div>
              <MeetingList
                meetings={meetings}
                loading={meetingsLoading}
                error={meetingsError}
                selectedId={selectedMeeting?.id ?? null}
                onSelect={handleSelectMeeting}
              />
            </section>

            {/* Attendees + Social search */}
            {selectedMeeting && (
              <section className={styles.section}>
                <h2 className={styles.sectionTitle}>{selectedMeeting.subject}</h2>
                <AttendeeList
                  attendees={attendees}
                  connected={connected}
                  onSearch={search}
                  searching={searching}
                />
                {searchError && (
                  <p className={styles.error}>Search error: {searchError}</p>
                )}
                <SocialMatchPanel
                  results={results}
                  connected={connected}
                  onMarkConnected={markConnected}
                />
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}

export default function App() {
  return (
    <SettingsProvider>
      <Inner />
    </SettingsProvider>
  );
}
