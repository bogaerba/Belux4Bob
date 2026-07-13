/**
 * LinkedIn inject script — runs on https://www.linkedin.com/in/* pages.
 *
 * Adds a subtle visual indicator on the Connect button to make it easy
 * to spot when arriving from the extension. Conservative — no DOM manipulation
 * that could break the LinkedIn page.
 */

const INDICATOR_ID = 'osc-connect-indicator';

function highlightConnectButton() {
  // Remove any previous indicator
  document.getElementById(INDICATOR_ID)?.remove();

  // LinkedIn's Connect button is the first prominent action button
  // in the profile header. It may have different labels depending on
  // connection state: "Connect", "Follow", "Message", etc.
  const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>(
    'section.artdeco-card button, .pvs-profile-actions button',
  ));

  const connectBtn = buttons.find((btn) =>
    btn.textContent?.trim().toLowerCase() === 'connect',
  );

  if (!connectBtn) return;

  const indicator = document.createElement('span');
  indicator.id = INDICATOR_ID;
  indicator.setAttribute('aria-hidden', 'true');
  indicator.style.cssText = `
    position: absolute;
    top: -6px;
    right: -6px;
    width: 12px;
    height: 12px;
    border-radius: 50%;
    background: #f97316;
    border: 2px solid #fff;
    pointer-events: none;
  `;

  // Make the button's parent relatively positioned so the dot anchors correctly
  const parent = connectBtn.parentElement;
  if (parent) {
    const prev = parent.style.position;
    if (!prev || prev === 'static') parent.style.position = 'relative';
    parent.appendChild(indicator);
  }
}

// Try immediately and retry after a brief delay (SPA rendering)
highlightConnectButton();
setTimeout(highlightConnectButton, 1500);
