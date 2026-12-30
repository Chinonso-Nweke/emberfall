(() => {
  const E = window.Ember, { Game, W, H } = E;
  const $ = (id) => document.getElementById(id);
  const board = $("board"), bctx = board.getContext("2d");
  const SB = "https://ololoepogdgcjmqahtxd.supabase.co", SB_KEY = "sb_publishable_iihN4Z0UTrHxWgmUyR5S8w_OzHAONPf";
  const THEMES = [
    { id: "ember", name: "Ember", accent: "#ff7a2f", bg: ["#120f1b", "#1b1426"], c: { I: "#2dd4bf", O: "#facc15", T: "#c084fc", S: "#4ade80", Z: "#fb7185", J: "#60a5fa", L: "#fb923c", W: "#f2ece0", G: "#5b5470" } },
    { id: "obsidian", name: "Obsidian", need: { k: "score", v: 5000, t: "Unlock: score 5,000 in one run" }, accent: "#9fb4c7", bg: ["#0c0f12", "#14181d"], c: { I: "#c9d6e2", O: "#e7edf3", T: "#8fa3b8", S: "#aebdcc", Z: "#7a8c9e", J: "#6b7f94", L: "#b9c6d3", W: "#ffffff", G: "#3a434d" } },
    { id: "verdigris", name: "Verdigris", need: { k: "streak", v: 3, t: "Unlock: play the Daily Run 3 days in a row" }, accent: "#2fb7a4", bg: ["#0a1412", "#10201d"], c: { I: "#35c4b0", O: "#d9a066", T: "#2a8f86", S: "#6fcf97", Z: "#c0643c", J: "#3d7f9c", L: "#e0b074", W: "#f0e6c8", G: "#3f524f" } },
    { id: "gilt", name: "Gilt", need: { k: "surges", v: 10, t: "Unlock: trigger Surge 10 times" }, accent: "#e6b64c", bg: ["#0e0b06", "#1a1409"], c: { I: "#f3d27a", O: "#e6b64c", T: "#c99a2e", S: "#f6e3a1", Z: "#b07a1e", J: "#d9b45a", L: "#ffe39a", W: "#fff7d6", G: "#4a3f2a" } },
    { id: "dusk", name: "Dusk", need: { k: "lines", v: 100, t: "Unlock: clear 100 lines in total" }, accent: "#d86aa1", bg: ["#140c18", "#21112a"], c: { I: "#b59cf0", O: "#f1b9d0", T: "#d86aa1", S: "#8fb7e8", Z: "#e5798a", J: "#7f73d6", L: "#f4a58a", W: "#ffe3f0", G: "#52405c" } },
  ];
  let THEME = THEMES[0], COLORS = THEME.c;

  // ---------- saved data ----------
  const KEY = "emberfall_v1";
  const store = {
    d: (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })(),
    save() { try { localStorage.setItem(KEY, JSON.stringify(this.d)); } catch {} },
  };
  const today = () => E.lagosDate();
  const dailyRec = () => { const t = today(); if (!store.d.daily || store.d.daily.date !== t) store.d.daily = { date: t, best: 0, attempts: 0 }; return store.d.daily; };
  const weekId = () => E.weekStart(today());
  const weeklyRec = () => { const w = weekId(); if (!store.d.weekly || store.d.weekly.week !== w) store.d.weekly = { week: w, best: 0, attempts: 0 }; return store.d.weekly; };
  const fmt = (n) => Number(n).toLocaleString("en-NG");
  const stats = () => (store.d.stats = store.d.stats || { score: 0, streak: 0, surges: 0, lines: 0 });
  const unlocked = (t) => !t.need || stats()[t.need.k] >= t.need.v;
  function applyTheme(id) {
    const t = THEMES.find((x) => x.id === id && unlocked(x)) || THEMES[0]; THEME = t; COLORS = t.c; store.d.theme = t.id;
    document.documentElement.style.setProperty("--ember", t.accent);
    const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = t.bg[0];
  }
  if (!store.d.device) { store.d.device = Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) => "abcdefghijklmnopqrstuvwxyz0123456789"[b % 36]).join(""); store.save(); }
  async function rpc(fn, body) {
    const r = await fetch(SB + "/rest/v1/rpc/" + fn, { method: "POST", headers: { apikey: SB_KEY, "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(10000) });
    const j = await r.json().catch(() => null);
    if (!r.ok) throw new Error((j && j.message) || "Could not reach the leaderboard.");
    return j;
  }
  const NATIVE = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
  const LN = NATIVE && window.Capacitor.Plugins ? window.Capacitor.Plugins.LocalNotifications : null;
  // Hints are for newcomers: they show until the player has reached level 4 once, and in-run tips only on levels 1 to 3.
  const easy = () => (store.d.maxLevel || 1) < 4;
  const tips = () => !!game && game.level <= 3;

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
  function noise(dur, vol, delay = 0) {
    if (muted) return; const a = audio(); if (!a) return; const n = Math.floor(a.sampleRate * dur), buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
    const src = a.createBufferSource(), g = a.createGain(), f = a.createBiquadFilter(); src.buffer = buf; g.gain.value = vol; f.type = "lowpass"; f.frequency.value = 1600; src.connect(f); f.connect(g); g.connect(a.destination); src.start(a.currentTime + delay);
  }
  const buzz = (ms) => { try { if (!muted && navigator.vibrate) navigator.vibrate(ms); } catch {} };
  const SFX = {
    move: () => tone(230, 0.03, "square", 0.018), rotate: () => tone(340, 0.04, "square", 0.025), hold: () => tone(440, 0.06, "triangle", 0.04),
    hard: () => tone(120, 0.09, "sawtooth", 0.05, -70), lock: () => tone(170, 0.06, "triangle", 0.045),
    rise: () => tone(80, 0.3, "sawtooth", 0.07, -40), spark: () => { tone(1568, 0.14, "sine", 0.05); tone(2093, 0.18, "sine", 0.04, 0, 0.07); },
    surge: () => { [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, "triangle", 0.06, 0, i * 0.06)); }, surgeend: () => tone(500, 0.3, "sine", 0.04, -300),
    quake: () => { tone(46, 1.1, "sawtooth", 0.09, -8); tone(61, 0.9, "square", 0.035, -10, 0.1); noise(0.9, 0.08); },
    shatter: () => { noise(0.7, 0.22); tone(90, 0.35, "sawtooth", 0.07, -50); [1800, 2400, 1500, 2900].forEach((f, i) => tone(f, 0.08, "triangle", 0.025, -700, i * 0.03)); },
    over: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.3, "sawtooth", 0.05, -20, i * 0.16)),
    clear: (n, heat) => { const base = 392 * (1 + Math.min(heat, 100) / 250); [0, 4, 7, 12].slice(0, n + 1).forEach((s, i) => tone(base * Math.pow(2, s / 12), 0.16, "triangle", 0.06, 0, i * 0.05)); },
  };

  // ---------- state ----------
  let game = null, mode = "menu", runMode = "daily", last = 0, overTimer = 0, shake = 0, flash = 0, flashColor = "255,60,40";
  let ghost = null, runStart = 0, series = [], finalBoard = null, cardInfo = {}, rivalT = 0, quake = null, particles = [], banners = [], prevLevel = 1, cell = 24, bar = 10, dpr = 1, time = 0;
  const keys = { l: false, r: false, d: false };
  let das = { dir: 0, t: 0, rep: 0 }, downT = 0, holdT = 0, ptr = null;

  const show = (id, on) => $(id).classList.toggle("hidden", !on);
  function refreshMenu() {
    const d = dailyRec(), streak = store.d.streak ? store.d.streak.count : 0, mut = E.mutatorFor(E.dayNumber(today())), wr = weeklyRec();
    $("dailyTitle").textContent = "Daily Run #" + E.dayNumber(today());
    $("dailyInfo").textContent = mut.name + (d.best ? " · best " + fmt(d.best) : " · " + mut.desc) + (streak ? " · " + streak + "-day streak" : "");
    $("weeklyInfo").textContent = wr.best ? "Same pieces all week · best " + fmt(wr.best) : "Same pieces all week · top 3 get a badge";
    $("endlessInfo").textContent = store.d.endlessBest ? "Best " + fmt(store.d.endlessBest) : "Play until the tide wins";
    $("friendsInfo").textContent = (store.d.friends || []).length ? (store.d.friends || []).length + " saved" : "Save people to race";
    $("musicBtn").textContent = "Music: " + (store.d.musicOff ? "off" : "on");
    $("soundBtn").textContent = "Sound: " + (muted ? "off" : "on");
    show("hints", easy()); show("getApp", !NATIVE); show("remindRow", !!LN);
    const rm = store.d.remind || { on: false, h: 18, m: 0 }; $("remindBtn").textContent = "Daily reminder: " + (rm.on ? "on" : "off");
    show("remindTime", rm.on); $("remindTime").value = String(rm.h).padStart(2, "0") + ":" + String(rm.m).padStart(2, "0");
    const th = $("themes"); th.innerHTML = "";
    for (const t of THEMES) {
      const b = document.createElement("button"), ok = unlocked(t); b.type = "button"; b.setAttribute("aria-label", t.name + (ok ? "" : " (locked)"));
      b.className = (t.id === THEME.id ? "on " : "") + (ok ? "" : "locked");
      ["I", "T", "Z", "L"].forEach((k) => { const i = document.createElement("i"); i.style.background = t.c[k]; b.appendChild(i); });
      b.onclick = () => { if (!ok) { toast(t.need.t); return; } applyTheme(t.id); store.save(); refreshMenu(); render(); };
      th.appendChild(b);
    }
  }
  function toast(m) {
    let t = $("toast"); if (!t) { t = document.createElement("div"); t.id = "toast"; t.style.cssText = "position:fixed;left:50%;bottom:calc(24px + env(safe-area-inset-bottom));transform:translateX(-50%);background:#241d33;border:1px solid #2a2438;color:#f4efe6;padding:10px 16px;border-radius:12px;font-size:13px;z-index:9;max-width:80%;text-align:center"; document.body.appendChild(t); }
    t.textContent = m; t.style.display = "block"; clearTimeout(t._h); t._h = setTimeout(() => (t.style.display = "none"), 2600);
  }
  async function scheduleReminder() {
    if (!LN) return; const rm = store.d.remind || { on: false, h: 18, m: 0 };
    try {
      await LN.cancel({ notifications: [{ id: 1 }] });
      if (!rm.on) return;
      const p = await LN.requestPermissions();
      if (p.display !== "granted") { rm.on = false; store.d.remind = rm; store.save(); refreshMenu(); toast("Allow notifications to get a reminder"); return; }
      await LN.schedule({ notifications: [{ id: 1, title: "Emberfall", body: "Today's Daily Run is ready.", schedule: { on: { hour: rm.h, minute: rm.m }, allowWhileIdle: true } }] });
    } catch (e) { toast("Could not set the reminder"); }
  }
  // ---------- leaderboard ----------
  let lbMode = "daily";
  const lbDay = (m) => (m === "daily" ? today() : m === "weekly" ? weekId() : "all");
  async function openLb(m) {
    lbMode = m || lbMode; show("lb", true); $("lbDaily").classList.toggle("on", lbMode === "daily"); $("lbWeekly").classList.toggle("on", lbMode === "weekly"); $("lbEndless").classList.toggle("on", lbMode === "endless");
    const el = $("lbList"); el.innerHTML = '<div class="lbempty">Loading…</div>';
    try {
      const r = await rpc("emberfall_top", { p_mode: lbMode, p_day: lbDay(lbMode), p_device: store.d.device });
      el.innerHTML = "";
      if (!r.top.length) { el.innerHTML = '<div class="lbempty">No scores yet. Be the first.</div>'; return; }
      for (const row of r.top) { const d = document.createElement("div"); d.className = "lbrow" + (row.mine ? " mine" : ""); const a = document.createElement("span"), b = document.createElement("span"), c = document.createElement("span"); a.className = "n"; b.className = "nm"; c.className = "sc"; a.textContent = row.rank; b.textContent = (["", "🥇 ", "🥈 ", "🥉 "][row.badge || 0] || "") + row.name; c.textContent = fmt(row.score); d.append(a, b, c); el.appendChild(d); }
      if (r.me && r.me.rank > 50) { const d = document.createElement("div"); d.className = "lbrow mine"; d.innerHTML = '<span class="n"></span><span class="nm"></span><span class="sc"></span>'; d.children[0].textContent = r.me.rank; d.children[1].textContent = r.me.name; d.children[2].textContent = fmt(r.me.score); el.appendChild(d); }
    } catch (e) { el.innerHTML = '<div class="lbempty">Could not load the leaderboard. Check your connection.</div>'; }
  }
  async function submitScore(name) {
    const g = game; if (!g || g.score <= 0) return;
    const r = await rpc("emberfall_submit", { p_device: store.d.device, p_name: name, p_mode: runMode, p_day: lbDay(runMode), p_score: g.score, p_lines: g.lines, p_level: g.level, p_pieces: g.pieces, p_series: runMode === "daily" || runMode === "weekly" ? series.slice(0, 239).concat([g.score]) : null });
    store.d.name = name; store.save();
    $("finalRank").textContent = "Rank " + r.rank + " of " + r.total + (runMode === "daily" ? " today" : runMode === "weekly" ? " this week" : " all time"); cardInfo.rank = $("finalRank").textContent;
    show("nameForm", false);
  }
  function toMenu() { if (vs) vsLeave(); Music.stop(); mode = "menu"; game = null; quake = null; ghost = null; show("rival", false); $("pauseBtn").style.visibility = ""; show("menu", true); show("paused", false); show("over", false); refreshMenu(); render(); }

  function startRun(m, seed) {
    let practice = false;
    if (m === "daily" && dailyRec().attempts >= 1) { m = "endless"; practice = true; } // the shared daily pieces are for the first try only
    audio(); runMode = m; mode = "play"; clearTimeout(overTimer);
    const t = today(), mut = m === "daily" ? E.mutatorFor(E.dayNumber(t)) : null;
    game = new Game(m === "daily" ? t : m === "weekly" ? "week-" + weekId() : m === "versus" ? seed : null, { clearDelay: 380, relics: m !== "versus", mutator: mut ? mut.id : null });
    show("vs", false); show("count", false); show("relic", false); $("pauseBtn").style.visibility = m === "versus" ? "hidden" : "";
    ghost = null; series = []; runStart = performance.now(); finalBoard = null; cardInfo = {};
    if (m === "daily") {
      const d = dailyRec(); d.attempts++;
      const s2 = store.d.streak || { last: null, count: 0 };
      if (s2.last !== t) { s2.count = s2.last === E.prevDate(t) ? s2.count + 1 : 1; s2.last = t; store.d.streak = s2; }
      $("modeTag").textContent = "Daily #" + E.dayNumber(t) + " · " + mut.name; loadGhost(m);
    } else if (m === "weekly") { const w = weeklyRec(); w.attempts++; $("modeTag").textContent = "Weekly · try " + w.attempts; loadGhost(m); }
    else if (m === "versus") { $("modeTag").textContent = "Versus"; vs.me = { score: 0, over: false }; vs.rival.score = 0; vs.rival.over = false; vs.rival.left = false; vs.rival.seen = Date.now(); vs.sentAt = 0; vs.lastS = -1; }
    else $("modeTag").textContent = practice ? "Practice · fresh pieces" : "Endless";
    show("rival", m === "versus"); $("again").disabled = false; if (m !== "versus") $("again").textContent = "Play again"; show("addFriend", false);
    store.save(); particles = []; banners = []; shake = 0; flash = 0; prevLevel = 1; holdT = 0; ptr = null; quake = null; keys.l = keys.r = keys.d = false; das.dir = 0;
    show("menu", false); show("over", false); show("paused", false); last = performance.now(); updateHud(); updateRival(); Music.start();
  }
  function loadGhost(m) { // the best run so far this day/week, as a pace to chase
    rpc("emberfall_ghost", { p_mode: m, p_day: lbDay(m), p_device: store.d.device }).then((g) => { if (g && g.series && g.series.length > 1 && mode === "play" && runMode === m && !ghost) { ghost = g; show("rival", true); updateRival(); } }).catch(() => {});
  }
  function pause(on) {
    if (runMode === "versus") return; // no pausing in a race
    if (mode === "play" && on) { mode = "paused"; show("paused", true); }
    else if (mode === "paused" && !on) { mode = "play"; show("paused", false); last = performance.now(); Music.start(); }
  }

  function gameOver() {
    mode = "over"; Music.stop(); finalBoard = game.board.map((r) => r.slice()); startQuake(); SFX.quake(); buzz([50, 30, 50, 30, 50, 30, 140]);
    if (runMode === "versus") { const st = stats(); st.score = Math.max(st.score, game.score); st.surges += game.surges; st.lines += game.lines; store.d.maxLevel = Math.max(store.d.maxLevel || 1, game.level); store.save(); vsFinish(); return; }
    let best = 0, newBest = false;
    if (runMode === "daily") { const d = dailyRec(); best = d.best; if (game.score > d.best) { newBest = d.best > 0 || true; d.best = game.score; } }
    else if (runMode === "weekly") { const w = weeklyRec(); best = w.best; if (game.score > w.best) { newBest = true; w.best = game.score; } }
    else { best = store.d.endlessBest || 0; if (game.score > best) { newBest = true; store.d.endlessBest = game.score; } }
    store.save();
    $("finalScore").textContent = fmt(game.score);
    const gap = best - game.score;
    $("finalMsg").textContent = newBest && best > 0 ? "NEW BEST! +" + fmt(game.score - best) : newBest ? "First score on the board" : gap <= best * 0.2 ? "So close! Just " + fmt(gap) + " points off your best" : "Best: " + fmt(best);
    $("finalStats").textContent = game.lines + " lines · level " + game.level + " · " + game.surges + " surge" + (game.surges === 1 ? "" : "s") + " · tide rose " + game.risen + "×";
    $("share").style.display = "";
    cardInfo = { label: runMode === "daily" ? "Daily Run #" + E.dayNumber(today()) + " · " + E.mutatorFor(E.dayNumber(today())).name : runMode === "weekly" ? "Weekly Tournament" : "Endless", score: game.score, lines: game.lines, level: game.level, rank: "" };
    // lifetime progress and theme unlocks
    const st = stats(), before = THEMES.filter(unlocked).map((t) => t.id);
    st.score = Math.max(st.score, game.score); st.surges += game.surges; st.lines += game.lines; st.streak = Math.max(st.streak, store.d.streak ? store.d.streak.count : 0);
    store.d.maxLevel = Math.max(store.d.maxLevel || 1, game.level); store.save();
    const fresh = THEMES.filter((t) => unlocked(t) && !before.includes(t.id));
    $("unlockMsg").textContent = fresh.length ? "Unlocked: " + fresh.map((t) => t.name).join(", ") + " style" : "";
    $("finalRank").textContent = ""; $("nameErr").textContent = "";
    if (store.d.name && game.score > 0) { show("nameForm", false); submitScore(store.d.name).catch(() => { $("finalRank").textContent = "Could not reach the leaderboard"; }); }
    else show("nameForm", game.score > 0), $("nameInput").value = store.d.name || "";
    overTimer = setTimeout(() => { if (mode === "over") show("over", true); }, 2300);
  }
  function shareText() {
    const name = runMode === "daily" ? "Daily #" + E.dayNumber(today()) : runMode === "weekly" ? "Weekly Tournament" : "Endless";
    return "Emberfall " + name + " 🔥\nScore " + fmt(game.score) + " · " + game.lines + " lines\nCan you beat me?\n" + INVITE_URL;
  }
  let shareCur = "";
  function share(txt) {
    const text = (shareCur = typeof txt === "string" ? txt : shareText()), t = encodeURIComponent(text), u = encodeURIComponent(INVITE_URL);
    const links = { shWa: "https://wa.me/?text=" + t, shX: "https://twitter.com/intent/tweet?text=" + t, shSnap: "https://www.snapchat.com/scan?attachmentUrl=" + u, shTg: "https://t.me/share/url?url=" + u + "&text=" + t, shFb: "https://www.facebook.com/sharer/sharer.php?u=" + u };
    for (const id in links) $(id).href = links[id];
    $("shMore").style.display = navigator.share ? "" : "none"; show("shareSheet", true);
  }
  async function shareMore() { try { await navigator.share({ text: shareCur }); } catch {} }
  async function shareCopy() { try { await navigator.clipboard.writeText(shareCur); toast("Copied. Paste it anywhere."); } catch { toast("Could not copy"); } }

  // ---------- effects ----------
  function banner(text, sub, color) { banners.push({ text, sub: sub || "", color: color || "#ffd166", t: 0 }); if (banners.length > 3) banners.shift(); }
  function ignite(rows) { // embers and smoke rise from every burning row
    for (const r of rows) for (let x = 0; x < W; x++) {
      const px = bar + (x + 0.5) * cell, py = (r.y + 0.5) * cell;
      for (let i = 0; i < 2; i++) particles.push({ k: "ember", x: px + (Math.random() - 0.5) * cell * 0.8, y: py + (Math.random() - 0.5) * cell * 0.5, vx: (Math.random() - 0.5) * 50, vy: -(40 + Math.random() * 140), g: -30, life: 0.7 + Math.random() * 0.9, t: 0, s: cell * (0.05 + Math.random() * 0.07) });
      if (Math.random() < 0.4) particles.push({ k: "smoke", x: px, y: py, vx: (Math.random() - 0.5) * 26, vy: -(12 + Math.random() * 24), g: 0, life: 1.1 + Math.random() * 0.7, t: 0, s: cell * (0.45 + Math.random() * 0.4) });
    }
  }
  const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
  const HOT = [255, 196, 110], MID = [214, 80, 38], CRIM = [150, 28, 30], ASH = [34, 16, 18];
  function burnColor(u) { return u < 0.35 ? mix(HOT, MID, u / 0.35) : u < 0.75 ? mix(MID, CRIM, (u - 0.35) / 0.4) : mix(CRIM, ASH, (u - 0.75) / 0.25); }
  function drawBurning(c) { // the full rows glow white-hot, then burn down to ash from the middle outwards
    const bn = game.burning; if (!bn) return; const k = Math.min(1, Math.max(0, 1 - bn.left / bn.total));
    for (const y of bn.ys) {
      for (let x = 0; x < W; x++) {
        const d = Math.abs(x - (W - 1) / 2) / ((W - 1) / 2), px = bar + x * cell, py = y * cell;
        const u = Math.min(1, Math.max(0, (k - 0.16) / 0.84 * 1.3 - d * 0.3));
        if (k < 0.16) { const f = k / 0.16; const col = mix([255, 255, 255], HOT, f); c.fillStyle = "rgb(" + col + ")"; c.shadowColor = "rgba(255,180,90,.9)"; c.shadowBlur = cell * 0.8; rr(c, px + 1, py + 1, cell - 2, cell - 2, cell * 0.2); c.fill(); c.shadowBlur = 0; continue; }
        const h = (cell - 2) * (1 - Math.pow(u, 1.5)); if (h < 0.5) continue;
        c.globalAlpha = 1 - Math.pow(u, 2.2); c.fillStyle = "rgb(" + burnColor(u) + ")"; rr(c, px + 1, py + (cell - h) / 2, cell - 2, h, Math.min(cell * 0.2, h / 2)); c.fill(); c.globalAlpha = 1;
      }
      const inten = Math.sin(Math.PI * Math.min(1, k * 1.25)) * 0.55; // bloom over the row
      c.save(); c.globalCompositeOperation = "lighter"; const g = c.createLinearGradient(0, (y - 0.6) * cell, 0, (y + 1.6) * cell);
      g.addColorStop(0, "rgba(255,150,60,0)"); g.addColorStop(0.5, "rgba(255,170,80," + inten + ")"); g.addColorStop(1, "rgba(255,150,60,0)"); c.fillStyle = g; c.fillRect(bar, (y - 0.6) * cell, W * cell, cell * 2.2); c.restore();
    }
  }
  const QUAKE_CRACK = 0.6;
  function startQuake() {
    const cracks = [];
    for (let k = 0; k < 4; k++) { let x = bar + W * cell * (0.12 + Math.random() * 0.76), y = 0; const pts = [[x, y]]; while (y < H * cell) { y += cell * (0.5 + Math.random() * 0.9); x += (Math.random() - 0.5) * cell * 1.6; pts.push([x, y]); } cracks.push({ pts, d: Math.random() * 0.25 }); }
    quake = { t: 0, cracks, shards: [], shattered: false };
  }
  function shatter() {
    quake.shattered = true; SFX.shatter(); buzz([120, 40, 200]); shake = 16; flash = 0.5; flashColor = "255,200,150";
    const hs = cell / 2;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const v = game.board[y][x]; if (!v) continue;
      for (let i = 0; i < 4; i++) { const sx = bar + x * cell + (i % 2) * hs, sy = y * cell + (i >> 1) * hs;
        quake.shards.push({ x: sx + hs / 2, y: sy + hs / 2, vx: (Math.random() - 0.5) * cell * 9 + ((i % 2) - 0.5) * cell * 3, vy: -Math.random() * cell * 8 + ((i >> 1) - 0.5) * cell * 2, r: Math.random() * 6, vr: (Math.random() - 0.5) * 14, s: hs * (0.8 + Math.random() * 0.25), c: COLORS[v[0]] || COLORS.W }); }
      if (Math.random() < 0.5) particles.push({ k: "smoke", x: bar + (x + 0.5) * cell, y: (y + 0.5) * cell, vx: (Math.random() - 0.5) * 40, vy: -(10 + Math.random() * 30), g: 0, life: 1.4 + Math.random() * 0.8, t: 0, s: cell * (0.5 + Math.random() * 0.5) }); }
  }
  function drawQuake(c, cw, ch) { // cracks across the board, then the pieces of every tile fall away
    const t = quake.t;
    if (!quake.shattered) {
      const k = Math.min(1, t / QUAKE_CRACK); c.save(); c.lineCap = "round"; c.lineJoin = "round";
      for (const cr of quake.cracks) { const upto = Math.max(0, Math.min(1, (k - cr.d) / (1 - cr.d))) * (cr.pts.length - 1); c.beginPath(); c.moveTo(cr.pts[0][0], cr.pts[0][1]);
        for (let i = 1; i <= Math.floor(upto); i++) c.lineTo(cr.pts[i][0], cr.pts[i][1]);
        const fi = Math.floor(upto), fr = upto - fi; if (fi < cr.pts.length - 1) c.lineTo(cr.pts[fi][0] + (cr.pts[fi + 1][0] - cr.pts[fi][0]) * fr, cr.pts[fi][1] + (cr.pts[fi + 1][1] - cr.pts[fi][1]) * fr);
        c.strokeStyle = "rgba(255,170,90," + 0.5 * k + ")"; c.lineWidth = 5; c.stroke(); c.strokeStyle = "rgba(255,240,220," + (0.4 + 0.5 * k) + ")"; c.lineWidth = 1.6; c.stroke(); }
      c.restore();
    } else {
      const a = Math.max(0, 1 - (t - QUAKE_CRACK) / 1.25);
      for (const p of quake.shards) { c.save(); c.globalAlpha = a; c.translate(p.x, p.y); c.rotate(p.r); c.fillStyle = p.c; c.fillRect(-p.s / 2, -p.s / 2, p.s, p.s); c.fillStyle = "rgba(255,255,255,.18)"; c.fillRect(-p.s / 2, -p.s / 2, p.s, p.s * 0.35); c.restore(); }
    }
    const ta = Math.max(0, Math.min(1, (t - 0.95) / 0.45));
    if (ta > 0) { c.save(); c.globalAlpha = ta; c.translate(bar + W * cell / 2, ch * 0.42); c.scale(1 + (1 - ta) * 0.25, 1 + (1 - ta) * 0.25); c.textAlign = "center";
      c.shadowColor = "rgba(220,50,40,.9)"; c.shadowBlur = 24; c.fillStyle = "#f4efe6"; c.font = "900 " + Math.round(cell * 1.55) + "px system-ui,sans-serif"; c.fillText("GAME", 0, 0); c.fillText("OVER", 0, cell * 1.7);
      c.shadowBlur = 0; c.fillStyle = "#ff9b6a"; c.font = "800 " + Math.round(cell * 0.7) + "px system-ui,sans-serif"; c.fillText(fmt(game.score), 0, cell * 3.2); c.restore(); }
  }
  function handle(ev) {
    for (const e of ev) {
      if (e === "move") SFX.move(); else if (e === "rotate") SFX.rotate(); else if (e === "hold") SFX.hold();
      else if (e === "hard") { SFX.hard(); shake = Math.max(shake, 2); }
      else if (e === "lock") { SFX.lock(); buzz(8); }
      else if (/^clear\d$/.test(e)) {
        const lc = game.lastClear, n = lc.n; SFX.clear(n, game.heat + (game.surge > 0 ? 100 : 0)); ignite(lc.rows); shake = Math.max(shake, 1.5 + n * 1.5); flash = Math.max(flash, 0.08 + n * 0.03); flashColor = "255,150,70"; buzz(n === 4 ? [30, 20, 60] : 20);
        if (runMode === "versus" && vs && vs.rival) { let send = n >= 2 ? (n === 4 ? 4 : n - 1) : 0; const c2 = Math.min(game.incoming, send); game.incoming -= c2; send -= c2; if (send > 0) { vsSend({ t: "junk", n: send }); banner("SENT +" + send, "", "#ff8a6b"); } }
        banner(["", "SINGLE", "DOUBLE", "TRIPLE", "QUAD!"][n], "+" + fmt(lc.points) + (lc.mult > 1.05 ? "  ×" + lc.mult.toFixed(1) : ""), n === 4 ? "#5ad1ff" : "#ffd166");
      }
      else if (e === "spark") { SFX.spark(); banner("SPARK!", "+" + game.lastClear.sparks * 250 * game.level + " bonus", "#ffffff"); }
      else if (e === "perfect") banner("PERFECT CLEAR!", "+" + fmt(3000 * game.level), "#ff7a2f");
      else if (e === "surge") { SFX.surge(); buzz([20, 30, 20, 30, 80]); flash = 0.6; flashColor = "90,209,255"; banner("SURGE", tips() ? "time slows · double points" : "", "#5ad1ff"); }
      else if (e === "surgeend") SFX.surgeend();
      else if (e === "rise") { SFX.rise(); shake = Math.max(shake, 7); flash = 0.35; flashColor = "255,60,40"; buzz(40); }
      else if (e === "over") { shake = 12; flash = 0.5; flashColor = "255,60,40"; }
    }
    if (game.level !== prevLevel) { prevLevel = game.level; banner("LEVEL " + game.level, "", "#9be7ff"); }
  }

  // ---------- drawing ----------
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function drawCell(c, px, py, s, type, spark, glow, alpha = 1) {
    const col = COLORS[type] || COLORS.W, pad = Math.max(1, s * 0.06);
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
    cell = Math.max(10, Math.floor(Math.min((aw - 6) / (W + 0.5), (ah - 4) / H))); bar = 0;
    const cw = W * cell + bar, ch = H * cell;
    board.style.width = cw + "px"; board.style.height = ch + "px"; board.width = Math.round(cw * dpr); board.height = Math.round(ch * dpr);
    render();
  }
  function pieceBox(c, type, ox, oy, s, w, h) { // draw a small piece centred in a box
    const cells = E.cellsOf(type, 0), xs = cells.map((p) => p[0]), ys = cells.map((p) => p[1]);
    const minx = Math.min(...xs), maxx = Math.max(...xs), miny = Math.min(...ys), maxy = Math.max(...ys);
    s = Math.min(s, (w - 6) / (maxx - minx + 1), (h - 4) / (maxy - miny + 1));
    const px = ox + (w - (maxx - minx + 1) * s) / 2, py = oy + (h - (maxy - miny + 1) * s) / 2;
    for (const [x, y] of cells) drawCell(c, px + (x - minx) * s, py + (y - miny) * s, s, type, false, false);
  }
  function drawPreviews() {
    const hc = $("holdC"), hx = hc.getContext("2d"); hx.clearRect(0, 0, hc.width, hc.height);
    if (game && game.hold) pieceBox(hx, game.hold.t, 0, 0, 20, hc.width, hc.height), game.canHold || (hx.fillStyle = "rgba(11,10,16,.55)", hx.fillRect(0, 0, hc.width, hc.height));
    const nc = $("nextC"), nx = nc.getContext("2d"); nx.clearRect(0, 0, nc.width, nc.height);
    if (game) { const L = game.next.length; game.next.forEach((n, i) => pieceBox(nx, n.t, i * (nc.width / L), 0, 14, nc.width / L, nc.height)); }
  }
  function updateHud() {
    if (!game) return;
    $("score").textContent = fmt(game.score); $("sub").textContent = "Level " + game.level + " · " + game.lines + " lines";
    const f = $("heatFill"), surging = game.surge > 0;
    f.className = surging ? "surge" : ""; f.style.width = (surging ? (game.surge / game.surgeMs) * 100 : Math.min(100, game.heat)) + "%";
    $("heatLabel").textContent = surging ? "SURGE  ×2  " + (game.surge / 1000).toFixed(1) + "s" : tips() && game.heat >= 66 ? "HEAT: ALMOST!" : "HEAT";
    $("relicBar").textContent = game.relics.map((id) => E.RELICS.find((r) => r.id === id).name).join(" · ");
    drawPreviews();
  }
  function render() {
    const c = bctx; c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const cw = W * cell + bar, ch = H * cell;
    c.save();
    if (shake > 0.2) c.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    // background
    const bg = c.createLinearGradient(0, 0, 0, ch); bg.addColorStop(0, THEME.bg[0]); bg.addColorStop(1, THEME.bg[1]); c.fillStyle = bg; c.fillRect(-10, -10, cw + 20, ch + 20);
    c.strokeStyle = "rgba(255,255,255,.045)"; c.lineWidth = 1; c.beginPath();
    for (let x = 0; x <= W; x++) { c.moveTo(bar + x * cell + 0.5, 0); c.lineTo(bar + x * cell + 0.5, ch); }
    for (let y = 0; y <= H; y++) { c.moveTo(bar, y * cell + 0.5); c.lineTo(cw, y * cell + 0.5); } c.stroke();
    if (game) {
      const surging = game.surge > 0;
      // tide warning: the bottom row pulses red when rubble is about to rise
      const low = game.tideLeft <= 2;
      if (low && !surging) { c.fillStyle = "rgba(255,60,40," + (0.25 + 0.2 * Math.sin(time * 10)) + ")"; c.fillRect(bar, (H - 1) * cell, W * cell, cell); }
      // locked cells
      const burnSet = game.burning ? game.burning.ys : [];
      const qk = quake ? Math.min(1, quake.t / QUAKE_CRACK) : 0;
      if (!(quake && quake.shattered)) for (let y = 0; y < H; y++) { if (burnSet.includes(y)) continue; for (let x = 0; x < W; x++) { const v = game.board[y][x]; if (v) drawCell(c, bar + x * cell + (qk ? Math.sin(time * 70 + x * 5 + y * 3) * cell * 0.05 * qk : 0), y * cell + (qk ? Math.cos(time * 63 + x * 3 + y * 7) * cell * 0.05 * qk : 0), cell, v[0], v.endsWith("*"), false); } }
      drawBurning(c);
      // ghost + piece
      if (!game.over && game.piece) {
        const p = game.piece, gy = game.ghostY(), col = COLORS[p.type] || COLORS.W;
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
    if (quake && game) drawQuake(c, cw, ch);
    // particles
    for (const p of particles) if (p.k === "smoke") { const f = p.t / p.life; c.fillStyle = "rgba(78,66,72," + 0.2 * (1 - f) * Math.min(1, f * 6) + ")"; c.beginPath(); c.arc(p.x, p.y, p.s * (0.6 + f), 0, 7); c.fill(); }
    c.save(); c.globalCompositeOperation = "lighter";
    for (const p of particles) if (p.k === "ember") { const f = p.t / p.life; c.fillStyle = "rgba(" + mix([255, 190, 100], [190, 40, 28], f) + "," + (1 - f) + ")"; c.beginPath(); c.arc(p.x, p.y, p.s * (1 - f * 0.5), 0, 7); c.fill(); }
    c.restore();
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


  // ---------- play a friend (live, same pieces) ----------
  const INVITE_URL = "https://emberfall-orpin.vercel.app";
  let vs = null;
  const cleanName = (n) => String(n || "").replace(/[^A-Za-z0-9 _.-]/g, "").trim().slice(0, 14) || "Guest";
  function realtime(room, onmsg, onstate) { // a tiny Supabase Realtime (broadcast) client, no library needed
    const topic = "realtime:ember-" + room; let ws, ref = 0, hb, closed = false, joined = false, tries = 0; const queue = [];
    const raw = (o) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); };
    const out = (p) => raw({ topic, event: "broadcast", payload: { type: "broadcast", event: "m", payload: p }, ref: String(++ref) });
    function open() {
      ws = new WebSocket(SB.replace("https", "wss") + "/realtime/v1/websocket?apikey=" + SB_KEY + "&vsn=1.0.0");
      ws.onopen = () => { raw({ topic, event: "phx_join", payload: { config: { broadcast: { self: false, ack: false }, presence: { key: "" }, postgres_changes: [], private: false }, access_token: SB_KEY }, ref: String(++ref), join_ref: "1" }); hb = setInterval(() => raw({ topic: "phoenix", event: "heartbeat", payload: {}, ref: String(++ref) }), 20000); };
      ws.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch { return; }
        if (m.topic !== topic) return;
        if (m.event === "phx_reply") { if (m.payload && m.payload.status === "ok" && !joined) { joined = true; onstate("open"); queue.splice(0).forEach(out); } else if (m.payload && m.payload.status === "error") onstate("error"); }
        else if (m.event === "broadcast" && m.payload && m.payload.event === "m") onmsg(m.payload.payload); };
      ws.onclose = () => { clearInterval(hb); const was = joined; joined = false; if (was) tries = 0; if (!closed) { onstate("lost"); setTimeout(() => { if (!closed) open(); }, Math.min(30000, 1500 * Math.pow(2, tries++))); } };
    }
    open();
    return { send: (p) => { if (joined) out(p); else queue.push(p); }, close: () => { closed = true; clearInterval(hb); try { ws.close(); } catch {} } };
  }
  const transport = (room, onmsg, onstate) => (window.__emberTransport || realtime)(room, onmsg, onstate);
  const vsSend = (p) => { if (vs) vs.net.send(Object.assign({ id: vs.id }, p)); };
  const roomCode = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), (b) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[b % 32]).join("");
  function vsOpen(room, host, name) {
    if (vs) vsLeave();
    vs = { room, host, name: cleanName(name), id: Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => b.toString(16).padStart(2, "0")).join(""), rival: null, round: 0, me: { score: 0, over: false }, sentAt: 0, lastS: -1, state: "connecting" };
    store.d.name = store.d.name || vs.name; store.save();
    vs.net = transport(room, vsGot, (st) => { if (!vs) return; vs.state = st; vsRoomUi(); });
    vs.hiTimer = setInterval(() => { if (vs && !vs.rival) vsSend({ t: "hi", name: vs.name, host: vs.host, fc: myCode() }); }, 1500);
    vs.watch = setInterval(vsWatch, 1000);
    show("vsChoose", false); show("vsRoom", true); $("vsCodeShow").textContent = room; $("vsErr").textContent = ""; vsRoomUi();
    vsSend({ t: "hi", name: vs.name, host: host, fc: myCode() });
  }
  function vsLeave() { if (!vs) return; try { vsSend({ t: "bye" }); } catch {} clearInterval(vs.hiTimer); clearInterval(vs.watch); clearTimeout(vs.cdTimer); try { vs.net.close(); } catch {} vs = null; }
  function vsRoomUi() {
    if (!vs) return; $("vsStart").style.display = vs.host ? "" : "none"; $("vsStart").disabled = !vs.rival; $("vsInvite").style.display = vs.host ? "" : "none";
    $("vsStatus").textContent = vs.state === "error" ? "Could not open the room. Check your connection." : vs.state === "lost" ? "Reconnecting…" : vs.rival ? (vs.rival.name + " is here" + (vs.host ? ". Press Start." : ". Waiting for the host to start…")) : vs.host ? "Waiting for a friend to join…" : "Joining room…";
  }
  function vsGot(m) {
    if (!vs || !m || typeof m !== "object" || m.id === vs.id) return;
    const r = vs.rival, t = m.t;
    if (t === "hi") {
      if (!r) { if (vs.host === !!m.host) return; vs.rival = { id: m.id, fc: String(m.fc || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8), name: cleanName(m.name), score: 0, over: false, left: false, seen: Date.now() }; vsSend({ t: "hi", name: vs.name, host: vs.host, fc: myCode() }); vsRoomUi(); toast(vs.rival.name + " joined"); }
      else if (r.id !== m.id && vs.host) vsSend({ t: "full", to: m.id });
      else if (r.id === m.id) r.seen = Date.now();
      return;
    }
    if (t === "full") { if (m.to === vs.id) { $("vsErr").textContent = "That room is full."; vsLeave(); show("vsRoom", false); show("vsChoose", true); } return; }
    if (!r || r.id !== m.id) return;
    r.seen = Date.now();
    if (t === "start") { if (!vs.host && m.round > vs.round && mode !== "play") vsCountdown(m.seed, m.round); }
    else if (t === "s") { r.score = Number(m.s) || 0; updateRival(); }
    else if (t === "o") { r.score = Number(m.s) || 0; r.over = true; updateRival(); if (mode === "play") toast(r.name + " is out: " + fmt(r.score)); if (mode === "over") vsRender(); }
    else if (t === "junk") { if (game && mode === "play") { const n = Math.max(0, Math.min(4, Number(m.n) || 0)); game.incoming = Math.min(8, game.incoming + n); banner("INCOMING +" + n, "from " + r.name, "#ff6b6b"); buzz(30); } }
    else if (t === "req") { r.wants = true; if (vs.host && mode === "over") vsStartRound(); else if (vs.host) toast(r.name + " wants a rematch"); }
    else if (t === "bye") { r.left = true; r.over = true; updateRival(); if (mode === "over") vsRender(); else if (mode === "menu") {} else toast(r.name + " left"); vsRoomUi(); }
  }
  function vsWatch() {
    if (!vs || !vs.rival || vs.rival.over) return;
    if ((mode === "play" || mode === "over") && Date.now() - vs.rival.seen > 12000) { vs.rival.over = true; vs.rival.left = true; toast(vs.rival.name + " lost connection"); updateRival(); if (mode === "over") vsRender(); }
  }
  function vsStartRound() {
    if (!vs || !vs.host) return; if (!vs.rival) { toast("Waiting for a friend"); return; }
    vs.rival.wants = false; const round = vs.round + 1, seed = "vs-" + vs.room + "-" + round; vsSend({ t: "start", seed, round }); vsCountdown(seed, round);
  }
  function vsCountdown(seed, round) {
    vs.round = round; mode = "count"; show("vs", false); show("over", false); show("menu", false); show("count", true); let n = 3;
    const tick = () => { if (!vs) return; if (n > 0) { $("countNum").textContent = n; $("countSub").textContent = "vs " + vs.rival.name; SFX.rotate(); n--; vs.cdTimer = setTimeout(tick, 900); } else { $("countNum").textContent = "GO"; vs.cdTimer = setTimeout(() => startRun("versus", seed), 350); } };
    tick();
  }
  function updateRival() {
    const el = $("rival"); let name, score, over = false;
    if (runMode === "versus" && vs && vs.rival) { name = vs.rival.name; score = vs.rival.score; over = vs.rival.over; }
    else if (ghost && game && (runMode === "daily" || runMode === "weekly")) {
      const i = (performance.now() - runStart) / 5000, sr = ghost.series, k = Math.min(sr.length - 1, Math.floor(i)), a = sr[k], b = sr[Math.min(sr.length - 1, k + 1)];
      over = i >= sr.length - 1; score = over ? ghost.score : Math.round(a + (b - a) * (i - k)); name = "Ghost " + ghost.name;
    } else return;
    const d = (game ? game.score : 0) - score;
    el.textContent = ""; const a1 = document.createElement("b"), c1 = document.createElement("span"); a1.textContent = name + (over ? " (done)" : "");
    c1.textContent = fmt(score) + "  " + (d > 0 ? "▲ " + fmt(d) : d < 0 ? "▼ " + fmt(-d) : "level") + (game && game.incoming > 0 ? "  ⚠ +" + game.incoming : "");
    el.className = d > 0 ? "ahead" : d < 0 ? "behind" : ""; el.append(a1, c1);
  }
  function vsFinish() {
    vs.me.over = true; vs.me.score = game.score; vsSend({ t: "o", s: game.score });
    $("finalScore").textContent = fmt(game.score); $("finalStats").textContent = game.lines + " lines · level " + game.level + " · " + game.surges + " surge" + (game.surges === 1 ? "" : "s");
    show("nameForm", false); $("finalRank").textContent = ""; $("unlockMsg").textContent = ""; $("share").style.display = "none"; show("addFriend", !!(vs.rival && vs.rival.fc && !friends().some((f) => f.code === vs.rival.fc))); $("again").textContent = "Rematch"; vsRender();
    overTimer = setTimeout(() => { if (mode === "over") show("over", true); }, 2300);
  }
  function vsRender() {
    if (!vs || !vs.rival) return; const r = vs.rival, mine = vs.me.score, n = r.name;
    $("finalMsg").textContent = !r.over ? "Waiting for " + n + " to finish… (" + fmt(r.score) + " now)" : mine > r.score ? "You win! " + fmt(mine) + " to " + fmt(r.score) : mine < r.score ? n + " wins, " + fmt(r.score) + " to " + fmt(mine) : "A draw at " + fmt(mine);
    $("again").disabled = !r.over && !r.left;
  }
  $("playWeekly").onclick = () => startRun("weekly");
  $("lbWeekly").onclick = () => openLb("weekly");
  $("musicBtn").onclick = () => { store.d.musicOff = !store.d.musicOff; store.save(); refreshMenu(); };
  $("shImg").onclick = shareImage; $("shSave").onclick = () => saveImage();
  $("openFriends").onclick = () => { renderFriends(); $("friendErr").textContent = ""; show("friends", true); };
  $("friendsBack").onclick = () => show("friends", false);
  $("copyCode").onclick = async () => { try { await navigator.clipboard.writeText(myCode()); toast("Code copied"); } catch { toast("Your code: " + myCode()); } };
  $("friendAdd").onclick = () => { if (addFriend($("friendCode").value, $("friendName").value)) { $("friendCode").value = ""; $("friendName").value = ""; $("friendErr").textContent = ""; renderFriends(); refreshMenu(); } else $("friendErr").textContent = "Enter a valid friend code (not your own)."; };
  $("addFriend").onclick = () => { if (vs && vs.rival && addFriend(vs.rival.fc, vs.rival.name)) { show("addFriend", false); toast(vs.rival.name + " saved to your friends"); refreshMenu(); } };
  $("inviteNo").onclick = () => show("invite", false);
  $("openVs").onclick = () => { $("vsName").value = store.d.name || ""; show("vsChoose", true); show("vsRoom", false); $("vsErr").textContent = ""; show("vs", true); };
  $("vsBack").onclick = () => { if (vs) vsLeave(); show("vs", false); show("menu", true); };
  $("vsCreate").onclick = () => vsOpen(roomCode(), true, $("vsName").value);
  $("vsJoin").onclick = () => { const c = $("vsCode").value.toUpperCase().replace(/[^A-Z0-9]/g, ""); if (c.length < 4) { $("vsErr").textContent = "Enter the room code from your friend."; return; } vsOpen(c, false, $("vsName").value); };
  $("vsStart").onclick = vsStartRound;
  $("vsInvite").onclick = () => share("Race me on Emberfall! Same pieces, live scores. Room " + vs.room + "\n" + INVITE_URL + "/?room=" + vs.room);
  const urlRoom = new URLSearchParams(location.search).get("room");


  // ---------- relics ----------
  function showRelic() {
    if (mode !== "play" || !game.pendingRelic) return; mode = "relic"; ptr = null; keys.l = keys.r = keys.d = false; das.dir = 0;
    const el = $("relicList"); el.innerHTML = "";
    game.choices.forEach((id, i) => { const r = E.RELICS.find((x) => x.id === id), b = document.createElement("button"); b.type = "button"; b.className = "big alt relic";
      const a = document.createElement("span"), d = document.createElement("small"); a.textContent = r.name; d.textContent = r.desc; b.append(a, d); b.onclick = () => pickRelic(id); el.appendChild(b); });
    show("relic", true);
  }
  function pickRelic(id) {
    const r = E.RELICS.find((x) => x.id === id); if (!game || !game.takeRelic(id)) return;
    show("relic", false); mode = "play"; last = performance.now(); banner(r.name.toUpperCase(), r.desc, "#ffd166"); SFX.spark(); updateHud();
  }

  // ---------- music: a slow generative loop that tightens as the stack rises ----------
  const Music = (() => {
    let timer = 0, step = 0, bar = 0; const ROOTS = [0, -4, -2, -5], SCALE = [0, 3, 5, 7, 10, 12, 15];
    const hz = (semi, base) => base * Math.pow(2, semi / 12);
    function loop() {
      timer = 0; if (mode !== "play" && mode !== "relic") return; if (!game) return;
      let top = H; for (let y = 0; y < H && top === H; y++) if (game.board[y].some(Boolean)) top = y;
      const inten = Math.min(1, (H - top) / H * 1.4), surge = game.surge > 0, root = ROOTS[bar % 4];
      if (!muted && !store.d.musicOff && mode === "play") {
        if (step % 16 === 0) { tone(hz(root, 55), 1.6, "sine", 0.055); tone(hz(root + 12, 110), 2.2, "triangle", 0.016); tone(hz(root + 19, 110), 2.2, "triangle", 0.012); }
        if (step % 16 === 8 || (inten > 0.5 && step % 4 === 2)) tone(hz(root, 55), 0.3, "sine", 0.045);
        if (inten > 0.2 && Math.random() < 0.3 + 0.45 * inten) tone(hz(root + SCALE[Math.floor(Math.random() * SCALE.length)], surge ? 440 : 220), 0.22, "triangle", surge ? 0.03 : 0.02);
        if (inten > 0.55 && step % 2 === 0) noise(0.04, 0.022);
      }
      step++; if (step % 16 === 0) bar++;
      timer = setTimeout(loop, surge ? 140 : 250 - 100 * inten);
    }
    return { start() { clearTimeout(timer); step = 0; bar = 0; timer = setTimeout(loop, 400); }, stop() { clearTimeout(timer); timer = 0; } };
  })();

  // ---------- share as an image ----------
  function drawCard() {
    const c = document.createElement("canvas"); c.width = 1080; c.height = 1350; const x = c.getContext("2d");
    const g = x.createLinearGradient(0, 0, 0, 1350); g.addColorStop(0, THEME.bg[0]); g.addColorStop(1, THEME.bg[1]); x.fillStyle = g; x.fillRect(0, 0, 1080, 1350);
    const rg = x.createRadialGradient(540, 1300, 40, 540, 1300, 900); rg.addColorStop(0, "rgba(255,122,47,.32)"); rg.addColorStop(1, "rgba(255,122,47,0)"); x.fillStyle = rg; x.fillRect(0, 0, 1080, 1350);
    x.textAlign = "left"; x.font = "900 92px system-ui,sans-serif"; const w1 = x.measureText("EMBER").width, w2 = x.measureText("FALL").width, x0 = (1080 - w1 - w2) / 2;
    x.fillStyle = "#f4efe6"; x.fillText("EMBER", x0, 140); x.fillStyle = THEME.accent; x.fillText("FALL", x0 + w1, 140);
    x.textAlign = "center"; x.fillStyle = "#a79fb8"; x.font = "600 40px system-ui,sans-serif"; x.fillText(cardInfo.label || "", 540, 215);
    x.fillStyle = "#ffd166"; x.font = "900 190px system-ui,sans-serif"; x.fillText(fmt(cardInfo.score || 0), 540, 420);
    x.fillStyle = "#f4efe6"; x.font = "700 44px system-ui,sans-serif"; x.fillText((cardInfo.lines || 0) + " lines · level " + (cardInfo.level || 1), 540, 490);
    if (cardInfo.rank) { x.fillStyle = THEME.accent; x.font = "700 40px system-ui,sans-serif"; x.fillText(cardInfo.rank, 540, 550); }
    const cs = 33, bw = W * cs, bh = H * cs, bx = (1080 - bw) / 2, by = 575; x.fillStyle = "rgba(0,0,0,.35)"; x.fillRect(bx - 8, by - 8, bw + 16, bh + 16);
    x.strokeStyle = "rgba(255,255,255,.08)"; x.lineWidth = 2; x.strokeRect(bx - 8, by - 8, bw + 16, bh + 16);
    const bd = finalBoard || []; for (let yy = 0; yy < H; yy++) for (let xx = 0; xx < W; xx++) { const v = bd[yy] && bd[yy][xx]; if (!v) continue; x.fillStyle = COLORS[v[0]] || COLORS.W; x.beginPath(); x.roundRect(bx + xx * cs + 2, by + yy * cs + 2, cs - 4, cs - 4, 7); x.fill(); x.fillStyle = "rgba(255,255,255,.22)"; x.fillRect(bx + xx * cs + 6, by + yy * cs + 5, cs - 12, 6); }
    x.fillStyle = "#a79fb8"; x.font = "600 38px system-ui,sans-serif"; x.fillText("Can you beat me?  " + INVITE_URL.replace("https://", ""), 540, 1318);
    return c;
  }
  const cardBlob = () => new Promise((res) => drawCard().toBlob(res, "image/png"));
  async function shareImage() {
    const blob = await cardBlob(); if (!blob) { toast("Could not make the image"); return; }
    const file = new File([blob], "emberfall-score.png", { type: "image/png" });
    try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text: shareCur }); return; } } catch (e) { if (e && e.name === "AbortError") return; }
    saveImage(blob);
  }
  async function saveImage(blob) {
    blob = blob || (await cardBlob()); const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "emberfall-score.png"; document.body.appendChild(a); a.click(); a.remove(); toast("Image saved");
  }

  // ---------- friends: save people, invite them to a race in a tap ----------
  const myCode = () => store.d.device.slice(0, 8).toUpperCase();
  const friends = () => (store.d.friends = store.d.friends || []);
  let inbox = null;
  function startInbox() { if (!inbox) inbox = transport("i-" + myCode(), onInbox, () => {}); }
  function onInbox(m) {
    if (!m || m.t !== "inv" || typeof m.room !== "string" || !/^[A-Z0-9]{4,5}$/.test(m.room)) return;
    const f = friends().find((x) => x.code === String(m.from || "").toUpperCase()); if (!f || (mode !== "menu" && mode !== "over")) return;
    $("inviteText").textContent = f.name + " invites you to a race"; $("inviteJoin").onclick = () => { show("invite", false); show("friends", false); show("lb", false); show("menu", false); show("over", false); vsOpen(m.room, false, store.d.name || "Guest"); show("vs", true); };
    show("invite", true); SFX.spark(); buzz(60);
  }
  function sendInvite(code, room) { const n = transport("i-" + code, () => {}, () => {}); n.send({ t: "inv", from: myCode(), name: store.d.name || "Guest", room }); setTimeout(() => n.close(), 3000); }
  function renderFriends() {
    $("myCode").textContent = myCode(); const el = $("friendList"); el.innerHTML = "";
    if (!friends().length) { el.innerHTML = '<div class="lbempty">No friends saved yet. Add one after a race, or enter their code below.</div>'; }
    friends().forEach((f, i) => { const d = document.createElement("div"); d.className = "lbrow"; const a = document.createElement("span"), b = document.createElement("button"), c = document.createElement("button");
      a.className = "nm"; a.textContent = f.name; b.className = "mini"; b.textContent = "Invite"; c.className = "mini x"; c.textContent = "✕"; c.setAttribute("aria-label", "Remove " + f.name);
      b.onclick = () => { const room = roomCode(); vsOpen(room, true, store.d.name || "Guest"); show("friends", false); show("vs", true); sendInvite(f.code, room); toast("Invite sent to " + f.name); };
      c.onclick = () => { friends().splice(i, 1); store.save(); renderFriends(); refreshMenu(); }; d.append(a, b, c); el.appendChild(d); });
  }
  function addFriend(code, name) {
    code = String(code || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8); if (code.length < 6) return false; if (code === myCode()) return false;
    const f = friends().find((x) => x.code === code); if (f) f.name = cleanName(name) || f.name; else friends().push({ code, name: cleanName(name || "Friend") }); store.save(); return true;
  }

  // ---------- main loop ----------
  function frame(now) {
    const dt = Math.min(50, now - last || 16); last = now; time = now / 1000;
    if (mode === "play" && game) {
      // held keys: auto-repeat left/right, steady soft drop
      if (das.dir) { das.t += dt; if (das.t >= 150) { das.rep += dt; while (das.rep >= 45) { das.rep -= 45; game.move(mv(das.dir)); } } }
      if (keys.d) { downT += dt; while (downT >= 35) { downT -= 35; game.softDrop(); } } else downT = 0;
      if (ptr && !ptr.moved && !ptr.held && performance.now() - ptr.t > 180) ptr.held = true; // press and hold: the piece falls faster
      if (ptr && ptr.held) { holdT += dt; while (holdT >= 26) { holdT -= 26; game.softDrop(); } } else holdT = 0;
      game.tick(dt); handle(game.takeEvents()); updateHud();
      if ((runMode === "daily" || runMode === "weekly") && series.length < 239 && performance.now() - runStart >= series.length * 5000) series.push(game.score);
      if (game.pendingRelic && !game.burning) showRelic();
      if ((ghost || (runMode === "versus" && vs)) && performance.now() - rivalT > 200) { rivalT = performance.now(); updateRival(); }
      if (runMode === "versus" && vs) { const now = performance.now(); if ((game.score !== vs.lastS && now - vs.sentAt > 350) || now - vs.sentAt > 2000) { vs.sentAt = now; vs.lastS = game.score; vsSend({ t: "s", s: game.score }); } }
      if (game.over && mode === "play") gameOver();
    } else if (mode === "over" && game) { handle(game.takeEvents()); }
    for (const p of particles) { p.t += dt / 1000; p.x += p.vx * dt / 1000; p.y += p.vy * dt / 1000; p.vy += (p.g || 0) * dt / 1000; p.vx *= 0.995; } particles = particles.filter((p) => p.t < p.life);
    for (const b of banners) b.t += dt / 1000; banners = banners.filter((b) => b.t < 1.1);
    if (quake) { quake.t += dt / 1000; if (!quake.shattered) { shake = Math.max(shake, 3 + 9 * Math.min(1, quake.t / QUAKE_CRACK)); if (quake.t >= QUAKE_CRACK) shatter(); }
      else for (const p of quake.shards) { p.vy += cell * 38 * dt / 1000; p.x += p.vx * dt / 1000; p.y += p.vy * dt / 1000; p.r += p.vr * dt / 1000; } }
    shake *= Math.pow(0.001, dt / 1000); flash = Math.max(0, flash - dt / 600);
    render(); requestAnimationFrame(frame);
  }

  // ---------- input ----------
  const mv = (dx) => (game && game.mut === "mirror" ? -dx : dx);
  const act = (fn) => { if (mode === "play" && game) { fn(game); handle(game.takeEvents()); updateHud(); } };
  window.addEventListener("keydown", (e) => {
    if (e.repeat && /Arrow|^[adsx]$/i.test(e.key)) { e.preventDefault(); return; }
    const k = e.key;
    if (mode === "relic") { const i = "123".indexOf(k); if (i >= 0 && game.choices[i]) pickRelic(game.choices[i]); return; }
    if (mode === "menu" || mode === "over") { if (runMode === "versus" && mode === "over") return; if (k === "Enter" || k === " ") { e.preventDefault(); startRun(mode === "over" ? runMode : "daily"); } return; }
    if (k === "p" || k === "P" || k === "Escape") { pause(mode === "play"); return; }
    if (mode !== "play") return;
    if (k === "ArrowLeft" || k === "a") { e.preventDefault(); keys.l = true; das = { dir: -1, t: 0, rep: 0 }; act((g) => g.move(mv(-1))); }
    else if (k === "ArrowRight" || k === "d") { e.preventDefault(); keys.r = true; das = { dir: 1, t: 0, rep: 0 }; act((g) => g.move(mv(1))); }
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
  board.addEventListener("pointerdown", (e) => { if (mode !== "play") return; audio(); board.setPointerCapture(e.pointerId); ptr = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), mx: e.clientX, my: e.clientY, moved: false }; });
  board.addEventListener("pointermove", (e) => {
    if (!ptr || mode !== "play") return; const step = cell * 0.85;
    if (Math.hypot(e.clientX - ptr.sx, e.clientY - ptr.sy) > 14) ptr.moved = true;
    while (e.clientX - ptr.x >= step) { act((g) => g.move(mv(1))); ptr.x += step; }
    while (ptr.x - e.clientX >= step) { act((g) => g.move(mv(-1))); ptr.x -= step; }
    while (e.clientY - ptr.y >= step * 1.1 && Math.abs(e.clientX - ptr.sx) < cell * 3) { act((g) => g.softDrop()); ptr.y += step * 1.1; }
    if (e.clientY < ptr.y) ptr.y = e.clientY;
  });
  const endPtr = (e) => {
    if (!ptr) return; const p = ptr; ptr = null; if (mode !== "play") return;
    const dt = performance.now() - p.t, dy = e.clientY - p.sy, dx = e.clientX - p.sx;
    if (p.held) return;
    if (!p.moved && dt < 300) act((g) => g.rotate(1));
    else if (dy > cell * 3 && dt < 260 && Math.abs(dx) < cell * 3) act((g) => g.hardDrop());
    else if (dy < -cell * 2.5 && dt < 300 && Math.abs(dx) < cell * 3) act((g) => g.holdPiece());
  };
  board.addEventListener("pointerup", endPtr); board.addEventListener("pointercancel", () => { ptr = null; });
  board.addEventListener("contextmenu", (e) => e.preventDefault());

  $("playDaily").onclick = () => startRun("daily"); $("playEndless").onclick = () => startRun("endless");
  $("again").onclick = () => { if (runMode === "versus" && vs) { if (vs.host) vsStartRound(); else { vsSend({ t: "req" }); toast("Asked " + vs.rival.name + " for a rematch"); } } else startRun(runMode); }; $("share").onclick = () => share(); $("shMore").onclick = shareMore; $("shCopy").onclick = shareCopy; $("shClose").onclick = () => show("shareSheet", false);
  $("holdBox").onclick = () => act((g) => g.holdPiece()); $("pauseBtn").onclick = () => pause(mode === "play");
  $("resume").onclick = () => pause(false); $("toMenu1").onclick = toMenu; $("toMenu2").onclick = toMenu;
  $("openLb").onclick = () => openLb("daily"); $("lbClose").onclick = () => show("lb", false);
  $("lbDaily").onclick = () => openLb("daily"); $("lbEndless").onclick = () => openLb("endless");
  $("nameForm").onsubmit = async (e) => { e.preventDefault(); $("nameErr").textContent = ""; try { await submitScore($("nameInput").value); } catch (er) { $("nameErr").textContent = er.message || "Could not save"; } };
  $("remindBtn").onclick = () => { const rm = store.d.remind || { on: false, h: 18, m: 0 }; rm.on = !rm.on; store.d.remind = rm; store.save(); refreshMenu(); scheduleReminder(); };
  $("remindTime").onchange = (e) => { const [h, m] = e.target.value.split(":").map(Number); const rm = store.d.remind || { on: true }; rm.h = h; rm.m = m; store.d.remind = rm; store.save(); scheduleReminder(); };
  $("soundBtn").onclick = () => { muted = !muted; store.d.muted = muted; store.save(); refreshMenu(); if (!muted) SFX.rotate(); };
  document.addEventListener("visibilitychange", () => { if (document.hidden) pause(true); });
  window.addEventListener("resize", resize);
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("sw.js").catch(() => {});

  window.__ember = { get game() { return game; }, get mode() { return mode; } }; // handy for tests
  applyTheme(store.d.theme); refreshMenu(); startInbox(); if (urlRoom) { $("vsName").value = store.d.name || ""; $("vsCode").value = urlRoom.toUpperCase().slice(0, 5); show("vsChoose", true); show("vsRoom", false); show("vs", true); } resize(); requestAnimationFrame(frame);
  if (LN && store.d.remind && store.d.remind.on) scheduleReminder();
})();
