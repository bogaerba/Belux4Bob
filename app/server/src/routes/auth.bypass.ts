/**
 * Dev-only bypass: accept a raw access token from a file upload so the developer
 * can authenticate without a working IBM w3 SSO OIDC connection.
 *
 * Enabled only when the env var BYPASS_TOKEN_AUTH=true is set.
 *
 * POST /api/auth/bypass-token
 *   Body: { token: string }   — the raw JWT string (contents of the token file)
 */

import { Router, Request, Response } from 'express';
import { AppSession } from '../index';

const router = Router();

/** Decode a JWT payload without verifying the signature. */
function decodeJwtPayload(token: string): Record<string, unknown> {
  const parts = token.split('.');
  if (parts.length < 2) throw new Error('Invalid JWT: not enough segments');
  const padded = parts[1].replace(/-/g, '+').replace(/_/g, '/');
  const json = Buffer.from(padded, 'base64').toString('utf8');
  return JSON.parse(json) as Record<string, unknown>;
}

router.post('/', (req: Request, res: Response): void => {
  if (process.env.BYPASS_TOKEN_AUTH !== 'true') {
    res.status(404).json({ error: 'Not found' });
    return;
  }

  const token: string | undefined = (req.body as { token?: string }).token?.trim();

  if (!token) {
    res.status(400).json({ error: 'Missing token in request body' });
    return;
  }

  let claims: Record<string, unknown>;
  try {
    claims = decodeJwtPayload(token);
  } catch {
    res.status(400).json({ error: 'Could not decode token — make sure you pasted the full JWT' });
    return;
  }

  const displayName =
    (claims['name'] as string) ??
    ([claims['given_name'], claims['family_name']].filter(Boolean).join(' ') ||
      (claims['unique_name'] as string)) ??
    '';
  const email =
    (claims['upn'] as string) ??
    (claims['unique_name'] as string) ??
    (claims['email'] as string) ??
    '';
  const ibmId = (claims['sub'] as string) ?? '';
  const expiresAt = typeof claims['exp'] === 'number' ? claims['exp'] * 1000 : Date.now() + 3_600_000;

  const sess = req.session as AppSession;
  sess.ibmTokens = { accessToken: token, idToken: token, expiresAt };
  sess.ibmUser = { displayName, email, ibmId };
  sess.microsoftTokens = { accessToken: token, expiresOn: expiresAt };
  sess.microsoftUser = { displayName, email };

  console.log(`[auth.bypass] Session created for ${email} (bypass mode)`);
  res.json({ ok: true, user: { displayName, email } });
});

export { router as authBypassRouter };
