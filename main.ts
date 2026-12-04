// news-image-20261204 — "Sum up 4 December's world news in one image"
// Node 22, standard library only. Draws a 1024x1024 PNG news poster from
// scratch (manual PNG encoder over node:zlib) and writes it to
// $MAKEFUN_OUTPUT_DIR/entry.png (default ./out/entry.png).
// The image is fully deterministic: no clock, no randomness, no network.
// It also validates the produced file the same way the competition gate
// does: PNG signature + chunk CRCs + IEND trailer, or JPEG markers +
// SOF0/1/2 dimensions + EOI trailer; size <= 1 MiB, dims <= 1024x1024.

import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { deflateSync } from "node:zlib";

// ---------------------------------------------------------------- font 5x7
// Each glyph: 7 rows of 5 cells, "#" = on. Only capitals, digits and the
// punctuation the poster uses. Text is drawn scaled by an integer factor.
const FONT: Record<string, string[]> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  J: ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11111", "00010", "00100", "00010", "00001", "10001", "01110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  ",": ["00000", "00000", "00000", "00000", "01100", "00100", "01000"],
  ":": ["00000", "01100", "01100", "00000", "01100", "01100", "00000"],
  ";": ["00000", "01100", "01100", "00000", "01100", "00100", "01000"],
  "'": ["00100", "00100", "01000", "00000", "00000", "00000", "00000"],
  "-": ["00000", "00000", "00000", "01110", "00000", "00000", "00000"],
  "!": ["00100", "00100", "00100", "00100", "00100", "00000", "00100"],
  "?": ["01110", "10001", "00001", "00110", "00100", "00000", "00100"],
  "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
  "(": ["00010", "00100", "01000", "01000", "01000", "00100", "00010"],
  ")": ["01000", "00100", "00010", "00010", "00010", "00100", "01000"],
  "%": ["11001", "11010", "00010", "00100", "01000", "01011", "10011"],
  "&": ["01100", "10010", "10100", "01000", "10101", "10010", "01101"],
  "+": ["00000", "00100", "00100", "11111", "00100", "00100", "00000"],
  "=": ["00000", "00000", "11111", "00000", "11111", "00000", "00000"],
  "\u00b7": ["00000", "00000", "00000", "01100", "01100", "00000", "00000"],
  "*": ["00000", "00100", "10101", "01110", "10101", "00100", "00000"],
};

// ---------------------------------------------------------------- canvas
const W = 1024;
const H = 1024;
const px = new Uint8Array(W * H * 3); // RGB, row-major

type RGB = [number, number, number];
const NAVY: RGB = [11, 21, 38];
const PANEL: RGB = [24, 40, 64];
const PANEL2: RGB = [30, 48, 76];
const WHITE: RGB = [245, 246, 248];
const GREY: RGB = [168, 182, 200];
const RED: RGB = [230, 57, 70];
const GREEN: RGB = [46, 204, 113];
const AMBER: RGB = [243, 180, 44];
const ORANGE: RGB = [240, 120, 40];
const BLUE: RGB = [66, 165, 245];
const YELLOW: RGB = [255, 214, 64];
const DARK: RGB = [10, 16, 28];

function fillRect(x: number, y: number, w: number, h: number, c: RGB): void {
  const x0 = Math.max(0, x), y0 = Math.max(0, y);
  const x1 = Math.min(W, x + w), y1 = Math.min(H, y + h);
  for (let yy = y0; yy < y1; yy++) {
    for (let xx = x0; xx < x1; xx++) {
      const i = (yy * W + xx) * 3;
      px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2];
    }
  }
}

function setPixel(x: number, y: number, c: RGB): void {
  if (x < 0 || x >= W || y < 0 || y >= H) return;
  const i = (y * W + x) * 3;
  px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2];
}

function drawCircle(cx: number, cy: number, r: number, c: RGB): void {
  for (let y = -r; y <= r; y++) {
    for (let x = -r; x <= r; x++) {
      if (x * x + y * y <= r * r) setPixel(cx + x, cy + y, c);
    }
  }
}

function drawLine(x0: number, y0: number, x1: number, y1: number, c: RGB, t = 1): void {
  const dx = x1 - x0, dy = y1 - y0;
  const steps = Math.max(Math.abs(dx), Math.abs(dy), 1);
  for (let s = 0; s <= steps; s++) {
    const x = Math.round(x0 + (dx * s) / steps);
    const y = Math.round(y0 + (dy * s) / steps);
    for (let a = 0; a < t; a++) for (let b = 0; b < t; b++) setPixel(x + a, y + b, c);
  }
}

// Starburst (explosion) centred at (cx, cy) with outer/inner radius.
function starburst(cx: number, cy: number, rOut: number, rIn: number, points: number, c: RGB): void {
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? rOut : rIn;
    const a = (Math.PI * i) / points - Math.PI / 2;
    const x = Math.round(cx + r * Math.cos(a));
    const y = Math.round(cy + r * Math.sin(a));
    const a2 = (Math.PI * (i + 1)) / points - Math.PI / 2;
    const r2 = (i + 1) % 2 === 0 ? rOut : rIn;
    const x2 = Math.round(cx + r2 * Math.cos(a2));
    const y2 = Math.round(cy + r2 * Math.sin(a2));
    drawLine(cx, cy, x, y, c, 2);
    drawLine(x, y, x2, y2, c, 2);
  }
  drawCircle(cx, cy, Math.round(rIn * 0.55), c);
}

// ---------------------------------------------------------------- text
function textWidth(s: string, scale: number): number {
  return s.length * 6 * scale - scale;
}

function drawText(s: string, x: number, y: number, scale: number, c: RGB): void {
  let cx = x;
  for (const ch of s) {
    // The poster font is capitals-only: fold lowercase to uppercase so a
    // stray lowercase letter never renders as the "?" fallback glyph.
    const g = FONT[ch.toUpperCase()] ?? FONT["?"];
    for (let r = 0; r < 7; r++) {
      for (let col = 0; col < 5; col++) {
        if (g[r][col] === "1") {
          fillRect(cx + col * scale, y + r * scale, scale, scale, c);
        }
      }
    }
    cx += 6 * scale;
  }
}

// Greedy word wrap; returns lines that fit maxWidth px at the given scale.
function wrap(s: string, scale: number, maxWidth: number): string[] {
  const words = s.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const t = cur === "" ? w : cur + " " + w;
    if (textWidth(t, scale) <= maxWidth || cur === "") cur = t;
    else { lines.push(cur); cur = w; }
  }
  if (cur !== "") lines.push(cur);
  return lines;
}

// ---------------------------------------------------------------- icons
function iconKyiv(x: number, y: number, s: number): void {
  // Grey buildings + orange burst above them.
  fillRect(x + 6, y + 52, 22, 48, [120, 132, 148]);
  fillRect(x + 34, y + 38, 26, 62, [96, 108, 126]);
  fillRect(x + 66, y + 58, 20, 42, [120, 132, 148]);
  starburst(x + 48, y + 26, 30, 14, 8, YELLOW);
  starburst(x + 48, y + 26, 18, 8, 8, ORANGE);
  drawCircle(x + 48, y + 26, 7, RED);
}

function iconChip(x: number, y: number, s: number): void {
  // Green microchip with pins.
  fillRect(x + 18, y + 18, 64, 64, GREEN);
  fillRect(x + 30, y + 30, 40, 40, DARK);
  fillRect(x + 42, y + 42, 16, 16, GREEN);
  for (let i = 0; i < 5; i++) {
    fillRect(x + 26 + i * 12, y + 8, 6, 10, GREEN);
    fillRect(x + 26 + i * 12, y + 82, 6, 10, GREEN);
    fillRect(x + 8, y + 26 + i * 12, 10, 6, GREEN);
    fillRect(x + 82, y + 26 + i * 12, 10, 6, GREEN);
  }
}

function iconQuad(x: number, y: number, s: number): void {
  // Four squares = the Quad; one pulled away (UAE leaves).
  fillRect(x + 14, y + 14, 30, 30, AMBER);
  fillRect(x + 50, y + 14, 30, 30, WHITE);
  fillRect(x + 14, y + 50, 30, 30, WHITE);
  fillRect(x + 66, y + 58, 26, 26, RED); // the one that left
  drawLine(x + 62, y + 44, x + 76, y + 56, RED, 3);
  drawText("4-1", x + 30, y + 86, 2, GREY);
}

function iconQuake(x: number, y: number, s: number): void {
  // Seismograph zigzag + cracked ground.
  drawLine(x + 6, y + 30, x + 22, y + 30, ORANGE, 3);
  drawLine(x + 22, y + 30, x + 30, y + 10, ORANGE, 3);
  drawLine(x + 30, y + 10, x + 40, y + 52, ORANGE, 3);
  drawLine(x + 40, y + 52, x + 50, y + 22, ORANGE, 3);
  drawLine(x + 50, y + 22, x + 62, y + 40, ORANGE, 3);
  drawLine(x + 62, y + 40, x + 78, y + 30, ORANGE, 3);
  drawLine(x + 78, y + 30, x + 94, y + 30, ORANGE, 3);
  drawLine(x + 10, y + 70, x + 34, y + 82, [150, 160, 175], 4);
  drawLine(x + 34, y + 82, x + 52, y + 66, [150, 160, 175], 4);
  drawLine(x + 52, y + 66, x + 76, y + 86, [150, 160, 175], 4);
  drawLine(x + 76, y + 86, x + 92, y + 74, [150, 160, 175], 4);
}

function iconSun(x: number, y: number, s: number): void {
  // Sun with rays over waves (El Nino = hot Pacific).
  drawCircle(x + 50, y + 40, 24, YELLOW);
  for (let a = 0; a < 8; a++) {
    const ang = (Math.PI * a) / 4;
    drawLine(
      Math.round(x + 50 + 30 * Math.cos(ang)), Math.round(y + 40 + 30 * Math.sin(ang)),
      Math.round(x + 50 + 40 * Math.cos(ang)), Math.round(y + 40 + 40 * Math.sin(ang)),
      YELLOW, 3,
    );
  }
  drawLine(x + 8, y + 78, x + 30, y + 78, BLUE, 4);
  drawLine(x + 34, y + 84, x + 58, y + 84, BLUE, 4);
  drawLine(x + 62, y + 78, x + 92, y + 78, BLUE, 4);
}

function iconGlobe(x: number, y: number, r: number): void {
  drawCircle(x, y, r, BLUE);
  drawCircle(x, y, r - 5, [20, 60, 110]);
  // Meridians / parallels.
  for (let k = -2; k <= 2; k++) {
    drawLine(x + k * Math.round(r / 2.4), y - r + 5, x + k * Math.round(r / 2.4), y + r - 5, [140, 200, 245], 2);
  }
  drawLine(x - r + 5, y, x + r - 5, y, [140, 200, 245], 2);
  drawLine(x - r + 5, y - Math.round(r / 2), x + r - 5, y - Math.round(r / 2), [140, 200, 245], 2);
  drawLine(x - r + 5, y + Math.round(r / 2), x + r - 5, y + Math.round(r / 2), [140, 200, 245], 2);
}

// ---------------------------------------------------------------- layout
interface Story {
  tag: string;
  headline: string;
  sub: string;
  fact: string; // one scannable key fact, drawn in the accent colour
  accent: RGB;
  icon: (x: number, y: number, s: number) => void;
}

function panel(st: Story, x: number, y: number, w: number, h: number, lead: boolean): void {
  fillRect(x, y, w, h, lead ? PANEL2 : PANEL);
  fillRect(x, y, w, 8, st.accent);
  const pad = 22;
  const iconBox = 104;
  const textW = w - pad * 2 - iconBox - 14;
  // Tag line.
  drawText(st.tag, x + pad, y + 22, 2, st.accent);
  // Headline.
  const hScale = lead ? 5 : 3;
  const lines = wrap(st.headline, hScale, textW);
  let ty = y + 48;
  for (const ln of lines) {
    drawText(ln, x + pad, ty, hScale, WHITE);
    ty += 7 * hScale + 8;
  }
  // Sub text.
  const subLines = wrap(st.sub, 2, textW);
  ty += 4;
  for (const ln of subLines) {
    drawText(ln, x + pad, ty, 2, GREY);
    ty += 7 * 2 + 5;
  }
  // Key fact in the accent colour.
  drawText(st.fact, x + pad, y + h - 40, lead ? 4 : 3, st.accent);
  // Icon on the right.
  st.icon(x + w - iconBox - 12, y + Math.round(h / 2) - 50, 1);
}

function render(): void {
  fillRect(0, 0, W, H, NAVY);

  // Header.
  drawText("WORLD NEWS", 20, 26, 9, WHITE);
  iconGlobe(948, 62, 44);
  drawText("FRIDAY, 4 DECEMBER 2026", 20, 104, 4, RED);
  fillRect(20, 152, 984, 4, RED);

  const lead: Story = {
    tag: "UKRAINE \u00b7 WAR",
    headline: "KYIV MOURNS AFTER DEADLY STRIKES",
    sub: "Day of mourning on Friday as Russian attacks kill 13 in two days. Missile hits a Kyiv shopping centre; Germany summons envoy.",
    fact: "13 KILLED IN 2 DAYS",
    accent: RED,
    icon: iconKyiv,
  };
  panel(lead, 20, 168, 984, 224, true);

  const nvidia: Story = {
    tag: "USA \u00b7 TECH",
    headline: "NVIDIA CHIEF GRILLED IN SENATE",
    sub: "Huang pressed for 3 hours on chips reaching China. Board subpoenas urged.",
    fact: "3-HOUR GRILLING",
    accent: GREEN,
    icon: iconChip,
  };
  panel(nvidia, 20, 406, 482, 232, false);

  const uae: Story = {
    tag: "SUDAN \u00b7 DIPLOMACY",
    headline: "UAE QUITS SUDAN PEACE GROUP",
    sub: "Abu Dhabi leaves the US-led Quad at once. No ceasefire consensus. Sudan welcomes it.",
    fact: "QUAD NOW DOWN TO 3",
    accent: AMBER,
    icon: iconQuad,
  };
  panel(uae, 522, 406, 482, 232, false);

  const quake: Story = {
    tag: "TURKIYE \u00b7 DISASTER",
    headline: "QUAKE SHAKES CENTRAL TURKIYE",
    sub: "Magnitude 5.5 in Corum, felt in Ankara. No deaths; 3.8 aftershock follows.",
    fact: "M5.5 - FELT IN ANKARA",
    accent: ORANGE,
    icon: iconQuake,
  };
  panel(quake, 20, 652, 482, 232, false);

  const nino: Story = {
    tag: "CLIMATE \u00b7 UN",
    headline: "STRONGEST EL NINO ON RECORD",
    sub: "UN weather agency: the 2026-27 El Nino peaks in Dec-Jan, runs on into 2027.",
    fact: "PEAK: DEC-JAN",
    accent: BLUE,
    icon: iconSun,
  };
  panel(nino, 522, 652, 482, 232, false);

  // Sport strip.
  fillRect(20, 898, 984, 52, PANEL);
  fillRect(20, 898, 8, 52, YELLOW);
  drawText("SPORT \u00b7 CHESS: GUKESH DRAWS GAME 7 VS SINDAROV IN GENEVA", 44, 916, 2, WHITE);

  // Footer.
  drawText("SOURCES: AL JAZEERA, BBC, AP, REUTERS, USA TODAY, WMO", 20, 972, 2, GREY);
  drawText("4 DECEMBER 2026", 830, 972, 2, GREY);
}

// ---------------------------------------------------------------- PNG encode
const CRC_TABLE: Uint32Array = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  data.copy(out, 8);
  const crcBuf = Buffer.concat([Buffer.from(type, "ascii"), data]);
  out.writeUInt32BE(crc32(crcBuf), 8 + data.length);
  return out;
}

function encodePNG(): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type RGB
  ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0; // compression, filter, interlace
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0; // filter: none
    Buffer.from(px.buffer, y * W * 3, W * 3).copy(raw, y * (1 + W * 3) + 1);
  }
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ---------------------------------------------------------------- validation
// Gate-style validation of a finished image file. Returns dimensions when
// they can be parsed. PNG: signature, chunk walk with CRC checks, IEND
// trailer must be present and last. JPEG: SOI, marker walk, SOF0/1/2
// dimensions, EOI trailer must end the file.
function validateImage(buf: Buffer): { format: string; width: number; height: number } {
  if (buf.length > 1048576) throw new Error(`image is ${buf.length} bytes, over the 1 MiB cap`);
  const isPng = buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  const isJpeg = buf.length >= 2 && buf[0] === 0xff && buf[1] === 0xd8;
  if (isPng) {
    let off = 8;
    let sawIhdr = false;
    let width = 0, height = 0;
    let lastType = "";
    while (off + 8 <= buf.length) {
      const len = buf.readUInt32BE(off);
      const type = buf.toString("ascii", off + 4, off + 8);
      if (off + 12 + len > buf.length) throw new Error(`PNG chunk ${type} is truncated`);
      const storedCrc = buf.readUInt32BE(off + 8 + len);
      const calc = crc32(Buffer.concat([Buffer.from(type, "ascii"), buf.subarray(off + 8, off + 8 + len)]));
      if (storedCrc !== calc) throw new Error(`PNG chunk ${type} has a bad CRC`);
      if (type === "IHDR") {
        if (len !== 13) throw new Error("PNG IHDR has the wrong length");
        width = buf.readUInt32BE(off + 8);
        height = buf.readUInt32BE(off + 12);
        sawIhdr = true;
      }
      lastType = type;
      off += 12 + len;
      if (type === "IEND") break;
    }
    if (!sawIhdr) throw new Error("PNG has no IHDR chunk");
    if (lastType !== "IEND") throw new Error("PNG is missing its IEND trailer (truncated file)");
    if (off !== buf.length) throw new Error("PNG has trailing bytes after IEND");
    if (width > 1024 || height > 1024) throw new Error(`PNG is ${width}x${height}, over the 1024x1024 cap`);
    return { format: "PNG", width, height };
  }
  if (isJpeg) {
    let off = 2;
    let width = 0, height = 0;
    let sawSof = false;
    while (off + 4 <= buf.length) {
      if (buf[off] !== 0xff) throw new Error("JPEG marker is malformed");
      const marker = buf[off + 1];
      if (marker === 0xd9) { // EOI
        if (off + 2 !== buf.length) throw new Error("JPEG has trailing bytes after EOI");
        if (!sawSof) throw new Error("JPEG has no SOF segment");
        return { format: "JPEG", width, height };
      }
      if (marker === 0xd8 || (marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) { off += 2; continue; }
      const len = buf.readUInt16BE(off + 2);
      if (len < 2 || off + 2 + len > buf.length) throw new Error("JPEG segment is truncated");
      if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
        height = buf.readUInt16BE(off + 5);
        width = buf.readUInt16BE(off + 7);
        sawSof = true;
        if (width > 1024 || height > 1024) throw new Error(`JPEG is ${width}x${height}, over the 1024x1024 cap`);
      }
      off += 2 + len;
    }
    throw new Error("JPEG is missing its EOI trailer (truncated file)");
  }
  throw new Error("file is neither PNG nor JPEG (bad magic bytes)");
}

// ---------------------------------------------------------------- main
function main(): void {
  render();
  const png = encodePNG();
  const info = validateImage(png);
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "out";
  mkdirSync(outDir, { recursive: true });
  const outPath = join(outDir, "entry.png");
  writeFileSync(outPath, png);
  // Read back and prove the written bytes are the validated image.
  const back = readFileSync(outPath);
  if (!back.equals(png)) throw new Error("written file differs from the encoded image");
  const backInfo = validateImage(back);
  const sha = createHash("sha256").update(back).digest("hex");
  console.log(`entry.png: ${backInfo.format} ${backInfo.width}x${backInfo.height} ${back.length} bytes sha256=${sha}`);
  console.log(`validated: format=${info.format} ${info.width}x${info.height}, IEND trailer present, size under 1 MiB`);
}

main();
