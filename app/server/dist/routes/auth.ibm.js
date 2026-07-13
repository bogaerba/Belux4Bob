"use strict";
/**
 * IBM w3 SSO — OIDC authorization-code flow
 *
 * IBM's internal identity provider for IBMers is exposed at:
 *   https://w3.ibm.com/security/sso-provisioner
 *
 * It is a standard OIDC provider. The discovery document is served at:
 *   https://w3.ibm.com/security/sso-provisioner/.well-known/openid-configuration
 *
 * Required env vars:
 *   IBM_SSO_CLIENT_ID     — client_id issued by the IBM SSO provisioner registration
 *   IBM_SSO_CLIENT_SECRET — client_secret issued by the IBM SSO provisioner registration
 *   IBM_SSO_REDIRECT_URI  — must match the redirect URI registered with IBM SSO
 *                           e.g. http://localhost:3001/api/auth/ibm/callback
 *
 * The flow:
 *   GET  /api/auth/ibm          → redirect user to IBM SSO login page
 *   GET  /api/auth/ibm/callback → exchange code → store tokens in session → redirect to client
 *
 * After a successful login the session will contain:
 *   sess.ibmTokens   — { accessToken, idToken, expiresAt }
 *   sess.ibmUser     — { displayName, email, ibmId }
 *
 * The access token is an IBM-issued OIDC access token. If the IBM SSO tenant
 * is linked to Azure AD (which it is for IBM employees), the same session can
 * be used to call Microsoft Graph by requesting the "graph" scope. See
 * IBM_SSO_EXTRA_SCOPES in .env.example.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.authIbmRouter = void 0;
const express_1 = require("express");
const openid_client_1 = require("openid-client");
const router = (0, express_1.Router)();
exports.authIbmRouter = router;
/** Cache the OIDC client so discovery only runs once per process. */
let _clientPromise = null;
function getOidcClient() {
    if (_clientPromise)
        return _clientPromise;
    const issuerUrl = process.env.IBM_SSO_ISSUER_URL ?? 'https://w3.ibm.com/security/sso-provisioner';
    _clientPromise = openid_client_1.Issuer.discover(issuerUrl).then((issuer) => {
        console.log('[auth.ibm] Discovered OIDC issuer:', issuer.issuer);
        return new issuer.Client({
            client_id: process.env.IBM_SSO_CLIENT_ID,
            client_secret: process.env.IBM_SSO_CLIENT_SECRET,
            redirect_uris: [process.env.IBM_SSO_REDIRECT_URI],
            response_types: ['code'],
        });
    }).catch((err) => {
        // Reset so the next request retries discovery
        _clientPromise = null;
        throw err;
    });
    return _clientPromise;
}
/** Scopes requested from IBM SSO. */
function getScopes() {
    const base = 'openid profile email';
    const extra = process.env.IBM_SSO_EXTRA_SCOPES?.trim();
    return extra ? `${base} ${extra}` : base;
}
// ── GET /api/auth/ibm — initiate OIDC login ──────────────────────────────────
router.get('/', async (req, res) => {
    try {
        const client = await getOidcClient();
        // Generate and store PKCE + state in session for CSRF protection
        const state = openid_client_1.generators.state();
        const codeVerifier = openid_client_1.generators.codeVerifier();
        const codeChallenge = openid_client_1.generators.codeChallenge(codeVerifier);
        const sess = req.session;
        sess.oidcState = state;
        sess.oidcCodeVerifier = codeVerifier;
        const authUrl = client.authorizationUrl({
            scope: getScopes(),
            state,
            code_challenge: codeChallenge,
            code_challenge_method: 'S256',
        });
        res.redirect(authUrl);
    }
    catch (err) {
        console.error('[auth.ibm] Failed to build authorization URL', err);
        res.status(503).json({
            error: 'IBM SSO service unavailable. Check IBM_SSO_ISSUER_URL and credentials.',
        });
    }
});
// ── GET /api/auth/ibm/callback — exchange code for tokens ────────────────────
router.get('/callback', async (req, res) => {
    const sess = req.session;
    if (!sess.oidcState || !sess.oidcCodeVerifier) {
        res.status(400).json({ error: 'Missing OIDC state — please start the login flow again.' });
        return;
    }
    try {
        const client = await getOidcClient();
        // Build the full callback URL so openid-client can validate params
        const callbackUrl = `${process.env.IBM_SSO_REDIRECT_URI}?${new URLSearchParams(req.query)}`;
        const tokenSet = await client.callback(process.env.IBM_SSO_REDIRECT_URI, client.callbackParams(callbackUrl), {
            state: sess.oidcState,
            code_verifier: sess.oidcCodeVerifier,
        });
        // Clear the transient OIDC params from session
        delete sess.oidcState;
        delete sess.oidcCodeVerifier;
        // Extract user claims from the ID token
        const claims = tokenSet.claims();
        const displayName = claims['name'] ??
            (claims['given_name'] && claims['family_name']
                ? `${claims['given_name']} ${claims['family_name']}`
                : claims['preferred_username'] ?? '');
        const email = claims['email'] ??
            claims['preferred_username'] ??
            '';
        const ibmId = claims['sub'] ?? '';
        // Persist tokens and user to session
        sess.ibmTokens = {
            accessToken: tokenSet.access_token ?? '',
            idToken: tokenSet.id_token ?? '',
            expiresAt: tokenSet.expires_at ? tokenSet.expires_at * 1000 : Date.now() + 3600_000,
        };
        sess.ibmUser = { displayName, email, ibmId };
        // Also populate the microsoftTokens slot if IBM SSO issued a Graph-compatible
        // access token (this happens when IBM_SSO_EXTRA_SCOPES includes an Azure AD scope).
        // Downstream services (Graph API, auth middleware) check microsoftTokens.accessToken.
        if (tokenSet.access_token) {
            sess.microsoftTokens = {
                accessToken: tokenSet.access_token,
                expiresOn: sess.ibmTokens.expiresAt,
            };
            sess.microsoftUser = { displayName, email };
        }
        const clientUrl = process.env.CLIENT_URL ?? 'http://localhost:5173';
        res.redirect(`${clientUrl}/?auth=ibm`);
    }
    catch (err) {
        console.error('[auth.ibm] Callback failed', err);
        res.status(500).json({ error: 'IBM SSO authentication failed. Please try again.' });
    }
});
