// Lantern Bay — game state machine and main loop.
//
// The day runs 05:00 to midnight. Cast from one of three spots, read
// the bobber, strike on the plunge, then work the tension gauge to
// land the fish. At midnight the shop buys the haul and sells tackle;
// better gear reaches deeper, stronger, rarer water the next day.

import { SPECIES_BY_ID, SPOTS, SPOT_BY_ID, TACKLE_BY_ID, rollSpecies, rollWeight, fishValue } from "./species.js";
import { World, Fish, VIEW, seededRng, depthToY } from "./world.js";
import { BayAudio } from "./audio.js";
import { Input } from "./input.js";
import { drawSky, drawWater, drawSurface, drawRipplesAndSplashes, drawPierAndAngler } from "./render-scene.js";
import { drawFish } from "./render-fish.js";
import {
  drawHud, drawLogPanel, drawControlsHint, drawPowerMeter, drawTensionGauge,
  drawBiteCallout, drawToast, drawCaughtCard, drawTitleScreen, drawShop,
} from "./render-ui.js";

const canvas = document.getElementById("pond");
if (!canvas || !canvas.getContext) document.body.classList.add("no-canvas");
const ctx = canvas.getContext("2d");
const input = new Input(canvas);
const audio = new BayAudio();
input.onFirstGesture = () => audio.ensure();

const SAVE_KEY = "lantern-bay-save-v1";

class Game {
  constructor() {
    this.world = new World();
    this.state = "title";
    this.day = 1;
    this.hour = 6.2;
    this.coins = 40;
    this.spot = SPOTS[0];
    this.tackle = { rod: 0, line: 0, lure: 0 };
    this.log = [];
    this.bestCatchValue = 0;
    this.bestDay = 0;
    this.totalCaught = 0;
    this.settlement = null;
    this.toast = null;
    this.time = 0;
    this.shopButtons = [];
    this.resetCast();
    this.loadSave();
    this.world.stock(this.spot, this.hour);
  }

  resetCast() {
    this.power = 0;
    this.powerDir = 1;
    this.bobber = null;      // {x, y, dip}
    this.flight = null;      // bobber in the air
    this.target = null;      // the fish that will bite
    this.biteTimer = 0;
    this.nibbleTimer = 0;
    this.biteWindow = 0;
    this.hooked = null;      // reel-in state
    this.caughtEntry = null;
    this.caughtTimer = 0;
    this.landing = null;     // fish arcing to the bucket
  }

  get rodPower() { return TACKLE_BY_ID.rod.levels[this.tackle.rod].power; }
  get lineStrength() { return TACKLE_BY_ID.line.levels[this.tackle.line].strength; }
  get lureCharm() { return TACKLE_BY_ID.lure.levels[this.tackle.lure].charm; }

  say(message, seconds = 2.6) {
    this.toast = { message, until: this.time + seconds };
  }

  loadSave() {
    try {
      const save = JSON.parse(localStorage.getItem(SAVE_KEY) || "null");
      if (save) {
        this.bestDay = save.bestDay || 0;
        this.totalCaught = save.totalCaught || 0;
        this.coins = save.coins ?? this.coins;
        this.tackle = { ...this.tackle, ...(save.tackle || {}) };
      }
    } catch { /* private mode: play without saving */ }
  }

  storeSave() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({
        bestDay: this.bestDay, totalCaught: this.totalCaught,
        coins: this.coins, tackle: this.tackle,
      }));
    } catch { /* ignore */ }
  }

  startDay() {
    this.hour = 5.4;
    this.log = [];
    this.settlement = null;
    this.state = "idle";
    this.resetCast();
    this.world.stock(this.spot, this.hour);
    this.say(`Day ${this.day} — the bay is yours until midnight`, 3.2);
  }

  endDay() {
    const total = this.log.reduce((sum, e) => sum + e.value, 0);
    const best = this.log.reduce((a, e) => (!a || e.value > a.value ? e : a), null);
    this.coins += total;
    this.bestDay = Math.max(this.bestDay, total);
    this.settlement = { day: this.day, count: this.log.length, total, best };
    this.day += 1;
    this.state = "shop";
    this.resetCast();
    audio.coins();
    this.storeSave();
  }

  changeSpot(spot) {
    if (spot.id === this.spot.id) return;
    this.spot = spot;
    this.hour = Math.min(23.9, this.hour + 0.35);
    this.world.stock(this.spot, this.hour);
    this.say(`${spot.name} — ${spot.blurb}`, 2.8);
  }

  // ---- casting ------------------------------------------------------

  beginCharge() {
    this.state = "charging";
    this.power = 0;
    this.powerDir = 1;
  }

  releaseCast() {
    const reach = 690 * this.spot.castRange * (0.72 + 0.28 * this.rodPower);
    const landX = Math.min(VIEW.w - 70, 420 + this.power * reach);
    this.flight = {
      t: 0, dur: 0.75 + this.power * 0.45,
      fromX: 330, fromY: 120, toX: landX, toY: VIEW.surfaceY,
      power: this.power,
    };
    this.state = "casting";
    audio.castWhoosh();
  }

  landBobber() {
    const { toX, power } = this.flight;
    this.flight = null;
    this.bobber = { x: toX, y: VIEW.surfaceY, dip: 0, depthFrac: 0.12 + power * 0.78 };
    this.world.splash(toX, VIEW.surfaceY, 14, 0.8);
    audio.plop();
    this.hour = Math.min(23.95, this.hour + 0.12);
    this.planBite(power);
    this.state = "waiting";
  }

  /** Choose who will bite, favouring species that like this depth. */
  planBite(power) {
    let species = rollSpecies(this.spot.id, this.hour, Math.random);
    for (let tries = 0; tries < 5; tries++) {
      const [lo, hi] = species.depth;
      const mid = (lo + hi) / 2;
      if (Math.abs(mid - this.bobber.depthFrac) < 0.34) break;
      species = rollSpecies(this.spot.id, this.hour, Math.random);
    }
    // Reuse a visible fish of that species when one is swimming by.
    let fish = this.world.fish.find((f) => f.species.id === species.id && f.state === "cruise");
    if (!fish) {
      fish = new Fish(species, Math.random, this.spot);
      fish.x = Math.min(VIEW.w - 60, this.bobber.x + 260);
      fish.dir = -1;
      this.world.fish.push(fish);
    }
    fish.state = "curious";
    this.target = fish;
    const eagerness = this.lureCharm * (0.7 + power * 0.5);
    this.biteTimer = (3.2 + Math.random() * 4.6) / eagerness;
    this.nibbleTimer = 0.9 + Math.random() * 1.2;
  }

  scareTarget(message) {
    if (this.target) {
      this.target.state = "fleeing";
      this.target.dir = this.target.x > VIEW.pierX + 200 ? 1 : -1;
      this.target.panic = 1.4;
      this.target = null;
    }
    this.bobber = null;
    this.state = "idle";
    if (message) this.say(message);
  }

  strike() {
    if (this.state === "waiting") {
      audio.plop();
      this.scareTarget("Too eager — you struck at a nibble and scared it off.");
      return;
    }
    if (this.state !== "bite" || !this.target) return;
    const fish = this.target;
    fish.state = "hooked";
    const fight = fish.species.fight;
    this.hooked = {
      fish,
      distance: Math.min(1, Math.max(0.35, (this.bobber.x - VIEW.pierX) / 760)),
      tension: 0.42,
      stamina: 0.55 + fight * 0.9,
      slackTime: 0,
      surgeTimer: 1.6 + Math.random() * 1.8,
      surge: 0,
      splashTimer: 0,
    };
    this.bobber = null;
    this.state = "reeling";
    audio.hookSet();
    this.world.splash(fish.x, VIEW.surfaceY, 20, 1.1);
  }

  // ---- the reel-in --------------------------------------------------

  updateReeling(dt) {
    const h = this.hooked;
    const fish = h.fish;
    const fight = fish.species.fight;

    h.surgeTimer -= dt;
    if (h.surgeTimer <= 0 && h.surge <= 0) {
      h.surge = 0.75 + Math.random() * 0.7;
      h.surgeTimer = 2.1 + Math.random() * 2.2 - fight;
      this.world.splash(fish.x, VIEW.surfaceY, 10, 0.9);
    }
    const surging = h.surge > 0;
    if (surging) h.surge -= dt;

    if (input.held) {
      h.tension += dt * (0.46 + fight * 0.34) / this.lineStrength;
    } else {
      h.tension -= dt * 0.62;
    }
    if (surging) h.tension += dt * (0.34 + fight * 0.4) / this.lineStrength;
    h.tension = Math.max(0, h.tension);
    audio.reelTick(dt, h.tension * 100, input.held);

    const inGreen = h.tension >= 0.2 && h.tension <= 0.88;
    if (input.held && inGreen) {
      h.distance -= dt * (0.16 + 0.1 * this.rodPower) * (1.15 - fight * 0.45);
      h.stamina -= dt * (0.34 + h.tension * 0.3);
    } else if (surging) {
      h.distance += dt * 0.055 * (0.5 + fight);
    } else if (!input.held) {
      h.distance += dt * 0.02;
    }
    h.distance = Math.min(1.05, h.distance);

    if (h.tension < 0.1) {
      h.slackTime += dt;
      if (h.slackTime > 1.7) return this.loseFish("slack");
    } else {
      h.slackTime = Math.max(0, h.slackTime - dt * 2);
    }
    if (h.tension >= 1) return this.loseFish("snap");
    if (h.distance <= 0.04 || h.stamina <= 0) return this.landFish();

    // Place the fish: pulled toward the pier, fighting at its depth,
    // rising as it tires.
    const targetX = VIEW.pierX + 90 + h.distance * 720;
    fish.dir = targetX >= fish.x ? 1 : -1;
    fish.x += (targetX - fish.x) * Math.min(1, dt * 3.2);
    const tired = 1 - Math.max(0, h.stamina);
    const depthY = depthToY(fish.homeDepth * (1 - tired * 0.75), this.spot);
    fish.y += (depthY - fish.y) * Math.min(1, dt * 2.2);
    fish.phase += dt * (7 + fight * 6);

    h.splashTimer -= dt;
    if (fish.y < VIEW.surfaceY + 70 && h.splashTimer <= 0) {
      h.splashTimer = 0.34;
      this.world.splash(fish.x, VIEW.surfaceY + 2, 7, 0.75);
      if (Math.random() < 0.5) audio.plop();
    }
    if (Math.random() < dt * 2.2) this.world.bubble(fish.x, fish.y);
  }

  loseFish(how) {
    const fish = this.hooked.fish;
    fish.state = "fleeing";
    fish.dir = 1;
    fish.panic = 1.8;
    this.world.splash(fish.x, VIEW.surfaceY, 16, 1);
    this.hooked = null;
    this.target = null;
    this.state = "idle";
    this.hour = Math.min(23.95, this.hour + 0.3);
    if (how === "snap") {
      audio.lineSnap();
      this.say(`The line snapped — the ${fish.species.name} keeps your lure.`);
    } else {
      audio.escaped();
      this.say(`Too much slack — the ${fish.species.name} shook the hook free.`);
    }
  }

  landFish() {
    const fish = this.hooked.fish;
    const kg = rollWeight(fish.species, Math.random);
    const entry = { species: fish.species, kg, value: fishValue(fish.species, kg) };
    this.log.push(entry);
    this.totalCaught += 1;
    this.caughtEntry = entry;
    this.caughtIsBest = entry.value > this.bestCatchValue;
    this.bestCatchValue = Math.max(this.bestCatchValue, entry.value);
    this.landing = { fish, t: 0, fromX: fish.x, fromY: fish.y };
    fish.state = "cruise";
    this.world.fish = this.world.fish.filter((f) => f !== fish);
    this.hooked = null;
    this.target = null;
    this.state = "caught";
    this.caughtTimer = 3.4;
    this.hour = Math.min(23.95, this.hour + 0.45);
    this.world.splash(fish.x, VIEW.surfaceY, 30, 1.5);
    audio.landed(entry.value >= 150);
    this.storeSave();
  }

  // ---- shop ---------------------------------------------------------

  buy(trackId) {
    const track = TACKLE_BY_ID[trackId];
    const next = track.levels[this.tackle[trackId] + 1];
    if (!next) return;
    if (this.coins < next.cost) {
      audio.denied();
      this.say(`Not enough coins for the ${next.name} yet.`);
      return;
    }
    this.coins -= next.cost;
    this.tackle[trackId] += 1;
    audio.buy();
    this.say(`${next.name} — yours. The bay just got bigger.`);
    this.storeSave();
  }

  closeShop() {
    this.settlement = null;
    if (this.hour >= 23.9 || this.state === "shop") {
      if (this.hour >= 23.9) return this.startDay();
    }
    this.state = "idle";
  }

  // ---- per-frame update ---------------------------------------------

  update(dt) {
    this.time += dt;
    const lure = this.bobber ? { x: this.bobber.x, y: VIEW.surfaceY } : null;
    this.world.update(dt, this.spot, lure);

    if (this.state !== "title" && this.state !== "shop") {
      this.hour += dt / 110; // an hour of bay time ≈ 110 seconds
      if (this.hour >= 24) return this.endDay();
    }

    for (const key of input.keys) {
      if (key === "m") this.say(audio.toggleMute() ? "Sound off" : "Sound on", 1.4);
      if (["1", "2", "3"].includes(key) && (this.state === "idle" || this.state === "title")) {
        this.changeSpot(SPOTS[Number(key) - 1]);
      }
      if (key === "b" && this.state === "idle") {
        this.state = "shop";
        this.settlement = null;
      }
      if (key === "r" && this.state === "waiting") {
        this.scareTarget("Reeled in empty. The fish approve of your restraint.");
      }
    }

    switch (this.state) {
      case "title":
        if (input.pressedEdge) this.startDay();
        break;
      case "idle":
        if (input.pressedEdge) this.beginCharge();
        break;
      case "charging":
        this.power += this.powerDir * dt * 0.85;
        if (this.power >= 1) { this.power = 1; this.powerDir = -1; }
        if (this.power <= 0) { this.power = 0; this.powerDir = 1; }
        if (input.releasedEdge) this.releaseCast();
        break;
      case "casting": {
        const f = this.flight;
        f.t += dt / f.dur;
        if (f.t >= 1) this.landBobber();
        break;
      }
      case "waiting": {
        if (input.pressedEdge) { this.strike(); break; }
        this.biteTimer -= dt;
        this.nibbleTimer -= dt;
        if (this.nibbleTimer <= 0 && this.biteTimer > 0.4) {
          this.nibbleTimer = 0.8 + Math.random() * 1.4;
          this.bobber.dip = 7;
          this.world.ripple(this.bobber.x, 0.55);
          audio.nibble();
        }
        if (this.biteTimer <= 0) {
          this.state = "bite";
          this.biteWindow = 0.95 - this.target.species.fight * 0.3;
          this.bobber.dip = 17;
          this.world.splash(this.bobber.x, VIEW.surfaceY, 18, 1.15);
          audio.bite();
        }
        break;
      }
      case "bite":
        if (input.pressedEdge) { this.strike(); break; }
        this.biteWindow -= dt;
        if (this.biteWindow <= 0) {
          audio.escaped();
          this.scareTarget("Gone. It tasted the lure and thought better of it.");
        }
        break;
      case "reeling":
        this.updateReeling(dt);
        break;
      case "caught":
        if (this.landing) {
          this.landing.t += dt / 0.85;
          if (this.landing.t >= 1) this.landing = null;
        }
        this.caughtTimer -= dt;
        if (input.pressedEdge || this.caughtTimer <= 0) {
          this.state = "idle";
          this.caughtEntry = null;
          if (this.hour >= 23.9) this.endDay();
        }
        break;
      case "shop": {
        for (const click of input.clicks) {
          const button = this.shopButtons.find((b) =>
            click.x >= b.x && click.x <= b.x + b.w && click.y >= b.y && click.y <= b.y + b.h);
          if (!button) continue;
          if (button.id === "close") this.closeShop();
          else this.buy(button.id);
        }
        if (input.keyPressed(" ") || input.keys.includes("enter")) this.closeShop();
        break;
      }
    }

    if (this.bobber) this.bobber.dip = Math.max(0, this.bobber.dip - dt * 26);
    input.endFrame();
  }

  // ---- rendering ------------------------------------------------------

  render() {
    const sky = drawSky(ctx, this.hour, this.time);
    drawWater(ctx, this.spot, sky, this.time);

    // Distant silhouettes give the column depth.
    ctx.save();
    for (let i = 0; i < 7; i++) {
      const sx = ((i * 263 + this.time * (6 + i * 2)) % (VIEW.w + 160)) - 80;
      const sy = VIEW.surfaceY + 90 + ((i * 97) % 300);
      drawFish(ctx, { id: "mullet", body: "#0e3448", belly: "#0e3448", fin: "#0e3448", stripe: null },
        sx, sy, 74 + (i % 3) * 26, 1, this.time * 3 + i * 2, 0, 0.34);
    }
    ctx.restore();

    // The school, dimmer with depth. A hooked fish twists toward the rod.
    for (const fish of this.world.fish) {
      const depthFade = 1 - Math.max(0, (fish.y - VIEW.surfaceY) / (VIEW.h - VIEW.surfaceY)) * 0.34;
      const isTarget = fish === this.target || (this.hooked && fish === this.hooked.fish);
      const tilt = this.hooked && fish === this.hooked.fish
        ? -0.34 * fish.dir + Math.sin(this.time * 9) * 0.08
        : Math.sin(fish.phase * 0.32) * 0.05;
      drawFish(ctx, fish.species, fish.x, fish.y, fish.lengthPx * (isTarget ? 1.12 : 1),
        fish.dir, fish.phase, tilt, depthFade);
    }

    drawSurface(ctx, this.time, sky.dark);
    drawRipplesAndSplashes(ctx, this.world);

    const pose = this.rodPose();
    const rod = drawPierAndAngler(ctx, this.time, sky.dark, pose);
    this.drawLineAndBobber(rod);

    if (this.landing) this.drawLandingFish();
    if (this.state === "bite" && this.bobber) {
      drawBiteCallout(ctx, this.bobber.x, VIEW.surfaceY, this.time);
    }

    drawHud(ctx, this);
    if (this.state !== "shop") {
      drawLogPanel(ctx, this);
      drawControlsHint(ctx, this);
    }
    if (this.state === "charging") {
      drawPowerMeter(ctx, this.power, 0.78);
    }
    if (this.state === "reeling" && this.hooked) {
      drawTensionGauge(ctx, this.hooked.tension, this.hooked.surge > 0);
    }
    if (this.state === "caught" && this.caughtEntry) {
      drawCaughtCard(ctx, this.caughtEntry, this.caughtIsBest);
    }
    drawToast(ctx, this.toast, this.time);
    if (this.state === "title") drawTitleScreen(ctx, this, this.time);
    if (this.state === "shop") this.shopButtons = drawShop(ctx, this);
  }

  rodPose() {
    switch (this.state) {
      case "charging": return { lean: -0.12 - this.power * 0.38, bend: this.power * 0.3 };
      case "casting": return { lean: 0.75, bend: 0.1 };
      case "waiting": case "bite": return { lean: 0.42, bend: this.state === "bite" ? 0.4 : 0.12 };
      case "reeling": return { lean: 0.1, bend: 0.25 + (this.hooked ? this.hooked.tension * 0.75 : 0) };
      case "caught": return { lean: -0.15, bend: 0.3 };
      default: return { lean: 0.05, bend: 0.05 };
    }
  }

  drawLineAndBobber(rod) {
    let end = null;
    let tension = 0.15;
    if (this.flight) {
      const f = this.flight;
      const x = f.fromX + (f.toX - f.fromX) * f.t;
      const y = f.fromY + (f.toY - f.fromY) * f.t - Math.sin(f.t * Math.PI) * (120 + f.power * 130);
      end = { x, y };
      tension = 0.55;
      this.drawBobber(x, y, 0);
    } else if (this.bobber) {
      const bobY = VIEW.surfaceY + Math.sin(this.time * 2.1) * 2.4 + this.bobber.dip;
      end = { x: this.bobber.x, y: bobY };
      tension = this.state === "bite" ? 0.85 : 0.18;
      this.drawBobber(this.bobber.x, bobY, this.bobber.dip);
      // The lure hangs below the bobber where the fish can see it.
      const lureY = depthToY(this.bobber.depthFrac, this.spot);
      ctx.strokeStyle = "rgba(240,248,250,0.4)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(this.bobber.x, bobY + 6);
      ctx.lineTo(this.bobber.x + Math.sin(this.time * 1.3) * 5, lureY);
      ctx.stroke();
      ctx.fillStyle = "#ffd98a";
      ctx.beginPath();
      ctx.ellipse(this.bobber.x + Math.sin(this.time * 1.3) * 5, lureY + 5, 4, 7, 0.3, 0, Math.PI * 2);
      ctx.fill();
    } else if (this.hooked) {
      const fish = this.hooked.fish;
      end = { x: fish.x + fish.dir * fish.lengthPx * 0.5, y: fish.y - 4 };
      tension = this.hooked.tension;
    } else if (this.state === "idle" || this.state === "charging" || this.state === "title") {
      end = { x: rod.tipX + 6, y: rod.tipY + 44 + Math.sin(this.time * 1.8) * 3 };
      this.drawBobber(end.x, end.y, 0);
    }
    if (!end) return;
    const sag = (1 - Math.min(1, tension)) * 74;
    ctx.strokeStyle = tension > 0.85 ? "rgba(255,190,150,0.95)" : "rgba(242,250,252,0.88)";
    ctx.lineWidth = tension > 0.7 ? 2.1 : 1.5;
    ctx.beginPath();
    ctx.moveTo(rod.tipX, rod.tipY);
    ctx.quadraticCurveTo((rod.tipX + end.x) / 2, Math.max(rod.tipY, end.y) + sag - 30, end.x, end.y);
    ctx.stroke();
  }

  drawBobber(x, y, dip) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(this.time * 2.4) * 0.16 + dip * 0.012);
    ctx.fillStyle = "#e05252";
    ctx.beginPath();
    ctx.arc(0, 0, 9, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#f6f2e8";
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI);
    ctx.fill();
    ctx.strokeStyle = "rgba(16,34,44,0.4)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = "#33424e";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, -9);
    ctx.lineTo(0, -19);
    ctx.stroke();
    ctx.fillStyle = "#ffd98a";
    ctx.beginPath();
    ctx.arc(0, -20, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawLandingFish() {
    const { fish, t, fromX, fromY } = this.landing;
    const x = fromX + (118 - fromX) * t;
    const y = fromY + (VIEW.surfaceY - 34 - fromY) * t - Math.sin(t * Math.PI) * 150;
    drawFish(ctx, fish.species, x, y, fish.lengthPx, -1, this.time * 14, -0.5 + t * 0.9);
  }
}

const game = new Game();
window.__lanternBay = game; // handy for poking the bay from devtools

// Screenshot scenes: ?scene=cover|cast|bite|shop renders a fixed,
// seeded moment of real gameplay so the maker can photograph it.
const scene = new URLSearchParams(location.search).get("scene");
if (scene) setupScene(game, scene);

function seedLog(game, entries) {
  game.log = entries.map(([id, kg]) => {
    const species = SPECIES_BY_ID[id];
    return { species, kg, value: fishValue(species, kg) };
  });
}

function setupScene(game, name) {
  game.world = new World(seededRng(20261213));
  game.day = 3;
  game.coins = 264;
  game.tackle = { rod: 1, line: 1, lure: 1 };
  game.bestDay = 512;
  game.totalCaught = 41;
  game.time = 12.4;

  if (name === "cover" || name === "bite" || name === "cast") {
    game.spot = SPOT_BY_ID.reef;
    game.hour = name === "cast" ? 7.1 : 18.65;
    game.world.stock(game.spot, game.hour, 14);
    seedLog(game, [
      ["sprat", 0.3], ["perch", 0.8], ["mullet", 1.4],
      ["bream", 1.6], ["perch", 1.0], ["bream", 2.1], ["pike", 2.8],
    ]);
    // A few fixed splashes/ripples so the surface feels alive in stills.
    game.world.splash(760, VIEW.surfaceY, 22, 1.2);
    game.world.ripple(760, 1.3);
    game.world.ripple(520, 0.8);
    game.world.ripple(980, 0.7);
  }

  if (name === "cover") {
    // Mid-reel at dusk: a Lantern Bream on the line, tension in the green.
    const fish = new Fish(SPECIES_BY_ID.bream, seededRng(7), game.spot);
    fish.x = 742;
    fish.y = VIEW.surfaceY + 46;
    fish.dir = -1;
    fish.scale = 1.5;
    fish.state = "hooked";
    fish.phase = 2.2;
    game.world.fish.push(fish);
    game.target = fish;
    game.hooked = {
      fish, distance: 0.52, tension: 0.58, stamina: 0.5,
      slackTime: 0, surgeTimer: 9, surge: 0, splashTimer: 9,
    };
    game.state = "reeling";
    game.say("A Lantern Bream — keep it in the green!", 99);
  } else if (name === "bite") {
    game.bobber = { x: 806, y: VIEW.surfaceY, dip: 16, depthFrac: 0.42 };
    const fish = new Fish(SPECIES_BY_ID.perch, seededRng(11), game.spot);
    fish.x = 762;
    fish.y = VIEW.surfaceY + 64;
    fish.dir = 1;
    fish.scale = 1.35;
    fish.state = "curious";
    game.world.fish.push(fish);
    game.target = fish;
    game.state = "bite";
    game.world.splash(806, VIEW.surfaceY, 20, 1.2);
  } else if (name === "cast") {
    game.state = "charging";
    game.power = 0.74;
    seedLog(game, [["sprat", 0.3], ["perch", 0.7]]);
  } else if (name === "shop") {
    game.spot = SPOT_BY_ID.reef;
    game.hour = 19.4;
    game.world.stock(game.spot, game.hour, 12);
    seedLog(game, [
      ["perch", 0.9], ["bream", 1.8], ["pike", 3.1], ["bream", 2.0],
      ["grouper", 2.6], ["mullet", 1.2], ["bream", 1.5], ["koi", 1.9],
    ]);
    const total = game.log.reduce((sum, e) => sum + e.value, 0);
    game.coins = 180 + total;
    game.settlement = {
      day: 3, count: game.log.length, total,
      best: game.log.reduce((a, e) => (e.value > a.value ? e : a)),
    };
    game.day = 4;
    game.state = "shop";
  }
  game.frozen = true;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!game.frozen) game.update(dt);
  game.render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
