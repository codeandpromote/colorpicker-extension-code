/* =====================================================
   BEST COLOR PICKER — Main Script
   ===================================================== */

'use strict';

// =====================================================
// COLOR CONVERSION UTILITIES
// =====================================================

const Color = {
  // HSV -> RGB
  hsvToRgb(h, s, v) {
    s /= 100; v /= 100;
    const i = Math.floor(h / 60) % 6;
    const f = h / 60 - Math.floor(h / 60);
    const p = v * (1 - s);
    const q = v * (1 - f * s);
    const t = v * (1 - (1 - f) * s);
    const m = [[v,t,p],[q,v,p],[p,v,t],[p,q,v],[t,p,v],[v,p,q]][i];
    return { r: Math.round(m[0]*255), g: Math.round(m[1]*255), b: Math.round(m[2]*255) };
  },

  // RGB -> HSV
  rgbToHsv(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r,g,b), min = Math.min(r,g,b);
    const d = max - min;
    let h = 0, s = max === 0 ? 0 : d / max, v = max;
    if (d !== 0) {
      if (max === r) h = ((g - b) / d + 6) % 6;
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h *= 60;
    }
    return { h: Math.round(h), s: Math.round(s * 100), v: Math.round(v * 100) };
  },

  // RGB -> HSL
  rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r,g,b), min = Math.min(r,g,b);
    let h = 0, s = 0, l = (max + min) / 2;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
      else if (max === g) h = ((b - r) / d + 2) / 6;
      else h = ((r - g) / d + 4) / 6;
    }
    return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
  },

  // HSL -> RGB
  hslToRgb(h, s, l) {
    s /= 100; l /= 100;
    const k = n => (n + h / 30) % 12;
    const a = s * Math.min(l, 1 - l);
    const f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
    return { r: Math.round(f(0)*255), g: Math.round(f(8)*255), b: Math.round(f(4)*255) };
  },

  // RGB -> HEX
  rgbToHex(r, g, b) {
    return '#' + [r, g, b].map(v => v.toString(16).padStart(2,'0')).join('');
  },

  // HEX -> RGB
  hexToRgb(hex) {
    const clean = hex.replace('#', '');
    if (clean.length === 3) {
      const r = parseInt(clean[0]+clean[0], 16);
      const g = parseInt(clean[1]+clean[1], 16);
      const b = parseInt(clean[2]+clean[2], 16);
      return { r, g, b };
    }
    if (clean.length === 6) {
      return {
        r: parseInt(clean.substring(0,2), 16),
        g: parseInt(clean.substring(2,4), 16),
        b: parseInt(clean.substring(4,6), 16)
      };
    }
    return null;
  },

  // RGB -> CMYK
  rgbToCmyk(r, g, b) {
    if (r === 0 && g === 0 && b === 0) return { c: 0, m: 0, y: 0, k: 100 };
    r /= 255; g /= 255; b /= 255;
    const k = 1 - Math.max(r, g, b);
    const c = (1 - r - k) / (1 - k);
    const m = (1 - g - k) / (1 - k);
    const y = (1 - b - k) / (1 - k);
    return { c: Math.round(c*100), m: Math.round(m*100), y: Math.round(y*100), k: Math.round(k*100) };
  },

  // CMYK -> RGB
  cmykToRgb(c, m, y, k) {
    c /= 100; m /= 100; y /= 100; k /= 100;
    return {
      r: Math.round(255 * (1-c) * (1-k)),
      g: Math.round(255 * (1-m) * (1-k)),
      b: Math.round(255 * (1-y) * (1-k))
    };
  },

  // Relative luminance (WCAG)
  luminance(r, g, b) {
    const sRGB = [r, g, b].map(v => {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * sRGB[0] + 0.7152 * sRGB[1] + 0.0722 * sRGB[2];
  },

  // Contrast ratio (WCAG)
  contrast(rgb1, rgb2) {
    const l1 = this.luminance(rgb1.r, rgb1.g, rgb1.b);
    const l2 = this.luminance(rgb2.r, rgb2.g, rgb2.b);
    const lighter = Math.max(l1, l2);
    const darker = Math.min(l1, l2);
    return (lighter + 0.05) / (darker + 0.05);
  },

  // Color blindness simulation matrices
  blindnessSimulate(r, g, b, type) {
    const matrices = {
      protanopia:   [[0.567,0.433,0],[0.558,0.442,0],[0,0.242,0.758]],
      deuteranopia: [[0.625,0.375,0],[0.700,0.300,0],[0,0.300,0.700]],
      tritanopia:   [[0.950,0.050,0],[0,0.433,0.567],[0,0.475,0.525]],
      achromatopsia:[[0.299,0.587,0.114],[0.299,0.587,0.114],[0.299,0.587,0.114]]
    };
    const m = matrices[type];
    if (!m) return { r, g, b };
    const rn = m[0][0]*r + m[0][1]*g + m[0][2]*b;
    const gn = m[1][0]*r + m[1][1]*g + m[1][2]*b;
    const bn = m[2][0]*r + m[2][1]*g + m[2][2]*b;
    return {
      r: Math.min(255, Math.max(0, Math.round(rn))),
      g: Math.min(255, Math.max(0, Math.round(gn))),
      b: Math.min(255, Math.max(0, Math.round(bn)))
    };
  },

  // Adjust HSV saturation/value
  hsvAdjusted(h, s, v, ds, dv) {
    return { h, s: Math.min(100, Math.max(0, s + ds)), v: Math.min(100, Math.max(0, v + dv)) };
  },

  // Get tints & shades array
  getTintsShades(h, s, v, count = 9) {
    const result = [];
    for (let i = 0; i < count; i++) {
      const factor = i / (count - 1);
      const sv = Math.round((1 - factor) * 100);
      const vv = Math.round(30 + factor * 70);
      result.push({ h, s: Math.round(s * (1 - factor * 0.3)), v: vv });
    }
    return result;
  },

  // Color temperature estimation
  colorTemp(r, g, b) {
    const warmth = (r - b) / 255;
    return Math.max(0, Math.min(1, 0.5 + warmth * 0.6));
  }
};

// =====================================================
// COLOR NAMING DATABASE (subset of ~200 named colors)
// =====================================================

const COLOR_NAMES = [
  ['#000000','Black'],['#FFFFFF','White'],['#FF0000','Red'],['#00FF00','Lime'],
  ['#0000FF','Blue'],['#FFFF00','Yellow'],['#FF00FF','Magenta'],['#00FFFF','Cyan'],
  ['#808080','Gray'],['#800000','Maroon'],['#808000','Olive'],['#008000','Green'],
  ['#800080','Purple'],['#008080','Teal'],['#000080','Navy'],['#C0C0C0','Silver'],
  ['#FFA500','Orange'],['#A52A2A','Brown'],['#FFC0CB','Pink'],['#FFD700','Gold'],
  ['#F0E68C','Khaki'],['#E6E6FA','Lavender'],['#FFF8DC','Cornsilk'],['#DC143C','Crimson'],
  ['#FF7F50','Coral'],['#40E0D0','Turquoise'],['#EE82EE','Violet'],['#DA70D6','Orchid'],
  ['#FA8072','Salmon'],['#F4A460','Sandy Brown'],['#D2691E','Chocolate'],['#CD853F','Peru'],
  ['#DEB887','Burlywood'],['#F5DEB3','Wheat'],['#FFFACD','Lemon Chiffon'],['#98FB98','Pale Green'],
  ['#AFEEEE','Pale Turquoise'],['#DB7093','Pale Violet Red'],['#FF69B4','Hot Pink'],
  ['#FF1493','Deep Pink'],['#7B68EE','Medium Slate Blue'],['#9370DB','Medium Purple'],
  ['#BA55D3','Medium Orchid'],['#3CB371','Medium Sea Green'],['#20B2AA','Light Sea Green'],
  ['#87CEEB','Sky Blue'],['#6495ED','Cornflower Blue'],['#4682B4','Steel Blue'],
  ['#1E90FF','Dodger Blue'],['#00CED1','Dark Turquoise'],['#00FA9A','Medium Spring Green'],
  ['#7CFC00','Lawn Green'],['#32CD32','Lime Green'],['#228B22','Forest Green'],
  ['#006400','Dark Green'],['#2E8B57','Sea Green'],['#90EE90','Light Green'],
  ['#00FF7F','Spring Green'],['#66CDAA','Medium Aquamarine'],['#7FFFD4','Aquamarine'],
  ['#556B2F','Dark Olive Green'],['#6B8E23','Olive Drab'],['#BDB76B','Dark Khaki'],
  ['#F5F5DC','Beige'],['#FFDEAD','Navajo White'],['#D2B48C','Tan'],
  ['#BC8F8F','Rosy Brown'],['#C9A84C','Dark Goldenrod'],['#DAA520','Goldenrod'],
  ['#B8860B','Dark Goldenrod'],['#FFF0F5','Lavender Blush'],['#FF6347','Tomato'],
  ['#FF4500','Orange Red'],['#FF8C00','Dark Orange'],['#F08080','Light Coral'],
  ['#E9967A','Dark Salmon'],['#FFA07A','Light Salmon'],['#FF7F7F','Light Red'],
  ['#CD5C5C','Indian Red'],['#8B0000','Dark Red'],['#B22222','Firebrick'],
  ['#2F4F4F','Dark Slate Gray'],['#696969','Dim Gray'],['#778899','Light Slate Gray'],
  ['#708090','Slate Gray'],['#A9A9A9','Dark Gray'],['#D3D3D3','Light Gray'],
  ['#DCDCDC','Gainsboro'],['#F5F5F5','White Smoke'],['#F8F8FF','Ghost White'],
  ['#191970','Midnight Blue'],['#00008B','Dark Blue'],['#0000CD','Medium Blue'],
  ['#4169E1','Royal Blue'],['#6A5ACD','Slate Blue'],['#483D8B','Dark Slate Blue'],
  ['#8B008B','Dark Magenta'],['#9932CC','Dark Orchid'],['#9400D3','Dark Violet'],
  ['#8A2BE2','Blue Violet'],['#4B0082','Indigo'],['#6F4E37','Coffee'],
  ['#D4A853','Warm Gold'],['#E8C16E','Light Gold'],['#B8860B','Dark Goldenrod'],
];

function findColorName(hex) {
  const rgb = Color.hexToRgb(hex.substring(0,7));
  if (!rgb) return 'Custom';
  let minDist = Infinity, name = 'Custom';
  for (const [nHex, nName] of COLOR_NAMES) {
    const nRgb = Color.hexToRgb(nHex);
    const d = Math.sqrt(
      (rgb.r-nRgb.r)**2 + (rgb.g-nRgb.g)**2 + (rgb.b-nRgb.b)**2
    );
    if (d < minDist) { minDist = d; name = nName; }
  }
  return name;
}

// =====================================================
// STATE
// =====================================================

let state = {
  h: 38, s: 61, v: 83, a: 100, // current HSV + alpha
  currentFormat: 'hex',
  currentHarmony: 'complementary',
  currentExportFormat: 'css',
  currentExportSource: 'current',
  exportVarName: 'brand-gold',
  gradientStops: [
    { pos: 0, hex: '#D4A853' },
    { pos: 100, hex: '#6B3FA0' }
  ],
  gradientType: 'linear',
  gradientAngle: 90,
  selectedStopIndex: 0,
  contrastFg: { r: 255, g: 255, b: 255 },
  contrastBg: { r: 212, g: 168, b: 83 },
  colorHistory: [],
  draggingField: false,
  draggingHue: false,
  draggingAlpha: false,
  draggingGradientStop: false,
};

// =====================================================
// DOM REFERENCES
// =====================================================

const $ = id => document.getElementById(id);

const colorField = $('colorField');
const fieldCursor = $('fieldCursor');
const hueSliderCanvas = $('hueSlider');
const hueThumb = $('hueThumb');
const alphaSliderCanvas = $('alphaSlider');
const alphaThumb = $('alphaThumb');
const swatchInner = $('swatchInner');
const colorName = $('colorName');
const colorCodeMini = $('colorCodeMini');
const hueValue = $('hueValue');
const alphaValue = $('alphaValue');
const hexInput = $('hexInput');
const toast = $('toast');

// =====================================================
// CANVAS RENDERING
// =====================================================

function renderColorField() {
  const ctx = colorField.getContext('2d');
  const w = colorField.width;
  const h = colorField.height;
  const { r, g, b } = Color.hsvToRgb(state.h, 100, 100);

  // Saturation gradient (white -> hue color)
  const gradSat = ctx.createLinearGradient(0, 0, w, 0);
  gradSat.addColorStop(0, `rgba(255,255,255,1)`);
  gradSat.addColorStop(1, `rgb(${r},${g},${b})`);
  ctx.fillStyle = gradSat;
  ctx.fillRect(0, 0, w, h);

  // Brightness gradient (transparent -> black)
  const gradBri = ctx.createLinearGradient(0, 0, 0, h);
  gradBri.addColorStop(0, 'rgba(0,0,0,0)');
  gradBri.addColorStop(1, 'rgba(0,0,0,1)');
  ctx.fillStyle = gradBri;
  ctx.fillRect(0, 0, w, h);
}

function renderHueSlider() {
  const ctx = hueSliderCanvas.getContext('2d');
  const w = hueSliderCanvas.width;
  const h = hueSliderCanvas.height;
  const grad = ctx.createLinearGradient(0, 0, w, 0);
  for (let i = 0; i <= 12; i++) {
    const { r, g, b } = Color.hsvToRgb(i * 30, 100, 100);
    grad.addColorStop(i / 12, `rgb(${r},${g},${b})`);
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
}

function renderAlphaSlider() {
  const ctx = alphaSliderCanvas.getContext('2d');
  const w = alphaSliderCanvas.width;
  const h = alphaSliderCanvas.height;

  // Checkerboard
  ctx.clearRect(0, 0, w, h);
  const size = 6;
  for (let x = 0; x < w; x += size) {
    for (let y = 0; y < h; y += size) {
      ctx.fillStyle = ((x + y) / size) % 2 === 0 ? '#555' : '#333';
      ctx.fillRect(x, y, size, size);
    }
  }

  // Alpha gradient
  const { r, g, b } = getCurrentRgb();
  const grad = ctx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, `rgba(${r},${g},${b},0)`);
  grad.addColorStop(1, `rgba(${r},${g},${b},1)`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
}

function updateSliderThumbs() {
  // Hue thumb position
  const huePercent = state.h / 360;
  const hueTrackW = hueSliderCanvas.offsetWidth;
  hueThumb.style.left = (huePercent * hueTrackW) + 'px';

  // Alpha thumb position
  const alphaPercent = state.a / 100;
  const alphaTrackW = alphaSliderCanvas.offsetWidth;
  alphaThumb.style.left = (alphaPercent * alphaTrackW) + 'px';

  hueValue.textContent = Math.round(state.h) + '°';
  alphaValue.textContent = Math.round(state.a) + '%';
}

function updateFieldCursor() {
  const w = colorField.offsetWidth;
  const h = colorField.offsetHeight;
  const x = (state.s / 100) * w;
  const y = (1 - state.v / 100) * h;
  fieldCursor.style.left = x + 'px';
  fieldCursor.style.top = y + 'px';
}

// =====================================================
// STATE -> UI
// =====================================================

function getCurrentRgb() {
  return Color.hsvToRgb(state.h, state.s, state.v);
}

function getCurrentHex() {
  const { r, g, b } = getCurrentRgb();
  return Color.rgbToHex(r, g, b);
}

function updateAllUI() {
  const rgb = getCurrentRgb();
  const hex = Color.rgbToHex(rgb.r, rgb.g, rgb.b);
  const hsl = Color.rgbToHsl(rgb.r, rgb.g, rgb.b);
  const cmyk = Color.rgbToCmyk(rgb.r, rgb.g, rgb.b);
  const alpha = state.a / 100;

  // Swatch
  swatchInner.style.backgroundColor = `rgba(${rgb.r},${rgb.g},${rgb.b},${alpha})`;

  // Color name
  const name = findColorName(hex);
  colorName.textContent = name;
  colorCodeMini.textContent = hex + (state.a < 100 ? Math.round(state.a/100*255).toString(16).padStart(2,'0') : '');

  // Field cursor
  updateFieldCursor();

  // Slider thumbs
  updateSliderThumbs();

  // Re-render alpha slider with new color
  renderAlphaSlider();

  // Field color
  renderColorField();

  // Format values
  if (!document.activeElement || !document.activeElement.classList.contains('value-input')) {
    hexInput.value = hex + (state.a < 100 ? Math.round(state.a/100*255).toString(16).padStart(2,'0') : '');
    $('rgbR').value = rgb.r;
    $('rgbG').value = rgb.g;
    $('rgbB').value = rgb.b;
    $('hslH').value = hsl.h;
    $('hslS').value = hsl.s;
    $('hslL').value = hsl.l;
    $('hsvH').value = state.h;
    $('hsvS').value = state.s;
    $('hsvV').value = state.v;
    $('cmykC').value = cmyk.c;
    $('cmykM').value = cmyk.m;
    $('cmykY').value = cmyk.y;
    $('cmykK').value = cmyk.k;
  }

  // Update palette tab source
  if ($('paletteSwatch')) {
    $('paletteSwatch').style.backgroundColor = hex;
    $('paletteSourceHex').textContent = hex;
  }

  // Update analyze tab
  updateContrastChecker();
  updateBlindnessSimulator(rgb);
  updateColorTemp(rgb);

  // Update export
  updateExportCode();
}

// =====================================================
// INPUT INTERACTION
// =====================================================

// Color Field drag
colorField.addEventListener('mousedown', e => {
  state.draggingField = true;
  handleFieldInteraction(e);
});

document.addEventListener('mousemove', e => {
  if (state.draggingField) handleFieldInteraction(e);
  if (state.draggingHue) handleHueInteraction(e);
  if (state.draggingAlpha) handleAlphaInteraction(e);
  if (state.draggingGradientStop !== false) handleGradientStopDrag(e);
});

document.addEventListener('mouseup', () => {
  if (state.draggingField || state.draggingHue || state.draggingAlpha) {
    saveToHistory();
  }
  state.draggingField = false;
  state.draggingHue = false;
  state.draggingAlpha = false;
  state.draggingGradientStop = false;
});

colorField.addEventListener('touchstart', e => { state.draggingField = true; handleFieldInteraction(e.touches[0]); e.preventDefault(); }, { passive: false });
document.addEventListener('touchmove', e => {
  if (state.draggingField) { handleFieldInteraction(e.touches[0]); e.preventDefault(); }
  if (state.draggingHue) { handleHueInteraction(e.touches[0]); e.preventDefault(); }
  if (state.draggingAlpha) { handleAlphaInteraction(e.touches[0]); e.preventDefault(); }
}, { passive: false });
document.addEventListener('touchend', () => {
  state.draggingField = false; state.draggingHue = false; state.draggingAlpha = false;
  saveToHistory();
});

function handleFieldInteraction(e) {
  const rect = colorField.getBoundingClientRect();
  const x = Math.max(0, Math.min(e.clientX - rect.left, rect.width));
  const y = Math.max(0, Math.min(e.clientY - rect.top, rect.height));
  state.s = Math.round((x / rect.width) * 100);
  state.v = Math.round((1 - y / rect.height) * 100);
  updateAllUI();
}

// Hue slider drag
hueSliderCanvas.addEventListener('mousedown', e => { state.draggingHue = true; handleHueInteraction(e); });
hueSliderCanvas.addEventListener('touchstart', e => { state.draggingHue = true; handleHueInteraction(e.touches[0]); e.preventDefault(); }, { passive: false });

function handleHueInteraction(e) {
  const rect = hueSliderCanvas.getBoundingClientRect();
  const x = Math.max(0, Math.min(e.clientX - rect.left, rect.width));
  state.h = Math.round((x / rect.width) * 360);
  renderColorField();
  updateAllUI();
}

// Alpha slider drag
alphaSliderCanvas.addEventListener('mousedown', e => { state.draggingAlpha = true; handleAlphaInteraction(e); });
alphaSliderCanvas.addEventListener('touchstart', e => { state.draggingAlpha = true; handleAlphaInteraction(e.touches[0]); e.preventDefault(); }, { passive: false });

function handleAlphaInteraction(e) {
  const rect = alphaSliderCanvas.getBoundingClientRect();
  const x = Math.max(0, Math.min(e.clientX - rect.left, rect.width));
  state.a = Math.round((x / rect.width) * 100);
  updateAllUI();
}

// =====================================================
// FORMAT TAB SWITCHING
// =====================================================

document.querySelectorAll('.fmt-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.fmt-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    state.currentFormat = btn.dataset.format;
    document.querySelectorAll('.format-display').forEach(d => d.classList.remove('active'));
    $(`fmt-${state.currentFormat}`).classList.add('active');
  });
});

// =====================================================
// INPUT FIELD CHANGES
// =====================================================

hexInput.addEventListener('change', () => {
  let v = hexInput.value.trim();
  if (!v.startsWith('#')) v = '#' + v;
  const rgb = Color.hexToRgb(v);
  if (rgb) {
    const hsv = Color.rgbToHsv(rgb.r, rgb.g, rgb.b);
    state.h = hsv.h; state.s = hsv.s; state.v = hsv.v;
    // Extract alpha from 8-digit hex
    if (v.length === 9) {
      state.a = Math.round(parseInt(v.substring(7,9), 16) / 255 * 100);
    }
    updateAllUI();
    saveToHistory();
  }
});

function rgbInputChange() {
  const r = parseInt($('rgbR').value) || 0;
  const g = parseInt($('rgbG').value) || 0;
  const b = parseInt($('rgbB').value) || 0;
  const hsv = Color.rgbToHsv(r, g, b);
  state.h = hsv.h; state.s = hsv.s; state.v = hsv.v;
  updateAllUI();
  saveToHistory();
}
['rgbR','rgbG','rgbB'].forEach(id => $(`${id}`).addEventListener('change', rgbInputChange));

function hslInputChange() {
  const h = parseInt($('hslH').value) || 0;
  const s = parseInt($('hslS').value) || 0;
  const l = parseInt($('hslL').value) || 0;
  const rgb = Color.hslToRgb(h, s, l);
  const hsv = Color.rgbToHsv(rgb.r, rgb.g, rgb.b);
  state.h = hsv.h; state.s = hsv.s; state.v = hsv.v;
  updateAllUI();
  saveToHistory();
}
['hslH','hslS','hslL'].forEach(id => $(id).addEventListener('change', hslInputChange));

function hsvInputChange() {
  state.h = parseInt($('hsvH').value) || 0;
  state.s = parseInt($('hsvS').value) || 0;
  state.v = parseInt($('hsvV').value) || 0;
  updateAllUI();
  saveToHistory();
}
['hsvH','hsvS','hsvV'].forEach(id => $(id).addEventListener('change', hsvInputChange));

function cmykInputChange() {
  const c = parseInt($('cmykC').value) || 0;
  const m = parseInt($('cmykM').value) || 0;
  const y = parseInt($('cmykY').value) || 0;
  const k = parseInt($('cmykK').value) || 0;
  const rgb = Color.cmykToRgb(c, m, y, k);
  const hsv = Color.rgbToHsv(rgb.r, rgb.g, rgb.b);
  state.h = hsv.h; state.s = hsv.s; state.v = hsv.v;
  updateAllUI();
  saveToHistory();
}
['cmykC','cmykM','cmykY','cmykK'].forEach(id => $(id).addEventListener('change', cmykInputChange));

// =====================================================
// COPY BUTTONS
// =====================================================

document.querySelectorAll('.copy-btn[data-copy]').forEach(btn => {
  btn.addEventListener('click', () => {
    const format = btn.dataset.copy;
    const text = getFormattedColor(format);
    copyToClipboard(text);
    showToast(`Copied ${format.toUpperCase()}!`);
  });
});

function getFormattedColor(format) {
  const rgb = getCurrentRgb();
  const hex = getCurrentHex();
  const a = state.a / 100;
  switch (format) {
    case 'hex': return hex + (state.a < 100 ? Math.round(state.a/100*255).toString(16).padStart(2,'0') : '');
    case 'rgb': return state.a < 100
      ? `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${a.toFixed(2)})`
      : `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`;
    case 'hsl': {
      const hsl = Color.rgbToHsl(rgb.r, rgb.g, rgb.b);
      return state.a < 100
        ? `hsla(${hsl.h}, ${hsl.s}%, ${hsl.l}%, ${a.toFixed(2)})`
        : `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`;
    }
    case 'hsv': return `hsv(${state.h}, ${state.s}%, ${state.v}%)`;
    case 'cmyk': {
      const c = Color.rgbToCmyk(rgb.r, rgb.g, rgb.b);
      return `cmyk(${c.c}%, ${c.m}%, ${c.y}%, ${c.k}%)`;
    }
    default: return hex;
  }
}

async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const el = document.createElement('textarea');
    el.value = text;
    document.body.appendChild(el);
    el.select();
    document.execCommand('copy');
    document.body.removeChild(el);
  }
}

function showToast(msg) {
  toast.textContent = msg || 'Copied!';
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 2000);
}

// =====================================================
// EYEDROPPER
// =====================================================

$('btnEyedropper').addEventListener('click', async () => {
  if (!window.EyeDropper) {
    showToast('EyeDropper not supported in this browser');
    return;
  }
  try {
    const eyeDropper = new window.EyeDropper();
    const result = await eyeDropper.open();
    const hex = result.sRGBHex;
    const rgb = Color.hexToRgb(hex);
    if (rgb) {
      const hsv = Color.rgbToHsv(rgb.r, rgb.g, rgb.b);
      state.h = hsv.h; state.s = hsv.s; state.v = hsv.v; state.a = 100;
      updateAllUI();
      saveToHistory();
      showToast('Color picked!');
    }
  } catch (err) {
    // User cancelled
  }
});

// =====================================================
// PAGE COLORS EXTRACTION
// =====================================================

$('btnPageColors').addEventListener('click', async () => {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    chrome.tabs.sendMessage(tab.id, { type: 'GET_PAGE_COLORS' }, (response) => {
      if (chrome.runtime.lastError || !response) {
        showToast('Cannot access this page');
        return;
      }
      // Switch to palette tab and show page colors
      switchTab('palette');
      renderPageColors(response.colors);
    });
  } catch (err) {
    showToast('Cannot access page');
  }
});

$('btnExtractPage') && $('btnExtractPage').addEventListener('click', async () => {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    chrome.tabs.sendMessage(tab.id, { type: 'GET_PAGE_COLORS' }, (response) => {
      if (chrome.runtime.lastError || !response) {
        showToast('Cannot access this page');
        return;
      }
      renderPageColors(response.colors);
    });
  } catch (err) {
    showToast('Cannot access page');
  }
});

function renderPageColors(colors) {
  const grid = $('pageColorsGrid');
  if (!colors || colors.length === 0) {
    grid.innerHTML = '<div class="empty-state-mini">No colors found on this page</div>';
    return;
  }
  grid.innerHTML = '';
  colors.forEach(hex => {
    const sw = document.createElement('div');
    sw.className = 'history-swatch';
    sw.style.backgroundColor = hex;
    sw.title = hex;
    sw.addEventListener('click', () => {
      const rgb = Color.hexToRgb(hex);
      if (rgb) {
        const hsv = Color.rgbToHsv(rgb.r, rgb.g, rgb.b);
        state.h = hsv.h; state.s = hsv.s; state.v = hsv.v;
        updateAllUI();
        switchTab('picker');
      }
    });
    grid.appendChild(sw);
  });
}

// =====================================================
// TAB SWITCHING
// =====================================================

document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});

function switchTab(tabName) {
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === tabName));
  document.querySelectorAll('.tab-pane').forEach(p => p.classList.toggle('active', p.id === `tab-${tabName}`));

  if (tabName === 'palette') updatePaletteTab();
  if (tabName === 'analyze') {
    const rgb = getCurrentRgb();
    updateBlindnessSimulator(rgb);
    updateContrastChecker();
  }
  if (tabName === 'gradient') updateGradientTab();
  if (tabName === 'export') updateExportCode();
}

// =====================================================
// COLOR HISTORY
// =====================================================

function saveToHistory() {
  const hex = getCurrentHex();
  const rgb = getCurrentRgb();
  const color = { hex, r: rgb.r, g: rgb.g, b: rgb.b };

  state.colorHistory = state.colorHistory.filter(c => c.hex !== hex);
  state.colorHistory.unshift(color);
  state.colorHistory = state.colorHistory.slice(0, 24);

  chrome.storage.local.set({ colorHistory: state.colorHistory });
  renderHistory();

  chrome.runtime.sendMessage({ type: 'COLOR_PICKED', color });
}

function renderHistory() {
  const grid = $('historyGrid');
  grid.innerHTML = '';
  state.colorHistory.forEach(c => {
    const sw = document.createElement('div');
    sw.className = 'history-swatch';
    sw.style.backgroundColor = c.hex;
    sw.title = c.hex;
    sw.addEventListener('click', () => {
      const hsv = Color.rgbToHsv(c.r, c.g, c.b);
      state.h = hsv.h; state.s = hsv.s; state.v = hsv.v;
      updateAllUI();
    });
    grid.appendChild(sw);
  });
}

$('btnClearHistory').addEventListener('click', () => {
  state.colorHistory = [];
  chrome.storage.local.set({ colorHistory: [] });
  renderHistory();
});

// =====================================================
// PALETTE / HARMONY TAB
// =====================================================

document.querySelectorAll('.harmony-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.harmony-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    state.currentHarmony = btn.dataset.harmony;
    updatePaletteTab();
  });
});

$('btnPickForPalette') && $('btnPickForPalette').addEventListener('click', () => switchTab('picker'));

function getHarmonyColors(h, s, v) {
  const harmonies = {
    complementary: [{ h, s, v }, { h: (h + 180) % 360, s, v }],
    analogous: [
      { h: (h - 30 + 360) % 360, s, v },
      { h, s, v },
      { h: (h + 30) % 360, s, v }
    ],
    triadic: [
      { h, s, v },
      { h: (h + 120) % 360, s, v },
      { h: (h + 240) % 360, s, v }
    ],
    split: [
      { h, s, v },
      { h: (h + 150) % 360, s, v },
      { h: (h + 210) % 360, s, v }
    ],
    square: [
      { h, s, v },
      { h: (h + 90) % 360, s, v },
      { h: (h + 180) % 360, s, v },
      { h: (h + 270) % 360, s, v }
    ],
    tetradic: [
      { h, s, v },
      { h: (h + 60) % 360, s, v },
      { h: (h + 180) % 360, s, v },
      { h: (h + 240) % 360, s, v }
    ]
  };
  return (harmonies[state.currentHarmony] || harmonies.complementary).map(c => {
    const rgb = Color.hsvToRgb(c.h, c.s, c.v);
    return { ...c, hex: Color.rgbToHex(rgb.r, rgb.g, rgb.b) };
  });
}

function updatePaletteTab() {
  const harmonies = getHarmonyColors(state.h, state.s, state.v);
  const display = $('harmonyDisplay');
  display.innerHTML = '';

  harmonies.forEach(c => {
    const sw = document.createElement('div');
    sw.className = 'harmony-swatch';
    sw.innerHTML = `
      <div class="harmony-color-block" style="background:${c.hex}"></div>
      <div class="harmony-swatch-hex">${c.hex}</div>
    `;
    sw.addEventListener('click', () => {
      state.h = c.h; state.s = c.s; state.v = c.v;
      updateAllUI();
      copyToClipboard(c.hex);
      showToast('Copied!');
    });
    display.appendChild(sw);
  });

  // Tints & shades
  renderShades();
}

function renderShades() {
  const row = $('shadesRow');
  row.innerHTML = '';
  const count = 11;
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const v = Math.round(10 + t * 90);
    const s = Math.round(state.s * (0.2 + (1 - Math.abs(t - 0.5) * 2) * 0.8));
    const rgb = Color.hsvToRgb(state.h, Math.min(100, s + 10), v);
    const hex = Color.rgbToHex(rgb.r, rgb.g, rgb.b);
    const block = document.createElement('div');
    block.className = 'shade-block';
    block.style.backgroundColor = hex;
    block.dataset.hex = hex;
    block.title = hex;
    block.addEventListener('click', () => {
      state.h = state.h;
      state.s = Math.min(100, s + 10);
      state.v = v;
      updateAllUI();
      copyToClipboard(hex);
      showToast('Copied!');
    });
    row.appendChild(block);
  }
}

// =====================================================
// GRADIENT TAB
// =====================================================

document.querySelectorAll('.seg-btn[data-gtype]').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.seg-btn[data-gtype]').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    state.gradientType = btn.dataset.gtype;
    $('angleControl').style.display = state.gradientType === 'linear' ? 'flex' : 'none';
    updateGradientTab();
  });
});

$('gradientAngle').addEventListener('input', () => {
  state.gradientAngle = parseInt($('gradientAngle').value) || 0;
  updateGradientTab();
});

$('btnAddStop').addEventListener('click', () => {
  // Insert new stop at midpoint
  const positions = state.gradientStops.map(s => s.pos).sort((a,b)=>a-b);
  let newPos = 50;
  if (positions.length >= 2) {
    let maxGap = 0, gapStart = 0;
    for (let i = 0; i < positions.length - 1; i++) {
      const gap = positions[i+1] - positions[i];
      if (gap > maxGap) { maxGap = gap; gapStart = positions[i]; }
    }
    newPos = Math.round(gapStart + maxGap / 2);
  }
  const rgb = getCurrentRgb();
  state.gradientStops.push({ pos: newPos, hex: Color.rgbToHex(rgb.r, rgb.g, rgb.b) });
  state.selectedStopIndex = state.gradientStops.length - 1;
  updateGradientTab();
});

$('btnCopyGradient').addEventListener('click', () => {
  copyToClipboard($('gradientCSS').textContent);
  showToast('CSS Copied!');
});

function buildGradientCSS() {
  const stops = [...state.gradientStops].sort((a,b) => a.pos - b.pos);
  const stopsStr = stops.map(s => `${s.hex} ${s.pos}%`).join(', ');
  switch (state.gradientType) {
    case 'linear': return `linear-gradient(${state.gradientAngle}deg, ${stopsStr})`;
    case 'radial': return `radial-gradient(circle, ${stopsStr})`;
    case 'conic': return `conic-gradient(from ${state.gradientAngle}deg, ${stopsStr})`;
    default: return `linear-gradient(${state.gradientAngle}deg, ${stopsStr})`;
  }
}

function updateGradientTab() {
  const css = buildGradientCSS();
  $('gradientPreview').style.background = css;
  $('gradientCSS').textContent = `background: ${css};`;
  renderGradientStopsList();
  renderGradientStopHandles();
}

function renderGradientStopsList() {
  const list = $('gradientStopsList');
  list.innerHTML = '';
  state.gradientStops.forEach((stop, i) => {
    const item = document.createElement('div');
    item.className = 'stop-item' + (i === state.selectedStopIndex ? ' selected' : '');

    const preview = document.createElement('div');
    preview.className = 'stop-color-preview';
    preview.style.backgroundColor = stop.hex;
    preview.addEventListener('click', async () => {
      if (window.EyeDropper) {
        try {
          const ed = new window.EyeDropper();
          const res = await ed.open();
          state.gradientStops[i].hex = res.sRGBHex;
          updateGradientTab();
        } catch {}
      }
    });

    const hexInput = document.createElement('input');
    hexInput.type = 'text';
    hexInput.className = 'value-input mono stop-hex-input';
    hexInput.value = stop.hex;
    hexInput.addEventListener('change', () => {
      let v = hexInput.value;
      if (!v.startsWith('#')) v = '#' + v;
      if (/^#[0-9A-Fa-f]{6}$/.test(v)) {
        state.gradientStops[i].hex = v;
        updateGradientTab();
      }
    });

    const posInput = document.createElement('input');
    posInput.type = 'number';
    posInput.min = 0; posInput.max = 100;
    posInput.className = 'value-input mono stop-position-input small';
    posInput.value = stop.pos;
    posInput.addEventListener('change', () => {
      state.gradientStops[i].pos = Math.min(100, Math.max(0, parseInt(posInput.value) || 0));
      updateGradientTab();
    });

    const delBtn = document.createElement('button');
    delBtn.className = 'stop-delete-btn';
    delBtn.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`;
    delBtn.addEventListener('click', () => {
      if (state.gradientStops.length > 2) {
        state.gradientStops.splice(i, 1);
        state.selectedStopIndex = Math.min(state.selectedStopIndex, state.gradientStops.length - 1);
        updateGradientTab();
      }
    });

    item.appendChild(preview);
    item.appendChild(hexInput);
    item.appendChild(document.createTextNode('%'));
    item.appendChild(posInput);
    item.appendChild(delBtn);
    item.addEventListener('click', () => {
      state.selectedStopIndex = i;
      renderGradientStopsList();
    });
    list.appendChild(item);
  });
}

function renderGradientStopHandles() {
  const track = $('gradientStopsTrack');
  track.innerHTML = '';
  state.gradientStops.forEach((stop, i) => {
    const handle = document.createElement('div');
    handle.className = 'gradient-stop-handle' + (i === state.selectedStopIndex ? ' selected' : '');
    handle.style.left = stop.pos + '%';
    handle.style.backgroundColor = stop.hex;
    handle.addEventListener('mousedown', e => {
      e.stopPropagation();
      state.selectedStopIndex = i;
      state.draggingGradientStop = i;
      renderGradientStopsList();
    });
    track.appendChild(handle);
  });
}

function handleGradientStopDrag(e) {
  const i = state.draggingGradientStop;
  if (i === false) return;
  const track = $('gradientStopsTrack');
  const rect = track.getBoundingClientRect();
  const x = Math.max(0, Math.min(e.clientX - rect.left, rect.width));
  state.gradientStops[i].pos = Math.round((x / rect.width) * 100);
  updateGradientTab();
}

// =====================================================
// ANALYZE TAB
// =====================================================

function updateContrastChecker() {
  // Use current color as BG by default
  const rgb = getCurrentRgb();
  state.contrastBg = rgb;

  const fgSwatch = $('contrastFgSwatch');
  const bgSwatch = $('contrastBgSwatch');
  const fgInput = $('contrastFgInput');
  const bgInput = $('contrastBgInput');

  if (fgSwatch) fgSwatch.style.backgroundColor = Color.rgbToHex(state.contrastFg.r, state.contrastFg.g, state.contrastFg.b);
  if (bgSwatch) bgSwatch.style.backgroundColor = Color.rgbToHex(state.contrastBg.r, state.contrastBg.g, state.contrastBg.b);

  if (bgInput && document.activeElement !== bgInput) {
    bgInput.value = Color.rgbToHex(state.contrastBg.r, state.contrastBg.g, state.contrastBg.b);
  }

  const ratio = Color.contrast(state.contrastFg, state.contrastBg);
  const ratioEl = $('contrastRatio');
  if (ratioEl) ratioEl.textContent = ratio.toFixed(2) + ':1';

  // WCAG badges
  const checks = {
    'badge-aa-normal': ratio >= 4.5,
    'badge-aa-large': ratio >= 3,
    'badge-aaa-normal': ratio >= 7,
    'badge-aaa-large': ratio >= 4.5,
  };

  Object.entries(checks).forEach(([id, pass]) => {
    const el = $(id);
    if (!el) return;
    el.classList.toggle('pass', pass);
    el.classList.toggle('fail', !pass);
    el.querySelector('.badge-status').textContent = pass ? '✓' : '✗';
  });

  // Preview
  const preview = $('contrastPreview');
  if (preview) {
    const bg = Color.rgbToHex(state.contrastBg.r, state.contrastBg.g, state.contrastBg.b);
    const fg = Color.rgbToHex(state.contrastFg.r, state.contrastFg.g, state.contrastFg.b);
    preview.style.backgroundColor = bg;
    preview.style.color = fg;
  }
}

// Contrast inputs
if ($('contrastFgInput')) {
  $('contrastFgInput').addEventListener('change', () => {
    let v = $('contrastFgInput').value;
    if (!v.startsWith('#')) v = '#' + v;
    const rgb = Color.hexToRgb(v);
    if (rgb) { state.contrastFg = rgb; updateContrastChecker(); }
  });
}

if ($('contrastBgInput')) {
  $('contrastBgInput').addEventListener('change', () => {
    let v = $('contrastBgInput').value;
    if (!v.startsWith('#')) v = '#' + v;
    const rgb = Color.hexToRgb(v);
    if (rgb) {
      state.contrastBg = rgb;
      const hsv = Color.rgbToHsv(rgb.r, rgb.g, rgb.b);
      state.h = hsv.h; state.s = hsv.s; state.v = hsv.v;
      updateAllUI();
    }
  });
}

function updateBlindnessSimulator(rgb) {
  const grid = $('blindnessGrid');
  if (!grid) return;
  const types = [
    { key: 'protanopia', label: 'Protanopia', sub: 'Red-blind' },
    { key: 'deuteranopia', label: 'Deuteranopia', sub: 'Green-blind' },
    { key: 'tritanopia', label: 'Tritanopia', sub: 'Blue-blind' },
    { key: 'achromatopsia', label: 'Achromatopsia', sub: 'No color' },
  ];

  grid.innerHTML = '';
  types.forEach(type => {
    const sim = Color.blindnessSimulate(rgb.r, rgb.g, rgb.b, type.key);
    const hex = Color.rgbToHex(sim.r, sim.g, sim.b);
    const item = document.createElement('div');
    item.className = 'blindness-item';
    item.innerHTML = `
      <div class="blindness-swatch" style="background:${hex}"></div>
      <div class="blindness-info">
        <div class="blindness-name">${type.label}</div>
        <div class="blindness-hex">${hex} · ${type.sub}</div>
      </div>
    `;
    item.addEventListener('click', () => {
      copyToClipboard(hex);
      showToast('Copied!');
    });
    grid.appendChild(item);
  });
}

function updateColorTemp(rgb) {
  const indicator = $('tempIndicator');
  const tempValueEl = $('tempValue');
  if (!indicator) return;
  const t = Color.colorTemp(rgb.r, rgb.g, rgb.b);
  indicator.style.left = (t * 100) + '%';

  let label;
  if (t < 0.25) label = 'Deep Cool Blue';
  else if (t < 0.4) label = 'Cool';
  else if (t < 0.6) label = 'Neutral';
  else if (t < 0.75) label = 'Warm';
  else label = 'Warm Golden';
  if (tempValueEl) tempValueEl.textContent = label;
}

// =====================================================
// EXPORT TAB
// =====================================================

document.querySelectorAll('.efmt-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.efmt-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    state.currentExportFormat = btn.dataset.efmt;
    updateExportCode();
  });
});

document.querySelectorAll('.seg-btn[data-esrc]').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.seg-btn[data-esrc]').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    state.currentExportSource = btn.dataset.esrc;
    updateExportCode();
  });
});

$('exportVarName') && $('exportVarName').addEventListener('input', () => {
  state.exportVarName = $('exportVarName').value || 'color';
  updateExportCode();
});

function getExportColors() {
  const current = getCurrentHex();
  const currentRgb = getCurrentRgb();
  const currentHsl = Color.rgbToHsl(currentRgb.r, currentRgb.g, currentRgb.b);

  if (state.currentExportSource === 'current') {
    return [{ hex: current, rgb: currentRgb, hsl: currentHsl, name: state.exportVarName || 'color' }];
  }
  if (state.currentExportSource === 'history') {
    return state.colorHistory.slice(0, 12).map((c, i) => ({
      hex: c.hex,
      rgb: { r: c.r, g: c.g, b: c.b },
      hsl: Color.rgbToHsl(c.r, c.g, c.b),
      name: `color-${i + 1}`
    }));
  }
  if (state.currentExportSource === 'palette') {
    return getHarmonyColors(state.h, state.s, state.v).map((c, i) => {
      const rgb = Color.hsvToRgb(c.h, c.s, c.v);
      return { hex: c.hex, rgb, hsl: Color.rgbToHsl(rgb.r, rgb.g, rgb.b), name: `palette-${i + 1}` };
    });
  }
  return [];
}

function updateExportCode() {
  const codeEl = $('exportCode');
  if (!codeEl) return;
  const colors = getExportColors();
  let code = '';

  switch (state.currentExportFormat) {
    case 'css':
      code = ':root {\n' + colors.map(c => `  --${c.name}: ${c.hex};`).join('\n') + '\n}';
      break;
    case 'tailwind':
      code = '// tailwind.config.js\nmodule.exports = {\n  theme: {\n    extend: {\n      colors: {\n' +
        colors.map(c => `        '${c.name}': '${c.hex}',`).join('\n') +
        '\n      }\n    }\n  }\n}';
      break;
    case 'scss':
      code = colors.map(c => `$${c.name}: ${c.hex};`).join('\n');
      break;
    case 'json':
      const obj = {};
      colors.forEach(c => {
        obj[c.name] = {
          hex: c.hex,
          rgb: `rgb(${c.rgb.r}, ${c.rgb.g}, ${c.rgb.b})`,
          hsl: `hsl(${c.hsl.h}, ${c.hsl.s}%, ${c.hsl.l}%)`
        };
      });
      code = JSON.stringify(obj, null, 2);
      break;
    case 'sketch':
      code = colors.map(c => {
        return `Name: ${c.name}\nHEX: ${c.hex}\nRGB: ${c.rgb.r}, ${c.rgb.g}, ${c.rgb.b}\nAlpha: 1.0`;
      }).join('\n\n---\n\n');
      break;
  }

  codeEl.textContent = code;
}

$('btnCopyExport').addEventListener('click', () => {
  copyToClipboard($('exportCode').textContent);
  showToast('Exported!');
});

$('btnDownloadExport').addEventListener('click', () => {
  const fmt = state.currentExportFormat;
  const extMap = { css: 'css', tailwind: 'js', scss: 'scss', json: 'json', sketch: 'txt' };
  const content = $('exportCode').textContent;
  const blob = new Blob([content], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `colors.${extMap[fmt] || 'txt'}`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('Downloaded!');
});

// =====================================================
// SETTINGS
// =====================================================

$('btnSettings').addEventListener('click', () => {
  // Create settings overlay if not exists
  let overlay = document.querySelector('.settings-overlay');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.className = 'settings-overlay';
    overlay.innerHTML = `
      <div class="settings-header">
        <span class="settings-title">SETTINGS</span>
        <button class="icon-btn" id="btnCloseSettings">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>
      </div>
      <div class="settings-body">
        <div class="setting-row">
          <div class="setting-label-block">
            <div class="setting-label">Auto-copy on pick</div>
            <div class="setting-desc">Copy HEX automatically when color is picked</div>
          </div>
          <label class="toggle"><input type="checkbox" id="setAutoCopy" checked><span class="toggle-slider"></span></label>
        </div>
        <div class="setting-row">
          <div class="setting-label-block">
            <div class="setting-label">Default format</div>
            <div class="setting-desc">Format to copy when using auto-copy</div>
          </div>
          <select class="value-input small" id="setDefaultFormat" style="width:80px">
            <option value="hex">HEX</option>
            <option value="rgb">RGB</option>
            <option value="hsl">HSL</option>
          </select>
        </div>
        <div class="setting-row">
          <div class="setting-label-block">
            <div class="setting-label">Show color name</div>
            <div class="setting-desc">Display closest named color</div>
          </div>
          <label class="toggle"><input type="checkbox" id="setShowName" checked><span class="toggle-slider"></span></label>
        </div>
        <div style="padding-top:12px;text-align:center">
          <div style="font-size:9px;color:var(--text-3);letter-spacing:0.08em">BEST COLOR PICKER v1.0.0</div>
          <div style="font-size:9px;color:var(--text-3);margin-top:3px">Professional Color Tools for Designers</div>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);
    overlay.querySelector('#btnCloseSettings').addEventListener('click', () => {
      overlay.classList.remove('open');
    });
  }
  overlay.classList.add('open');
});

// =====================================================
// INITIALIZATION
// =====================================================

async function init() {
  // Load saved history
  const stored = await new Promise(res => chrome.storage.local.get(['colorHistory'], res));
  if (stored.colorHistory && stored.colorHistory.length > 0) {
    state.colorHistory = stored.colorHistory;
    renderHistory();
  }

  // Initial render
  renderColorField();
  renderHueSlider();
  renderAlphaSlider();
  updateAllUI();

  // Set canvas sizes to actual rendered sizes
  setTimeout(() => {
    if (colorField.offsetWidth > 0) {
      colorField.width = colorField.offsetWidth;
      colorField.height = colorField.offsetHeight;
      renderColorField();
    }
    if (hueSliderCanvas.offsetWidth > 0) {
      hueSliderCanvas.width = hueSliderCanvas.offsetWidth;
      renderHueSlider();
    }
    if (alphaSliderCanvas.offsetWidth > 0) {
      alphaSliderCanvas.width = alphaSliderCanvas.offsetWidth;
      renderAlphaSlider();
    }
    updateAllUI();
  }, 50);

  // Initialize gradient tab
  updateGradientTab();
}

init();
