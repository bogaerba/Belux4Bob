# LinkedIn Event Connector — Plan

## Top-Level Overview

Build a greenfield web application (Node.js + Express backend, React frontend) that:

1. **Ingests IBM event participant data** from two sources:
   - An IBM event platform API (e.g., Cvent or IBM registration portal)
   - A manually uploaded file (CSV or Excel)

2. **Matches participants to LinkedIn profiles** using LinkedIn's People Search API (via OAuth 2.0) by querying participant name and company.

3. **Displays matched LinkedIn profiles** to the logged-in user so they can manually review and open profiles for connection.

> **LinkedIn constraint**: LinkedIn's public API does not support sending connection requests programmatically. The app will display matched profile URLs; connection actions are manual (user clicks through to LinkedIn in a new tab).

---

## Architecture Overview

```
[ React Frontend ]
    |-- Event Source Selection (API or File Upload)
    |-- Participant List View
    |-- LinkedIn Match View (profile cards + "Open on LinkedIn" links)
    |-- OAuth 2.0 Login (LinkedIn)

[ Express Backend ]
    |-- /api/auth          → LinkedIn OAuth 2.0 flow
    |-- /api/events        → IBM event platform API proxy
    |-- /api/upload        → File upload ingestion (CSV / Excel)
    |-- /api/linkedin      → LinkedIn People Search proxy
    |-- /api/participants  → Normalized participant store (in-memory or DB)
```

---

## Sub-Tasks

---

### Sub-Task 1 — Project Scaffolding

**Intent**
Set up the monorepo structure with a Node.js/Express backend and a React frontend. Establish the development toolchain (TypeScript, ESLint, environment variable handling, CORS, and concurrently for dev).

**Expected Outcomes**
- `server/` directory with a working Express app on port 3001
- `client/` directory with a working React app (Vite) on port 5173
- `.env.example` documenting all required environment variables
- `package.json` at root with `dev` script running both services concurrently
- CORS configured so the client can call the backend in development

**Todo List**
1. Create root `package.json` with workspaces pointing to `server/` and `client/`
2. Scaffold `server/` — Express + TypeScript (`ts-node-dev`), basic health check route `GET /api/health`
3. Scaffold `client/` — React + Vite + TypeScript, basic App shell
4. Create `.env.example` with placeholders: `LINKEDIN_CLIENT_ID`, `LINKEDIN_CLIENT_SECRET`, `LINKEDIN_REDIRECT_URI`, `IBM_EVENT_API_KEY`, `IBM_EVENT_API_URL`, `SESSION_SECRET`
5. Add `concurrently` dev script at root
6. Confirm both services start without errors

**Relevant Context**
- Greenfield — no existing code
- LinkedIn OAuth requires HTTPS in production; development can use `http://localhost`
- Environment variables must never be committed; add `.env` to `.gitignore`

**Status**: [ ] pending

---

### Sub-Task 2 — LinkedIn OAuth 2.0 Authentication

**Intent**
Implement the full LinkedIn OAuth 2.0 authorization-code flow so that the logged-in user can authenticate with LinkedIn. This grants the backend a user access token needed to call LinkedIn APIs on behalf of the user.

**Expected Outcomes**
- `GET /api/auth/linkedin` redirects the user to LinkedIn authorization
- `GET /api/auth/linkedin/callback` exchanges the code for an access token and stores it in the server-side session
- `GET /api/auth/me` returns the current session user (name, profile picture, LinkedIn ID)
- `POST /api/auth/logout` clears the session
- React frontend shows a "Sign in with LinkedIn" button and displays the logged-in user's name once authenticated

**Todo List**
1. Register a LinkedIn Developer App (manual step — documented in README): enable "Sign In with LinkedIn using OpenID Connect" product, set redirect URI
2. Implement OAuth redirect route using `passport-linkedin-oauth2` or a raw `axios`-based flow
3. Configure `express-session` (or `cookie-session`) for token storage; use `SESSION_SECRET` from env
4. Expose `GET /api/auth/me` returning `{ name, headline, pictureUrl, linkedinId }`
5. Add a React `AuthContext` that calls `/api/auth/me` on load and stores the user state
6. Add a `<LoginPage>` component with a "Sign in with LinkedIn" button
7. Protect all other frontend routes behind the auth state

**Relevant Context**
- LinkedIn OAuth 2.0 docs: https://learn.microsoft.com/en-us/linkedin/shared/authentication/authorization-code-flow
- Scopes needed: `openid`, `profile`, `email` (for identification); `w_member_social` is NOT needed since we are not posting or connecting
- The access token must be kept server-side only — never sent to the browser

**Status**: [ ] pending

---

### Sub-Task 3 — IBM Event Platform API Integration

**Intent**
Implement a backend service that connects to the IBM event registration platform API (e.g., Cvent) and retrieves the list of participants for a given event. This provides the first ingestion path.

**Expected Outcomes**
- `GET /api/events` returns a list of available events from the IBM platform
- `GET /api/events/:eventId/participants` returns a normalized list of participants: `{ id, firstName, lastName, email, company, jobTitle }`
- API key is read from `IBM_EVENT_API_KEY` / `IBM_EVENT_API_URL` env vars
- Errors (invalid key, event not found) return structured JSON error responses
- React frontend shows an "Import from IBM Event Platform" flow: select event → preview participants → confirm import

**Todo List**
1. Create `server/src/services/ibmEventService.ts` — wraps IBM API calls using `axios`
2. Create `server/src/routes/events.ts` — mounts the two routes listed above
3. Define a shared `Participant` TypeScript interface in `server/src/types/participant.ts`
4. Normalize API response to the `Participant` shape (handle variations in field names)
5. Store the imported participant list in an in-memory store (a simple `Map<eventId, Participant[]>`)
6. Build React component `<EventApiImport>` — dropdown of events, "Load Participants" button, participant count preview

**Relevant Context**
- The exact IBM event platform API (Cvent vs. IBM internal) must be confirmed and credentials provided before this sub-task starts
- If the exact API is unknown at build time, implement against Cvent's Attendee REST API as the default (documented at https://developers.cvent.com)
- The `Participant` interface is the canonical data model shared across all sub-tasks

**Status**: [ ] pending

---

### Sub-Task 4 — File Upload Ingestion (CSV / Excel)

**Intent**
Allow users to upload a CSV or Excel file exported from any IBM event platform as an alternative ingestion method. The backend will parse the file and normalize it into the same `Participant` shape.

**Expected Outcomes**
- `POST /api/upload` accepts a multipart file upload (CSV or `.xlsx`), parses it, and returns a normalized `Participant[]`
- Unsupported file types return a 400 error with a clear message
- React frontend shows a drag-and-drop file upload zone with column-mapping UI (user maps file columns to `firstName`, `lastName`, `email`, `company`, `jobTitle`)
- After mapping, participants are previewed and the user confirms import

**Todo List**
1. Add `multer` to the backend for multipart handling; store file in memory (no disk writes needed)
2. Add `csv-parse` for CSV parsing and `xlsx` (SheetJS) for Excel parsing
3. Create `server/src/services/fileIngestionService.ts` — detects file type, delegates to the appropriate parser, returns raw rows
4. Create `server/src/routes/upload.ts` — calls the service and returns rows to the frontend for column mapping
5. The column mapping and final normalization happen on the frontend; the mapped `Participant[]` is POSTed to `POST /api/participants` for storage
6. Build React components: `<FileUploadZone>`, `<ColumnMapper>`, `<ParticipantPreview>`
7. Add file size limit (5 MB) and accepted MIME type validation in `multer` config

**Relevant Context**
- Column mapping must be client-side because only the user knows which columns hold which data
- The `Participant` interface (from Sub-Task 3) is the target shape
- SheetJS community edition is free and sufficient

**Status**: [ ] pending

---

### Sub-Task 5 — LinkedIn People Search & Profile Matching

**Intent**
For each imported participant, use the LinkedIn API to search for a matching LinkedIn profile. Display the results as profile cards with a direct link to the participant's LinkedIn page.

**Expected Outcomes**
- `POST /api/linkedin/search` accepts `{ firstName, lastName, company }` and returns a list of candidate LinkedIn profiles: `{ linkedinId, name, headline, profileUrl, pictureUrl }`
- The backend uses the authenticated user's LinkedIn access token (from session) to call the LinkedIn People Search endpoint
- React frontend shows a `<ParticipantCard>` for each participant with a "Find on LinkedIn" action and a list of matched profile candidates
- Each matched profile has an "Open Profile" button that opens `profileUrl` in a new tab (manual connection by user)
- Match confidence is shown (exact name + company match vs. name-only match)

**Todo List**
1. Create `server/src/services/linkedinService.ts` — wraps LinkedIn API calls with the session access token
2. Use LinkedIn's `GET /v2/people` or `GET /v2/search` endpoint (confirm available scopes; `r_liteprofile` for basic profile data)
3. Create `server/src/routes/linkedin.ts` — exposes `POST /api/linkedin/search`
4. Implement a simple confidence scorer: full name + company match = HIGH, name only = MEDIUM
5. Build React `<LinkedInMatchPanel>` — shows candidate cards per participant with name, headline, picture, and "Open Profile" button
6. Add rate-limit awareness: LinkedIn APIs have strict rate limits; add a simple request queue with delay between searches
7. Handle token expiry gracefully — redirect user to re-authenticate if the token is invalid

**Relevant Context**
- LinkedIn's People Search API availability depends on the approved products on the Developer App — verify during Sub-Task 2 setup
- If People Search is not available under the standard tier, fall back to a Google/Bing Custom Search approach: `site:linkedin.com/in "FirstName LastName" "Company"`
- Rate limits: LinkedIn typically allows ~100 requests/day for basic tier apps

**Status**: [ ] pending

---

### Sub-Task 6 — Participant Dashboard & Export

**Intent**
Provide a unified dashboard where the user can see all imported participants, their LinkedIn match status, and export the enriched list as a CSV with LinkedIn profile URLs included.

**Expected Outcomes**
- A main `<Dashboard>` page shows a table of all participants with columns: Name, Company, Job Title, Email, LinkedIn Match (status badge), LinkedIn URL
- User can trigger "Find LinkedIn" for individual participants or bulk "Find All"
- `GET /api/participants/export` streams a CSV with all participant data including matched LinkedIn URLs
- Filter and sort by match status (Matched / Not Found / Pending)

**Todo List**
1. Create `server/src/routes/participants.ts` — `GET /api/participants` (list) and `GET /api/participants/export` (CSV download)
2. Implement CSV export using `csv-stringify` or a simple string builder
3. Build `<Dashboard>` React component with a data table (use `@tanstack/react-table` for sorting/filtering)
4. Add status badges: `Matched` (green), `Not Found` (red), `Pending` (grey)
5. Add "Find All LinkedIn" bulk action with a progress indicator (calls `/api/linkedin/search` sequentially with delay)
6. Add "Export CSV" button that triggers the download

**Relevant Context**
- The in-memory participant store from Sub-Tasks 3 and 4 is the data source
- Export should include both original participant data and enriched LinkedIn data
- This is the final user-facing feature; all prior sub-tasks must be complete first

**Status**: [ ] pending

---

## Non-Goals

- Automatically sending LinkedIn connection requests (not supported by LinkedIn API)
- User account management or multi-user support (single authenticated LinkedIn user per session)
- Persistent database storage (in-memory store is sufficient for v1)
- Mobile-responsive design (desktop-first for v1)

---

## Prerequisites & Manual Steps Required Before Development

1. **LinkedIn Developer App registration** — Create an app at https://www.linkedin.com/developers/, enable "Sign In with LinkedIn using OpenID Connect", add `http://localhost:3001/api/auth/linkedin/callback` as a redirect URI. Copy `Client ID` and `Client Secret` to `.env`.
2. **IBM Event Platform credentials** — Obtain the API key and base URL for the IBM event registration platform (Cvent or IBM internal portal). Copy to `.env`.
3. **Node.js 18+** must be installed on the development machine.
