"use strict";(()=>{var s=document.getElementById("root");function d(e){return`https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent([e.displayName,e.organization].filter(Boolean).join(" "))}`}function l(e){return e.split(" ").slice(0,2).map(t=>t[0]?.toUpperCase()??"").join("")}function r(){s.innerHTML=`
    <div class="empty">
      <p>Open a meeting in Outlook Web to get started.</p>
      <button id="refreshBtn">\u21BB Refresh</button>
    </div>`,document.getElementById("refreshBtn")?.addEventListener("click",a)}function c(e){if(e.length===0){r();return}s.innerHTML=`
    <div class="header">
      <strong>${e.length} Attendee${e.length!==1?"s":""}</strong>
      <button id="refreshBtn" title="Refresh attendees">\u21BB</button>
    </div>
    <ul id="list"></ul>`,document.getElementById("refreshBtn")?.addEventListener("click",a);let t=document.getElementById("list");e.forEach(n=>{let i=document.createElement("li");i.className="item",i.innerHTML=`
      <span class="avatar">${l(n.displayName)}</span>
      <div class="info">
        <strong>${n.displayName}</strong>
        ${n.organization?`<span class="org">${n.organization}</span>`:""}
        ${n.email?`<span class="email">${n.email}</span>`:""}
      </div>
      <a href="${d(n)}" target="_blank" class="li-btn" title="Search on LinkedIn">in</a>`,t.appendChild(i)})}function o(){chrome.runtime.sendMessage({type:"GET_ATTENDEES"},e=>{c(e?.attendees??[])})}function a(){chrome.tabs.query({active:!0,currentWindow:!0},e=>{let t=e[0];if(!t?.id)return r();chrome.tabs.sendMessage(t.id,{type:"RESCAN"},n=>{if(chrome.runtime.lastError||!n){r();return}o()})})}document.addEventListener("DOMContentLoaded",o);})();
