// background.js — service worker
// Relayer SNARVEI_SAVE fra content.js → lagrer i storage.sync (med local som fallback)

const KEY = "snarvei_boxes";

function storageGet(cb) {
  chrome.storage.sync.get([KEY], result => {
    if (chrome.runtime.lastError) {
      chrome.storage.local.get([KEY], r => cb(r[KEY] || []));
    } else {
      cb(result[KEY] || []);
    }
  });
}

function storageSet(boxes, cb) {
  chrome.storage.sync.set({ [KEY]: boxes }, () => {
    if (chrome.runtime.lastError) {
      chrome.storage.local.set({ [KEY]: boxes }, cb);
    } else {
      if (cb) cb();
    }
  });
}

chrome.runtime.onMessage.addListener((msg, sender) => {
  if (msg.type === "SNARVEI_SAVE" && msg.payload) {
    storageGet(boxes => {
      boxes.push(msg.payload);
      storageSet(boxes, () => {
        // Oppdater badge
        chrome.action.setBadgeText({ text: String(boxes.length) });
        chrome.action.setBadgeBackgroundColor({ color: "#7dd3a8" });
      });
    });
  }
});

// Vis antall lagrede ved oppstart
chrome.runtime.onStartup.addListener(() => {
  storageGet(boxes => {
    if (boxes.length > 0) {
      chrome.action.setBadgeText({ text: String(boxes.length) });
      chrome.action.setBadgeBackgroundColor({ color: "#7dd3a8" });
    }
  });
});
