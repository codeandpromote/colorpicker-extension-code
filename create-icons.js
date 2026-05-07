#!/usr/bin/env node
// Script to create PNG icons for the extension
// Run: node create-icons.js

const { createCanvas } = require('canvas');
const fs = require('fs');
const path = require('path');

const iconsDir = path.join(__dirname, 'icons');
if (!fs.existsSync(iconsDir)) fs.mkdirSync(iconsDir);

function drawIcon(size) {
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const cx = size / 2, cy = size / 2, r = size * 0.48;

  // Background
  const bg = ctx.createRadialGradient(cx, cy * 0.8, 0, cx, cy, r);
  bg.addColorStop(0, '#1A1028');
  bg.addColorStop(1, '#06060F');
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = bg;
  ctx.fill();

  // Outer ring
  const ring = ctx.createLinearGradient(0, 0, size, size);
  ring.addColorStop(0, '#F5C842');
  ring.addColorStop(0.5, '#D4A853');
  ring.addColorStop(1, '#C9843A');
  ctx.strokeStyle = ring;
  ctx.lineWidth = size > 32 ? 2.5 : 1.5;
  ctx.stroke();

  if (size >= 32) {
    const segColors = ['#FF4444','#FF9900','#FFDD00','#44DD44','#4466FF','#DD44DD'];
    const innerR = r * 0.38, outerR = r * 0.75;
    for (let i = 0; i < 6; i++) {
      const s = (i / 6) * Math.PI * 2 - Math.PI / 2;
      const e = ((i + 1) / 6) * Math.PI * 2 - Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(cx + innerR * Math.cos(s), cy + innerR * Math.sin(s));
      ctx.arc(cx, cy, outerR, s, e);
      ctx.arc(cx, cy, innerR, e, s, true);
      ctx.closePath();
      ctx.fillStyle = segColors[i];
      ctx.fill();
    }
    const cg = ctx.createRadialGradient(cx - innerR * 0.15, cy - innerR * 0.15, 0, cx, cy, innerR * 0.9);
    cg.addColorStop(0, '#FFF0A0');
    cg.addColorStop(0.5, '#F5C842');
    cg.addColorStop(1, '#C9843A');
    ctx.beginPath();
    ctx.arc(cx, cy, innerR * 0.85, 0, Math.PI * 2);
    ctx.fillStyle = cg;
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.55, 0, Math.PI * 2);
    ctx.fillStyle = '#D4A853';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.3, 0, Math.PI * 2);
    ctx.fillStyle = '#06060F';
    ctx.fill();
  }

  return canvas.toBuffer('image/png');
}

[16, 32, 48, 128].forEach(size => {
  const buf = drawIcon(size);
  const outPath = path.join(iconsDir, `icon${size}.png`);
  fs.writeFileSync(outPath, buf);
  console.log(`Created ${outPath}`);
});
console.log('Done!');
