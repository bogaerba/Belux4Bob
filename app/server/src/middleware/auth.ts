import { Request, Response, NextFunction } from 'express';
import { AppSession } from '../index';

/**
 * Protects API routes.
 *
 * A request is considered authenticated when one of the following is true:
 *   1. The session contains a valid IBM SSO token  (primary — IBM w3 SSO flow)
 *   2. The session contains a valid Microsoft token (legacy / direct Azure AD flow)
 */
export function authMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const sess = req.session as AppSession;
  const hasIbmToken = !!sess.ibmTokens?.accessToken;
  const hasMsToken = !!sess.microsoftTokens?.accessToken;

  if (!hasIbmToken && !hasMsToken) {
    res.status(401).json({ error: 'Not authenticated. Please sign in via IBM w3 SSO.' });
    return;
  }

  // Ensure microsoftTokens is always populated for downstream Graph service calls.
  // When signed in via IBM SSO the token was already copied in auth.ibm.ts callback;
  // this guard is a safety net for edge-cases (e.g. token cleared after sign-in).
  if (hasIbmToken && !hasMsToken && sess.ibmUser) {
    sess.microsoftTokens = {
      accessToken: sess.ibmTokens!.accessToken,
      expiresOn: sess.ibmTokens!.expiresAt,
    };
  }

  next();
}
