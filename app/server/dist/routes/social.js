"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.socialRouter = void 0;
const express_1 = require("express");
const socialSearchService_1 = require("../services/socialSearchService");
const router = (0, express_1.Router)();
exports.socialRouter = router;
// POST /api/social/search — search LinkedIn (+ fallbacks) for a list of attendees
router.post('/search', async (req, res) => {
    const attendees = req.body?.attendees;
    if (!Array.isArray(attendees) || attendees.length === 0) {
        res.status(400).json({ error: 'attendees array is required' });
        return;
    }
    try {
        const sess = req.session;
        const results = await (0, socialSearchService_1.searchSocial)(attendees, sess.linkedinTokens?.accessToken);
        res.json(results);
    }
    catch (err) {
        console.error('[social] search failed', err);
        res.status(502).json({ error: 'Social search failed' });
    }
});
// PATCH /api/attendees/:id — mark connected flag in session
router.patch('/:id/connected', (req, res) => {
    const sess = req.session;
    if (!sess.connectedIds)
        sess.connectedIds = [];
    const id = req.params.id;
    if (!sess.connectedIds.includes(id)) {
        sess.connectedIds.push(id);
    }
    res.json({ ok: true, connectedIds: sess.connectedIds });
});
