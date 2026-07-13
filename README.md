# Outlook Social Connector

A tool that reads attendees from Outlook Web calendar meetings and helps you find and connect with them on LinkedIn, GitHub, and more.

---

## Features

- **Web App** — Sign in with Microsoft + LinkedIn; browse upcoming meetings; find attendee profiles on social networks with one click.
- **Browser Extension** — Manifest V3 Chrome/Edge extension; scrapes attendees directly from Outlook Web (OWA) without any API credentials; opens LinkedIn search for each attendee.

---

## Prerequisites

| Tool | Version |
|---|---|
| Node.js | 18 + |
| npm | 9 + |
| Chrome / Edge | Latest (for extension) |

---

## Quick Start

```bash
# 1. Clone and install
npm install

# 2. Copy env template and fill in your credentials
cp .env.example .env

# 3. Start both web app services (server + client)
npm run dev
```

- Frontend: http://localhost:5173  
- API: http://localhost:3001/api/health

---

## Required Manual Setup

### 1 — IBM w3 SSO App Registration (Primary Authentication)

IBM employees authenticate via the IBM intranet SSO provisioner, which exposes a standard OIDC endpoint.

1. Go to **https://w3.ibm.com/security/sso-provisioner** and register your application
2. Set the **Redirect URI** to: `http://localhost:3001/api/auth/ibm/callback`
3. Copy the issued **Client ID** and **Client Secret** to `.env` as `IBM_SSO_CLIENT_ID` and `IBM_SSO_CLIENT_SECRET`
4. *(Optional)* To receive a Microsoft Graph-compatible access token in the same flow, add Azure-scoped permissions (e.g. `https://graph.microsoft.com/Calendars.Read`) to `IBM_SSO_EXTRA_SCOPES` in `.env` — this requires the IBM SSO tenant to be federated with your Azure AD tenant.

> **Note:** The OIDC discovery URL defaults to `https://w3.ibm.com/security/sso-provisioner`. Override with `IBM_SSO_ISSUER_URL` if your organization uses a different tenant.

### 2 — Azure AD App Registration (Only if NOT using IBM SSO)

Required only when running outside the IBM intranet, or when IBM SSO is not federated with Azure AD.

1. Go to https://portal.azure.com → **App registrations** → **New registration**
2. Name: `Outlook Social Connector`; Supported account types: *Accounts in any organizational directory and personal Microsoft accounts*
3. Add redirect URI: `http://localhost:3001/api/auth/microsoft/callback` (type: Web)
4. Under **API permissions** add delegated scopes: `Calendars.Read`, `User.ReadBasic.All`, `User.Read`
5. Create a **Client Secret** (Certificates & secrets)
6. Copy **Application (client) ID**, **Directory (tenant) ID**, and the secret value to `.env`

### 2 — LinkedIn Developer App (Web App)

1. Go to https://www.linkedin.com/developers/ → **Create app**
2. Add product: **Sign In with LinkedIn using OpenID Connect**
3. Add authorized redirect URL: `http://localhost:3001/api/auth/linkedin/callback`
4. Copy **Client ID** and **Client Secret** to `.env`

### 3 — Google Custom Search (Optional Fallback)

Used when the LinkedIn People Search API tier is insufficient.

1. Go to https://programmablesearchengine.google.com/ → Create engine scoped to `linkedin.com`
2. Get an API key at https://console.cloud.google.com/ → Custom Search API
3. Copy `cx` (Search Engine ID) and API key to `.env`

---

## Browser Extension — Developer Mode

1. Run `npm run build --workspace=extension` to produce `extension/dist/`
2. Open Chrome → `chrome://extensions` → enable **Developer Mode**
3. Click **Load unpacked** → select the `extension/dist/` folder
4. Navigate to an Outlook Web meeting — the extension popup will show attendees automatically

---

## Project Structure

```
.
├── app/
│   ├── client/          React + Vite + TypeScript frontend
│   │   └── src/
│   │       ├── components/   UI components
│   │       ├── hooks.ts      Data fetching hooks
│   │       ├── types.ts      Shared domain types
│   │       └── App.tsx       Root component
│   └── server/          Express + TypeScript backend
│       └── src/
│           ├── routes/       API route handlers
│           ├── services/     Graph API, social search, cache
│           ├── middleware/   Auth guard
│           └── utils/        Confidence scorer
├── extension/           Manifest V3 Chrome extension
│   └── src/
│       ├── background.ts    Service worker
│       ├── content.ts       OWA attendee scraper
│       ├── popup.ts         Popup UI logic
│       ├── popup.html       Popup shell
│       └── linkedin-inject.ts  LinkedIn profile page highlighter
├── .env.example         Environment variable template
├── Dockerfile
└── docker-compose.yml
```

---

## API Endpoints

| Method | Path | Auth required | Description |
|---|---|---|---|
| GET | `/api/health` | — | Health check |
| GET | `/api/auth/ibm` | — | Redirect to IBM w3 SSO login |
| GET | `/api/auth/ibm/callback` | — | IBM SSO OIDC callback |
| GET | `/api/auth/linkedin` | — | Redirect to LinkedIn login |
| GET | `/api/auth/linkedin/callback` | — | OAuth callback |
| GET | `/api/auth/me` | — | Current session info |
| POST | `/api/auth/logout` | — | Destroy session |
| GET | `/api/meetings` | ✓ MS | List upcoming meetings |
| GET | `/api/meetings/:id/attendees` | ✓ MS | Attendees for a meeting |
| POST | `/api/social/search` | ✓ MS | Search social profiles for attendees |
| PATCH | `/api/social/:id/connected` | ✓ MS | Mark attendee as connected |

---

## Docker

```bash
docker-compose up --build
```

The container serves the Express API on port 3001. Serve the React client separately or add an nginx stage to the Dockerfile.

---

## LinkedIn API Note

LinkedIn's public API **does not support sending connection requests programmatically**. This tool surfaces matched profile URLs; you click **Open & Connect** to open the profile in a new tab and connect manually using LinkedIn's native Connect button.
