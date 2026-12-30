(() => {
  const E = window.Ember, { Game, W, H } = E;
  const $ = (id) => document.getElementById(id);
  const board = $("board"), bctx = board.getContext("2d");
  const COLORS = { I: "#2dd4bf", O: "#facc15", T: "#c084fc", S: "#4ade80", Z: "#fb7185", J: "#60a5fa", L: "#fb923c", G: "#5b5470" };

  // ---------- saved data ----------
  const KEY = "emberfall_v1";
  const store = {
    d: (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })(),
    save() { try { localStorage.setItem(KEY, JSON.stringify(this.d)); } catch {} },
  };
  const today = () => E.lagosDate();
  const dailyRec = () => { const t = today(); if (!store.d.daily || store.d.daily.date !== t) store.d.daily = { date: t, best: 0, attempts: 0 }; return store.d.daily; };
  const fmt = (n) => Number(n).toLocaleString("en-NG");

  // ---------- sound ----------
  let ac = null, muted = !!store.d.muted;
  function audio() { if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch {} } if (ac && ac.state === "suspended") ac.resume(); return ac; }
  function tone(f, dur, type = "sine", vol = 0.06, slide = 0, delay = 0) {
    if (muted) return; const a = audio(); if (!a) return;
    const t = a.currentTime + delay, o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.linearRampToValueAtTime(Math.max(30, f + slide), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  const buzz = (ms) => { try { if (!muted && navigator.vibrate) navigator.vibrate(ms); } catch {} };
  const SFX = {
    move: () => tone(230, 0.03, "square", 0.018), rotate: () => tone(340, 0.04, "square", 0.025), hold: () => tone(440, 0.06, "triangle", 0.04),
    hard: () => tone(120, 0.09, "sawtooth", 0.05, -70), lock: () => tone(170, 0.06, "triangle", 0.045),
    rise: () => tone(80, 0.3, "sawtooth", 0.07, -40), spark: () => { tone(1568, 0.14, "sine", 0.05); tone(2093, 0.18, "sine", 0.04, 0, 0.07); },
    surge: () => { [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, "triangle", 0.06, 0, i * 0.06)); }, surgeend: () => tone(500, 0.3, "sine", 0.04, -300),
    over: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.3, "sawtooth", 0.05, -20, i * 0.16)),
    clear: (n, heat) => { const base = 392 * (1 + Math.min(heat, 100) / 250); [0, 4, 7, 12].slice(0, n + 1).forEach((s, i) => tone(base * Math.pow(2, s / 12), 0.16, "triangle", 0.06, 0, i * 0.05)); },
  };

  // ---------- state ----------
  let game = null, mode = "menu", runMode = "daily", last = 0, overTimer = 0, shake = 0, flash = 0, flashColor = "255,60,40";
  let particles = [], banners = [], prevLevel = 1, cell = 24, bar = 10, dpr = 1, time = 0;
  const keys = { l: false, r: false, d: false };
  let das = { dir: 0, t: 0, rep: 0 }, downT = 0;

  const show = (id, on) => $(id).classList.toggle("hidden", !on);
  function refreshMenu() {
    const d = dailyRec(), streak = store.d.streak ? store.d.streak.count : 0;
    $("dailyTitle").textContent = "Daily Run #" + E.dayNumber(today());
    $("dailyInfo").textContent = (d.best ? "Today's best " + fmt(d.best) : "Same pieces for everyone today") + (streak ? " · " + streak + "-day streak 🔥" : "");
    $("endlessInfo").textContent = store.d.endlessBest ? "Best " + fmt(store.d.endlessBest) : "Play until the tide wins";
    $("soundBtn").textContent = "Sound: " + (muted ? "off" : "on");
  }
  function toMenu() { mode = "menu"; game = null; show("menu", true); show("paused", false); show("over", false); refreshMenu(); render(); }

  function startRun(m) {
    audio(); runMode = m; mode = "play"; clearTimeout(overTimer);
    game = new Game(m === "daily" ? today() : null);
    if (m === "daily") {
      const d = dailyRec(); d.attempts++;
      const t = today(), s = store.d.streak || { last: null, count: 0 };
      if (s.last !== t) { s.count = s.last === E.prevDate(t) ? s.count + 1 : 1; s.last = t; store.d.streak = s; }
      $("modeTag").textContent = "Daily #" + E.dayNumber(t) + " · try " + d.attempts;
    } else $("modeTag").textContent = "Endless";
    store.save(); particles = []; banners = []; shake = 0; flash = 0; prevLevel = 1; keys.l = keys.r = keys.d = false; das.dir = 0;
    show("menu", false); show("over", false); show("paused", false); last = performance.now(); updateHud();
  }
  function pause(on) {
    if (mode === "play" && on) { mode = "paused"; show("paused", true); }
    else if (mode === "paused" && !on) { mode = "play"; show("paused", false); last = performance.now(); }
  }

  function gameOver() {
    mode = "over"; SFX.over(); buzz([60, 40, 120]);
    let best = 0, newBest = false;
    if (runMode === "daily") { const d = dailyRec(); best = d.best; if (game.score > d.best) { newBest = d.best > 0 || true; d.best = game.score; } }
    else { best = store.d.endlessBest || 0; if (game.score > best) { newBest = true; store.d.endlessBest = game.score; } }
    store.save();
    $("finalScore").textContent = fmt(game.score);
    const gap = best - game.score;
    $("finalMsg").textContent = newBest && best > 0 ? "NEW BEST! +" + fmt(game.score - best) : newBest ? "First score on the board" : gap <= best * 0.2 ? "So close! Just " + fmt(gap) + " points off your best" : "Best: " + fmt(best);
    $("finalStats").textContent = game.lines + " lines · level " + game.level + " · " + game.surges + " surge" + (game.surges === 1 ? "" : "s") + " · tide rose " + game.risen + "×";
    $("share").style.display = runMode === "daily" ? "" : "none";
    overTimer = setTimeout(() => { if (mode === "over") show("over", true); }, 900);
  }
  function shareText() {
    const d = dailyRec();
    return "Emberfall Daily #" + E.dayNumber(today()) + " 🔥\nScore " + fmt(d.best) + " · " + game.lines + " lines\nCan you beat me? Same pieces for everyone today:\n" + location.origin;
  }
  async function share() {
    const text = shareText();
    try { if (navigator.share) { await navigator.share({ text }); return; } } catch (e) { if (e && e.name === "AbortError") return; }
    window.open("https://wa.me/?text=" + encodeURIComponent(text), "_blank", "noopener");
  }

  // ---------- effects ----------
  function banner(text, sub, color) { banners.push({ text, sub: sub || "", color: color || "#ffd166", t: 0 }); if (banners.length > 3) banners.shift(); }
  function burst(rows) {
    for (const r of rows) r.cells.forEach((c, x) => {
      const col = COLORS[c[0]] || "#fff";
      for (let i = 0; i < 3; i++) particles.push({ x: bar + (x + 0.5) * cell, y: (r.y + 0.5) * cell, vx: (Math.random() - 0.5) * 260, vy: -Math.random() * 260 - 40, life: 0.6 + Math.random() * 0.4, t: 0, c: col, s: cell * (0.12 + Math.random() * 0.18) });
    });
  }
  function handle(ev) {
    for (const e of ev) {
      if (e === "move") SFX.move(); else if (e === "rotate") SFX.rotate(); else if (e === "hold") SFX.hold();
      else if (e === "hard") { SFX.hard(); shake = Math.max(shake, 2); }
      else if (e === "lock") { SFX.lock(); buzz(8); }
      else if (/^clear\d$/.test(e)) {
        const lc = game.lastClear, n = lc.n; SFX.clear(n, game.heat + (game.surge > 0 ? 100 : 0)); burst(lc.rows); shake = Math.max(shake, 3 + n * 3); buzz(n === 4 ? [30, 20, 60] : 20);
        banner(["", "SINGLE", "DOUBLE", "TRIPLE", "QUAD!"][n], "+" + fmt(lc.points) + (lc.mult > 1.05 ? "  ×" + lc.mult.toFixed(1) : ""), n === 4 ? "#5ad1ff" : "#ffd166");
      }
      else if (e === "spark") { SFX.spark(); banner("SPARK!", "+" + game.lastClear.sparks * 250 * game.level + " bonus", "#ffffff"); }
      else if (e === "perfect") banner("PERFECT CLEAR!", "+" + fmt(3000 * game.level), "#ff7a2f");
      else if (e === "surge") { SFX.surge(); buzz([20, 30, 20, 30, 80]); flash = 0.6; flashColor = "90,209,255"; banner("SURGE!", "time slows · double points", "#5ad1ff"); }
      else if (e === "surgeend") SFX.surgeend();
      else if (e === "rise") { SFX.rise(); shake = Math.max(shake, 7); flash = 0.35; flashColor = "255,60,40"; buzz(40); }
      else if (e === "over") { shake = 12; flash = 0.5; flashColor = "255,60,40"; }
    }
    if (game.level !== prevLevel) { prevLevel = game.level; banner("LEVEL " + game.level, "", "#9be7ff"); }
  }

  // ---------- drawing ----------
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function drawCell(c, px, py, s, type, spark, glow, alpha = 1) {
    const col = COLORS[type] || "#888", pad = Math.max(1, s * 0.06);
    c.save(); c.globalAlpha = alpha;
    if (glow && type !== "G") { c.shadowColor = col; c.shadowBlur = s * 0.55; }
    c.fillStyle = col; rr(c, px + pad, py + pad, s - pad * 2, s - pad * 2, s * 0.22); c.fill();
    c.shadowBlur = 0; c.fillStyle = "rgba(255,255,255,.28)"; rr(c, px + pad * 2, py + pad * 2, s - pad * 4, (s - pad * 4) * 0.38, s * 0.14); c.fill();
    if (type === "G") { c.fillStyle = "rgba(0,0,0,.25)"; c.fillRect(px + s * 0.3, py + s * 0.3, s * 0.4, s * 0.4); }
    if (spark) { const p = 0.75 + 0.25 * Math.sin(time * 7); c.shadowColor = "#fff"; c.shadowBlur = s * 0.9 * p; c.fillStyle = "#fff"; c.beginPath(); c.arc(px + s / 2, py + s / 2, s * 0.2 * p + s * 0.06, 0, 7); c.fill(); }
    c.restore();
  }
  function resize() {
    const st = $("stage"), aw = st.clientWidth, ah = st.clientHeight; dpr = Math.min(2.5, window.devicePixelRatio || 1);
    cell = Math.max(10, Math.floor(Math.min((aw - 6) / (W + 0.5), (ah - 4) / H))); bar = Math.round(cell * 0.5);
    const cw = W * cell + bar, ch = H * cell;
    board.style.width = cw + "px"; board.style.height = ch + "px"; board.width = Math.round(cw * dpr); board.height = Math.round(ch * dpr);
    render();
  }
  function pieceBox(c, type, ox, oy, s, w, h) { // draw a small piece centred in a box
    const cells = E.cellsOf(type, 0), xs = cells.map((p) => p[0]), ys = cells.map((p) => p[1]);
    const minx = Math.min(...xs), maxx = Math.max(...xs), miny = Math.min(...ys), maxy = Math.max(...ys);
    const px = ox + (w - (maxx - minx + 1) * s) / 2, py = oy + (h - (maxy - miny + 1) * s) / 2;
    for (const [x, y] of cells) drawCell(c, px + (x - minx) * s, py + (y - miny) * s, s, type, false, false);
  }
  function drawPreviews() {
    const hc = $("holdC"), hx = hc.getContext("2d"); hx.clearRect(0, 0, hc.width, hc.height);
    if (game && game.hold) pieceBox(hx, game.hold.t, 0, 0, 20, hc.width, hc.height), game.canHold || (hx.fillStyle = "rgba(11,10,16,.55)", hx.fillRect(0, 0, hc.width, hc.height));
    const nc = $("nextC"), nx = nc.getContext("2d"); nx.clearRect(0, 0, nc.width, nc.height);
    if (game) game.next.forEach((n, i) => pieceBox(nx, n.t, i * (nc.width / 3), 0, 14, nc.width / 3, nc.height));
  }
  function updateHud() {
    if (!game) return;
    $("score").textContent = fmt(game.score); $("sub").textContent = "Level " + game.level + " · " + game.lines + " lines";
    const f = $("heatFill"), surging = game.surge > 0;
    f.className = surging ? "surge" : ""; f.style.width = (surging ? (game.surge / E.SURGE_MS) * 100 : Math.min(100, game.heat)) + "%";
    $("heatLabel").textContent = surging ? "SURGE  ×2  " + (game.surge / 1000).toFixed(1) + "s" : game.heat >= 66 ? "HEAT: ALMOST!" : "HEAT";
    drawPreviews();
  }
  function render() {
    const c = bctx; c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const cw = W * cell + bar, ch = H * cell;
    c.save();
    if (shake > 0.2) c.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    // background
    const bg = c.createLinearGradient(0, 0, 0, ch); bg.addColorStop(0, "#120f1b"); bg.addColorStop(1, "#1b1426"); c.fillStyle = bg; c.fillRect(-10, -10, cw + 20, ch + 20);
    c.strokeStyle = "rgba(255,255,255,.045)"; c.lineWidth = 1; c.beginPath();
    for (let x = 0; x <= W; x++) { c.moveTo(bar + x * cell + 0.5, 0); c.lineTo(bar + x * cell + 0.5, ch); }
    for (let y = 0; y <= H; y++) { c.moveTo(bar, y * cell + 0.5); c.lineTo(cw, y * cell + 0.5); } c.stroke();
    if (game) {
      const surging = game.surge > 0;
      // tide bar
      c.fillStyle = "#0b0a10"; c.fillRect(0, 0, bar - 2, ch);
      const frac = Math.max(0, game.tideLeft / game.tideMax), th = frac * ch, low = game.tideLeft <= 2;
      c.fillStyle = surging ? "#5ad1ff" : low ? "rgb(255," + Math.round(70 + 40 * Math.sin(time * 10)) + ",50)" : frac < 0.5 ? "#ffb02f" : "#4ade80";
      c.fillRect(1, ch - th, bar - 4, th);
      if (low && !surging) { c.fillStyle = "rgba(255,60,40," + (0.25 + 0.2 * Math.sin(time * 10)) + ")"; c.fillRect(bar, (H - 1) * cell, W * cell, cell); }
      // locked cells
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const v = game.board[y][x]; if (v) drawCell(c, bar + x * cell, y * cell, cell, v[0], v.endsWith("*"), false); }
      // ghost + piece
      if (!game.over && game.piece) {
        const p = game.piece, gy = game.ghostY(), col = COLORS[p.type];
        c.save(); c.strokeStyle = col; c.globalAlpha = 0.45; c.lineWidth = 2;
        for (const [cx, cy] of E.cellsOf(p.type, p.rot)) { rr(c, bar + (p.x + cx) * cell + 3, (gy + cy) * cell + 3, cell - 6, cell - 6, cell * 0.2); c.stroke(); }
        c.restore();
        E.cellsOf(p.type, p.rot).forEach(([cx, cy], i) => { if (p.y + cy >= 0) drawCell(c, bar + (p.x + cx) * cell, (p.y + cy) * cell, cell, p.type, p.spark === i, true); });
      }
      // surge glow
      if (surging) { const g = c.createLinearGradient(0, 0, 0, ch); g.addColorStop(0, "rgba(90,209,255,.10)"); g.addColorStop(1, "rgba(90,209,255,.04)"); c.fillStyle = g; c.fillRect(bar, 0, W * cell, ch); c.strokeStyle = "rgba(90,209,255,.8)"; c.lineWidth = 3; c.strokeRect(bar + 1.5, 1.5, W * cell - 3, ch - 3); }
      // danger vignette
      let top = H; for (let y = 0; y < H && top === H; y++) if (game.board[y].some(Boolean)) top = y;
      if (top <= 5 && !game.over) { const a = (0.12 + 0.1 * Math.sin(time * 6)) * (6 - top) / 6; const g = c.createLinearGradient(0, 0, 0, cell * 6); g.addColorStop(0, "rgba(255,40,40," + a * 2 + ")"); g.addColorStop(1, "rgba(255,40,40,0)"); c.fillStyle = g; c.fillRect(bar, 0, W * cell, cell * 6); }
    }
    // particles
    for (const p of particles) { c.globalAlpha = Math.max(0, 1 - p.t / p.life); c.fillStyle = p.c; c.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s); } c.globalAlpha = 1;
    // banners
    banners.forEach((b, i) => {
      const k = b.t / 1.1; if (k > 1) return; const a = k < 0.15 ? k / 0.15 : 1 - Math.max(0, (k - 0.6) / 0.4), sc = 1 + (k < 0.15 ? (0.15 - k) * 3 : 0);
      c.save(); c.globalAlpha = a; c.translate(bar + W * cell / 2, ch * 0.28 + i * cell * 2.5 - k * cell); c.scale(sc, sc); c.textAlign = "center";
      c.shadowColor = b.color; c.shadowBlur = 16; c.fillStyle = b.color; c.font = "900 " + Math.round(cell * 1.15) + "px system-ui,sans-serif"; c.fillText(b.text, 0, 0);
      c.shadowBlur = 0; c.fillStyle = "#fff"; c.font = "700 " + Math.round(cell * 0.55) + "px system-ui,sans-serif"; c.fillText(b.sub, 0, cell * 0.8); c.restore();
    });
    if (flash > 0) { c.fillStyle = "rgba(" + flashColor + "," + flash * 0.5 + ")"; c.fillRect(-10, -10, cw + 20, ch + 20); }
    c.restore();
  }

  // ---------- main loop ----------
  function frame(now) {
    const dt = Math.min(50, now - last || 16); last = now; time = now / 1000;
    if (mode === "play" && game) {
      // held keys: auto-repeat left/right, steady soft drop
      if (das.dir) { das.t += dt; if (das.t >= 150) { das.rep += dt; while (das.rep >= 45) { das.rep -= 45; game.move(das.dir); } } }
      if (keys.d) { downT += dt; while (downT >= 35) { downT -= 35; game.softDrop(); } } else downT = 0;
      game.tick(dt); handle(game.takeEvents()); updateHud();
      if (game.over && mode === "play") gameOver();
    } else if (mode === "over" && game) { handle(game.takeEvents()); }
    for (const p of particles) { p.t += dt / 1000; p.x += p.vx * dt / 1000; p.y += p.vy * dt / 1000; p.vy += 700 * dt / 1000; } particles = particles.filter((p) => p.t < p.life);
    for (const b of banners) b.t += dt / 1000; banners = banners.filter((b) => b.t < 1.1);
    shake *= Math.pow(0.001, dt / 1000); flash = Math.max(0, flash - dt / 600);
    render(); requestAnimationFrame(frame);
  }

  // ---------- input ----------
  const act = (fn) => { if (mode === "play" && game) { fn(game); handle(game.takeEvents()); updateHud(); } };
  window.addEventListener("keydown", (e) => {
    if (e.repeat && /Arrow|^[adsx]$/i.test(e.key)) { e.preventDefault(); return; }
    const k = e.key;
    if (mode === "menu" || mode === "over") { if (k === "Enter" || k === " ") { e.preventDefault(); startRun(mode === "over" ? runMode : "daily"); } return; }
    if (k === "p" || k === "P" || k === "Escape") { pause(mode === "play"); return; }
    if (mode !== "play") return;
    if (k === "ArrowLeft" || k === "a") { e.preventDefault(); keys.l = true; das = { dir: -1, t: 0, rep: 0 }; act((g) => g.move(-1)); }
    else if (k === "ArrowRight" || k === "d") { e.preventDefault(); keys.r = true; das = { dir: 1, t: 0, rep: 0 }; act((g) => g.move(1)); }
    else if (k === "ArrowDown" || k === "s") { e.preventDefault(); keys.d = true; act((g) => g.softDrop()); }
    else if (k === "ArrowUp" || k === "x" || k === "w") { e.preventDefault(); act((g) => g.rotate(1)); }
    else if (k === "z" || k === "q") act((g) => g.rotate(-1));
    else if (k === " ") { e.preventDefault(); act((g) => g.hardDrop()); }
    else if (k === "c" || k === "Shift") act((g) => g.holdPiece());
  });
  window.addEventListener("keyup", (e) => {
    const k = e.key;
    if (k === "ArrowLeft" || k === "a") { keys.l = false; das.dir = keys.r ? 1 : 0; das.t = 0; }
    else if (k === "ArrowRight" || k === "d") { keys.r = false; das.dir = keys.l ? -1 : 0; das.t = 0; }
    else if (k === "ArrowDown" || k === "s") keys.d = false;
  });
  // Touch and mouse on the board: drag to move, tap to rotate, flick down to drop, flick up to hold.
  let ptr = null;
  board.addEventListener("pointerdown", (e) => { if (mode !== "play") return; audio(); board.setPointerCapture(e.pointerId); ptr = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), mx: e.clientX, my: e.clientY, moved: false }; });
  board.addEventListener("pointermove", (e) => {
    if (!ptr || mode !== "play") return; const step = cell * 0.85;
    if (Math.hypot(e.clientX - ptr.sx, e.clientY - ptr.sy) > 10) ptr.moved = true;
    while (e.clientX - ptr.x >= step) { act((g) => g.move(1)); ptr.x += step; }
    while (ptr.x - e.clientX >= step) { act((g) => g.move(-1)); ptr.x -= step; }
    while (e.clientY - ptr.y >= step * 1.1 && Math.abs(e.clientX - ptr.sx) < cell * 3) { act((g) => g.softDrop()); ptr.y += step * 1.1; }
    if (e.clientY < ptr.y) ptr.y = e.clientY;
  });
  const endPtr = (e) => {
    if (!ptr) return; const p = ptr; ptr = null; if (mode !== "play") return;
    const dt = performance.now() - p.t, dy = e.clientY - p.sy, dx = e.clientX - p.sx;
    if (!p.moved && dt < 300) act((g) => g.rotate(1));
    else if (dy > cell * 3 && dt < 260 && Math.abs(dx) < cell * 3) act((g) => g.hardDrop());
    else if (dy < -cell * 2.5 && dt < 300 && Math.abs(dx) < cell * 3) act((g) => g.holdPiece());
  };
  board.addEventListener("pointerup", endPtr); board.addEventListener("pointercancel", () => { ptr = null; });
  board.addEventListener("contextmenu", (e) => e.preventDefault());

  $("playDaily").onclick = () => startRun("daily"); $("playEndless").onclick = () => startRun("endless");
  $("again").onclick = () => startRun(runMode); $("share").onclick = share;
  $("holdBox").onclick = () => act((g) => g.holdPiece()); $("pauseBtn").onclick = () => pause(mode === "play");
  $("resume").onclick = () => pause(false); $("toMenu1").onclick = toMenu; $("toMenu2").onclick = toMenu;
  $("soundBtn").onclick = () => { muted = !muted; store.d.muted = muted; store.save(); refreshMenu(); if (!muted) SFX.rotate(); };
  document.addEventListener("visibilitychange", () => { if (document.hidden) pause(true); });
  window.addEventListener("resize", resize);
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("sw.js").catch(() => {});

  window.__ember = { get game() { return game; }, get mode() { return mode; } }; // handy for tests
  refreshMenu(); resize(); requestAnimationFrame(frame);
})();
