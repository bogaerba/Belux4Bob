"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
require("dotenv/config");
const express_1 = __importDefault(require("express"));
const express_session_1 = __importDefault(require("express-session"));
const cors_1 = __importDefault(require("cors"));
const auth_ibm_1 = require("./routes/auth.ibm");
const auth_linkedin_1 = require("./routes/auth.linkedin");
const meetings_1 = require("./routes/meetings");
const social_1 = require("./routes/social");
const auth_1 = require("./middleware/auth");
const app = (0, express_1.default)();
const PORT = process.env.PORT ?? 3001;
const CLIENT_URL = process.env.CLIENT_URL ?? 'http://localhost:5173';
// ── Middleware ──────────────────────────────────────────────────────────────
app.use(express_1.default.json());
app.use((0, cors_1.default)({
    origin: CLIENT_URL,
    credentials: true,
}));
app.use((0, express_session_1.default)({
    secret: process.env.SESSION_SECRET ?? 'dev-secret',
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        maxAge: 8 * 60 * 60 * 1000, // 8 hours
    },
}));
// ── Routes ──────────────────────────────────────────────────────────────────
app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});
app.use('/api/auth/ibm', auth_ibm_1.authIbmRouter);
app.use('/api/auth/linkedin', auth_linkedin_1.authLinkedInRouter);
app.use('/api/meetings', auth_1.authMiddleware, meetings_1.meetingsRouter);
app.use('/api/social', auth_1.authMiddleware, social_1.socialRouter);
// ── Auth "me" route ─────────────────────────────────────────────────────────
app.get('/api/auth/me', (req, res) => {
    const sess = req.session;
    res.json({
        ibm: sess.ibmUser ?? null,
        microsoft: sess.microsoftUser ?? null,
        linkedin: sess.linkedinUser ?? null,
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
