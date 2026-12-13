// The interface layer: top HUD (day, clock, coins, catch count), the
// catch log that prices the day, the tension gauge, bite callouts,
// the caught-fish card, title screen and the end-of-day shop. Panels
// hug the edges so the water stays the picture.

import { VIEW } from "./world.js";
import { roundRect } from "./render-scene.js";
import { drawFishIcon } from "./render-fish.js";
import { SPOTS, TACKLE } from "./species.js";

export const INK = "#f2f7f4";
export const DIM = "rgba(226,240,242,0.72)";
export const GOLD = "#ffd98a";
const PANEL = "rgba(10,28,40,0.78)";
const PANEL_EDGE = "rgba(159,198,216,0.35)";

export function panel(ctx, x, y, w, h, r = 12) {
  ctx.fillStyle = PANEL;
  roundRect(ctx, x, y, w, h, r);
  ctx.fill();
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 1.2;
  ctx.stroke();
}

export function text(ctx, str, x, y, { size = 16, color = INK, align = "left", weight = "", font = "Georgia, serif" } = {}) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${font}`.trim();
  ctx.textAlign = align;
  ctx.textBaseline = "alphabetic";
  ctx.fillText(str, x, y);
}

export function clockLabel(hour) {
  const h = Math.floor(hour) % 24;
  const m = Math.floor((hour - Math.floor(hour)) * 60);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function phaseName(hour) {
  if (hour < 7) return "Dawn";
  if (hour < 11) return "Morning";
  if (hour < 15) return "Midday";
  if (hour < 18) return "Afternoon";
  if (hour < 20.5) return "Dusk";
  return "Night";
}

/** Top strip: day, clock and phase, spot tabs, coins, catch count. */
export function drawHud(ctx, game) {
  panel(ctx, 14, 12, 560, 46, 12);
  text(ctx, `Day ${game.day}`, 30, 42, { size: 21, weight: "bold" });
  text(ctx, `${clockLabel(game.hour)} · ${phaseName(game.hour)}`, 108, 42, { size: 18, color: GOLD });
  // Sun-arc progress through the fishing day (05:00–24:00).
  const frac = Math.min(1, Math.max(0, (game.hour - 5) / 19));
  ctx.strokeStyle = "rgba(159,198,216,0.4)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(268, 38);
  ctx.lineTo(428, 38);
  ctx.stroke();
  ctx.strokeStyle = GOLD;
  ctx.beginPath();
  ctx.moveTo(268, 38);
  ctx.lineTo(268 + 160 * frac, 38);
  ctx.stroke();
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.arc(268 + 160 * frac, 38, 5.5, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, game.spot.name, 446, 42, { size: 17, color: DIM });

  panel(ctx, VIEW.w - 372, 12, 358, 46, 12);
  drawCoin(ctx, VIEW.w - 342, 35, 11);
  text(ctx, `${game.coins}`, VIEW.w - 322, 42, { size: 21, weight: "bold", color: GOLD });
  text(ctx, "coins", VIEW.w - 322 + measure(ctx, `${game.coins}`, 21) + 8, 42, { size: 15, color: DIM });
  // Catch count, big enough to read in a thumbnail.
  ctx.fillStyle = "rgba(255,217,138,0.16)";
  roundRect(ctx, VIEW.w - 196, 19, 182, 32, 9);
  ctx.fill();
  text(ctx, `Caught  ${game.log.length}`, VIEW.w - 105, 42,
    { size: 20, weight: "bold", align: "center", color: INK });
}

function measure(ctx, str, size) {
  ctx.font = `bold ${size}px Georgia, serif`;
  return ctx.measureText(str).width;
}

export function drawCoin(ctx, x, y, r) {
  const grad = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 1, x, y, r);
  grad.addColorStop(0, "#ffe9b0");
  grad.addColorStop(1, "#d9a441");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#a87a28";
  ctx.lineWidth = 1.4;
  ctx.stroke();
  text(ctx, "¢", x, y + r * 0.42, { size: r * 1.15, align: "center", color: "#8a621c", weight: "bold" });
}

/**
 * The catch log, bottom right: the last few fish with weights and
 * prices, and what the whole day is worth so far.
 */
export function drawLogPanel(ctx, game) {
  const w = 348, rows = 5;
  const h = 58 + rows * 30 + 40;
  const x = VIEW.w - w - 14, y = VIEW.h - h - 14;
  panel(ctx, x, y, w, h, 14);
  text(ctx, "Today's catch log", x + 18, y + 32, { size: 19, weight: "bold" });
  text(ctx, `${game.log.length} fish`, x + w - 18, y + 32, { size: 16, color: DIM, align: "right" });
  ctx.strokeStyle = PANEL_EDGE;
  ctx.beginPath();
  ctx.moveTo(x + 16, y + 44);
  ctx.lineTo(x + w - 16, y + 44);
  ctx.stroke();

  const recent = game.log.slice(-rows).reverse();
  if (recent.length === 0) {
    text(ctx, "Nothing yet — the bay is patient.", x + 18, y + 82, { size: 16, color: DIM });
    text(ctx, "Hold SPACE to cast.", x + 18, y + 108, { size: 16, color: DIM });
  }
  recent.forEach((entry, i) => {
    const ry = y + 74 + i * 30;
    drawFishIcon(ctx, entry.species, x + 44, ry - 6, 52);
    text(ctx, entry.species.name, x + 82, ry, { size: 16.5 });
    text(ctx, `${entry.kg.toFixed(1)} kg`, x + w - 92, ry, { size: 15, color: DIM, align: "right" });
    text(ctx, `${entry.value}¢`, x + w - 18, ry, { size: 16.5, color: GOLD, align: "right", weight: "bold" });
  });

  const total = game.log.reduce((sum, e) => sum + e.value, 0);
  const ty = y + h - 16;
  ctx.strokeStyle = PANEL_EDGE;
  ctx.beginPath();
  ctx.moveTo(x + 16, ty - 24);
  ctx.lineTo(x + w - 16, ty - 24);
  ctx.stroke();
  text(ctx, "Day's haul value", x + 18, ty, { size: 17, color: DIM });
  drawCoin(ctx, x + w - 118, ty - 6, 10);
  text(ctx, `${total} coins`, x + w - 18, ty, { size: 20, weight: "bold", color: GOLD, align: "right" });
  return { x, y, w, h };
}

/** Bottom-left controls reminder, kept to two short lines. */
export function drawControlsHint(ctx, game) {
  const lines = {
    idle: ["Hold SPACE / mouse — charge the cast, release to throw",
      "1 · 2 · 3 change spot      B shop      M mute"],
    charging: ["Release to cast — farther water, deeper fish"],
    waiting: ["Watch the bobber. Nibbles tease; a plunge means strike!",
      "SPACE / click to strike · R to reel in empty"],
    bite: ["STRIKE!  SPACE / click — now!"],
    reeling: ["Hold to reel, release to ease — keep tension in the green",
      "Red line snaps. Slack line lets it shake free."],
    caught: ["SPACE / click to keep fishing"],
  }[game.state] || [];
  if (!lines.length) return;
  const w = 512, h = 26 + lines.length * 24;
  panel(ctx, 14, VIEW.h - h - 14, w, h, 12);
  lines.forEach((line, i) => {
    text(ctx, line, 30, VIEW.h - h + 22 + i * 24,
      { size: 16.5, color: i === 0 ? INK : DIM, weight: game.state === "bite" ? "bold" : "" });
  });
}

/** Cast power meter beside the angler while charging. */
export function drawPowerMeter(ctx, power, sweet) {
  const x = 268, y = 118, w = 26, h = 150;
  panel(ctx, x - 8, y - 30, w + 16, h + 52, 10);
  text(ctx, "CAST", x + w / 2, y - 10, { size: 14, align: "center", color: DIM, weight: "bold" });
  ctx.fillStyle = "rgba(255,255,255,0.12)";
  roundRect(ctx, x, y, w, h, 6);
  ctx.fill();
  const fillH = h * power;
  const grad = ctx.createLinearGradient(0, y + h, 0, y);
  grad.addColorStop(0, "#7fc8a9");
  grad.addColorStop(0.65, "#ffd98a");
  grad.addColorStop(1, "#e86a4e");
  ctx.fillStyle = grad;
  roundRect(ctx, x, y + h - fillH, w, fillH, 6);
  ctx.fill();
  // Sweet-spot band for the current spot.
  ctx.strokeStyle = "rgba(255,255,255,0.85)";
  ctx.lineWidth = 2;
  const sy = y + h - h * sweet;
  ctx.beginPath();
  ctx.moveTo(x - 4, sy);
  ctx.lineTo(x + w + 4, sy);
  ctx.stroke();
}

/**
 * The tension gauge: a vertical bar with slack / sweet / danger zones
 * and a needle. This is the heart of the reel-in.
 */
export function drawTensionGauge(ctx, tension, surge) {
  const x = VIEW.w / 2 - 190, y = 86, w = 380, h = 30;
  panel(ctx, x - 16, y - 40, w + 32, h + 66, 12);
  text(ctx, surge ? "IT'S RUNNING — EASE OFF!" : "LINE TENSION", VIEW.w / 2, y - 14,
    { size: 17, align: "center", weight: "bold", color: surge ? "#ff9e7a" : INK });
  // Zones: slack (blue), sweet (green), danger (red).
  const zones = [[0, 0.22, "#4a86b8"], [0.22, 0.74, "#58b07c"], [0.74, 0.92, "#e8c85a"], [0.92, 1, "#e05252"]];
  for (const [from, to, color] of zones) {
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.85;
    ctx.fillRect(x + w * from, y, w * (to - from), h);
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = "rgba(255,255,255,0.5)";
  ctx.strokeRect(x, y, w, h);
  const nx = x + w * Math.min(1, Math.max(0, tension));
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(nx, y - 7);
  ctx.lineTo(nx - 8, y - 18);
  ctx.lineTo(nx + 8, y - 18);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(nx - 2, y - 4, 4, h + 8);
  text(ctx, "slack — it escapes", x, y + h + 20, { size: 13.5, color: DIM });
  text(ctx, "snap!", x + w, y + h + 20, { size: 13.5, color: "#ff9e7a", align: "right" });
}

/** The big bite callout above the bobber. */
export function drawBiteCallout(ctx, x, y, time) {
  const bounce = Math.abs(Math.sin(time * 10)) * 10;
  const cy = y - 64 - bounce;
  ctx.fillStyle = "#e05252";
  ctx.beginPath();
  ctx.arc(x, cy, 27, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 3.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 8, cy + 22);
  ctx.lineTo(x + 4, cy + 38);
  ctx.lineTo(x + 12, cy + 20);
  ctx.closePath();
  ctx.fillStyle = "#e05252";
  ctx.fill();
  text(ctx, "!", x, cy + 14, { size: 40, align: "center", weight: "bold", color: "#ffffff" });
  // Expanding rings on the water.
  for (let i = 0; i < 2; i++) {
    const r = 18 + ((time * 90 + i * 34) % 68);
    ctx.strokeStyle = `rgba(255,255,255,${0.65 - r / 130})`;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(x, VIEW.surfaceY + 3, r, r * 0.24, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

/** A transient centre-top message ("It shook free…"). */
export function drawToast(ctx, toast, time) {
  if (!toast || time > toast.until) return;
  const fade = Math.min(1, (toast.until - time) / 0.5);
  ctx.save();
  ctx.globalAlpha = fade;
  const w = Math.max(340, measure(ctx, toast.message, 21) + 56);
  panel(ctx, VIEW.w / 2 - w / 2, 184, w, 52, 13);
  text(ctx, toast.message, VIEW.w / 2, 218, { size: 21, align: "center", weight: "bold" });
  ctx.restore();
}

/** The card that lands with the fish: species, weight, price, note. */
export function drawCaughtCard(ctx, entry, isBest) {
  const w = 520, h = 196;
  const x = VIEW.w / 2 - w / 2, y = 150;
  panel(ctx, x, y, w, h, 16);
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 16);
  ctx.stroke();
  text(ctx, isBest ? "★  NEW BEST CATCH  ★" : "CAUGHT!", VIEW.w / 2, y + 40,
    { size: 19, align: "center", weight: "bold", color: GOLD });
  drawFishIcon(ctx, entry.species, x + 118, y + 108, 168);
  text(ctx, entry.species.name, x + 222, y + 92, { size: 30, weight: "bold" });
  text(ctx, entry.species.latin, x + 222, y + 118, { size: 16, color: DIM });
  text(ctx, `${entry.kg.toFixed(1)} kg`, x + 222, y + 150, { size: 20 });
  drawCoin(ctx, x + 330, y + 143, 11);
  text(ctx, `${entry.value} coins`, x + 348, y + 150, { size: 20, weight: "bold", color: GOLD });
  text(ctx, entry.species.note, VIEW.w / 2, y + h - 18,
    { size: 15.5, align: "center", color: DIM });
}

export function drawTitleScreen(ctx, game, time) {
  ctx.fillStyle = "rgba(8,22,34,0.42)";
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const w = 700, h = 470;
  const x = VIEW.w / 2 - w / 2, y = 108;
  panel(ctx, x, y, w, h, 20);
  text(ctx, "LANTERN BAY", VIEW.w / 2, y + 86, { size: 64, align: "center", weight: "bold", color: GOLD });
  text(ctx, "one pier · three waters · a day that ends at midnight", VIEW.w / 2, y + 122,
    { size: 18, align: "center", color: DIM });

  const how = [
    ["CAST", "Hold SPACE or mouse to charge, release to throw. Farther casts reach deeper fish."],
    ["READ", "Nibbles tease. When the bobber plunges and the ! flies, strike at once."],
    ["REEL", "Hold to reel, release to ease. Green tension lands fish; red snaps the line, slack loses it."],
    ["SELL", "At midnight the shop buys the day's haul. Spend it on rod, line and lure."],
  ];
  how.forEach(([head, body], i) => {
    const ry = y + 172 + i * 52;
    text(ctx, head, x + 52, ry, { size: 18, weight: "bold", color: GOLD });
    wrapText(ctx, body, x + 132, ry, w - 184, 24, 17.5, INK);
  });

  const pulse = 0.75 + Math.sin(time * 3.2) * 0.25;
  ctx.save();
  ctx.globalAlpha = pulse;
  text(ctx, "Press SPACE or click to start Day 1", VIEW.w / 2, y + h - 34,
    { size: 22, align: "center", weight: "bold" });
  ctx.restore();
  text(ctx, `Best day so far: ${game.bestDay} coins · ${game.totalCaught} fish landed all-time`,
    VIEW.w / 2, y + h + 36, { size: 16, align: "center", color: DIM });
}

export function wrapText(ctx, str, x, y, maxWidth, lineHeight, size, color) {
  ctx.font = `${size}px Georgia, serif`;
  const words = str.split(" ");
  let line = "", ly = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      text(ctx, line, x, ly, { size, color });
      line = word;
      ly += lineHeight;
    } else line = trial;
  }
  if (line) text(ctx, line, x, ly, { size, color });
  return ly;
}

/**
 * The shop: sell the haul, then three tackle tracks. Returns button
 * rectangles so input can hit-test clicks. `settlement` shows the
 * day's takings when arriving from midnight.
 */
export function drawShop(ctx, game) {
  ctx.fillStyle = "rgba(8,22,34,0.55)";
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const w = 920, h = 560;
  const x = VIEW.w / 2 - w / 2, y = 74;
  panel(ctx, x, y, w, h, 18);
  text(ctx, "The Lantern Shop", VIEW.w / 2, y + 54, { size: 38, align: "center", weight: "bold", color: GOLD });
  if (game.settlement) {
    text(ctx, `Day ${game.settlement.day} sold: ${game.settlement.count} fish for ${game.settlement.total} coins` +
      (game.settlement.best ? ` — best was a ${game.settlement.best.species.name} (${game.settlement.best.value}¢)` : ""),
      VIEW.w / 2, y + 88, { size: 18, align: "center" });
  } else {
    text(ctx, "The day's haul sells itself at midnight. Tackle, though, is forever.",
      VIEW.w / 2, y + 88, { size: 18, align: "center", color: DIM });
  }
  drawCoin(ctx, VIEW.w / 2 - 92, y + 118, 12);
  text(ctx, `${game.coins} coins in the tin`, VIEW.w / 2 - 70, y + 126, { size: 20, weight: "bold", color: GOLD });

  const buttons = [];
  TACKLE.forEach((track, i) => {
    const cx = x + 36 + i * 292;
    const cy = y + 152;
    const level = game.tackle[track.id];
    const current = track.levels[level];
    const next = track.levels[level + 1];
    panel(ctx, cx, cy, 272, 292, 14);
    text(ctx, track.name.toUpperCase(), cx + 136, cy + 38,
      { size: 17, align: "center", weight: "bold", color: DIM });
    drawTackleIcon(ctx, track.icon, cx + 136, cy + 92, level);
    text(ctx, current.name, cx + 136, cy + 152, { size: 20, align: "center", weight: "bold" });
    // Level pips.
    for (let p = 0; p < track.levels.length; p++) {
      ctx.fillStyle = p <= level ? GOLD : "rgba(255,255,255,0.18)";
      ctx.beginPath();
      ctx.arc(cx + 136 + (p - (track.levels.length - 1) / 2) * 26, cy + 174, 6.5, 0, Math.PI * 2);
      ctx.fill();
    }
    if (next) {
      text(ctx, `Next: ${next.name}`, cx + 136, cy + 208, { size: 17, align: "center", color: GOLD });
      wrapText(ctx, next.blurb, cx + 24, cy + 234, 224, 21, 15, DIM);
      const affordable = game.coins >= next.cost;
      const bx = cx + 36, by = cy + 292 - 52, bw = 200, bh = 40;
      ctx.fillStyle = affordable ? "#2e7d5b" : "rgba(255,255,255,0.10)";
      roundRect(ctx, bx, by, bw, bh, 10);
      ctx.fill();
      text(ctx, `Buy — ${next.cost} coins`, cx + 136, by + 27,
        { size: 17, align: "center", weight: "bold", color: affordable ? "#ffffff" : DIM });
      buttons.push({ id: track.id, x: bx, y: by, w: bw, h: bh });
    } else {
      text(ctx, "Finest in the bay.", cx + 136, cy + 214, { size: 17, align: "center", color: GOLD });
      wrapText(ctx, current.blurb, cx + 24, cy + 240, 224, 21, 15, DIM);
    }
  });

  const spotLine = SPOTS.map((s) => `${s.key} ${s.name}`).join("    ·    ");
  text(ctx, spotLine, VIEW.w / 2, y + h - 66, { size: 16, align: "center", color: DIM });
  const bx = VIEW.w / 2 - 170, by = y + h - 52, bw = 340, bh = 42;
  ctx.fillStyle = "#c8553d";
  roundRect(ctx, bx, by, bw, bh, 11);
  ctx.fill();
  text(ctx, game.settlement ? `Start Day ${game.day}  (SPACE)` : "Back to the pier  (SPACE)",
    VIEW.w / 2, by + 28, { size: 19, align: "center", weight: "bold", color: "#ffffff" });
  buttons.push({ id: "close", x: bx, y: by, w: bw, h: bh });
  return buttons;
}

function drawTackleIcon(ctx, icon, x, y, level) {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineCap = "round";
  if (icon === "rod") {
    ctx.strokeStyle = ["#a8845a", "#c9a86a", "#7fc8d8", "#ffd98a"][level];
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-58, 34);
    ctx.quadraticCurveTo(6, -6, 62, -40);
    ctx.stroke();
    ctx.strokeStyle = "rgba(240,248,250,0.8)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(62, -40);
    ctx.quadraticCurveTo(70, 6, 58, 30);
    ctx.stroke();
    ctx.fillStyle = "#e05252";
    ctx.beginPath();
    ctx.arc(58, 34, 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (icon === "line") {
    ctx.strokeStyle = ["#b8a888", "#d8cfc0", "#a8d4e4", "#ffd98a"][level];
    ctx.lineWidth = 3.4;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.ellipse(0, -12 + i * 13, 46 - i * 5, 13, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(42, 14);
    ctx.quadraticCurveTo(66, 30, 58, 44);
    ctx.stroke();
  } else {
    // A glowing lure: teardrop body, skirt, hook.
    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 52);
    glow.addColorStop(0, "rgba(255,217,138,0.65)");
    glow.addColorStop(1, "rgba(255,217,138,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(-54, -54, 108, 108);
    ctx.fillStyle = ["#c9a86a", "#d9a441", "#7fc8a9", "#ffd98a"][level];
    ctx.beginPath();
    ctx.ellipse(0, -8, 15, 24, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#e86a9e";
    ctx.lineWidth = 3;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 5, 12);
      ctx.quadraticCurveTo(i * 8, 30, i * 6, 44);
      ctx.stroke();
    }
    ctx.fillStyle = "#10222c";
    ctx.beginPath();
    ctx.arc(6, -20, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
