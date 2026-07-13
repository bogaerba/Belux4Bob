import { useState, useEffect, useCallback } from 'react';
import { AuthState, Meeting, Attendee, AttendeeSearchResult } from './types';

const API = '';

// ── Auth ─────────────────────────────────────────────────────────────────────

export function useAuth() {
  const [auth, setAuth] = useState<AuthState>({ ibm: null, microsoft: null, linkedin: null });
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch(`${API}/api/auth/me`, { credentials: 'include' });
      const data = await res.json();
      setAuth(data);
    } catch {
      setAuth({ ibm: null, microsoft: null, linkedin: null });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const logout = async () => {
    await fetch(`${API}/api/auth/logout`, { method: 'POST', credentials: 'include' });
    setAuth({ ibm: null, microsoft: null, linkedin: null });
  };

  return { auth, loading, refresh, logout };
}

// ── Meetings ──────────────────────────────────────────────────────────────────

export function useMeetings(authenticated: boolean) {
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!authenticated) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API}/api/meetings`, { credentials: 'include' });
      if (!res.ok) throw new Error(await res.text());
      setMeetings(await res.json());
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }, [authenticated]);

  useEffect(() => {
    load();
  }, [load]);

  return { meetings, loading, error, reload: load };
}

// ── Attendee social search ────────────────────────────────────────────────────

export function useSocialSearch() {
  const [results, setResults] = useState<AttendeeSearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const search = useCallback(async (attendees: Attendee[]) => {
    setLoading(true);
    setError(null);
    setResults([]);
    try {
      const res = await fetch(`${API}/api/social/search`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ attendees }),
      });
      if (!res.ok) throw new Error(await res.text());
      setResults(await res.json());
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  return { results, loading, error, search };
}

// ── Connected state ───────────────────────────────────────────────────────────

export function useConnected() {
  const [connected, setConnected] = useState<Set<string>>(new Set());

  const markConnected = useCallback((email: string) => {
    setConnected((prev) => new Set(prev).add(email));
  }, []);

  return { connected, markConnected };
}
