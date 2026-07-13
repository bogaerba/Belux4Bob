"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.meetingsRouter = void 0;
const express_1 = require("express");
const graphService_1 = require("../services/graphService");
const router = (0, express_1.Router)();
exports.meetingsRouter = router;
// GET /api/meetings — list upcoming meetings
router.get('/', async (req, res) => {
    try {
        const sess = req.session;
        const meetings = await (0, graphService_1.getUpcomingMeetings)(sess.microsoftTokens.accessToken);
        res.json(meetings);
    }
    catch (err) {
        console.error('[meetings] failed to fetch meetings', err);
        res.status(502).json({ error: 'Failed to fetch meetings from Microsoft Graph' });
    }
});
// GET /api/meetings/:id/attendees — attendees for a specific meeting
router.get('/:id/attendees', async (req, res) => {
    try {
        const sess = req.session;
        const attendees = await (0, graphService_1.getMeetingAttendees)(sess.microsoftTokens.accessToken, req.params.id);
        res.json(attendees);
    }
    catch (err) {
        console.error('[meetings] failed to fetch attendees', err);
        res.status(502).json({ error: 'Failed to fetch attendees from Microsoft Graph' });
    }
});
