"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getUpcomingMeetings = getUpcomingMeetings;
exports.getMeetingAttendees = getMeetingAttendees;
require("isomorphic-fetch");
const microsoft_graph_client_1 = require("@microsoft/microsoft-graph-client");
function getClient(accessToken) {
    return microsoft_graph_client_1.Client.init({
        authProvider: (done) => done(null, accessToken),
    });
}
/** Returns the next 20 calendar events from today. */
async function getUpcomingMeetings(accessToken) {
    const client = getClient(accessToken);
    const now = new Date().toISOString();
    const result = await client
        .api('/me/events')
        .filter(`start/dateTime ge '${now}'`)
        .orderby('start/dateTime')
        .top(20)
        .select('id,subject,start,end,attendees')
        .get();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return (result.value ?? []).map((ev) => ({
        id: ev.id,
        subject: ev.subject ?? '(No subject)',
        start: ev.start?.dateTime ?? '',
        end: ev.end?.dateTime ?? '',
        attendees: normalizeAttendees(ev.attendees ?? []),
    }));
}
/** Returns attendees for a specific event. */
async function getMeetingAttendees(accessToken, eventId) {
    const client = getClient(accessToken);
    const ev = await client
        .api(`/me/events/${eventId}`)
        .select('attendees')
        .get();
    return normalizeAttendees(ev.attendees ?? []);
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function normalizeAttendees(raw) {
    return raw.map((a) => {
        const email = a.emailAddress?.address ?? '';
        const displayName = a.emailAddress?.name ?? email;
        // Derive organization from email domain when not in tenant
        const domain = email.split('@')[1] ?? '';
        const organization = deriveOrg(domain);
        return { displayName, email, organization };
    });
}
function deriveOrg(domain) {
    if (!domain)
        return '';
    // Strip subdomain (e.g. mail.company.com → company.com)
    const parts = domain.split('.');
    const meaningful = parts.length > 2 ? parts.slice(-2) : parts;
    // Title-case the first segment
    const name = meaningful[0];
    return name.charAt(0).toUpperCase() + name.slice(1);
}
