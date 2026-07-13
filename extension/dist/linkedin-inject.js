"use strict";(()=>{var i="osc-connect-indicator";function r(){document.getElementById(i)?.remove();let o=Array.from(document.querySelectorAll("section.artdeco-card button, .pvs-profile-actions button")).find(n=>n.textContent?.trim().toLowerCase()==="connect");if(!o)return;let t=document.createElement("span");t.id=i,t.setAttribute("aria-hidden","true"),t.style.cssText=`
    position: absolute;
    top: -6px;
    right: -6px;
    width: 12px;
    height: 12px;
    border-radius: 50%;
    background: #f97316;
    border: 2px solid #fff;
    pointer-events: none;
  `;let e=o.parentElement;if(e){let n=e.style.position;(!n||n==="static")&&(e.style.position="relative"),e.appendChild(t)}}r();setTimeout(r,1500);})();
