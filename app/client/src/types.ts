// ── Shared domain types shared between client and server ──────────────────────

export interface Meeting {
  id: string;
  subject: string;
  start: string;
  end: string;
  attendees: Attendee[];
}

export interface Attendee {
  displayName: string;
  email: string;
  organization: string;
  connected?: boolean;
}

export type Confidence = 'HIGH' | 'MEDIUM' | 'LOW';

export interface SocialProfile {
  network: 'linkedin' | 'github' | 'twitter';
  name: string;
  headline: string;
  profileUrl: string;
  pictureUrl: string;
  confidence: Confidence;
}

export interface AttendeeSearchResult {
  attendee: Attendee;
  profiles: SocialProfile[];
}

export interface AuthState {
  ibm: { displayName: string; email: string; ibmId: string } | null;
  microsoft: { displayName: string; email: string } | null;
  linkedin: { name: string; headline: string; pictureUrl: string } | null;
  bypassEnabled?: boolean;
}
