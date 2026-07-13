/**
 * Popup script — reads the attendee list from storage and renders it.
 * Also provides "Refresh" and "Open on LinkedIn" buttons.
 */

interface Attendee {
  displayName: string;
  email: string;
  organization: string;
}

const root = document.getElementById('root')!;

function linkedInSearchUrl(attendee: Attendee): string {
  const kw = encodeURIComponent(
    [attendee.displayName, attendee.organization].filter(Boolean).join(' '),
  );
  return `https://www.linkedin.com/search/results/people/?keywords=${kw}`;
}

function initials(name: string): string {
  return name
    .split(' ')
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
}

function renderEmpty() {
  root.innerHTML = `
    <div class="empty">
      <p>Open a meeting in Outlook Web to get started.</p>
      <button id="refreshBtn">↻ Refresh</button>
    </div>`;
  document.getElementById('refreshBtn')?.addEventListener('click', rescan);
}

function renderAttendees(attendees: Attendee[]) {
  if (attendees.length === 0) {
    renderEmpty();
    return;
  }

  root.innerHTML = `
    <div class="header">
      <strong>${attendees.length} Attendee${attendees.length !== 1 ? 's' : ''}</strong>
      <button id="refreshBtn" title="Refresh attendees">↻</button>
    </div>
    <ul id="list"></ul>`;

  document.getElementById('refreshBtn')?.addEventListener('click', rescan);

  const list = document.getElementById('list')!;
  attendees.forEach((a) => {
    const li = document.createElement('li');
    li.className = 'item';
    li.innerHTML = `
      <span class="avatar">${initials(a.displayName)}</span>
      <div class="info">
        <strong>${a.displayName}</strong>
        ${a.organization ? `<span class="org">${a.organization}</span>` : ''}
        ${a.email ? `<span class="email">${a.email}</span>` : ''}
      </div>
      <a href="${linkedInSearchUrl(a)}" target="_blank" class="li-btn" title="Search on LinkedIn">in</a>`;
    list.appendChild(li);
  });
}

function loadAndRender() {
  chrome.runtime.sendMessage({ type: 'GET_ATTENDEES' }, (response) => {
    renderAttendees(response?.attendees ?? []);
  });
}

function rescan() {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    const tab = tabs[0];
    if (!tab?.id) return renderEmpty();
    chrome.tabs.sendMessage(tab.id, { type: 'RESCAN' }, (response) => {
      if (chrome.runtime.lastError || !response) {
        renderEmpty();
        return;
      }
      loadAndRender();
    });
  });
}

document.addEventListener('DOMContentLoaded', loadAndRender);
