// popup.js

const STORAGE_KEY = "snarvei_boxes";

// ── Laste inn og vise lagrede boxes ──────────────────────────
function getBoxes(cb) {
  chrome.storage.local.get([STORAGE_KEY], result => {
    cb(result[STORAGE_KEY] || []);
  });
}

function saveBoxes(boxes, cb) {
  chrome.storage.local.set({ [STORAGE_KEY]: boxes }, cb);
}

function setStatus(msg, color = "#7dd3a8") {
  const el = document.getElementById("statusMsg");
  el.style.color = color;
  el.textContent = msg;
  if (msg) setTimeout(() => { if (el.textContent === msg) el.textContent = ""; }, 2500);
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
      if (svg) { svg.style.width = "20px"; svg.style.height = "20px"; svg.style.fill = "#e8e8ec"; }
    } else {
      iconDiv.textContent = box.icon || "🔗";
    }

    const info = document.createElement("div");
    info.className = "box-info";
    info.innerHTML = `
      <div class="box-name">${escHtml(box.name || "(ingen tittel)")}</div>
      <div class="box-url">${escHtml(box.url)}</div>
    `;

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

    item.appendChild(iconDiv);
    item.appendChild(info);
    item.appendChild(del);
    list.appendChild(item);
  });
}

function escHtml(str) {
  return String(str).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
}

// ── Lytt på meldinger fra content.js (via chrome.tabs.sendMessage) ──
// content.js bruker window.postMessage → vi trenger en mellommann:
// Vi injiserer en kort lytteskript som relayer til runtime
function listenForSave(tabId) {
  // Inject en midlertidig listener som fanger __SNARVEI_SAVE__ og sender til extension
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

// ── Fang snarvei fra siden ───────────────────────────────────
document.getElementById("captureBtn").addEventListener("click", () => {
  chrome.tabs.query({ active: true, currentWindow: true }, tabs => {
    if (!tabs[0]) return;
    const tabId = tabs[0].id;

    // Lytt etter save-melding før vi injiserer content
    listenForSave(tabId);

    chrome.scripting.executeScript({
      target: { tabId },
      files: ["content.js"]
    }, () => {
      if (chrome.runtime.lastError) {
        setStatus("Feil: " + chrome.runtime.lastError.message, "#c0392b");
      }
      // Popup lukkes ikke — bruker ser siden med overlay
      window.close();
    });
  });
});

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
chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === "SNARVEI_SAVE" && msg.payload) {
    getBoxes(boxes => {
      boxes.push(msg.payload);
      saveBoxes(boxes, () => renderBoxes(boxes));
    });
  }
});

// ── Init ────────────────────────────────────────────────────
getBoxes(boxes => renderBoxes(boxes));
