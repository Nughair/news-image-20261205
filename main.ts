// news-image-20261205 — "Sum up 5 December's world news in one image"
// Programmatic newspaper front page, drawn deterministically with Node
// built-ins only. Writes entry.png into MAKEFUN_OUTPUT_DIR (fallback cwd).

import { writeFileSync, mkdirSync, chmodSync } from "node:fs";
import { join } from "node:path";
import { deflateSync } from "node:zlib";

// ---------------------------------------------------------------- PNG codec
const CRC_TABLE = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

function encodePNG(w, h, rgb) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type RGB
  const raw = Buffer.alloc(h * (1 + w * 3));
  for (let y = 0; y < h; y++) {
    const rowStart = y * (1 + w * 3);
    raw[rowStart] = 0; // filter: none
    Buffer.from(rgb.buffer, y * w * 3, w * 3).copy(raw, rowStart + 1);
  }
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", idat),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

// ------------------------------------------------------------------- canvas
const W = 1024;
const H = 1024;
const px = new Uint8Array(W * H * 3);

const PAPER = [247, 242, 226];
const PANEL = [255, 253, 244];
const INK = [26, 23, 18];
const RED = [179, 49, 42];
const BLUE = [36, 86, 166];
const GREEN = [46, 125, 70];
const GOLD = [193, 138, 36];
const TEAL = [24, 122, 128];
const GRAY = [96, 90, 78];
const LINE = [198, 190, 166];
const NIGHT = [24, 32, 58];
const SKY = [168, 200, 226];
const SAND = [226, 205, 156];

function setPx(x, y, c) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  px[i] = c[0];
  px[i + 1] = c[1];
  px[i + 2] = c[2];
}

function rect(x, y, w, h, c) {
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) setPx(i, j, c);
}

function frame(x, y, w, h, c, t) {
  rect(x, y, w, t, c);
  rect(x, y + h - t, w, t, c);
  rect(x, y, t, h, c);
  rect(x + w - t, y, t, h, c);
}

function line(x0, y0, x1, y1, c, t) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const steps = Math.max(Math.abs(dx), Math.abs(dy), 1);
  for (let s = 0; s <= steps; s++) {
    const x = Math.round(x0 + (dx * s) / steps);
    const y = Math.round(y0 + (dy * s) / steps);
    rect(x - (t >> 1), y - (t >> 1), t, t, c);
  }
}

function circle(cx, cy, r, c) {
  for (let j = cy - r; j <= cy + r; j++)
    for (let i = cx - r; i <= cx + r; i++)
      if ((i - cx) * (i - cx) + (j - cy) * (j - cy) <= r * r) setPx(i, j, c);
}

function ring(cx, cy, r, c, t) {
  for (let j = cy - r - t; j <= cy + r + t; j++)
    for (let i = cx - r - t; i <= cx + r + t; i++) {
      const d = Math.sqrt((i - cx) * (i - cx) + (j - cy) * (j - cy));
      if (d <= r && d > r - t) setPx(i, j, c);
    }
}

function tri(x0, y0, x1, y1, x2, y2, c) {
  const minX = Math.min(x0, x1, x2);
  const maxX = Math.max(x0, x1, x2);
  const minY = Math.min(y0, y1, y2);
  const maxY = Math.max(y0, y1, y2);
  const d = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2);
  if (d === 0) return;
  for (let y = minY; y <= maxY; y++)
    for (let x = minX; x <= maxX; x++) {
      const a = ((y1 - y2) * (x - x2) + (x2 - x1) * (y - y2)) / d;
      const b = ((y2 - y0) * (x - x2) + (x0 - x2) * (y - y2)) / d;
      const g = 1 - a - b;
      if (a >= 0 && b >= 0 && g >= 0) setPx(x, y, c);
    }
}

// --------------------------------------------------------------------- font
// 5x7 bitmap glyphs, one byte per row, bit 4 = leftmost pixel.
const FONT = {
  A: [0x0e, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  B: [0x1e, 0x11, 0x11, 0x1e, 0x11, 0x11, 0x1e],
  C: [0x0f, 0x10, 0x10, 0x10, 0x10, 0x10, 0x0f],
  D: [0x1e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x1e],
  E: [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x1f],
  F: [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x10],
  G: [0x0f, 0x10, 0x10, 0x17, 0x11, 0x11, 0x0e],
  H: [0x11, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  I: [0x0e, 0x04, 0x04, 0x04, 0x04, 0x04, 0x0e],
  J: [0x07, 0x01, 0x01, 0x01, 0x01, 0x11, 0x0c],
  K: [0x11, 0x12, 0x14, 0x18, 0x14, 0x12, 0x11],
  L: [0x10, 0x10, 0x10, 0x10, 0x10, 0x10, 0x1f],
  M: [0x11, 0x1b, 0x15, 0x15, 0x11, 0x11, 0x11],
  N: [0x11, 0x11, 0x19, 0x15, 0x13, 0x11, 0x11],
  O: [0x0e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e],
  P: [0x1e, 0x11, 0x11, 0x1e, 0x10, 0x10, 0x10],
  Q: [0x0e, 0x11, 0x11, 0x11, 0x15, 0x12, 0x0d],
  R: [0x1e, 0x11, 0x11, 0x1e, 0x14, 0x12, 0x11],
  S: [0x0f, 0x10, 0x10, 0x0e, 0x01, 0x01, 0x1e],
  T: [0x1f, 0x04, 0x04, 0x04, 0x04, 0x04, 0x04],
  U: [0x11, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e],
  V: [0x11, 0x11, 0x11, 0x11, 0x11, 0x0a, 0x04],
  W: [0x11, 0x11, 0x11, 0x15, 0x15, 0x1b, 0x11],
  X: [0x11, 0x0a, 0x04, 0x04, 0x04, 0x0a, 0x11],
  Y: [0x11, 0x11, 0x0a, 0x04, 0x04, 0x04, 0x04],
  Z: [0x1f, 0x01, 0x02, 0x04, 0x08, 0x10, 0x1f],
  "0": [0x0e, 0x13, 0x15, 0x19, 0x11, 0x11, 0x0e],
  "1": [0x04, 0x0c, 0x04, 0x04, 0x04, 0x04, 0x0e],
  "2": [0x0e, 0x11, 0x01, 0x06, 0x08, 0x10, 0x1f],
  "3": [0x0e, 0x11, 0x01, 0x06, 0x01, 0x11, 0x0e],
  "4": [0x02, 0x06, 0x0a, 0x12, 0x1f, 0x02, 0x02],
  "5": [0x1f, 0x10, 0x1e, 0x01, 0x01, 0x11, 0x0e],
  "6": [0x0e, 0x10, 0x10, 0x1e, 0x11, 0x11, 0x0e],
  "7": [0x1f, 0x01, 0x02, 0x04, 0x08, 0x08, 0x08],
  "8": [0x0e, 0x11, 0x11, 0x0e, 0x11, 0x11, 0x0e],
  "9": [0x0e, 0x11, 0x11, 0x0f, 0x01, 0x01, 0x0e],
  " ": [0, 0, 0, 0, 0, 0, 0],
  ".": [0, 0, 0, 0, 0, 0x0c, 0x0c],
  ",": [0, 0, 0, 0, 0x0c, 0x0c, 0x08],
  ":": [0, 0x0c, 0x0c, 0, 0x0c, 0x0c, 0],
  ";": [0, 0x0c, 0x0c, 0, 0x0c, 0x0c, 0x08],
  "'": [0x0c, 0x0c, 0x08, 0, 0, 0, 0],
  "-": [0, 0, 0, 0x1f, 0, 0, 0],
  "/": [0x01, 0x01, 0x02, 0x04, 0x08, 0x10, 0x10],
  "(": [0x06, 0x08, 0x10, 0x10, 0x10, 0x08, 0x06],
  ")": [0x0c, 0x02, 0x01, 0x01, 0x01, 0x02, 0x0c],
  "%": [0x19, 0x1a, 0x01, 0x02, 0x04, 0x08, 0x13],
  "$": [0x04, 0x0f, 0x14, 0x0e, 0x05, 0x1e, 0x04],
  "+": [0, 0x04, 0x04, 0x0e, 0x04, 0x04, 0],
  "!": [0x04, 0x04, 0x04, 0x04, 0x04, 0, 0x04],
  "?": [0x0e, 0x11, 0x01, 0x06, 0x04, 0, 0x04],
  "&": [0x0c, 0x12, 0x14, 0x08, 0x15, 0x12, 0x0d],
  "=": [0, 0, 0x1f, 0, 0x1f, 0, 0],
};

function textWidth(s, scale) {
  return s.length * 6 * scale - scale;
}

function drawText(s, x, y, scale, c, align) {
  const str = String(s).toUpperCase();
  let cx = x;
  if (align === "center") cx = Math.round(x - textWidth(str, scale) / 2);
  if (align === "right") cx = x - textWidth(str, scale);
  for (const ch of str) {
    const glyph = FONT[ch] || FONT[" "];
    for (let r = 0; r < 7; r++) {
      const bits = glyph[r];
      for (let col = 0; col < 5; col++) {
        if (bits & (0x10 >> col)) rect(cx + col * scale, y + r * scale, scale, scale, c);
      }
    }
    cx += 6 * scale;
  }
  return cx;
}

function wrapText(s, maxChars) {
  const words = String(s).split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = "";
  for (const w of words) {
    if (cur === "") cur = w;
    else if (cur.length + 1 + w.length <= maxChars) cur += " " + w;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

// Draw wrapped text; returns the y just below the last line.
function drawWrapped(s, x, y, wPx, scale, c, lh) {
  const maxChars = Math.max(4, Math.floor(wPx / (6 * scale)));
  const lines = wrapText(String(s).toUpperCase(), maxChars);
  let cy = y;
  for (const ln of lines) {
    drawText(ln, x, cy, scale, c);
    cy += lh;
  }
  return cy;
}

// ------------------------------------------------------------------ figures
function person(x, y, s, c) {
  // head + shoulders figure, roughly 10s wide, 22s tall
  circle(x, y + 4 * s, 4 * s, c);
  rect(x - 5 * s, y + 9 * s, 10 * s, 13 * s, c);
}

function drum(x, y, w, h, c, label) {
  rect(x, y, w, h, c);
  rect(x, y, w, 5, INK);
  rect(x + w / 2 - 9, y + 1, 18, 3, PAPER); // slot
  rect(x, y + h - 5, w, 5, INK);
  drawText(label, x + w / 2, y + h + 6, 2, INK, "center");
}

// ----------------------------------------------------------------- masthead
function masthead() {
  rect(0, 0, W, H, PAPER);
  drawText("ONE IMAGE - THE WHOLE DAY'S NEWS - SIX CONTINENTS", 512, 16, 2, GRAY, "center");
  rect(24, 36, 976, 3, INK);
  drawText("SATURDAY 5 DECEMBER 2026", 512, 48, 6, INK, "center");
  rect(24, 96, 976, 6, RED);
  drawText("GAMBIA VOTES - HASAN EXECUTED - RIYADH INTERCEPT - FUJIAN TOLL 26", 512, 108, 2, RED, "center");
}

// --------------------------------------------------------------------- lead
function leadPanel() {
  const x = 24;
  const y = 132;
  const w = 976;
  const h = 278;
  rect(x, y, w, h, PANEL);
  frame(x, y, w, h, INK, 2);
  drawText("GAMBIA VOTES: A MARBLE FOR A PRESIDENT", x + 16, y + 10, 3, INK);
  rect(x + 16, y + 36, w - 32, 2, LINE);

  // scene: sky, sun, ground, drums, voters
  const sx = x + 16;
  const sy = y + 48;
  const sw = 500;
  const sh = 168;
  rect(sx, sy, sw, sh, SKY);
  circle(sx + sw - 52, sy + 30, 17, GOLD);
  rect(sx, sy + sh - 34, sw, 34, SAND);
  // polling station canopy
  rect(sx + 26, sy + 42, 150, 8, RED);
  rect(sx + 32, sy + 50, 6, 62, INK);
  rect(sx + 164, sy + 50, 6, 62, INK);
  drawText("POLLS 08:00-17:00 GMT", sx + 101, sy + 58, 1, INK, "center");
  // drums
  drum(sx + 36, sy + 116, 74, 44, RED, "BARROW");
  drum(sx + 128, sy + 116, 74, 44, GOLD, "DARBOE");
  drum(sx + 220, sy + 116, 74, 44, TEAL, "BENSOUDA");
  drawText("NPP", sx + 73, sy + 132, 2, PANEL, "center");
  drawText("UDP", sx + 165, sy + 132, 2, INK, "center");
  drawText("UNITE", sx + 257, sy + 132, 2, PANEL, "center");
  // voter dropping a marble into the first drum
  person(sx + 330, sy + 96, 2, BLUE);
  line(sx + 322, sy + 116, sx + 96, sy + 112, BLUE, 3);
  circle(sx + 88, sy + 110, 4, INK);
  // queue of voters
  person(sx + 372, sy + 100, 2, GREEN);
  person(sx + 410, sy + 100, 2, RED);
  person(sx + 448, sy + 100, 2, GOLD);
  drawText("A MARBLE DROPPED IN A DRUM IS A VOTE", sx + sw / 2, y + h - 24, 2, INK, "center");

  // right column: map (part 2) + caption
  drawMapPanel(x + 532, y + 48, 428, 150);
  drawWrapped(
    "COUNTING SUNDAY: BARROW LEADS ON ABOUT 50% WITH TWO-THIRDS IN. DARBOE 28%. NO WINNER DECLARED.",
    x + 532,
    y + 204,
    428,
    2,
    INK,
    15
  );
}

// -------------------------------------------------------------------- strip
function strip() {
  const y = 418;
  rect(24, y, 976, 36, [238, 228, 200]);
  frame(24, y, 976, 36, LINE, 1);
  drawText("ALSO SAT 5 DEC: HANUKKAH DAY 1 - WORLD SOIL DAY - INTERNATIONAL VOLUNTEER DAY", 512, y + 4, 2, INK, "center");
  drawText("PAPUA TOLL 62 AFTER 3-4 DEC RIOTS, REPORTED SAT - 39 DEAD IN WAMENA, 11,000 FLEE", 512, y + 20, 2, INK, "center");
}

// ---------------------------------------------------------------- vignettes
function panel(x, y, w, h, title, tc) {
  rect(x, y, w, h, PANEL);
  frame(x, y, w, h, INK, 2);
  rect(x + 2, y + 2, w - 4, 22, tc);
  drawText(title, x + w / 2, y + 6, 2, PANEL, "center");
}

function caption(x, y, w, s) {
  drawWrapped(s, x, y, w, 2, INK, 15);
}

function sceneFortHood(x, y, w) {
  rect(x, y, w, 74, SKY);
  rect(x, y + 56, w, 18, SAND);
  // gate posts + sign
  rect(x + 30, y + 22, 8, 40, INK);
  rect(x + w - 38, y + 22, 8, 40, INK);
  rect(x + 30, y + 14, w - 60, 12, BLUE);
  drawText("FORT HOOD", x + w / 2, y + 16, 2, PANEL, "center");
  // clock
  circle(x + w / 2, y + 44, 11, PANEL);
  ring(x + w / 2, y + 44, 11, INK, 2);
  line(x + w / 2, y + 44, x + w / 2, y + 36, INK, 2);
  line(x + w / 2, y + 44, x + w / 2 + 6, y + 47, INK, 2);
  drawText("1:17 PM CT", x + w / 2, y + 60, 1, INK, "center");
}

function sceneRiyadh(x, y, w) {
  rect(x, y, w, 74, NIGHT);
  // skyline
  const base = y + 74;
  const hs = [26, 40, 30, 48, 34, 44, 28];
  let bx = x + 6;
  for (const bh of hs) {
    rect(bx, base - bh, 30, bh, [52, 64, 96]);
    rect(bx + 6, base - bh + 6, 5, 5, GOLD);
    rect(bx + 18, base - bh + 14, 5, 5, GOLD);
    bx += 42;
  }
  // missile arc + intercept burst
  line(x + 18, y + 58, x + w - 70, y + 14, RED, 3);
  const cx = x + w - 58;
  const cy = y + 12;
  for (let a = 0; a < 8; a++) {
    const ang = (a * Math.PI) / 4;
    line(cx, cy, cx + Math.round(16 * Math.cos(ang)), cy + Math.round(16 * Math.sin(ang)), GOLD, 3);
  }
  circle(cx, cy, 5, GOLD);
  // drone
  rect(x + 30, y + 10, 26, 5, GRAY);
  tri(x + 30, y + 15, x + 43, y + 24, x + 56, y + 15, GRAY);
}

function sceneFujian(x, y, w) {
  rect(x, y, w, 74, [210, 214, 218]);
  // tunnel arch
  rect(x + 60, y + 10, w - 120, 64, [70, 70, 76]);
  rect(x + 82, y + 26, w - 164, 48, [20, 20, 24]);
  // truck silhouette
  rect(x + w / 2 - 34, y + 48, 52, 18, [120, 60, 40]);
  rect(x + w / 2 + 18, y + 54, 18, 12, [90, 46, 32]);
  circle(x + w / 2 - 22, y + 68, 6, INK);
  circle(x + w / 2 + 24, y + 68, 6, INK);
  // flames + smoke
  tri(x + w / 2 - 10, y + 48, x + w / 2, y + 28, x + w / 2 + 10, y + 48, RED);
  tri(x + w / 2 - 4, y + 48, x + w / 2 + 3, y + 36, x + w / 2 + 9, y + 48, GOLD);
  circle(x + w / 2 + 26, y + 22, 9, GRAY);
  circle(x + w / 2 + 44, y + 15, 12, GRAY);
  circle(x + w / 2 - 30, y + 18, 8, GRAY);
  drawText("26", x + 44, y + 22, 5, RED);
}

function sceneRekoDiq(x, y, w) {
  rect(x, y, w, 74, [232, 214, 178]);
  // mountains
  tri(x, y + 74, x + 70, y + 18, x + 140, y + 74, [168, 138, 96]);
  tri(x + 90, y + 74, x + 170, y + 8, x + 250, y + 74, [150, 120, 82]);
  tri(x + 200, y + 74, x + 262, y + 26, x + w, y + 74, [168, 138, 96]);
  // mine headframe
  const mx = x + w / 2 - 8;
  line(mx, y + 66, mx + 8, y + 20, INK, 3);
  line(mx + 16, y + 66, mx + 8, y + 20, INK, 3);
  line(mx - 2, y + 44, mx + 18, y + 44, INK, 2);
  circle(mx + 8, y + 18, 6, INK);
  rect(x + 20, y + 58, 44, 16, [120, 96, 60]);
  drawText("MINE", x + 42, y + 62, 1, PANEL, "center");
}

function sceneBitcoin(x, y, w) {
  rect(x, y, w, 74, [30, 30, 34]);
  // grid
  for (let gx = x + 20; gx < x + w - 10; gx += 28) line(gx, y + 8, gx, y + 66, [58, 58, 64], 1);
  for (let gy = y + 12; gy < y + 68; gy += 14) line(x + 10, gy, x + w - 10, gy, [58, 58, 64], 1);
  // crashing steps
  const pts = [
    [14, 14],
    [52, 18],
    [86, 30],
    [120, 34],
    [154, 46],
    [190, 50],
    [226, 60],
    [262, 64],
  ];
  for (let i = 0; i < pts.length - 1; i++)
    line(x + pts[i][0], y + pts[i][1], x + pts[i + 1][0], y + pts[i + 1][1], RED, 3);
  drawText("$43,060", x + w - 14, y + 8, 2, RED, "right");
  drawText("01:56 UTC SAT", x + w - 14, y + 56, 1, [200, 200, 205], "right");
}

function sceneSpaceX(x, y, w) {
  rect(x, y, w, 74, NIGHT);
  // stars (fixed positions, deterministic)
  const stars = [
    [18, 10], [52, 22], [90, 8], [140, 16], [196, 10], [240, 24], [276, 12], [120, 30], [30, 36], [210, 34],
  ];
  for (const [sx2, sy2] of stars) rect(x + sx2, y + sy2, 2, 2, [220, 224, 235]);
  // rocket
  const rx = x + w / 2;
  rect(rx - 7, y + 16, 14, 34, PANEL);
  tri(rx - 7, y + 16, rx, y + 4, rx + 7, y + 16, RED);
  tri(rx - 7, y + 44, rx - 16, y + 56, rx - 7, y + 56, RED);
  tri(rx + 7, y + 44, rx + 16, y + 56, rx + 7, y + 56, RED);
  circle(rx, y + 26, 3, BLUE);
  // flame + pad
  tri(rx - 5, y + 50, rx, y + 66, rx + 5, y + 50, GOLD);
  rect(x + 20, y + 66, w - 40, 4, GRAY);
  drawText("21:00 UTC", x + 16, y + 8, 1, [200, 200, 205]);
}

function vignettes() {
  const w = 320;
  const h = 192;
  const xs = [24, 352, 680];
  const yA = 462;
  const yB = 662;
  panel(xs[0], yA, w, h, "FORT HOOD, TEXAS - SAT", BLUE);
  sceneFortHood(xs[0] + 10, yA + 30, w - 20);
  caption(xs[0] + 10, yA + 112, w - 20, "HASAN EXECUTED BY FIRING SQUAD 1:17PM CT. 1ST US MILITARY EXECUTION SINCE 1961. HE KILLED 13 AT FORT HOOD IN 2009.");
  panel(xs[1], yA, w, h, "RIYADH - BEFORE DAWN SAT", TEAL);
  sceneRiyadh(xs[1] + 10, yA + 30, w - 20);
  caption(xs[1] + 10, yA + 112, w - 20, "HOUTHI MISSILE AND DRONE DOWNED OVER RIYADH BEFORE DAWN SAT - 3RD NIGHT OF ATTACKS IN A ROW.");
  panel(xs[2], yA, w, h, "FUJIAN, CHINA - SAT", RED);
  sceneFujian(xs[2] + 10, yA + 30, w - 20);
  caption(xs[2] + 10, yA + 112, w - 20, "TUNNEL FIRE TOLL RISES TO 26. TRUCK CAUGHT FIRE FRI 23:50; DEATH TOLL CONFIRMED SATURDAY.");
  panel(xs[0], yB, w, h, "REKO DIQ, PAKISTAN - SAT", GOLD);
  sceneRekoDiq(xs[0] + 10, yB + 30, w - 20);
  caption(xs[0] + 10, yB + 112, w - 20, "HOSTAGE STANDOFF GOES ON SAT AFTER FRI-NIGHT ATTACK ON BARRICK GOLD MINE: 5 DEAD, WORKERS HELD.");
  panel(xs[1], yB, w, h, "BITCOIN - SAT 5 DEC", RED);
  sceneBitcoin(xs[1] + 10, yB + 30, w - 20);
  caption(xs[1] + 10, yB + 112, w - 20, "CRASH SPILLS INTO SAT: $43,060 AT 01:56 UTC, ABOUT $44.6K BY MORNING, VALUE UNDER $1TN. $50K BREAK WAS FRI.");
  panel(xs[2], yB, w, h, "VANDENBERG - SAT 5 DEC", BLUE);
  sceneSpaceX(xs[2] + 10, yB + 30, w - 20);
  caption(xs[2] + 10, yB + 112, w - 20, "FALCON 9 LIFTS OFF 21:00 UTC SAT FROM VANDENBERG WITH NROL-132 SPY SATS. NRO CONFIRMS DEPLOYMENT.");
}

// === PART2: MAP AND DATE CHECK ===
function drawMapPanel(x, y, w, h) {
  rect(x, y, w, h, PANEL);
  frame(x, y, w, h, LINE, 1);
  drawText("WHERE THE DAY HAPPENED", x + w / 2, y + 4, 1, GRAY, "center");
  const ox = x + 4;
  const oy = y + 14;
  const mw = w - 8;
  const mh = h - 44;
  // graticule
  for (let gx = 0; gx <= mw; gx += 36) line(ox + gx, oy, ox + gx, oy + mh, [228, 222, 200], 1);
  for (let gy = 0; gy <= mh; gy += 29) line(ox, oy + gy, ox + mw, oy + gy, [228, 222, 200], 1);
  // continent blobs in map space (428 x 118 design coords, scaled to mw x mh)
  const blobs = [
    [80, 32, 62, 22], [108, 52, 34, 10], [32, 22, 24, 10],
    [136, 80, 22, 22], [124, 64, 13, 9],
    [234, 64, 42, 27], [226, 42, 26, 11],
    [230, 26, 27, 10], [256, 22, 20, 9],
    [306, 28, 62, 19], [294, 50, 25, 12], [346, 54, 28, 10], [282, 44, 15, 13],
    [374, 74, 22, 6],
    [380, 94, 22, 10],
  ];
  const land = [122, 142, 163];
  for (let gy = 2; gy < mh; gy += 5) {
    for (let gx = 2; gx < mw; gx += 5) {
      const nx = (gx / mw) * 428;
      const ny = (gy / mh) * 118;
      for (const [cx, cy, rx, ry] of blobs) {
        const dx = (nx - cx) / rx;
        const dy = (ny - cy) / ry;
        if (dx * dx + dy * dy <= 1) {
          rect(ox + gx, oy + gy, 2, 2, land);
          break;
        }
      }
    }
  }
  // story markers in the same design space
  const markers = [
    [195, 56, "GAMBIA", -34, -12],
    [98, 41, "TEXAS", 8, -8],
    [270, 47, "RIYADH", 8, -8],
    [354, 46, "FUJIAN", -32, -12],
    [288, 43, "", 0, 0],
    [71, 38, "", 0, 0],
    [378, 71, "", 0, 0],
    [250, 25, "", 0, 0],
  ];
  for (const [mx, my, label, lx, ly] of markers) {
    const px2 = ox + (mx / 428) * mw;
    const py2 = oy + (my / 118) * mh;
    circle(px2, py2, 4, RED);
    circle(px2, py2, 2, PANEL);
    if (label) drawText(label, px2 + lx, py2 + ly, 1, INK);
  }
  drawText("- GAMBIA - TEXAS - RIYADH - REKO DIQ -", x + w / 2, y + h - 26, 1, GRAY, "center");
  drawText("- FUJIAN - PAPUA - KYIV - VANDENBERG -", x + w / 2, y + h - 16, 1, GRAY, "center");
}

function drawDateCheck() {
  const x = 24;
  const y = 862;
  const w = 976;
  const h = 138;
  rect(x, y, w, h, PANEL);
  frame(x, y, w, h, INK, 2);
  drawText("DATE CHECK - NOT 5 DECEMBER:", x + 12, y + 8, 2, RED);
  drawText("NAMED SO THEY ARE NOT MISTAKEN FOR TODAY'S", x + w - 12, y + 8, 2, INK, "right");
  drawWrapped(
    "F-16 DOWN AT HORMUZ (FRI) - TUNISIA BOAT 23 DEAD (FRI) - BITCOIN UNDER $50K (FRI) - RBI +50BP (FRI) - ABBY CHOI VERDICT (FRI) - KYIV MOURNING (FRI) - KIM HOME (FRI) - ITALY STRIKE (FRI) - SYDNEY HEAT (FRI) - US JOBS (FRI) - BOLTON 6 MONTHS (FRI) - CHESS G9 DRAW (FRI EVE) - LEBANON GRENADE (THU NIGHT) - SAROV FIRE (THU) - KYIV MALL (THU) - GONZALEZ IN VENEZUELA (THU) - CHINA SPACE TEST (1-4 DEC)",
    x + 12,
    y + 30,
    w - 24,
    2,
    INK,
    15
  );
  drawText("SOURCES: REUTERS - AP - CNN - USA TODAY - XINHUA - SPACEFLIGHT NOW - IEC GAMBIA - THE ALKAMBA TIMES", x + w / 2, y + h - 14, 1, GRAY, "center");
}

// ---------------------------------------------------------------------- main
function main() {
  masthead();
  leadPanel();
  strip();
  vignettes();
  drawDateCheck();
  const png = encodePNG(W, H, px);
  const outDir = process.env.MAKEFUN_OUTPUT_DIR || process.cwd();
  mkdirSync(outDir, { recursive: true });
  const outPath = join(outDir, "entry.png");
  writeFileSync(outPath, png);
  chmodSync(outPath, 0o644);
}

main();
