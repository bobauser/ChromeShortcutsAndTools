// content.js — injiseres i siden av popup via chrome.scripting.executeScript

(function () {
  // Fjern gammel overlay hvis den finnes
  const existing = document.getElementById("__snarvei_overlay__");
  if (existing) { existing.remove(); return; } // toggle: kjør en gang til for å lukke

  // ── Hent data fra siden ──────────────────────────────────────
  const url  = window.location.href;
  const h1   = document.querySelector("h1")?.innerText?.trim() || "";

  // Finn SVG med itemprop="logo" (prøv ulike selektorer)
  let logoSvg = "";
  const logoEl =
    document.querySelector('svg[itemprop="logo"]') ||
    document.querySelector('[itemprop="logo"] svg') ||
    document.querySelector('header svg') ||
    null;

  if (logoEl) {
    // Rens SVG: fjern script-tagger, event-handlere, inline styles med farger
    const clone = logoEl.cloneNode(true);
    clone.querySelectorAll("script").forEach(s => s.remove());
    // Fjern width/height slik at vi kan style det fritt
    clone.removeAttribute("width");
    clone.removeAttribute("height");
    clone.style.cssText = "";
    logoSvg = clone.outerHTML.replace(/\s+/g, " ").trim();
  }

  // ── Bygg overlay ────────────────────────────────────────────
  const overlay = document.createElement("div");
  overlay.id = "__snarvei_overlay__";
  overlay.style.cssText = `
    position: fixed; inset: 0; z-index: 2147483647;
    background: rgba(0,0,0,0.78); backdrop-filter: blur(4px);
    display: flex; align-items: center; justify-content: center;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  `;

  // Highlight logo-elementet på siden
  if (logoEl) {
    logoEl.style.outline = "3px solid #7dd3a8";
    logoEl.style.outlineOffset = "4px";
  }

  const kode = JSON.stringify({ url, name: h1, icon: logoSvg }, null, 2);

  overlay.innerHTML = `
    <div style="
      background: #1a1d24; border: 1px solid #2c303a; border-radius: 20px;
      padding: 28px 24px; width: 420px; max-width: 95vw;
      display: flex; flex-direction: column; gap: 14px; color: #e8e8ec;
    ">
      <div style="font-size: 15px; font-weight: 600;">📌 Snarvei-kode</div>

      <div style="display:flex; flex-direction:column; gap:6px;">
        <div style="font-size:11px; color:#8a8d96; text-transform:uppercase; letter-spacing:.06em;">URL</div>
        <div style="font-size:12px; background:#0f1115; border-radius:8px; padding:8px 10px;
          word-break:break-all; border:1px solid #2c303a; color:#7dd3a8;">${url}</div>
      </div>

      <div style="display:flex; flex-direction:column; gap:6px;">
        <div style="font-size:11px; color:#8a8d96; text-transform:uppercase; letter-spacing:.06em;">H1-tittel</div>
        <div style="font-size:13px; background:#0f1115; border-radius:8px; padding:8px 10px;
          border:1px solid #2c303a;">${h1 || '<span style="color:#8a8d96;font-style:italic">Ikke funnet</span>'}</div>
      </div>

      <div style="display:flex; flex-direction:column; gap:6px;">
        <div style="font-size:11px; color:#8a8d96; text-transform:uppercase; letter-spacing:.06em;">
          SVG-logo ${logoSvg ? "✓ funnet" : "✗ ikke funnet"}
        </div>
        ${logoSvg ? `
          <div style="display:flex; align-items:center; gap:10px; background:#0f1115; border-radius:8px;
            padding:8px 10px; border:1px solid #2c303a;">
            <div id="__snarvei_svg_preview__" style="width:36px; height:36px; flex-shrink:0;">
              ${logoSvg}
            </div>
            <div style="font-size:11px; color:#8a8d96; font-family:monospace; overflow:hidden;
              text-overflow:ellipsis; white-space:nowrap; flex:1;">${logoSvg.slice(0, 60)}…</div>
          </div>
        ` : `<div style="font-size:12px; color:#8a8d96; font-style:italic;">Feltet vil stå tomt</div>`}
      </div>

      <textarea id="__snarvei_kode_area__" readonly style="
        background:#0f1115; border:1px solid #2c303a; border-radius:8px;
        padding:10px; color:#8a8d96; font-family:monospace; font-size:10px;
        resize:none; height:70px; width:100%; box-sizing:border-box;
      ">${kode.replace(/</g,"&lt;").replace(/>/g,"&gt;")}</textarea>

      <div style="display:flex; gap:8px;">
        <button id="__snarvei_copy__" style="
          flex:1; background:#45594d; border:none; border-radius:10px;
          padding:10px; color:#e8e8ec; font-size:13px; cursor:pointer; font-weight:500;
        ">📋 Kopier kode</button>
        <button id="__snarvei_save__" style="
          flex:1; background:#7dd3a8; border:none; border-radius:10px;
          padding:10px; color:#0f1115; font-size:13px; cursor:pointer; font-weight:600;
        ">💾 Lagre i plugin</button>
      </div>
      <button id="__snarvei_close__" style="
        background:transparent; border:1px solid #2c303a; border-radius:10px;
        padding:8px; color:#8a8d96; font-size:12px; cursor:pointer; width:100%;
      ">✕ Lukk</button>
      <div id="__snarvei_status__" style="font-size:12px; color:#7dd3a8; text-align:center; min-height:16px;"></div>
    </div>
  `;

  document.body.appendChild(overlay);

  // Fix SVG preview størrelse
  const svgPrev = overlay.querySelector("#__snarvei_svg_preview__ svg");
  if (svgPrev) { svgPrev.style.width = "32px"; svgPrev.style.height = "32px"; }

  // Rå kode-tekst (ikke HTML-escaped) for kopiering
  const rawKode = kode;

  // ── Knapper ─────────────────────────────────────────────────
  overlay.querySelector("#__snarvei_copy__").addEventListener("click", () => {
    navigator.clipboard.writeText(rawKode).then(() => {
      overlay.querySelector("#__snarvei_status__").textContent = "✓ Kopiert til utklippstavlen!";
      overlay.querySelector("#__snarvei_copy__").textContent = "✓ Kopiert";
      setTimeout(() => {
        overlay.querySelector("#__snarvei_status__").textContent = "";
        overlay.querySelector("#__snarvei_copy__").textContent = "📋 Kopier kode";
      }, 2000);
    });
  });

  overlay.querySelector("#__snarvei_save__").addEventListener("click", () => {
    // Lagre i extension storage (chrome.storage.local)
    // Kommuniser tilbake til popup via chrome.runtime (bruk window.postMessage siden vi er i content script)
    window.postMessage({ type: "__SNARVEI_SAVE__", payload: { url, name: h1, icon: logoSvg } }, "*");
    overlay.querySelector("#__snarvei_status__").textContent = "✓ Lagret i plugin!";
    overlay.querySelector("#__snarvei_save__").textContent = "✓ Lagret";
    setTimeout(() => {
      overlay.querySelector("#__snarvei_status__").textContent = "";
      overlay.querySelector("#__snarvei_save__").textContent = "💾 Lagre i plugin";
    }, 2000);
  });

  function closeOverlay() {
    // Fjern highlights
    if (logoEl) { logoEl.style.outline = ""; logoEl.style.outlineOffset = ""; }
    overlay.remove();
  }

  overlay.querySelector("#__snarvei_close__").addEventListener("click", closeOverlay);
  overlay.addEventListener("click", e => { if (e.target === overlay) closeOverlay(); });

  document.addEventListener("keydown", function esc(e) {
    if (e.key === "Escape") { closeOverlay(); document.removeEventListener("keydown", esc); }
  });
})();
