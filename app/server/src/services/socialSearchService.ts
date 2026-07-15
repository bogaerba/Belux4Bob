import axios from 'axios';
import { AttendeeQuery } from '../routes/social';
import { scoreConfidence, Confidence } from '../utils/confidenceScore';
import { cache } from './cacheService';

export interface SocialProfile {
  network: 'linkedin' | 'github' | 'twitter';
  name: string;
  headline: string;
  profileUrl: string;
  pictureUrl: string;
  confidence: Confidence;
}

export interface AttendeeSearchResult {
  attendee: AttendeeQuery;
  profiles: SocialProfile[];
}

const SEARCH_DELAY_MS = 500;

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

export async function searchSocial(
  attendees: AttendeeQuery[],
): Promise<AttendeeSearchResult[]> {
  const results: AttendeeSearchResult[] = [];

  for (let i = 0; i < attendees.length; i++) {
    if (i > 0) await sleep(SEARCH_DELAY_MS);
    const attendee = attendees[i];
    const cacheKey = `${attendee.displayName}|${attendee.organization ?? ''}`;
    const cached = cache.get<SocialProfile[]>(cacheKey);
    if (cached) {
      results.push({ attendee, profiles: cached });
      continue;
    }

    const profiles: SocialProfile[] = [];

    // ── LinkedIn public search via Google CSE ─────────────────────────────
    // The "Sign In with LinkedIn using OpenID Connect" product only exposes
    // the /v2/userinfo endpoint for the authenticated user — it does NOT
    // grant access to people search APIs (/v2/people, /v2/search).
    // We use Google CSE (site:linkedin.com/in) as the search layer instead.
    try {
      const cseProfiles = await googleCseFallback(attendee);
      profiles.push(...cseProfiles);
    } catch (err) {
      console.warn('[social] Google CSE failed for', attendee.displayName, err);
    }

    // ── GitHub (no auth required) ─────────────────────────────────────────
    try {
      const ghProfiles = await searchGitHub(attendee);
      profiles.push(...ghProfiles);
    } catch {
      // GitHub search is best-effort
    }

    cache.set(cacheKey, profiles);
    results.push({ attendee, profiles });
  }

  return results;
}

// ── Google Custom Search Engine (primary LinkedIn search layer) ───────────────
async function googleCseFallback(attendee: AttendeeQuery): Promise<SocialProfile[]> {
  const cx = process.env.GOOGLE_CSE_ID;
  const key = process.env.GOOGLE_CSE_API_KEY;
  if (!cx || !key) return [];

  const query = `"${attendee.displayName}" ${attendee.organization ?? ''} site:linkedin.com/in`;

  const res = await axios.get('https://www.googleapis.com/customsearch/v1', {
    params: { q: query, cx, key, num: 5 },
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const items: any[] = res.data?.items ?? [];
  return items.map((item) => {
    const confidence = scoreConfidence(item.title, attendee.displayName, attendee.organization);
    return {
      network: 'linkedin' as const,
      name: item.title?.split(' - ')[0] ?? attendee.displayName,
      headline: item.snippet ?? '',
      profileUrl: item.link,
      pictureUrl: item.pagemap?.cse_image?.[0]?.src ?? '',
      confidence,
    };
  });
}

// ── GitHub search ─────────────────────────────────────────────────────────────
async function searchGitHub(attendee: AttendeeQuery): Promise<SocialProfile[]> {
  const q = `${attendee.displayName} in:name`;
  const res = await axios.get('https://api.github.com/search/users', {
    params: { q, per_page: 3 },
    headers: { Accept: 'application/vnd.github.v3+json' },
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const items: any[] = res.data?.items ?? [];
  return items.map((user) => {
    const confidence = scoreConfidence(user.login, attendee.displayName, attendee.organization);
    return {
      network: 'github' as const,
      name: user.login,
      headline: '',
      profileUrl: user.html_url,
      pictureUrl: user.avatar_url,
      confidence,
    };
  });
}
