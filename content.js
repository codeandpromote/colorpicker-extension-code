// Content script for Best Color Picker
// Handles communication between the page and the extension

(function() {
  'use strict';

  // Listen for messages from the popup
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === 'GET_PAGE_COLORS') {
      const colors = extractPageColors();
      sendResponse({ colors });
    }
    return true;
  });

  // Extract colors used on the current page
  function extractPageColors() {
    const colorSet = new Set();
    const elements = document.querySelectorAll('*');

    elements.forEach(el => {
      const styles = window.getComputedStyle(el);
      const props = [
        'color', 'backgroundColor', 'borderTopColor',
        'borderRightColor', 'borderBottomColor', 'borderLeftColor',
        'outlineColor', 'textDecorationColor', 'fill', 'stroke'
      ];

      props.forEach(prop => {
        const val = styles[prop];
        if (val && val !== 'rgba(0, 0, 0, 0)' && val !== 'transparent') {
          const hex = rgbToHex(val);
          if (hex) colorSet.add(hex);
        }
      });
    });

    return Array.from(colorSet).slice(0, 48);
  }

  function rgbToHex(rgb) {
    const match = rgb.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
    if (!match) return null;
    const r = parseInt(match[1]);
    const g = parseInt(match[2]);
    const b = parseInt(match[3]);
    return '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');
  }
})();
