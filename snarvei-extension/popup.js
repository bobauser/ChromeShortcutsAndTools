// popup.js

const STORAGE_KEY = "snarvei_boxes";

// ── Storage: prøv sync, fall tilbake til local ────────────────
function getBoxes(cb) {
  chrome.storage.sync.get([STORAGE_KEY], result => {
    if (chrome.runtime.lastError) {
      chrome.storage.local.get([STORAGE_KEY], r => cb(r[STORAGE_KEY] || []));
    } else {
      cb(result[STORAGE_KEY] || []);
    }
  });
}

function saveBoxes(boxes, cb) {
  chrome.storage.sync.set({ [STORAGE_KEY]: boxes }, () => {
    if (chrome.runtime.lastError) {
      // Sync-kvote nådd (8KB per key) — fall tilbake til local
      chrome.storage.local.set({ [STORAGE_KEY]: boxes }, cb);
    } else {
      if (cb) cb();
    }
  });
}

// ── Toast øverst i popup ──────────────────────────────────────
function showToast(msg, duration = 2500) {
  const toast = document.getElementById("toast");
  toast.textContent = msg;
  toast.style.display = "block";
  toast.classList.remove("hiding");
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => {
    toast.classList.add("hiding");
    setTimeout(() => { toast.style.display = "none"; toast.classList.remove("hiding"); }, 400);
  }, duration);
}

function setStatus(msg, color = "#7dd3a8") {
  const el = document.getElementById("statusMsg");
  el.style.color = color;
  el.textContent = msg;
  if (msg) setTimeout(() => { if (el.textContent === msg) el.textContent = ""; }, 2500);
}

function escHtml(str) {
  return String(str).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
}

function renderBoxes(boxes) {
  const list = document.getElementById("boxList");
  const count = document.getElementById("boxCount");
  const bulkBtns = document.getElementById("bulkBtns");

  count.textContent = boxes.length;
  bulkBtns.style.display = boxes.length > 0 ? "flex" : "none";

  if (boxes.length === 0) {
    list.innerHTML = '<div class="empty-msg">Ingen lagrede snarveier ennå</div>';
    return;
  }

  list.innerHTML = "";
  boxes.forEach((box, idx) => {
    const item = document.createElement("div");
    item.className = "box-item";

    const iconDiv = document.createElement("div");
    iconDiv.className = "box-icon";
    if (box.icon && box.icon.trim().startsWith("<")) {
      iconDiv.innerHTML = box.icon;
      const svg = iconDiv.querySelector("svg");
      if (svg) { svg.style.width = "16px"; svg.style.height = "16px"; svg.style.fill = "#e8e8ec"; }
    } else {
      iconDiv.textContent = box.icon || "🔗";
    }

    const info = document.createElement("div");
    info.className = "box-info";
    info.innerHTML = `
      <div class="box-name">${escHtml(box.name || "(ingen tittel)")}</div>
      <div class="box-url">${escHtml(box.url)}</div>
    `;

    const actions = document.createElement("div");
    actions.className = "box-actions";

    // Kopier-knapp per element
    const copy = document.createElement("button");
    copy.className = "box-copy";
    copy.title = "Kopier kode";
    copy.textContent = "📋";
    copy.addEventListener("click", () => {
      const kode = JSON.stringify({ url: box.url, name: box.name, icon: box.icon }, null, 2);
      navigator.clipboard.writeText(kode).then(() => {
        copy.textContent = "✓";
        setTimeout(() => { copy.textContent = "📋"; }, 1500);
      });
    });

    const del = document.createElement("button");
    del.className = "box-del";
    del.title = "Slett";
    del.textContent = "✕";
    del.addEventListener("click", () => {
      getBoxes(bs => {
        const updated = bs.filter((_, i) => i !== idx);
        saveBoxes(updated, () => {
          renderBoxes(updated);
          setStatus("Slettet.");
        });
      });
    });

    actions.appendChild(copy);
    actions.appendChild(del);

    item.appendChild(iconDiv);
    item.appendChild(info);
    item.appendChild(actions);
    list.appendChild(item);
  });
}

// ── Fang snarvei fra siden ───────────────────────────────────
document.getElementById("captureBtn").addEventListener("click", () => {
  chrome.tabs.query({ active: true, currentWindow: true }, tabs => {
    if (!tabs[0]) return;
    const tabId = tabs[0].id;

    listenForSave(tabId);

    chrome.scripting.executeScript({
      target: { tabId },
      files: ["content.js"]
    }, () => {
      if (chrome.runtime.lastError) {
        setStatus("Feil: " + chrome.runtime.lastError.message, "#c0392b");
      }
      window.close();
    });
  });
});

// ── Mellommann: relay window.postMessage → chrome.runtime ────
function listenForSave(tabId) {
  chrome.scripting.executeScript({
    target: { tabId },
    func: () => {
      window.addEventListener("message", function handler(e) {
        if (e.data && e.data.type === "__SNARVEI_SAVE__") {
          chrome.runtime.sendMessage({ type: "SNARVEI_SAVE", payload: e.data.payload });
          window.removeEventListener("message", handler);
        }
      });
    }
  });
}

// ── Kopier alle som JSON-array ───────────────────────────────
document.getElementById("copyAllBtn").addEventListener("click", () => {
  getBoxes(boxes => {
    const kode = JSON.stringify(boxes, null, 2);
    navigator.clipboard.writeText(kode).then(() => {
      setStatus("✓ Alle kopiert til utklippstavlen!");
    });
  });
});

// ── Slett alle ──────────────────────────────────────────────
document.getElementById("clearAllBtn").addEventListener("click", () => {
  if (!confirm("Slett alle lagrede snarveier fra pluginen?")) return;
  saveBoxes([], () => {
    renderBoxes([]);
    setStatus("Alle slettet.");
  });
});

// ── Ta imot Save-meldinger fra content.js (via background) ──
// Popup er ofte lukket, background.js håndterer lagring
// Men hvis popup er åpen, oppdater visningen
chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === "SNARVEI_SAVE" && msg.payload) {
    getBoxes(boxes => {
      boxes.push(msg.payload);
      saveBoxes(boxes, () => {
        renderBoxes(boxes);
        showToast("✓ Snarvei lagret!");
      });
    });
  }
});

// ── Init ────────────────────────────────────────────────────
getBoxes(boxes => renderBoxes(boxes));
