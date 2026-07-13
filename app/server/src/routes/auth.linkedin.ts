import { Router, Request, Response } from 'express';
import axios from 'axios';
import { AppSession } from '../index';

const router = Router();

const LINKEDIN_AUTH_URL = 'https://www.linkedin.com/oauth/v2/authorization';
const LINKEDIN_TOKEN_URL = 'https://www.linkedin.com/oauth/v2/accessToken';
const LINKEDIN_USERINFO_URL = 'https://api.linkedin.com/v2/userinfo';

// GET /api/auth/linkedin — redirect to LinkedIn login
router.get('/', (_req, res) => {
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: process.env.LINKEDIN_CLIENT_ID!,
    redirect_uri: process.env.LINKEDIN_REDIRECT_URI!,
    scope: 'openid profile email',
    state: Math.random().toString(36).slice(2),
  });
  res.redirect(`${LINKEDIN_AUTH_URL}?${params}`);
});

// GET /api/auth/linkedin/callback — exchange code for tokens
router.get('/callback', async (req: Request, res: Response) => {
  const { code, error } = req.query as Record<string, string>;

  if (error) {
    res.status(400).json({ error });
    return;
  }

  try {
    const tokenRes = await axios.post(
      LINKEDIN_TOKEN_URL,
      new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: process.env.LINKEDIN_REDIRECT_URI!,
        client_id: process.env.LINKEDIN_CLIENT_ID!,
        client_secret: process.env.LINKEDIN_CLIENT_SECRET!,
      }),
      { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } },
    );

    const { access_token, expires_in } = tokenRes.data as {
      access_token: string;
      expires_in: number;
    };

    // Fetch basic profile via OIDC userinfo endpoint
    const userRes = await axios.get(LINKEDIN_USERINFO_URL, {
      headers: { Authorization: `Bearer ${access_token}` },
    });
    const profile = userRes.data as {
      name: string;
      headline?: string;
      picture?: string;
    };

    const sess = req.session as AppSession;
    sess.linkedinTokens = {
      accessToken: access_token,
      expiresAt: Date.now() + expires_in * 1000,
    };
    sess.linkedinUser = {
      name: profile.name,
      headline: profile.headline ?? '',
      pictureUrl: profile.picture ?? '',
    };

    const clientUrl = process.env.CLIENT_URL ?? 'http://localhost:5173';
    res.redirect(`${clientUrl}/?auth=linkedin`);
  } catch (err) {
    console.error('[auth.linkedin] token exchange failed', err);
    res.status(500).json({ error: 'LinkedIn authentication failed' });
  }
});

export { router as authLinkedInRouter };
