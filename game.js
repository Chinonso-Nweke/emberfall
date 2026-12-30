// Emberfall rules, no screen code. Works in the browser and in Node (for tests).
(function (root) {
  const W = 10, H = 20;
  // A small seeded random generator so every player gets the same pieces in the Daily Run.
  function hashStr(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function mulberry(a) { return function () { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  // Today in Lagos (UTC+1 all year), as YYYY-MM-DD.
  const lagosDate = (now = new Date()) => new Date(+now + 3600000).toISOString().slice(0, 10);
  const DAY0 = Date.UTC(2026, 11, 30);
  const dayNumber = (d) => Math.round((Date.parse(d + "T00:00:00Z") - DAY0) / 86400000) + 1;
  const prevDate = (d) => new Date(Date.parse(d + "T00:00:00Z") - 86400000).toISOString().slice(0, 10);
  const HEAT_PER_LINE = 20, HEAT_DECAY = 1.5, SURGE_MS = 8000, SPARK_CHANCE = 0.25, SPARK_POINTS = 250;
  const tideInterval = (level) => Math.max(6, 12 - Math.floor((level - 1) / 2));
  // Cells of each piece in its box, rotation 0. Boxes are n by n.
  const SHAPES = {
    I: { n: 4, c: [[0, 1], [1, 1], [2, 1], [3, 1]] },
    O: { n: 4, c: [[1, 0], [2, 0], [1, 1], [2, 1]] },
    T: { n: 3, c: [[1, 0], [0, 1], [1, 1], [2, 1]] },
    S: { n: 3, c: [[1, 0], [2, 0], [0, 1], [1, 1]] },
    Z: { n: 3, c: [[0, 0], [1, 0], [1, 1], [2, 1]] },
    J: { n: 3, c: [[0, 0], [0, 1], [1, 1], [2, 1]] },
    L: { n: 3, c: [[2, 0], [0, 1], [1, 1], [2, 1]] },
    // Wildcards: a bonus piece joins most bags, just to keep things lively.
    X: { n: 1, c: [[0, 0]] },
    D: { n: 2, c: [[0, 0], [1, 0]] },
    V: { n: 2, c: [[0, 0], [0, 1], [1, 1]] },
    R: { n: 3, c: [[0, 1], [1, 1], [2, 1]] },
    P: { n: 3, c: [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]] },
    Q: { n: 5, c: [[0, 2], [1, 2], [2, 2], [3, 2], [4, 2]] },
  };
  const TYPES = ["I", "O", "T", "S", "Z", "J", "L"], BONUS = ["X", "D", "V", "R", "P", "Q"], BONUS_CHANCE = 0.75;
  // Relics: after every 10 lines (a new level) you pick 1 of 3.
  const RELICS = [
    { id: "slowburn", name: "Slow Burn", desc: "Surge lasts 4 seconds longer" },
    { id: "gold", name: "Golden Sparks", desc: "Spark bonuses are worth double" },
    { id: "keeper", name: "Tide Keeper", desc: "The tide waits 2 extra pieces" },
    { id: "longview", name: "Long View", desc: "See the next 5 pieces" },
    { id: "cinder", name: "Cinder Coat", desc: "Heat fades half as fast" },
    { id: "heavy", name: "Steady Hands", desc: "Pieces lock a little later" },
    { id: "second", name: "Second Wind", desc: "Hold twice per piece" },
    { id: "scorch", name: "Scorcher", desc: "Line clears score 25% more" },
  ];
  // Daily twists: one rule bends each day, the same for everyone.
  const MUTATORS = [
    { id: "nohold", name: "No Hold", desc: "Holding is off today" },
    { id: "fasttide", name: "Rising Tide", desc: "Rubble rises much faster" },
    { id: "wild", name: "Wildcard Day", desc: "Two wildcards in every bag" },
    { id: "sparkstorm", name: "Spark Storm", desc: "Sparks are everywhere" },
    { id: "hotstart", name: "Hot Start", desc: "Begin with the heat at 60" },
    { id: "rush", name: "Rush Hour", desc: "Everything falls much faster" },
    { id: "mirror", name: "Mirror", desc: "Left and right are swapped" },
  ];
  const mutatorFor = (dayNum) => MUTATORS[((dayNum - 1) % MUTATORS.length + MUTATORS.length) % MUTATORS.length];
  // The week starts on Monday (Lagos).
  const weekStart = (d) => { const t = Date.parse(d + "T00:00:00Z"), dow = (new Date(t).getUTCDay() + 6) % 7; return new Date(t - dow * 86400000).toISOString().slice(0, 10); };
  const KICK_ANY = [[0, 0], [1, 0], [-1, 0], [0, 1], [2, 0], [-2, 0]];
  // Standard Super Rotation System wall kicks. Written with y pointing up, as in the guideline; flipped when used.
  const K = (a) => a;
  const KICK_JLSTZ = { "01": K([[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]]), "10": K([[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]]), "12": K([[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]]), "21": K([[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]]), "23": K([[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]]), "32": K([[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]]), "30": K([[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]]), "03": K([[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]]) };
  const KICK_I = { "01": K([[0, 0], [-2, 0], [1, 0], [-2, -1], [1, 2]]), "10": K([[0, 0], [2, 0], [-1, 0], [2, 1], [-1, -2]]), "12": K([[0, 0], [-1, 0], [2, 0], [-1, 2], [2, -1]]), "21": K([[0, 0], [1, 0], [-2, 0], [1, -2], [-2, 1]]), "23": K([[0, 0], [2, 0], [-1, 0], [2, 1], [-1, -2]]), "32": K([[0, 0], [-2, 0], [1, 0], [-2, -1], [1, 2]]), "30": K([[0, 0], [1, 0], [-2, 0], [1, -2], [-2, 1]]), "03": K([[0, 0], [-1, 0], [2, 0], [-1, 2], [2, -1]]) };

  function cellsOf(type, rot) {
    const { n, c } = SHAPES[type];
    let cells = c.map(([x, y]) => [x, y]);
    for (let r = 0; r < rot; r++) cells = cells.map(([x, y]) => [n - 1 - y, x]);
    return cells;
  }
  // Seconds per row at a level (the guideline curve), never below a tiny floor.
  const gravityMs = (level) => Math.max(8, Math.pow(0.8 - (level - 1) * 0.007, level - 1) * 1000);
  const LINE_POINTS = [0, 100, 300, 500, 800];
  const LOCK_MS = 500, MAX_LOCK_RESETS = 15;

  class Game {
    // seed: a string for the Daily Run (same pieces for everyone), or nothing for Endless.
    constructor(seed, opts) {
      this.seed = seed || null; this.clearDelay = (opts && opts.clearDelay) || 0; this.burning = null;
      this.relicsOn = !!(opts && opts.relics); this.mut = (opts && opts.mutator) || null; this.relics = []; this.pendingRelic = false; this.choices = []; this.incoming = 0; this.holdsUsed = 0;
      const mk = (salt) => (seed ? mulberry(hashStr(seed + salt)) : Math.random);
      this.rngRelic = mk("relic"); this.rngBag = mk("bag"); this.rngSpark = mk("spark"); this.rngGap = mk("gap");
      this.bag = []; this.queue = [];
      this.board = Array.from({ length: H }, () => Array(W).fill(null));
      this.score = 0; this.lines = 0; this.level = 1; this.over = false;
      this.hold = null; this.events = []; this.lastClear = null;
      this.fall = 0; this.lock = 0; this.lockResets = 0; this.piece = null;
      this.heat = 0; this.surge = 0; this.pieces = 0; this.bestHeat = 0; this.surges = 0; this.risen = 0;
      this.tideLeft = this.tideMax; if (this.mut === "hotstart") this.heat = 60;
      while (this.queue.length < 5) this.queue.push(this.draw());
      this.spawn();
    }
    // Each piece may carry one glowing Spark block. Decided when the piece is drawn, so it is the same for everyone in a Daily Run.
    draw() {
      if (!this.bag.length) {
        this.bag = TYPES.slice();
        if (this.rngBag() < BONUS_CHANCE || this.mut === "wild") this.bag.push(BONUS[Math.floor(this.rngBag() * BONUS.length)]);
        if (this.mut === "wild") this.bag.push(BONUS[Math.floor(this.rngBag() * BONUS.length)]);
        for (let i = this.bag.length - 1; i > 0; i--) { const j = Math.floor(this.rngBag() * (i + 1)); [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]]; }
        if (!this.firstBagDone) { // the long bar always shows up early, so nobody goes a whole game without it
          this.firstBagDone = true; const n = this.bag.length, k = this.bag.indexOf("I");
          if (k < n - 3) { const j = n - 1 - Math.floor(this.rngBag() * 3); [this.bag[k], this.bag[j]] = [this.bag[j], this.bag[k]]; }
        }
      }
      const t = this.bag.pop(), r1 = this.rngSpark(), r2 = this.rngSpark();
      return { t, spark: r1 < (this.mut === "sparkstorm" ? 0.6 : SPARK_CHANCE) ? Math.floor(r2 * 4) : -1 };
    }
    has(id) { return this.relics.includes(id); }
    get next() { return this.queue.slice(0, this.has("longview") ? 5 : 3); }
    get tideMax() { return Math.max(3, tideInterval(this.level) + (this.has("keeper") ? 2 : 0) - (this.mut === "fasttide" ? 3 : 0)); }
    get surgeMs() { return SURGE_MS + (this.has("slowburn") ? 4000 : 0); }
    get lockMs() { return LOCK_MS + (this.has("heavy") ? 250 : 0); }
    get holdsMax() { return this.mut === "nohold" ? 0 : this.has("second") ? 2 : 1; }
    get canHold() { return this.holdsUsed < this.holdsMax; }
    get frozen() { return this.over || this.pendingRelic; }
    pickRelics() { const pool = RELICS.filter((r) => !this.has(r.id)); for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(this.rngRelic() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; } return pool.slice(0, 3).map((r) => r.id); }
    takeRelic(id) { if (!this.pendingRelic || !this.choices.includes(id)) return false; this.relics.push(id); this.pendingRelic = false; this.choices = []; return true; }
    fits(type, rot, x, y) {
      for (const [cx, cy] of cellsOf(type, rot)) {
        const bx = x + cx, by = y + cy;
        if (bx < 0 || bx >= W || by >= H) return false;
        if (by >= 0 && this.board[by][bx]) return false;
      }
      return true;
    }
    spawn(item) {
      item = item || this.queue.shift();
      while (this.queue.length < 5) this.queue.push(this.draw());
      const type = item.t, x = Math.floor((W - SHAPES[type].n) / 2), y = -Math.min(...SHAPES[type].c.map((c) => c[1]));
      this.piece = { type, rot: 0, x, y, spark: item.spark };
      this.fall = 0; this.lock = 0; this.lockResets = 0;
      if (!this.fits(type, 0, x, y)) { this.over = true; this.events.push("over"); }
    }
    cells() { return this.piece ? cellsOf(this.piece.type, this.piece.rot).map(([x, y]) => [this.piece.x + x, this.piece.y + y]) : []; }
    onGround() { const p = this.piece; return !this.fits(p.type, p.rot, p.x, p.y + 1); }
    ghostY() { const p = this.piece; let y = p.y; while (this.fits(p.type, p.rot, p.x, y + 1)) y++; return y; }
    touched() { if (this.onGround() && this.lockResets < MAX_LOCK_RESETS) { this.lock = 0; this.lockResets++; } }
    move(dx) {
      if (this.frozen || !this.piece) return false; const p = this.piece;
      if (!this.fits(p.type, p.rot, p.x + dx, p.y)) return false;
      p.x += dx; this.touched(); this.events.push("move"); return true;
    }
    rotate(dir) { // 1 = clockwise, -1 = anticlockwise
      if (this.frozen || !this.piece) return false; const p = this.piece;
      if (p.type === "O") return false;
      const to = (p.rot + (dir > 0 ? 1 : 3)) % 4, table = p.type === "I" ? KICK_I : KICK_JLSTZ;
      if (SHAPES[p.type].n === 1) return false;
      for (const [kx, ky] of (BONUS.includes(p.type) ? KICK_ANY : table["" + p.rot + to])) {
        if (this.fits(p.type, to, p.x + kx, p.y - ky)) { p.rot = to; p.x += kx; p.y -= ky; this.touched(); this.events.push("rotate"); return true; }
      }
      return false;
    }
    softDrop() {
      if (this.frozen || !this.piece) return false; const p = this.piece;
      if (!this.fits(p.type, p.rot, p.x, p.y + 1)) return false;
      p.y++; this.score += 1; this.fall = 0; return true;
    }
    hardDrop() {
      if (this.frozen || !this.piece) return; const p = this.piece, y = this.ghostY();
      this.score += 2 * (y - p.y); p.y = y; this.events.push("hard"); this.lockPiece();
    }
    holdPiece() {
      if (this.frozen || !this.piece || !this.canHold) return false;
      const cur = { t: this.piece.type, spark: this.piece.spark }, prev = this.hold;
      this.hold = cur; this.spawn(prev || undefined);
      this.holdsUsed++; this.events.push("hold"); return true;
    }
    lockPiece() {
      const p = this.piece; this.pieces++;
      const cs = this.cells();
      for (let i = 0; i < cs.length; i++) {
        const [x, y] = cs[i];
        if (y < 0) { this.over = true; this.events.push("over"); return; }
        this.board[y][x] = p.type + (p.spark === i ? "*" : "");
      }
      // Find full rows (remember them for the screen effects).
      const rows = [];
      for (let y = 0; y < H; y++) if (this.board[y].every(Boolean)) rows.push({ y, cells: this.board[y].slice() });
      const n = rows.length;
      this.lastClear = null;
      if (n) {
        const sparks = rows.reduce((a, r) => a + r.cells.filter((c) => c.endsWith("*")).length, 0);
        const ys = rows.map((r) => r.y), ysSet = new Set(ys);
        const mult = (1 + this.heat / 100) * (this.surge > 0 ? 2 : 1);
        let points = Math.round(LINE_POINTS[n] * this.level * mult * (this.has("scorch") ? 1.25 : 1)) + sparks * SPARK_POINTS * (this.has("gold") ? 2 : 1) * this.level;
        const perfect = this.board.every((r, y) => ysSet.has(y) || r.every((c) => !c));
        if (perfect) points += 3000 * this.level;
        this.score += points; this.lines += n; const lv0 = this.level; this.level = Math.floor(this.lines / 10) + 1;
        if (this.relicsOn && this.level > lv0 && RELICS.some((r) => !this.has(r.id))) { this.pendingRelic = true; this.choices = this.pickRelics(); this.events.push("relic"); }
        // Heat builds with every line, and sparks and big clears build more.
        if (this.surge <= 0) {
          this.heat += HEAT_PER_LINE * n + (n === 4 ? 20 : 0) + 15 * sparks;
          if (this.heat >= 100) { this.heat = 0; this.surge = this.surgeMs; this.surges++; this.events.push("surge"); }
        }
        this.bestHeat = Math.max(this.bestHeat, this.heat);
        this.tideLeft = Math.min(this.tideMax, this.tideLeft + 2 * n);
        this.lastClear = { rows, n, sparks, points, perfect, mult };
        this.events.push("clear" + n);
        if (sparks) this.events.push("spark");
        if (perfect) this.events.push("perfect");
        const total = this.clearDelay > 0 ? this.clearDelay + n * 40 : 0;
        this.burning = { ys, left: total, total };
        this.piece = null;
        if (total <= 0) this.settle();
      } else { this.events.push("lock"); this.settle(); }
    }
    // After the burn: remove the full rows, let the tide move, bring in the next piece.
    settle() {
      if (this.burning) {
        const ys = new Set(this.burning.ys);
        this.board = this.board.filter((_, y) => !ys.has(y));
        while (this.board.length < H) this.board.unshift(Array(W).fill(null));
        this.burning = null;
      }
      // The tide: every few pieces a row of rubble rises from below. It waits while Surge burns.
      if (this.surge <= 0) {
        this.tideLeft--;
        if (this.tideLeft <= 0) { this.rise(); this.tideLeft = this.tideMax; }
      }
      this.holdsUsed = 0;
      while (this.incoming > 0 && !this.over) { this.incoming--; this.rise(); } // rubble sent by a rival
      if (!this.over) this.spawn();
    }
    rise() {
      if (this.board[0].some(Boolean)) { this.over = true; this.events.push("over"); return; }
      const gap = Math.floor(this.rngGap() * W), row = Array.from({ length: W }, (_, x) => (x === gap ? null : "G"));
      this.board.shift(); this.board.push(row); this.risen++; this.events.push("rise");
    }
    // Advance time by ms milliseconds.
    tick(ms) {
      if (this.over) return;
      if (this.burning) {
        this.burning.left -= ms;
        if (this.burning.left <= 0) this.settle();
        return;
      }
      if (this.pendingRelic) return; // choosing a relic: time stands still
      if (this.surge > 0) { this.surge -= ms; if (this.surge <= 0) { this.surge = 0; this.events.push("surgeend"); } }
      else if (this.heat > 0) this.heat = Math.max(0, this.heat - (HEAT_DECAY * (this.has("cinder") ? 0.5 : 1) * ms) / 1000);
      if (this.onGround()) {
        this.lock += ms;
        if (this.lock >= this.lockMs) this.lockPiece();
        return;
      }
      this.lock = 0; this.fall += ms;
      const g = gravityMs(this.level) * (this.surge > 0 ? 2 : 1) * (this.mut === "rush" ? 0.45 : 1);
      while (this.fall >= g && !this.over) {
        this.fall -= g;
        const p = this.piece;
        if (this.fits(p.type, p.rot, p.x, p.y + 1)) p.y++; else { this.fall = 0; break; }
      }
    }
    takeEvents() { const e = this.events; this.events = []; return e; }
  }
  const api = { Game, RELICS, MUTATORS, mutatorFor, weekStart, W, H, SHAPES, TYPES, cellsOf, gravityMs, tideInterval, LOCK_MS, MAX_LOCK_RESETS, SURGE_MS, lagosDate, dayNumber, prevDate, hashStr, mulberry };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.Ember = api;
})(typeof window !== "undefined" ? window : globalThis);
