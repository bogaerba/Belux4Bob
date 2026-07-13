import { Router, Request, Response } from 'express';
import { searchSocial } from '../services/socialSearchService';
import { AppSession } from '../index';

const router = Router();

export interface AttendeeQuery {
  displayName: string;
  email: string;
  organization?: string;
}

// POST /api/social/search — search LinkedIn (+ fallbacks) for a list of attendees
router.post('/search', async (req: Request, res: Response) => {
  const attendees: AttendeeQuery[] = req.body?.attendees;
  if (!Array.isArray(attendees) || attendees.length === 0) {
    res.status(400).json({ error: 'attendees array is required' });
    return;
  }

  try {
    const sess = req.session as AppSession;
    const results = await searchSocial(attendees, sess.linkedinTokens?.accessToken);
    res.json(results);
  } catch (err) {
    console.error('[social] search failed', err);
    res.status(502).json({ error: 'Social search failed' });
  }
});

// PATCH /api/attendees/:id — mark connected flag in session
router.patch('/:id/connected', (req: Request, res: Response) => {
  const sess = req.session as AppSession & { connectedIds?: string[] };
  if (!sess.connectedIds) sess.connectedIds = [];
  const id = req.params.id;
  if (!sess.connectedIds.includes(id)) {
    sess.connectedIds.push(id);
  }
  res.json({ ok: true, connectedIds: sess.connectedIds });
});

export { router as socialRouter };
