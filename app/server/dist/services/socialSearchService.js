"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.searchSocial = searchSocial;
const axios_1 = __importDefault(require("axios"));
const confidenceScore_1 = require("../utils/confidenceScore");
const cacheService_1 = require("./cacheService");
const SEARCH_DELAY_MS = 500;
function sleep(ms) {
    return new Promise((r) => setTimeout(r, ms));
}
async function searchSocial(attendees, linkedinToken) {
    const results = [];
    for (let i = 0; i < attendees.length; i++) {
        if (i > 0)
            await sleep(SEARCH_DELAY_MS);
        const attendee = attendees[i];
        const cacheKey = `${attendee.displayName}|${attendee.organization ?? ''}`;
        const cached = cacheService_1.cache.get(cacheKey);
        if (cached) {
            results.push({ attendee, profiles: cached });
            continue;
        }
        const profiles = [];
        // ── LinkedIn ──────────────────────────────────────────────────────────
        if (linkedinToken) {
            try {
                const liProfiles = await searchLinkedIn(attendee, linkedinToken);
                profiles.push(...liProfiles);
            }
            catch (err) {
                console.warn('[social] LinkedIn search failed, falling back to CSE', err);
                const fallback = await googleCseFallback(attendee);
                profiles.push(...fallback);
            }
        }
        else {
            // No LinkedIn token — use Google CSE fallback
            const fallback = await googleCseFallback(attendee);
            profiles.push(...fallback);
        }
        // ── GitHub (no auth required) ─────────────────────────────────────────
        try {
            const ghProfiles = await searchGitHub(attendee);
            profiles.push(...ghProfiles);
        }
        catch {
            // GitHub search is best-effort
        }
        cacheService_1.cache.set(cacheKey, profiles);
        results.push({ attendee, profiles });
    }
    return results;
}
// ── LinkedIn People Search ────────────────────────────────────────────────────
async function searchLinkedIn(attendee, token) {
    const keywords = [attendee.displayName, attendee.organization]
        .filter(Boolean)
        .join(' ');
    const res = await axios_1.default.get('https://api.linkedin.com/v2/people', {
        params: { q: 'search', keywords, count: 5 },
        headers: { Authorization: `Bearer ${token}` },
    });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const elements = res.data?.elements ?? [];
    return elements.map((el) => {
        const name = `${el.localizedFirstName ?? ''} ${el.localizedLastName ?? ''}`.trim();
        const confidence = (0, confidenceScore_1.scoreConfidence)(name, attendee.displayName, attendee.organization);
        return {
            network: 'linkedin',
            name,
            headline: el.localizedHeadline ?? '',
            profileUrl: `https://www.linkedin.com/in/${el.vanityName ?? el.id}`,
            pictureUrl: el.profilePicture?.displayImage ?? '',
            confidence,
        };
    });
}
// ── Google Custom Search Engine fallback ─────────────────────────────────────
async function googleCseFallback(attendee) {
    const cx = process.env.GOOGLE_CSE_ID;
    const key = process.env.GOOGLE_CSE_API_KEY;
    if (!cx || !key)
        return [];
    const query = `"${attendee.displayName}" ${attendee.organization ?? ''} site:linkedin.com/in`;
    const res = await axios_1.default.get('https://www.googleapis.com/customsearch/v1', {
        params: { q: query, cx, key, num: 5 },
    });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const items = res.data?.items ?? [];
    return items.map((item) => {
        const confidence = (0, confidenceScore_1.scoreConfidence)(item.title, attendee.displayName, attendee.organization);
        return {
            network: 'linkedin',
            name: item.title?.split(' - ')[0] ?? attendee.displayName,
            headline: item.snippet ?? '',
            profileUrl: item.link,
            pictureUrl: item.pagemap?.cse_image?.[0]?.src ?? '',
            confidence,
        };
    });
}
// ── GitHub search ─────────────────────────────────────────────────────────────
async function searchGitHub(attendee) {
    const q = `${attendee.displayName} in:name`;
    const res = await axios_1.default.get('https://api.github.com/search/users', {
        params: { q, per_page: 3 },
        headers: { Accept: 'application/vnd.github.v3+json' },
    });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const items = res.data?.items ?? [];
    return items.map((user) => {
        const confidence = (0, confidenceScore_1.scoreConfidence)(user.login, attendee.displayName, attendee.organization);
        return {
            network: 'github',
            name: user.login,
            headline: '',
            profileUrl: user.html_url,
            pictureUrl: user.avatar_url,
            confidence,
        };
    });
}
