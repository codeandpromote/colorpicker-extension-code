// Background service worker for Best Color Picker

chrome.runtime.onInstalled.addListener(() => {
  // Initialize storage with defaults
  chrome.storage.local.get(['colorHistory', 'savedPalettes'], (result) => {
    if (!result.colorHistory) {
      chrome.storage.local.set({ colorHistory: [] });
    }
    if (!result.savedPalettes) {
      chrome.storage.local.set({ savedPalettes: [] });
    }
  });
});

// Listen for messages from content scripts or popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'COLOR_PICKED') {
    // Store picked color in recent history
    chrome.storage.local.get(['colorHistory'], (result) => {
      const history = result.colorHistory || [];
      const color = message.color;

      // Remove duplicate if exists
      const filtered = history.filter(c => c.hex !== color.hex);
      filtered.unshift(color);

      // Keep only last 24 colors
      const trimmed = filtered.slice(0, 24);
      chrome.storage.local.set({ colorHistory: trimmed });
    });
    sendResponse({ success: true });
  }
  return true;
});
