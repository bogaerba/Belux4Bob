/**
 * Content script — runs on Outlook Web meeting pages.
 *
 * Uses a MutationObserver to wait for the attendee list DOM to render,
 * then extracts attendee names and email addresses and sends them to
 * the background service worker.
 *
 * Selectors are documented below and should be verified at
 * implementation time by inspecting a live OWA meeting detail page.
 */

/** How long to wait before giving up on the attendee list (ms) */
const TIMEOUT_MS = 15_000;

interface Attendee {
  displayName: string;
  email: string;
  organization: string;
}

let sent = false; // guard against duplicate sends

function deriveOrg(email: string): string {
  const domain = email.split('@')[1] ?? '';
  if (!domain) return '';
  const parts = domain.split('.');
  const meaningful = parts.length > 2 ? parts.slice(-2) : parts;
  const name = meaningful[0];
  return name.charAt(0).toUpperCase() + name.slice(1);
}

/**
 * Extract attendees from the OWA meeting detail DOM.
 *
 * OWA renders attendees inside a section with ARIA role "list" or inside
 * div elements with data-testid attributes. Two common patterns:
 *
 *   Pattern A (newer OWA):
 *     [data-testid="CalendarEventAttendees"] .ms-Persona-details .ms-Persona-primaryText
 *
 *   Pattern B (classic OWA):
 *     .ms-EventCard-attendees .ms-Persona-primaryText
 *
 * Email may appear in:
 *   - A <span title="email@domain.com"> wrapping the name
 *   - A sibling .ms-Persona-secondaryText element containing the email
 *   - A hidden aria-label on the persona root
 */
function extractAttendees(): Attendee[] {
  const results: Attendee[] = [];

  // ── Pattern A — modern OWA ─────────────────────────────────────────────
  const personaRoots = document.querySelectorAll<HTMLElement>(
    '[data-testid="CalendarEventAttendees"] [class*="Persona-details"],' +
    '.ms-EventCard-attendees [class*="Persona-details"]',
  );

  personaRoots.forEach((root) => {
    const nameEl =
      root.querySelector<HTMLElement>('[class*="Persona-primaryText"]') ??
      root.querySelector<HTMLElement>('[class*="primaryText"]');
    if (!nameEl) return;

    const displayName = nameEl.textContent?.trim() ?? '';
    if (!displayName) return;

    // Try to find email from title / secondaryText / aria-label
    let email = '';

    const secondaryEl = root.querySelector<HTMLElement>(
      '[class*="Persona-secondaryText"], [class*="secondaryText"]',
    );
    const candidate = secondaryEl?.textContent?.trim() ?? '';
    if (candidate.includes('@')) {
      email = candidate;
    }

    if (!email) {
      // Walk up to the persona root and check aria-label
      const personaRoot = root.closest<HTMLElement>('[class*="Persona"]');
      const ariaLabel = personaRoot?.getAttribute('aria-label') ?? '';
      const match = ariaLabel.match(/[\w.+-]+@[\w.-]+\.\w+/);
      if (match) email = match[0];
    }

    results.push({
      displayName,
      email,
      organization: email ? deriveOrg(email) : '',
    });
  });

  return results;
}

function sendAttendees(attendees: Attendee[]) {
  if (sent) return;
  sent = true;
  chrome.runtime.sendMessage({ type: 'ATTENDEES_FOUND', attendees });
}

// ── Main observer logic ───────────────────────────────────────────────────────

function tryExtractAndSend() {
  const attendees = extractAttendees();
  if (attendees.length > 0) {
    sendAttendees(attendees);
    return true;
  }
  return false;
}

// First attempt immediately
if (!tryExtractAndSend()) {
  const observer = new MutationObserver(() => {
    if (tryExtractAndSend()) {
      observer.disconnect();
    }
  });

  observer.observe(document.body, { childList: true, subtree: true });

  // Stop observing after timeout to avoid memory leaks
  setTimeout(() => {
    observer.disconnect();
    // Send an empty list so the popup can show the "open a meeting" message
    if (!sent) {
      sendAttendees([]);
    }
  }, TIMEOUT_MS);
}

// Allow popup to manually trigger a re-scan via message
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === 'RESCAN') {
    sent = false;
    const attendees = extractAttendees();
    sendAttendees(attendees);
    sendResponse({ count: attendees.length });
  }
});
