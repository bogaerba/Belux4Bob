# Outlook Meeting → Social Connector — Plan

## Top-Level Overview

Build a tool that:

1. **Reads contacts from Outlook calendar meetings** — via Microsoft Graph API (web app) or a browser extension that scrapes the Outlook Web App page.
2. **Searches those contacts on social networks** — primarily LinkedIn, optionally others (Twitter/X, GitHub) — using name + company as the search key.
3. **Presents matched profiles** to the user with a one-click "Connect" or "Open Profile" action.

### Delivery options (choose one or both)

| Option | How it works | Best for |
|---|---|---|
| **Web App** | Node.js backend + React frontend; user signs in with Microsoft (MSAL) and LinkedIn OAuth; Graph API pulls meeting attendees server-side | Richer UX, persistent history, multi-session |
| **Browser Extension** | Manifest V3 Chrome/Edge extension; reads attendee list from the active Outlook Web (OWA) meeting page; calls LinkedIn search in a sidebar panel | Zero backend, works without an Azure app registration, instant install |

> **LinkedIn API constraint**: LinkedIn's public API does not support sending connection requests programmatically. The tool surfaces matched profile URLs; the user opens a profile and connects manually (or the extension opens the LinkedIn profile page where the Connect button is available natively).

---

## Architecture Overview

### Option A — Web App

```
[ React Frontend ]
    |-- Microsoft Sign-In (MSAL)
    |-- LinkedIn Sign-In (OAuth 2.0)
    |-- Calendar View → Meeting picker → Attendee list
    |-- Social Match Panel (profile cards + "Open Profile" links)

[ Express Backend ]
    |-- /api/auth/microsoft    → MSAL authorization-code flow
    |-- /api/auth/linkedin     → LinkedIn OAuth 2.0 flow
    |-- /api/meetings          → Graph API proxy → list upcoming meetings
    |-- /api/meetings/:id/attendees → Graph API → attendee list
    |-- /api/social/search     → LinkedIn People Search proxy (session token)
```

### Option B — Browser Extension (Manifest V3)

```
[ Content Script ]
    |-- Runs on https://outlook.live.com/* and https://outlook.office.com/*
    |-- Parses the meeting detail page DOM for attendee names and email addresses

[ Background Service Worker ]
    |-- Receives attendee list from content script
    |-- Calls LinkedIn search (via user-authenticated LinkedIn session cookie — see constraints)
    |-- Caches results in chrome.storage.local

[ Sidebar / Popup Panel ]
    |-- Displays matched profile cards per attendee
    |-- "Open on LinkedIn" button → chrome.tabs.create
    |-- Settings page: toggle networks, clear cache
```

---

## Data Flow

```
Outlook Meeting
    → extract attendees { displayName, email, organization }
    → for each attendee: search LinkedIn (name + company)
    → display candidate profiles
    → user clicks "Open Profile" / "Connect"
    → LinkedIn profile opens in new tab (manual connect)
```

---

## Sub-Tasks

---

### Sub-Task 1 — Project Scaffolding

**Intent**
Establish the project structure. Decide at scaffold time whether to build the web app, the extension, or both in a monorepo.

**Expected Outcomes**
- Monorepo root with two workspaces: `app/` (web app) and `extension/` (browser extension)
- `app/server/` — Express + TypeScript, health check route
- `app/client/` — React + Vite + TypeScript, basic shell
- `extension/` — Manifest V3 skeleton (manifest.json, background.ts, content.ts, popup.html)
- `.env.example` documenting all required variables
- Root `dev` script starts both app services concurrently

**Todo List**
1. Create root `package.json` with `workspaces: ["app/server", "app/client", "extension"]`
2. Scaffold `app/server/` — Express + TypeScript + `ts-node-dev`; `GET /api/health`
3. Scaffold `app/client/` — React + Vite + TypeScript
4. Scaffold `extension/` — `manifest.json` (MV3), empty background service worker, empty content script, popup HTML
5. Create `.env.example` with placeholders: `AZURE_CLIENT_ID`, `AZURE_CLIENT_SECRET`, `AZURE_TENANT_ID`, `LINKEDIN_CLIENT_ID`, `LINKEDIN_CLIENT_SECRET`, `SESSION_SECRET`
6. Add `concurrently` dev script at root for the web app
7. Confirm both app services start; confirm extension loads in Chrome developer mode

**Status**: [ ] pending

---

### Sub-Task 2 — Microsoft Identity & Graph API Integration (Web App)

**Intent**
Authenticate the user with their Microsoft / Outlook account using MSAL and call the Microsoft Graph API to retrieve their upcoming calendar meetings and meeting attendees.

**Expected Outcomes**
- `GET /api/auth/microsoft` initiates MSAL auth-code flow
- `GET /api/auth/microsoft/callback` exchanges code for MS access token; stores in session
- `GET /api/meetings` returns upcoming meetings: `{ id, subject, start, end, attendees[] }`
- `GET /api/meetings/:id/attendees` returns `{ displayName, email, organization }`
- React shows a meeting list; user selects a meeting to load its attendees

**Todo List**
1. Register an Azure AD app (manual — documented in README): enable `Calendars.Read` and `User.ReadBasic.All` scopes; add redirect URI
2. Implement MSAL auth-code flow in `app/server/src/routes/auth.microsoft.ts` using `@azure/msal-node`
3. Create `app/server/src/services/graphService.ts` — wraps `GET /v1.0/me/events` and `GET /v1.0/me/events/{id}` using `@microsoft/microsoft-graph-client`
4. Normalize attendees to `{ displayName, email, organization }` (organization may be empty for external attendees)
5. Build React components: `<MicrosoftLoginButton>`, `<MeetingList>`, `<AttendeeList>`
6. Protect all non-auth routes behind a middleware that checks session for the MS token

**Relevant Context**
- Graph API docs: https://learn.microsoft.com/en-us/graph/api/user-list-events
- `organization` is available on the attendee object only if the attendee is in the same tenant; for external attendees derive it from the email domain
- Scopes needed: `Calendars.Read`, `User.ReadBasic.All` (delegated)

**Status**: [ ] pending

---

### Sub-Task 3 — Outlook DOM Scraper (Browser Extension)

**Intent**
In the browser extension, use a content script to extract attendee information from the currently open Outlook Web meeting page without requiring any API credentials.

**Expected Outcomes**
- Content script activates on `https://outlook.office.com/calendar/item/*` and `https://outlook.live.com/calendar/*/event/*`
- Extracts `{ displayName, email }` from the attendee section of the meeting detail DOM
- Sends the list to the background service worker via `chrome.runtime.sendMessage`
- Falls back gracefully if no meeting page is open (shows "Open a meeting in Outlook to get started")

**Todo List**
1. Identify the stable CSS selectors / ARIA roles for the attendee list in OWA (inspect at implementation time — document the selectors found)
2. Implement `extension/src/content.ts` — MutationObserver waits for attendee DOM nodes; extracts name and email; posts to background
3. Add `"matches"` entries in `manifest.json` for both Outlook Web URLs
4. Background service worker stores the attendee list in `chrome.storage.session`
5. Popup reads the attendee list from storage and renders it
6. Add a "Refresh" button in the popup in case the DOM was not ready when the page loaded

**Relevant Context**
- OWA is a React SPA; the attendee list may render asynchronously — use MutationObserver, not a one-shot DOMContentLoaded scan
- Email addresses may be hidden behind a hover card; use the `title` attribute or `data-*` attributes as fallback
- Organization can often be inferred from the email domain (strip subdomain, title-case the domain name)

**Status**: [ ] pending

---

### Sub-Task 4 — LinkedIn OAuth 2.0 Authentication (Web App)

**Intent**
Allow the user to authenticate with LinkedIn so the backend can call the LinkedIn People Search API on their behalf.

**Expected Outcomes**
- `GET /api/auth/linkedin` redirects to LinkedIn authorization
- `GET /api/auth/linkedin/callback` exchanges code for access token; stores in session
- `GET /api/auth/me` returns `{ name, headline, pictureUrl }` for both MS and LinkedIn sessions
- React shows a two-step login: "Sign in with Microsoft" → "Sign in with LinkedIn"
- Logout clears both tokens

**Todo List**
1. Register a LinkedIn Developer App (manual — documented in README): enable "Sign In with LinkedIn using OpenID Connect"; set redirect URI
2. Implement auth-code flow in `app/server/src/routes/auth.linkedin.ts` using raw `axios` calls
3. Store LinkedIn access token in `express-session` alongside the MS token
4. Expose `GET /api/auth/me` combining both session states
5. Build React `<AuthFlow>` component showing step-by-step login progress
6. Handle token expiry: if LinkedIn token is expired, prompt re-auth without losing the MS session

**Relevant Context**
- Scopes needed: `openid`, `profile`, `email` — no `w_member_social` needed
- LinkedIn OAuth docs: https://learn.microsoft.com/en-us/linkedin/shared/authentication/authorization-code-flow
- The access token must stay server-side only

**Status**: [ ] pending

---

### Sub-Task 5 — Social Network Search & Profile Matching

**Intent**
For each attendee, search LinkedIn (and optionally other networks) for a matching profile. Display results as profile cards.

**Expected Outcomes**
- `POST /api/social/search` accepts `{ displayName, email, organization }` and returns candidate profiles: `{ network, name, headline, profileUrl, pictureUrl, confidence }`
- LinkedIn search uses the authenticated user's access token
- Fallback: if LinkedIn People Search is unavailable (tier restriction), use a server-side Google Custom Search with `site:linkedin.com/in "Name" "Company"` query
- Browser extension variant: opens `https://www.linkedin.com/search/results/people/?keywords=Name+Company` in a sidebar (no API key needed)
- Match confidence scoring: `HIGH` = full name + organization match; `MEDIUM` = name only; `LOW` = partial name

**Todo List**
1. Create `app/server/src/services/socialSearchService.ts` — primary LinkedIn API path + Google CSE fallback
2. Create `app/server/src/routes/social.ts` — exposes `POST /api/social/search`; accepts a batch of attendees
3. Implement confidence scorer in `app/server/src/utils/confidenceScore.ts`
4. Add request queue with 500 ms delay between LinkedIn searches to respect rate limits
5. For the **extension**: implement `extension/src/background.ts` — constructs a LinkedIn search URL per attendee, fetches the page, parses result cards (or opens a managed tab)
6. Build React `<SocialMatchPanel>` — per-attendee profile cards with network badge, name, headline, picture, and "Open Profile" button
7. Add "Open Profile" button that opens `profileUrl` in a new tab — this is where the user can hit Connect on LinkedIn

**Relevant Context**
- LinkedIn People Search endpoint: `GET /v2/people?q=search&keywords=...` — availability depends on app tier
- Google Custom Search API: free tier allows 100 queries/day; `cx` (search engine ID) and `key` must be in `.env`
- Extension approach avoids all API key requirements but cannot automate — it opens a LinkedIn search page the user navigates manually

**Status**: [ ] pending

---

### Sub-Task 6 — Connection Prompt UI

**Intent**
After profiles are matched, guide the user to send connection requests. Since LinkedIn's API does not allow programmatic connections, the UX must make manual connection as frictionless as possible.

**Expected Outcomes**
- Each matched profile card has an "Open & Connect" button
- Clicking it opens the LinkedIn profile page in a new tab at the right scroll position (the Connect button is in the header)
- (Extension only) Optionally inject a floating "Connect" shortcut onto the opened LinkedIn profile page via a secondary content script
- A "Done" checkmark allows the user to mark an attendee as "Connection sent" (stored in `chrome.storage.local` or backend session)
- Summary view: "X of Y attendees connected"

**Todo List**
1. Add `connected: boolean` to the attendee data model; persist in-memory (web app) or `chrome.storage.local` (extension)
2. Build `<ConnectButton>` React component — opens `profileUrl` in new tab; on return marks attendee as connected
3. (Extension) Create `extension/src/linkedin-inject.ts` — content script on `linkedin.com/in/*` pages that highlights the Connect button with a brief pulse animation (non-intrusive)
4. Add a progress summary bar: "Connected: 3 / 8 attendees"
5. (Web app) `PATCH /api/attendees/:id` — toggles `connected` flag in session store
6. Add keyboard shortcut in extension popup: `Enter` opens next unconnected profile

**Relevant Context**
- The inject script must be conservative — a simple CSS outline or badge, no DOM manipulation that could break the LinkedIn page
- "Connected" state is best-effort only (the user might not actually click Connect on LinkedIn); it's a local reminder, not verified

**Status**: [ ] pending

---

### Sub-Task 7 — Settings, History & Polish

**Intent**
Add quality-of-life features: network toggles, search history, cache management, and packaging.

**Expected Outcomes**
- Settings panel: toggle LinkedIn / GitHub / Twitter search per attendee
- Search results are cached per attendee (keyed by `displayName + organization`) to avoid redundant API calls
- "Clear cache" button
- Web app: `GET /api/meetings` shows past meetings with previously matched attendees
- Extension: packaged as a `.zip` ready for Chrome Web Store submission
- Web app: production `Dockerfile` + `docker-compose.yml`

**Todo List**
1. Implement cache layer in `app/server/src/services/cacheService.ts` (in-memory `Map` with TTL)
2. Add settings state to React context; persist to `localStorage` (web app) or `chrome.storage.sync` (extension)
3. Add GitHub search: `https://api.github.com/search/users?q=fullname+in:name` (no auth required for basic search)
4. Add Twitter/X search URL fallback: `https://twitter.com/search?q=name+company`
5. Build `<SettingsPanel>` component
6. Create `Dockerfile` and `docker-compose.yml` for the web app
7. Create `extension/scripts/build.ts` — bundles extension with `esbuild`, zips into `dist/extension.zip`

**Status**: [ ] pending

---

## Non-Goals

- Automatically sending LinkedIn connection requests (not supported by LinkedIn API)
- Multi-user / team collaboration (single authenticated user per session)
- Persistent database (in-memory / `chrome.storage` is sufficient for v1)
- Mobile responsive design (desktop-first)
- Reading meeting body / attachments (attendee list only)

---

## Prerequisites & Manual Steps Required Before Development

1. **Azure AD App registration** (web app) — https://portal.azure.com → App registrations → New. Enable delegated scopes `Calendars.Read`, `User.ReadBasic.All`. Add redirect URI `http://localhost:3001/api/auth/microsoft/callback`. Copy `Client ID`, `Client Secret`, `Tenant ID` to `.env`.
2. **LinkedIn Developer App** (web app) — https://www.linkedin.com/developers/ → Create app. Enable "Sign In with LinkedIn using OpenID Connect". Add redirect URI `http://localhost:3001/api/auth/linkedin/callback`. Copy `Client ID` and `Client Secret` to `.env`.
3. **Google Custom Search** (optional fallback) — https://programmablesearchengine.google.com/. Create an engine scoped to `linkedin.com`. Copy `cx` and API key to `.env`.
4. **Node.js 18+** and **Chrome/Edge** must be installed on the development machine.
5. **Extension developer mode** — Chrome → `chrome://extensions` → enable Developer Mode → Load Unpacked → point to `extension/dist/`.

---

## Decision Checkpoint

Before starting Sub-Task 1, decide the delivery target:

- **Web App only** — requires Azure AD + LinkedIn app registrations; richer UX
- **Extension only** — no backend, no API keys, works immediately; limited to OWA in-browser
- **Both** — recommended if time allows; shared social search logic can live in a small shared package

The sub-tasks above are written to support all three options. Extension-specific steps are marked **(Extension)** and web-app-specific steps are marked **(Web App)**.
