"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.authMicrosoftRouter = void 0;
const express_1 = require("express");
const msal_node_1 = require("@azure/msal-node");
const router = (0, express_1.Router)();
exports.authMicrosoftRouter = router;
function getMsalClient() {
    return new msal_node_1.ConfidentialClientApplication({
        auth: {
            clientId: process.env.AZURE_CLIENT_ID,
            clientSecret: process.env.AZURE_CLIENT_SECRET,
            authority: `https://login.microsoftonline.com/${process.env.AZURE_TENANT_ID ?? 'common'}`,
        },
    });
}
const SCOPES = ['Calendars.Read', 'User.ReadBasic.All', 'User.Read', 'offline_access'];
// GET /api/auth/microsoft — redirect to Microsoft login
router.get('/', async (_req, res) => {
    const msalClient = getMsalClient();
    const authUrl = await msalClient.getAuthCodeUrl({
        scopes: SCOPES,
        redirectUri: process.env.AZURE_REDIRECT_URI,
    });
    res.redirect(authUrl);
});
// GET /api/auth/microsoft/callback — exchange code for tokens
router.get('/callback', async (req, res) => {
    const { code, error, error_description } = req.query;
    if (error) {
        res.status(400).json({ error, error_description });
        return;
    }
    try {
        const msalClient = getMsalClient();
        const tokenRequest = {
            code,
            scopes: SCOPES,
            redirectUri: process.env.AZURE_REDIRECT_URI,
        };
        const response = await msalClient.acquireTokenByCode(tokenRequest);
        const sess = req.session;
        sess.microsoftTokens = {
            accessToken: response.accessToken,
            expiresOn: response.expiresOn?.getTime(),
        };
        sess.microsoftUser = {
            displayName: response.account?.name ?? '',
            email: response.account?.username ?? '',
        };
        const clientUrl = process.env.CLIENT_URL ?? 'http://localhost:5173';
        res.redirect(`${clientUrl}/?auth=microsoft`);
    }
    catch (err) {
        console.error('[auth.microsoft] token exchange failed', err);
        res.status(500).json({ error: 'Token exchange failed' });
    }
});
