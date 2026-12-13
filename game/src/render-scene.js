// The painted backdrop: sky that follows the game clock, headlands,
// the lantern pier and its angler, a rod that bends under load, and
// water with a lit surface and a deepening column beneath. The fish
// and interface are drawn by their own modules on top of this.

import { VIEW } from "./world.js";
import { SKY_STOPS } from "./species.js";

function hexLerp(a, b, t) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  const mix = pa.map((v, i) => Math.round(v + (pb[i] - v) * t));
  return `rgb(${mix[0]},${mix[1]},${mix[2]})`;
}

/** Interpolated sky palette for a game-clock hour. */
export function skyAt(hour) {
  const stops = SKY_STOPS;
  let a = stops[0], b = stops[stops.length - 1];
  for (let i = 0; i < stops.length - 1; i++) {
    if (hour >= stops[i].hour && hour <= stops[i + 1].hour) {
      a = stops[i]; b = stops[i + 1]; break;
    }
  }
  const t = b.hour === a.hour ? 0 : (hour - a.hour) / (b.hour - a.hour);
  return {
    top: hexLerp(a.top, b.top, t),
    mid: hexLerp(a.mid, b.mid, t),
    low: hexLerp(a.low, b.low, t),
    sun: hexLerp(a.sun, b.sun, t),
    sunY: a.sunY + (b.sunY - a.sunY) * t,
    dark: a.dark + (b.dark - a.dark) * t,
  };
}

export function drawSky(ctx, hour, time) {
  const sky = skyAt(hour);
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.surfaceY);
  grad.addColorStop(0, sky.top);
  grad.addColorStop(0.62, sky.mid);
  grad.addColorStop(1, sky.low);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.w, VIEW.surfaceY + 2);

  // Stars fade in with darkness.
  if (sky.dark > 0.18) {
    ctx.fillStyle = `rgba(240,246,255,${(sky.dark - 0.18) * 1.1})`;
    for (let i = 0; i < 90; i++) {
      const sx = (i * 137.5) % VIEW.w;
      const sy = (i * 89.3) % (VIEW.surfaceY * 0.72);
      const twinkle = 0.6 + 0.4 * Math.sin(time * 2 + i * 1.7);
      ctx.globalAlpha = twinkle;
      ctx.fillRect(sx, sy, 1.8, 1.8);
    }
    ctx.globalAlpha = 1;
  }

  // Sun by day, a pale moon after dark; both ride the same arc.
  const sunX = VIEW.w * 0.72;
  const sunY = 34 + sky.sunY * (VIEW.surfaceY - 70);
  const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 150);
  glow.addColorStop(0, sky.sun);
  glow.addColorStop(0.25, "rgba(255,220,160,0.35)");
  glow.addColorStop(1, "rgba(255,220,160,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 160, sunY - 160, 320, 320);
  ctx.fillStyle = sky.sun;
  ctx.beginPath();
  ctx.arc(sunX, sunY, sky.dark > 0.4 ? 21 : 27, 0, Math.PI * 2);
  ctx.fill();
  if (sky.dark > 0.4) {
    ctx.fillStyle = "rgba(180,195,215,0.5)";
    ctx.beginPath(); ctx.arc(sunX - 7, sunY - 4, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(sunX + 6, sunY + 7, 3.2, 0, Math.PI * 2); ctx.fill();
  }

  drawClouds(ctx, time, sky.dark);
  drawHeadlands(ctx, sky.dark);
  drawGulls(ctx, time, sky.dark);
  return sky;
}

function drawClouds(ctx, time, dark) {
  // Clouds catch the hour: white at noon, rose at dusk, slate at night.
  ctx.fillStyle = dark > 0.4 ? "rgba(30,42,66,0.55)"
    : dark > 0.12 ? "rgba(246,205,190,0.72)"
    : "rgba(255,252,246,0.78)";
  const puffs = [
    [0.16, 52, 46], [0.34, 86, 34], [0.55, 44, 40], [0.86, 74, 52], [0.66, 108, 28],
  ];
  for (const [fx, y, r] of puffs) {
    const x = ((fx * VIEW.w + time * 4) % (VIEW.w + 240)) - 120;
    for (const [ox, oy, orad] of [[0, 0, r], [-r * 0.8, r * 0.16, r * 0.66], [r * 0.8, r * 0.14, r * 0.72], [r * 0.25, -r * 0.34, r * 0.6]]) {
      ctx.beginPath();
      ctx.ellipse(x + ox, y + oy, orad * 1.5, orad * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawGulls(ctx, time, dark) {
  if (dark > 0.45) return;
  ctx.strokeStyle = dark > 0.15 ? "rgba(40,36,54,0.75)" : "rgba(46,70,88,0.8)";
  ctx.lineWidth = 2.2;
  ctx.lineCap = "round";
  for (let i = 0; i < 4; i++) {
    const x = ((i * 331 + time * (13 + i * 3)) % (VIEW.w + 120)) - 60;
    const y = 66 + i * 26 + Math.sin(time * 0.9 + i * 1.8) * 7;
    const flap = Math.sin(time * 6 + i * 2.2) * 5;
    ctx.beginPath();
    ctx.moveTo(x - 13, y + flap);
    ctx.quadraticCurveTo(x - 4, y - 4, x, y);
    ctx.quadraticCurveTo(x + 4, y - 4, x + 13, y + flap);
    ctx.stroke();
  }
}

function drawHeadlands(ctx, dark) {
  const far = dark > 0.3 ? "#1d2c44" : "#5d7d94";
  const near = dark > 0.3 ? "#142238" : "#3f6178";
  ctx.fillStyle = far;
  ctx.beginPath();
  ctx.moveTo(0, VIEW.surfaceY);
  ctx.lineTo(0, 196);
  ctx.quadraticCurveTo(300, 128, 560, 178);
  ctx.quadraticCurveTo(820, 222, 1040, 168);
  ctx.quadraticCurveTo(1180, 140, VIEW.w, 176);
  ctx.lineTo(VIEW.w, VIEW.surfaceY);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = near;
  ctx.beginPath();
  ctx.moveTo(0, VIEW.surfaceY);
  ctx.lineTo(0, 222);
  ctx.quadraticCurveTo(240, 178, 470, 214);
  ctx.quadraticCurveTo(760, 250, 1020, 212);
  ctx.quadraticCurveTo(1160, 196, VIEW.w, 220);
  ctx.lineTo(VIEW.w, VIEW.surfaceY);
  ctx.closePath();
  ctx.fill();
  // A lighthouse blink on the far point after dark.
  if (dark > 0.25) {
    ctx.fillStyle = "rgba(255,214,140,0.9)";
    ctx.beginPath();
    ctx.arc(1086, 188, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawWater(ctx, spot, sky, time) {
  const top = VIEW.surfaceY;
  const grad = ctx.createLinearGradient(0, top, 0, VIEW.h);
  grad.addColorStop(0, spot.water[0]);
  grad.addColorStop(0.45, spot.water[1]);
  grad.addColorStop(1, spot.water[2]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, top, VIEW.w, VIEW.h - top);

  // Sun glitter path under the sun/moon.
  const sunX = VIEW.w * 0.72;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 46; i++) {
    const yy = top + 6 + i * 9.5;
    const spread = 26 + i * 3.4;
    const wobble = Math.sin(time * 1.7 + i * 2.3) * 14;
    const len = 14 + ((i * 37) % 40);
    ctx.strokeStyle = `rgba(255,226,170,${0.20 - i * 0.0035})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(sunX - spread / 2 + wobble, yy);
    ctx.lineTo(sunX - spread / 2 + wobble + len, yy);
    ctx.stroke();
  }
  ctx.restore();

  // Light shafts slanting into the column.
  if (sky.dark < 0.45) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < 6; i++) {
      const x = 420 + i * 140 + Math.sin(time * 0.24 + i * 1.9) * 22;
      const shaft = ctx.createLinearGradient(x, top, x - 90, VIEW.h);
      shaft.addColorStop(0, `rgba(190,230,240,${0.10 - sky.dark * 0.12})`);
      shaft.addColorStop(1, "rgba(190,230,240,0)");
      ctx.fillStyle = shaft;
      ctx.beginPath();
      ctx.moveTo(x, top);
      ctx.lineTo(x + 54, top);
      ctx.lineTo(x - 30, VIEW.h);
      ctx.lineTo(x - 110, VIEW.h);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  drawFloor(ctx, spot, time);
}

function drawFloor(ctx, spot, time) {
  const floorY = VIEW.surfaceY + (VIEW.h - VIEW.surfaceY) * spot.floorY;
  if (floorY > VIEW.h + 30) return; // the Deep Drop falls out of frame
  ctx.fillStyle = spot.id === "reef" ? "#0d3a38" : "#123a4a";
  ctx.beginPath();
  ctx.moveTo(0, VIEW.h);
  ctx.lineTo(0, floorY + 26);
  for (let x = 0; x <= VIEW.w; x += 80) {
    ctx.quadraticCurveTo(x + 40, floorY + Math.sin(x * 0.011) * 16, x + 80, floorY + 18);
  }
  ctx.lineTo(VIEW.w, VIEW.h);
  ctx.closePath();
  ctx.fill();

  // Rocks.
  ctx.fillStyle = "rgba(16,44,54,0.9)";
  const rocks = spot.id === "reef"
    ? [[520, 44], [760, 62], [1020, 50], [1180, 36]]
    : [[640, 34], [980, 42]];
  for (const [x, r] of rocks) {
    ctx.beginPath();
    ctx.ellipse(x, floorY + 30, r * 1.5, r * 0.62, 0, Math.PI, Math.PI * 2);
    ctx.fill();
  }

  // Kelp and weed swaying in the current.
  const weedCount = spot.id === "reef" ? 26 : 12;
  for (let i = 0; i < weedCount; i++) {
    const x = 300 + ((i * 173) % 940);
    const h = 46 + ((i * 61) % 90);
    const sway = Math.sin(time * 0.9 + i * 1.3) * 12;
    ctx.strokeStyle = i % 3 === 0 ? "rgba(64,150,110,0.75)" : "rgba(38,110,92,0.7)";
    ctx.lineWidth = 4.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x, floorY + 34);
    ctx.quadraticCurveTo(x + sway * 0.4, floorY + 34 - h * 0.6, x + sway, floorY + 34 - h);
    ctx.stroke();
  }
}

/** The animated surface line: two sine layers and foam flecks. */
export function drawSurface(ctx, time, dark) {
  for (const [amp, len, speed, alpha, width] of [
    [3.2, 0.016, 1.5, 0.75, 2.6],
    [2.0, 0.03, 2.3, 0.4, 1.6],
  ]) {
    ctx.strokeStyle = dark > 0.4
      ? `rgba(170,205,230,${alpha})`
      : `rgba(235,250,252,${alpha})`;
    ctx.lineWidth = width;
    ctx.beginPath();
    for (let x = 0; x <= VIEW.w; x += 14) {
      const y = VIEW.surfaceY + Math.sin(x * len + time * speed) * amp
        + Math.sin(x * len * 2.7 - time * speed * 1.4) * amp * 0.4;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}

export function drawRipplesAndSplashes(ctx, world) {
  ctx.lineWidth = 2;
  for (const ripple of world.ripples) {
    ctx.strokeStyle = `rgba(230,248,250,${ripple.alpha})`;
    ctx.beginPath();
    ctx.ellipse(ripple.x, VIEW.surfaceY + 3, ripple.r, ripple.r * 0.22, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(238,250,252,0.92)";
  for (const drop of world.splashes) {
    ctx.globalAlpha = Math.min(1, drop.life * 1.8);
    ctx.beginPath();
    ctx.arc(drop.x, drop.y, drop.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = "rgba(220,242,248,0.5)";
  ctx.lineWidth = 1.2;
  for (const bubble of world.bubbles) {
    ctx.beginPath();
    ctx.arc(bubble.x, bubble.y, bubble.r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(210,238,244,0.28)";
  for (const mote of world.motes) {
    ctx.beginPath();
    ctx.arc(mote.x, mote.y, mote.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * The pier, its lanterns and the angler. Returns the rod tip position
 * for the given bend (0 straight, 1 fully loaded) and cast pose.
 */
export function drawPierAndAngler(ctx, time, dark, pose) {
  const deckY = VIEW.surfaceY - 14;
  // Pilings.
  ctx.fillStyle = "#4a3423";
  for (const x of [26, 96, 166, 228]) {
    ctx.fillRect(x, deckY, 13, VIEW.h - deckY);
  }
  // Below the surface the pilings dissolve into the water's colour.
  const fade = ctx.createLinearGradient(0, VIEW.surfaceY, 0, VIEW.h);
  fade.addColorStop(0, "rgba(24,64,80,0.25)");
  fade.addColorStop(1, "rgba(10,38,54,0.88)");
  ctx.fillStyle = fade;
  for (const x of [26, 96, 166, 228]) {
    ctx.fillRect(x, VIEW.surfaceY + 4, 13, VIEW.h - VIEW.surfaceY);
  }
  // Deck planks.
  ctx.fillStyle = "#7a5636";
  ctx.fillRect(0, deckY, VIEW.pierX + 14, 13);
  ctx.fillStyle = "#8d683f";
  ctx.fillRect(0, deckY, VIEW.pierX + 14, 5);
  ctx.strokeStyle = "rgba(60,38,20,0.55)";
  ctx.lineWidth = 1.4;
  for (let x = 18; x < VIEW.pierX + 14; x += 34) {
    ctx.beginPath();
    ctx.moveTo(x, deckY + 1);
    ctx.lineTo(x, deckY + 12);
    ctx.stroke();
  }

  drawLanternPost(ctx, 44, deckY, dark, time);
  drawLanternPost(ctx, 196, deckY, dark, time + 2.1);
  drawCrateAndBucket(ctx, deckY);

  const angler = drawAngler(ctx, 148, deckY, time, pose);
  return angler;
}

function drawLanternPost(ctx, x, deckY, dark, time) {
  ctx.fillStyle = "#3d2c1c";
  ctx.fillRect(x - 3, deckY - 92, 6, 92);
  ctx.fillRect(x - 3, deckY - 92, 26, 5);
  const lx = x + 20, ly = deckY - 72;
  if (dark > 0.06) {
    const flicker = 0.9 + Math.sin(time * 7 + x) * 0.06;
    const glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, 104 * flicker);
    glow.addColorStop(0, "rgba(255,196,110,0.68)");
    glow.addColorStop(1, "rgba(255,196,110,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(lx - 90, ly - 90, 180, 180);
  }
  ctx.strokeStyle = "#2c2014";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(lx, deckY - 87);
  ctx.lineTo(lx, ly - 12);
  ctx.stroke();
  ctx.fillStyle = dark > 0.12 ? "#ffd98a" : "#cbb98f";
  roundRect(ctx, lx - 8, ly - 12, 16, 24, 4);
  ctx.fill();
  ctx.strokeStyle = "#2c2014";
  ctx.strokeRect(lx - 8, ly - 12, 16, 24);
  ctx.beginPath();
  ctx.moveTo(lx - 8, ly);
  ctx.lineTo(lx + 8, ly);
  ctx.stroke();
}

function drawCrateAndBucket(ctx, deckY) {
  ctx.fillStyle = "#6b4c2c";
  ctx.fillRect(58, deckY - 30, 40, 30);
  ctx.strokeStyle = "rgba(46,30,16,0.7)";
  ctx.lineWidth = 2;
  ctx.strokeRect(58, deckY - 30, 40, 30);
  ctx.beginPath();
  ctx.moveTo(58, deckY - 15);
  ctx.lineTo(98, deckY - 15);
  ctx.stroke();
  // Bucket with the day's catch tails poking out.
  ctx.fillStyle = "#546e7e";
  ctx.beginPath();
  ctx.moveTo(104, deckY - 26);
  ctx.lineTo(132, deckY - 26);
  ctx.lineTo(128, deckY);
  ctx.lineTo(108, deckY);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#9fc6d8";
  ctx.beginPath();
  ctx.ellipse(118, deckY - 26, 14, 3.6, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawAngler(ctx, x, deckY, time, pose) {
  const bob = Math.sin(time * 1.6) * 1.4;
  const hipY = deckY - 52 + bob;
  const shoulderY = deckY - 92 + bob;
  // Legs and boots.
  ctx.strokeStyle = "#33424e";
  ctx.lineWidth = 10;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x, hipY);
  ctx.lineTo(x - 11, deckY - 4);
  ctx.moveTo(x, hipY);
  ctx.lineTo(x + 14, deckY - 4);
  ctx.stroke();
  ctx.fillStyle = "#24313a";
  ctx.fillRect(x - 20, deckY - 7, 17, 7);
  ctx.fillRect(x + 8, deckY - 7, 17, 7);
  // Coat.
  ctx.fillStyle = "#c8553d";
  ctx.beginPath();
  ctx.moveTo(x - 15, hipY + 8);
  ctx.quadraticCurveTo(x - 17, shoulderY + 6, x - 9, shoulderY - 4);
  ctx.lineTo(x + 11, shoulderY - 4);
  ctx.quadraticCurveTo(x + 17, shoulderY + 18, x + 14, hipY + 8);
  ctx.quadraticCurveTo(x, hipY + 15, x - 15, hipY + 8);
  ctx.fill();
  ctx.fillStyle = "#a8432f";
  ctx.fillRect(x - 15, hipY - 2, 29, 6);
  // Head, scarf and sou'wester hat.
  ctx.fillStyle = "#e8b48c";
  ctx.beginPath();
  ctx.arc(x + 2, shoulderY - 16, 11.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#e8c85a";
  ctx.beginPath();
  ctx.ellipse(x + 1, shoulderY - 23, 19, 5.5, -0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x + 1, shoulderY - 24, 11, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#2e6b7a";
  ctx.fillRect(x - 8, shoulderY - 8, 20, 7);

  // Rod: a tapered curve from the hands, bending toward the load.
  const handX = x + 22, handY = shoulderY + 14;
  const lean = pose.lean ?? 0; // -1 wound back, +1 cast forward
  const bend = pose.bend ?? 0;
  const baseAngle = -0.58 + lean * 0.7;
  const rodLen = 182;
  const tipX = handX + Math.cos(baseAngle) * rodLen - bend * 58;
  const tipY = handY + Math.sin(baseAngle) * rodLen + bend * 66;
  const midX = handX + Math.cos(baseAngle) * rodLen * 0.55 - bend * 16;
  const midY = handY + Math.sin(baseAngle) * rodLen * 0.55 + bend * 12;

  // Arms to the grip.
  ctx.strokeStyle = "#c8553d";
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(x + 6, shoulderY + 4);
  ctx.quadraticCurveTo(x + 20, shoulderY + 16, handX, handY);
  ctx.stroke();
  ctx.strokeStyle = "#a8432f";
  ctx.beginPath();
  ctx.moveTo(x + 2, shoulderY + 8);
  ctx.quadraticCurveTo(x + 14, shoulderY + 26, handX - 8, handY + 9);
  ctx.stroke();
  ctx.fillStyle = "#e8b48c";
  ctx.beginPath();
  ctx.arc(handX, handY, 5.4, 0, Math.PI * 2);
  ctx.fill();

  // Blank and guides.
  ctx.strokeStyle = "#5a4230";
  ctx.lineWidth = 4.4;
  ctx.beginPath();
  ctx.moveTo(handX - 16, handY + 13);
  ctx.quadraticCurveTo(midX, midY, tipX, tipY);
  ctx.stroke();
  ctx.strokeStyle = "#8a6a48";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(handX, handY);
  ctx.quadraticCurveTo(midX, midY, tipX, tipY);
  ctx.stroke();
  ctx.fillStyle = "#d8cfc0";
  for (const t of [0.35, 0.58, 0.8, 0.97]) {
    const gx = quadAt(handX, midX, tipX, t);
    const gy = quadAt(handY, midY, tipY, t);
    ctx.beginPath();
    ctx.arc(gx, gy + 3, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Reel.
  ctx.fillStyle = "#33424e";
  ctx.beginPath();
  ctx.arc(handX - 2, handY + 12, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#9fc6d8";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(handX - 2, handY + 12, 4.6, 0, Math.PI * 2);
  ctx.stroke();

  return { tipX, tipY, handX, handY };
}

function quadAt(a, c, b, t) {
  const u = 1 - t;
  return u * u * a + 2 * u * t * c + t * t * b;
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
