/**
 * Background service worker — receives attendee lists from content scripts
 * and persists them to chrome.storage.session.
 */

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === 'ATTENDEES_FOUND') {
    const attendees: Attendee[] = message.attendees ?? [];
    chrome.storage.session.set({ attendees }, () => {
      sendResponse({ ok: true, count: attendees.length });
    });
    // Return true to keep the message channel open for the async sendResponse
    return true;
  }

  if (message.type === 'GET_ATTENDEES') {
    chrome.storage.session.get(['attendees'], (result) => {
      sendResponse({ attendees: result['attendees'] ?? [] });
    });
    return true;
  }

  if (message.type === 'OPEN_PROFILE') {
    chrome.tabs.create({ url: message.url });
    sendResponse({ ok: true });
    return true;
  }
});

export interface Attendee {
  displayName: string;
  email: string;
  organization: string;
}
