import 'dotenv/config';

// IBM's OIDC endpoint uses an internal CA not trusted by Node.js outside IBM network.
// Disable TLS verification in non-production environments.
if (process.env.NODE_ENV !== 'production') {
  process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
}

import express from 'express';
import session from 'express-session';
import cors from 'cors';

import { authIbmRouter } from './routes/auth.ibm';
import { authLinkedInRouter } from './routes/auth.linkedin';
import { authBypassRouter } from './routes/auth.bypass';
import { meetingsRouter } from './routes/meetings';
import { socialRouter } from './routes/social';
import { authMiddleware } from './middleware/auth';

const app = express();
const PORT = process.env.PORT ?? 3001;
const CLIENT_URL = process.env.CLIENT_URL ?? 'http://localhost:5173';

// ── Middleware ──────────────────────────────────────────────────────────────
app.use(express.json());
app.use(
  cors({
    origin: CLIENT_URL,
    credentials: true,
  }),
);
app.use(
  session({
    secret: process.env.SESSION_SECRET ?? 'dev-secret',
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      maxAge: 8 * 60 * 60 * 1000, // 8 hours
    },
  }),
);

// ── Routes ──────────────────────────────────────────────────────────────────
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use('/api/auth/ibm', authIbmRouter);
app.use('/api/auth/linkedin', authLinkedInRouter);
app.use('/api/auth/bypass-token', authBypassRouter);
app.use('/api/meetings', authMiddleware, meetingsRouter);
app.use('/api/social', authMiddleware, socialRouter);

// ── Auth "me" route ─────────────────────────────────────────────────────────
app.get('/api/auth/me', (req, res) => {
  const sess = req.session as AppSession;
  res.json({
    ibm: sess.ibmUser ?? null,
    microsoft: sess.microsoftUser ?? null,
    linkedin: sess.linkedinUser ?? null,
    bypassEnabled: process.env.BYPASS_TOKEN_AUTH === 'true',
  });
});

app.post('/api/auth/logout', (req, res) => {
  req.session.destroy(() => {
    res.json({ ok: true });
  });
});

// ── Start ───────────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`[server] listening on http://localhost:${PORT}`);
});

export type AppSession = session.Session &
  Partial<session.SessionData> & {
    // ── IBM w3 SSO ─────────────────────────────────────────────────────────
    ibmTokens?: {
      accessToken: string;
      idToken: string;
      expiresAt: number;
    };
    ibmUser?: { displayName: string; email: string; ibmId: string };
    /** Transient PKCE / state values stored during OIDC redirect */
    oidcState?: string;
    oidcCodeVerifier?: string;
    // ── Microsoft Graph (populated from IBM SSO when scopes allow) ─────────
    microsoftTokens?: {
      accessToken: string;
      refreshToken?: string;
      expiresOn?: number;
    };
    microsoftUser?: { displayName: string; email: string };
    // ── LinkedIn ───────────────────────────────────────────────────────────
    linkedinTokens?: {
      accessToken: string;
      expiresAt: number;
    };
    linkedinUser?: { name: string; headline: string; pictureUrl: string };
  };
