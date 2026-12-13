// The living water: a loose school of fish wandering the column,
// surface ripples, splash particles and drifting motes. The game state
// machine in game.js tells this world what to care about (a bobber, a
// hooked fish); the world just keeps everything moving believably.

import { SPECIES, appetite } from "./species.js";

export const VIEW = { w: 1280, h: 720, surfaceY: 252, pierX: 238 };

/** Deterministic rng so screenshot scenes render the same frame every time. */
export function seededRng(seed) {
  let state = seed >>> 0 || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

const rand = (rng, lo, hi) => lo + rng() * (hi - lo);

export class Fish {
  constructor(species, rng, spot) {
    this.species = species;
    this.dir = rng() < 0.5 ? -1 : 1;
    this.x = rand(rng, VIEW.pierX + 90, VIEW.w - 60);
    const [dLo, dHi] = species.depth;
    this.depthFrac = rand(rng, dLo, dHi);
    this.y = depthToY(this.depthFrac, spot);
    this.homeDepth = this.depthFrac;
    this.speed = rand(rng, 14, 34) * (1.25 - species.length * 0.22);
    this.phase = rng() * Math.PI * 2;
    this.wobble = rand(rng, 0.7, 1.4);
    this.state = "cruise"; // cruise | curious | nibble | hooked | fleeing
    this.panic = 0;
    this.turnTimer = rand(rng, 2, 7);
    this.scale = rand(rng, 0.85, 1.4);
  }

  get lengthPx() {
    return 58 * this.species.length * this.scale;
  }

  update(dt, t, spot, lure) {
    this.phase += dt * (4.2 + this.speed * 0.06) * (this.state === "hooked" ? 2.1 : 1);
    this.turnTimer -= dt;
    let targetY = depthToY(this.homeDepth, spot) + Math.sin(t * 0.5 * this.wobble + this.phase * 0.4) * 9;

    if (this.state === "curious" && lure) {
      // Drift toward the bobber's shadow, keeping a wary distance that shrinks.
      const dx = lure.x - this.x;
      this.dir = dx >= 0 ? 1 : -1;
      const approach = Math.min(Math.abs(dx), 46 * dt);
      this.x += Math.sign(dx) * approach * (Math.abs(dx) > 34 ? 1 : 0.25);
      targetY = lure.y + 26 + Math.sin(t * 2.2 + this.phase) * 5;
    } else if (this.state === "fleeing") {
      this.x += this.dir * this.speed * 3.4 * dt;
      this.panic = Math.max(0, this.panic - dt);
      if (this.panic <= 0) this.state = "cruise";
    } else if (this.state === "cruise") {
      this.x += this.dir * this.speed * dt;
      if (this.turnTimer <= 0) {
        this.turnTimer = 2 + Math.random() * 6;
        if (Math.random() < 0.45) this.dir *= -1;
        const [dLo, dHi] = this.species.depth;
        this.homeDepth = dLo + Math.random() * (dHi - dLo);
      }
    }

    if (this.state !== "hooked") {
      this.y += (targetY - this.y) * Math.min(1, dt * 1.6);
    }

    const leftBound = VIEW.pierX + 36;
    if (this.x < leftBound) { this.x = leftBound; this.dir = 1; }
    if (this.x > VIEW.w - 44) { this.x = VIEW.w - 44; this.dir = -1; }
  }
}

export function depthToY(frac, spot) {
  const floor = VIEW.surfaceY + (VIEW.h - VIEW.surfaceY) * (spot ? spot.floorY : 0.95);
  return VIEW.surfaceY + 26 + frac * (floor - VIEW.surfaceY - 60);
}

export class World {
  constructor(rng = Math.random) {
    this.rng = rng;
    this.fish = [];
    this.ripples = [];
    this.splashes = [];
    this.bubbles = [];
    this.motes = Array.from({ length: 70 }, () => ({
      x: rng() * VIEW.w,
      y: VIEW.surfaceY + rng() * (VIEW.h - VIEW.surfaceY),
      r: 0.8 + rng() * 2.0,
      drift: 2 + rng() * 6,
    }));
    this.time = 0;
  }

  /** Restock the visible school for a spot and hour. */
  stock(spot, hour, count = 16) {
    this.fish = [];
    const candidates = SPECIES
      .map((s) => ({ s, w: appetite(s, spot.id, hour) }))
      .filter((c) => c.w > 0.002)
      .sort((a, b) => b.w - a.w);
    for (let i = 0; i < count; i++) {
      // Bias toward common species but keep the odd prize in view.
      const pick = candidates[Math.min(candidates.length - 1,
        Math.floor(Math.pow(this.rng(), 1.5) * candidates.length))];
      this.fish.push(new Fish(pick.s, this.rng, spot));
    }
    this.fish.sort((a, b) => a.species.length - b.species.length);
  }

  ripple(x, strength = 1) {
    this.ripples.push({ x, r: 4, alpha: 0.55 * strength, speed: 34 + strength * 26 });
  }

  splash(x, y, count = 16, power = 1) {
    for (let i = 0; i < count; i++) {
      const angle = -Math.PI / 2 + (this.rng() - 0.5) * 1.5;
      const speed = (60 + this.rng() * 170) * power;
      this.splashes.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        r: 1.4 + this.rng() * 2.6,
        life: 0.55 + this.rng() * 0.4,
      });
    }
    this.ripple(x, Math.min(1.6, power));
  }

  bubble(x, y) {
    this.bubbles.push({ x, y, r: 1.5 + this.rng() * 3, vy: -18 - this.rng() * 22, life: 2.4 });
  }

  update(dt, spot, lure) {
    this.time += dt;
    for (const fish of this.fish) fish.update(dt, this.time, spot, lure);
    for (const ripple of this.ripples) {
      ripple.r += ripple.speed * dt;
      ripple.alpha -= dt * 0.5;
    }
    this.ripples = this.ripples.filter((r) => r.alpha > 0.02);
    for (const drop of this.splashes) {
      drop.vy += 620 * dt;
      drop.x += drop.vx * dt;
      drop.y += drop.vy * dt;
      drop.life -= dt;
    }
    this.splashes = this.splashes.filter((d) => d.life > 0 && d.y < VIEW.surfaceY + 26);
    for (const bubble of this.bubbles) {
      bubble.y += bubble.vy * dt;
      bubble.x += Math.sin(this.time * 3 + bubble.y * 0.05) * 9 * dt;
      bubble.life -= dt;
    }
    this.bubbles = this.bubbles.filter((b) => b.life > 0 && b.y > VIEW.surfaceY + 6);
    for (const mote of this.motes) {
      mote.x -= mote.drift * dt;
      if (mote.x < 0) mote.x = VIEW.w;
    }
  }
}
