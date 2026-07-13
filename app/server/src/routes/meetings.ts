import { Router, Request, Response } from 'express';
import { getUpcomingMeetings, getMeetingAttendees } from '../services/graphService';
import { AppSession } from '../index';

const router = Router();

// GET /api/meetings — list upcoming meetings
router.get('/', async (req: Request, res: Response) => {
  try {
    const sess = req.session as AppSession;
    const meetings = await getUpcomingMeetings(sess.microsoftTokens!.accessToken);
    res.json(meetings);
  } catch (err) {
    console.error('[meetings] failed to fetch meetings', err);
    res.status(502).json({ error: 'Failed to fetch meetings from Microsoft Graph' });
  }
});

// GET /api/meetings/:id/attendees — attendees for a specific meeting
router.get('/:id/attendees', async (req: Request, res: Response) => {
  try {
    const sess = req.session as AppSession;
    const attendees = await getMeetingAttendees(
      sess.microsoftTokens!.accessToken,
      req.params.id,
    );
    res.json(attendees);
  } catch (err) {
    console.error('[meetings] failed to fetch attendees', err);
    res.status(502).json({ error: 'Failed to fetch attendees from Microsoft Graph' });
  }
});

export { router as meetingsRouter };
