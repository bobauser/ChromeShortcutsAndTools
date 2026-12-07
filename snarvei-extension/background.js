// background.js — service worker
// Relayer SNARVEI_SAVE fra content.js → lagrer direkte i storage
// (popup.js kan lese ut ved neste åpning)

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === "SNARVEI_SAVE" && msg.payload) {
    const KEY = "snarvei_boxes";
    chrome.storage.local.get([KEY], result => {
      const boxes = result[KEY] || [];
      boxes.push(msg.payload);
      chrome.storage.local.set({ [KEY]: boxes }, () => {
        // Vis badge som bekrefter lagring
        if (sender.tab) {
          chrome.action.setBadgeText({ text: String(boxes.length), tabId: sender.tab.id });
          chrome.action.setBadgeBackgroundColor({ color: "#7dd3a8" });
        }
      });
    });
  }
});
