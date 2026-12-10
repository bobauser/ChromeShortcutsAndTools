// logo-cleanup.js
// Gå gjennom snarveier som har SVG i `icon` men ingen logoRef, gi hver unike SVG et navn,
// og flytt den inn i `logos`. Snarveier med lik SVG får samme navn på én gang.
//
// Bruk: legg en script-tag med src="logo-cleanup.js" helt nederst i index.html,
// etter den store script-blokken. Filen bruker disse globale tingene fra index.html:
//   shortcuts, logos, saveData, renderGrid, renderIcon, hostOf, erLogoDuplikat,
//   duplicateNameCountAdd, PushNewLogo, MAX_LOGONAME_LENGTH, activeFolderId, renderFolderOverlay
(function () {
  const $ = id => document.getElementById(id);

  // Lik SVG = lik tekst når whitespace er samlet
  const norm = svg => svg.replace(/\s+/g, " ").trim();

  // ── Stil ────────────────────────────────────────────────────
  const style = document.createElement("style");
  style.textContent = `
    #lcPreview { display: flex; justify-content: center; }
    #lcPreview .icon { width: 64px; height: 64px; border-radius: 14px; display: flex;
      align-items: center; justify-content: center; border: 1px solid var(--border); }
    #lcPreview .icon svg { width: 34px; height: 34px; }
    #lcInfo { font-size: 12px; color: var(--text-dim); line-height: 1.5; text-align: center; }
    #lcProgress { font-size: 11px; color: var(--accent); font-family: monospace; text-align: center; }
    #lcToast { position: fixed; top: 16px; left: 50%; transform: translateX(-50%); z-index: 80;
      background: var(--accent-dim); color: var(--text); border: 1px solid var(--accent);
      border-radius: 10px; padding: 8px 14px; font-size: 13px; transition: opacity .4s; }
  `;
  document.head.appendChild(style);

  // ── Dialog ──────────────────────────────────────────────────
  const BTN_SEC = "flex:1;background:var(--bg);border:1px solid var(--border);border-radius:8px;padding:9px;color:var(--text-dim);font-size:12px;cursor:pointer";
  const BTN_PRI = "flex:1;background:var(--accent-dim);border:none;border-radius:8px;padding:9px;color:var(--text);font-size:13px;cursor:pointer;font-weight:600";

  const modal = document.createElement("div");
  modal.className = "edit-modal";
  modal.id = "logoCleanupModal";
  modal.innerHTML = `
    <div class="edit-modal-box">
      <h3>Gi navn til logoer</h3>
      <div id="lcProgress"></div>
      <div id="lcPreview"></div>
      <div id="lcInfo"></div>
      <input type="text" id="lcName" maxlength="${MAX_LOGONAME_LENGTH}" placeholder="Logonavn">
      <span id="lcErr" class="error-text" style="display:none">Navnet er allerede i bruk.</span>
      <div style="display:flex;gap:8px">
        <button id="lcSkip" style="${BTN_SEC}">Hopp over</button>
        <button id="lcSave" style="${BTN_PRI}">Lagre og neste</button>
      </div>
      <div style="display:flex;gap:8px">
        <button id="lcBackup" style="${BTN_SEC}">⬇ Last ned sikkerhetskopi</button>
        <button id="lcClose" style="${BTN_SEC}">Lukk</button>
      </div>
    </div>`;
  document.body.appendChild(modal);

  // ── Inngang: knapp i Sorter-panelet ─────────────────────────
  const entryBtn = document.createElement("button");
  entryBtn.style.cssText = BTN_SEC + ";width:100%;flex:none";
  $("downloadLinks").before(entryBtn);

  // ── Logikk ──────────────────────────────────────────────────
  let queue = [], pos = 0, named = 0;

  // Kandidater: SVG i icon og ingen gyldig logoRef, gruppert på lik SVG
  function findGroups() {
    const groups = new Map();
    shortcuts.forEach(sc => {
      if (sc.logoRef && Object.hasOwn(logos, sc.logoRef)) return;
      if (typeof sc.icon !== "string" || !sc.icon.trimStart().startsWith("<")) return;
      const key = norm(sc.icon);
      if (!groups.has(key)) groups.set(key, { svg: sc.icon.trim(), members: [] });
      groups.get(key).members.push(sc);
    });
    return [...groups.values()];
  }

  // Forslag fra domenet; #2, #3 ... hvis det er tatt (to ulike logoer for samme side)
  function suggestName(group) {
    let base = "";
    for (const sc of group.members) { base = hostOf(sc.url); if (base) break; }
    base = (base || "logo").slice(0, MAX_LOGONAME_LENGTH);
    return erLogoDuplikat(base) ? duplicateNameCountAdd(base) : base;
  }

  function validate() {
    const v = $("lcName").value.trim();
    const dup = v !== "" && erLogoDuplikat(v);
    $("lcErr").style.display = dup ? "block" : "none";
    $("lcName").classList.toggle("error", dup);
    $("lcSave").disabled = v === "" || dup;
  }

  function show() {
    if (pos >= queue.length) return finish();
    const g = queue[pos];
    const first = g.members[0];

    $("lcProgress").textContent = `${pos + 1} / ${queue.length}`;

    const pv = $("lcPreview");
    pv.innerHTML = "";
    pv.appendChild(renderIcon(g.svg, first.iconFill, first.iconBg, first.iconPadding));

    const names = g.members.map(m => m.name);
    $("lcInfo").textContent =
      `Brukt av ${names.length} snarvei${names.length !== 1 ? "er" : ""}: ` +
      names.slice(0, 4).join(", ") + (names.length > 4 ? ` +${names.length - 4}` : "");

    $("lcName").value = suggestName(g);
    validate();
    $("lcName").focus();
    $("lcName").select();
  }

  function save() {
    const name = $("lcName").value.trim().slice(0, MAX_LOGONAME_LENGTH);
    if (!name || erLogoDuplikat(name)) return;
    const g = queue[pos];

    PushNewLogo(name, g.svg);
    g.members.forEach(sc => { sc.logoRef = name; sc.icon = ""; });
    saveData();
    renderGrid();
    if (activeFolderId) renderFolderOverlay(activeFolderId);

    named++; pos++;
    show();
  }

  function skip() { pos++; show(); }

  function toast(msg) {
    const t = document.createElement("div");
    t.id = "lcToast";
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => { t.style.opacity = "0"; }, 2000);
    setTimeout(() => t.remove(), 2500);
  }

  function closeModal() {
    modal.classList.remove("open");
    refreshEntryBtn();
  }

  function finish() {
    closeModal();
    if (named) toast(`✓ ${named} logo${named !== 1 ? "er" : ""} navngitt`);
  }

  function start() {
    queue = findGroups();
    pos = 0; named = 0;
    if (!queue.length) return;
    modal.classList.add("open");
    show();
  }

  function refreshEntryBtn() {
    const n = findGroups().length;
    entryBtn.textContent = `🏷 Gi navn til eksisterende logoer (${n})`;
    entryBtn.style.display = n ? "" : "none";
  }

  // ── Hendelser ───────────────────────────────────────────────
  entryBtn.addEventListener("click", start);
  $("reorderBtn").addEventListener("click", refreshEntryBtn); // oppdater antall når panelet åpnes
  $("lcName").addEventListener("input", validate);
  $("lcName").addEventListener("keydown", e => { if (e.key === "Enter" && !$("lcSave").disabled) save(); });
  $("lcSave").addEventListener("click", save);
  $("lcSkip").addEventListener("click", skip);
  $("lcClose").addEventListener("click", closeModal);
  $("lcBackup").addEventListener("click", () => $("downloadLinks").click()); // bruker eksisterende eksport

  refreshEntryBtn();
})();
