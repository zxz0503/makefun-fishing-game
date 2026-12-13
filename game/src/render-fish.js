// Drawing fish that look like their species: body plans per family
// (deep bream, torpedo pike, ribbon eel, round grouper), species colours
// and markings, a tail that beats with the swim phase. Everything is
// paths on the 2D canvas; there are no image assets in the game.

const BODY_PLANS = {
  sprat: { depth: 0.24, snout: 0.5, tail: 0.34, dorsal: 0.3 },
  perch: { depth: 0.4, snout: 0.42, tail: 0.3, dorsal: 0.62 },
  mullet: { depth: 0.3, snout: 0.36, tail: 0.32, dorsal: 0.36 },
  bream: { depth: 0.52, snout: 0.34, tail: 0.3, dorsal: 0.5 },
  pike: { depth: 0.22, snout: 0.78, tail: 0.3, dorsal: 0.34 },
  grouper: { depth: 0.46, snout: 0.3, tail: 0.36, dorsal: 0.44 },
  eel: { depth: 0.16, snout: 0.44, tail: 0.16, dorsal: 0.18 },
  koi: { depth: 0.38, snout: 0.36, tail: 0.44, dorsal: 0.4 },
  tuna: { depth: 0.34, snout: 0.52, tail: 0.42, dorsal: 0.5 },
  leviathan: { depth: 0.4, snout: 0.4, tail: 0.4, dorsal: 0.66 },
};

function planFor(species) {
  return BODY_PLANS[species.id] || BODY_PLANS.mullet;
}

/**
 * Draw one fish centred at (x, y), facing `dir` (1 right, -1 left).
 * `length` is nose-to-tail in pixels; `phase` drives the tail beat;
 * `tilt` rotates the whole fish (a hooked fish points at the rod).
 */
export function drawFish(ctx, species, x, y, length, dir, phase, tilt = 0, alpha = 1) {
  const plan = planFor(species);
  const half = length / 2;
  const bodyH = length * plan.depth;
  const beat = Math.sin(phase) * length * 0.09;
  const beat2 = Math.sin(phase - 0.9) * length * 0.13;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(dir, 1);

  // Tail fin, swept by the beat.
  ctx.fillStyle = species.fin;
  ctx.beginPath();
  ctx.moveTo(-half * 0.72, 0);
  ctx.quadraticCurveTo(-half * 1.02, -bodyH * plan.tail * 1.7 + beat2,
    -half * 1.16, -bodyH * plan.tail * 1.9 + beat2);
  ctx.quadraticCurveTo(-half * 0.94, beat2 * 0.7, -half * 1.16, bodyH * plan.tail * 1.9 + beat2);
  ctx.quadraticCurveTo(-half * 1.02, bodyH * plan.tail * 1.7 + beat2, -half * 0.72, 0);
  ctx.fill();

  // Dorsal fin, slightly translucent against the light.
  ctx.save();
  ctx.globalAlpha *= 0.82;
  ctx.beginPath();
  ctx.moveTo(-half * 0.42, -bodyH * 0.42);
  ctx.quadraticCurveTo(-half * 0.05, -bodyH * (0.5 + plan.dorsal * 0.55),
    half * 0.34, -bodyH * 0.44);
  ctx.quadraticCurveTo(-half * 0.02, -bodyH * 0.34, -half * 0.42, -bodyH * 0.42);
  ctx.fill();
  ctx.restore();

  // Body: a smooth lens, fuller toward the head.
  const grad = ctx.createLinearGradient(0, -bodyH / 2, 0, bodyH / 2);
  grad.addColorStop(0, species.body);
  grad.addColorStop(0.55, species.body);
  grad.addColorStop(1, species.belly);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(half, beat * 0.12);
  ctx.bezierCurveTo(half * (1 - plan.snout * 0.55), -bodyH * 0.62,
    -half * 0.25, -bodyH * 0.58, -half * 0.8, beat * 0.55);
  ctx.bezierCurveTo(-half * 0.25, bodyH * 0.58,
    half * (1 - plan.snout * 0.55), bodyH * 0.62, half, beat * 0.12);
  ctx.fill();

  // Markings, clipped to the body.
  ctx.save();
  ctx.clip();
  if (species.stripe) drawMarkings(ctx, species, half, bodyH, beat);
  // Lateral line sheen.
  ctx.strokeStyle = "rgba(255,255,255,0.35)";
  ctx.lineWidth = Math.max(1, length * 0.014);
  ctx.beginPath();
  ctx.moveTo(-half * 0.72, beat * 0.5);
  ctx.quadraticCurveTo(0, -bodyH * 0.06, half * 0.86, beat * 0.12);
  ctx.stroke();
  // Gill curve.
  ctx.strokeStyle = "rgba(20,40,50,0.35)";
  ctx.lineWidth = Math.max(1, length * 0.018);
  ctx.beginPath();
  ctx.arc(half * 0.52, 0, bodyH * 0.42, -1.15, 1.15);
  ctx.stroke();
  ctx.restore();

  // Pectoral fin, rowing.
  const row = Math.sin(phase * 1.4) * 0.35;
  ctx.fillStyle = species.fin;
  ctx.save();
  ctx.translate(half * 0.34, bodyH * 0.22);
  ctx.rotate(0.7 + row);
  ctx.beginPath();
  ctx.ellipse(length * 0.09, 0, length * 0.11, bodyH * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Eye and mouth.
  ctx.fillStyle = "#10222c";
  ctx.beginPath();
  ctx.arc(half * 0.74, -bodyH * 0.14, Math.max(1.6, length * 0.032), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.beginPath();
  ctx.arc(half * 0.75, -bodyH * 0.17, Math.max(0.7, length * 0.013), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(16,34,44,0.55)";
  ctx.lineWidth = Math.max(1, length * 0.016);
  ctx.beginPath();
  ctx.moveTo(half * 0.99, beat * 0.12);
  ctx.quadraticCurveTo(half * 0.9, bodyH * 0.1, half * 0.82, bodyH * 0.08);
  ctx.stroke();

  ctx.restore();
}

function drawMarkings(ctx, species, half, bodyH, beat) {
  ctx.fillStyle = species.stripe;
  if (species.id === "perch" || species.id === "grouper") {
    // Vertical bars.
    ctx.globalAlpha *= 0.55;
    for (let i = 0; i < 5; i++) {
      const bx = half * (0.45 - i * 0.3);
      ctx.beginPath();
      ctx.ellipse(bx, beat * 0.3, half * 0.07, bodyH * 0.62, 0.12, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (species.id === "koi") {
    // Vermilion patches.
    ctx.globalAlpha *= 0.9;
    const patches = [[0.55, -0.18, 0.2], [0.05, 0.14, 0.26], [-0.45, -0.1, 0.18]];
    for (const [fx, fy, fr] of patches) {
      ctx.beginPath();
      ctx.ellipse(half * fx, bodyH * fy, half * fr, bodyH * fr * 1.15, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (species.id === "pike") {
    // Pale bean spots in rows.
    ctx.globalAlpha *= 0.75;
    for (let row = -1; row <= 1; row++) {
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.ellipse(half * (0.5 - i * 0.24), bodyH * row * 0.24 + beat * 0.3,
          half * 0.05, bodyH * 0.07, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else {
    // A single racing stripe (mullet, tuna, the Old Lantern).
    ctx.globalAlpha *= 0.8;
    ctx.beginPath();
    ctx.moveTo(-half * 0.78, beat * 0.55 - bodyH * 0.07);
    ctx.quadraticCurveTo(0, -bodyH * 0.14, half * 0.9, -bodyH * 0.05);
    ctx.lineTo(half * 0.9, bodyH * 0.08);
    ctx.quadraticCurveTo(0, bodyH * 0.02, -half * 0.78, beat * 0.55 + bodyH * 0.07);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** A tiny silhouette for the log panel: same fish, flat ink. */
export function drawFishIcon(ctx, species, x, y, length) {
  drawFish(ctx, species, x, y, length, 1, 0.6, 0, 1);
}
