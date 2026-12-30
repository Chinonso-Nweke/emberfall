// Browser test on a phone-sized screen. Needs: python3 -m http.server 3600 running in the project folder.
const { chromium } = require("playwright");
const base = "http://localhost:3600/";
let fails = 0; const ok = (c, m) => { console.log((c ? "OK   " : "FAIL ") + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const p = await ctx.newPage(); const errors = []; p.on("pageerror", (e) => errors.push(e.message)); p.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await p.goto(base); await p.waitForSelector("#menu:not(.hidden)");
  ok(/Daily Run #1/.test(await p.textContent("#dailyTitle")), "menu shows today's Daily Run number");
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= 360), "no sideways scrolling on a 360px phone");
  await p.screenshot({ path: "/tmp/ember-menu.png" });
  await p.click("#playDaily"); await p.waitForFunction(() => window.__ember.mode === "play");
  ok(/Daily #1 · try 1/.test(await p.textContent("#modeTag")), "daily run starts and counts the try");
  const box = await p.locator("#board").boundingBox();
  ok(box.width <= 360 && box.height > 400, "board fits the phone screen: " + Math.round(box.width) + "x" + Math.round(box.height));
  const x0 = await p.evaluate(() => window.__ember.game.piece.x);
  // drag right two cells
  const cell = (box.width) / 10.5, cx = box.x + box.width / 2, cy = box.y + box.height / 3;
  await p.mouse.move(cx, cy); await p.mouse.down(); await p.mouse.move(cx + cell * 2.2, cy, { steps: 8 }); await p.waitForTimeout(450); await p.mouse.up();
  const x1 = await p.evaluate(() => window.__ember.game.piece.x); ok(x1 > x0, "dragging right moves the piece: " + x0 + " to " + x1);
  // tap rotates
  const r0 = await p.evaluate(() => window.__ember.game.piece.rot);
  await p.mouse.move(cx, cy); await p.mouse.down(); await p.mouse.up(); const r1 = await p.evaluate(() => window.__ember.game.piece.rot); ok(r1 !== r0 || (await p.evaluate(() => window.__ember.game.piece.type)) === "O", "tapping rotates");
  // flick down = hard drop
  const n0 = await p.evaluate(() => window.__ember.game.pieces);
  await p.mouse.move(cx, cy); await p.mouse.down(); await p.mouse.move(cx, cy + cell * 6, { steps: 3 }); await p.mouse.up();
  await p.waitForTimeout(100); ok((await p.evaluate(() => window.__ember.game.pieces)) > n0, "flicking down drops the piece");
  // keyboard
  await p.keyboard.press("ArrowLeft"); await p.keyboard.press("Space"); ok((await p.evaluate(() => window.__ember.game.pieces)) >= n0 + 2, "keyboard moves and drops");
  await p.keyboard.press("c"); ok((await p.evaluate(() => !!window.__ember.game.hold)), "hold works");
  // score shows
  ok((await p.textContent("#score")) !== "0", "score updates on screen");
  // pause
  await p.keyboard.press("p"); ok(await p.isVisible("#paused"), "pause overlay shows"); await p.click("#resume"); ok(!(await p.isVisible("#paused")), "resume closes it");
  // trigger surge, tide visuals, then run over
  await p.evaluate(() => { const g = window.__ember.game; g.heat = 99; g.board[19] = Array(10).fill("G"); g.board[19][0] = null; g.board[18] = Array(10).fill("G"); g.board[18][0] = null; g.piece = { type: "I", rot: 1, x: 0, y: 16, spark: 2 }; g.piece.x -= g.cells()[0][0]; g.piece.y = 15; g.hardDrop(); });
  await p.waitForTimeout(200); ok(/SURGE/.test(await p.textContent("#heatLabel")), "surge shows in the heat bar");
  await p.screenshot({ path: "/tmp/ember-surge.png" });
  await p.evaluate(() => { const g = window.__ember.game; g.surge = 0; g.tick(1000); for (let i = 0; i < 60 && !g.over; i++) g.hardDrop(); });
  await p.waitForSelector("#over:not(.hidden)", { timeout: 4000 }); ok(true, "game over screen appears");
  ok(/\d/.test(await p.textContent("#finalScore")) && (await p.textContent("#finalStats")).includes("lines"), "game over shows score and stats");
  await p.screenshot({ path: "/tmp/ember-over.png" });
  ok(await p.isVisible("#share"), "daily run can be shared");
  await p.click("#share"); ok((await p.locator("#shareSheet a").count()) >= 5 && (await p.getAttribute("#shX", "href")).includes("twitter.com") && (await p.getAttribute("#shSnap", "href")).includes("snapchat.com"), "share sheet offers WhatsApp, X, Snapchat, Telegram, Facebook"); await p.click("#shClose");
  const saved = await p.evaluate(() => JSON.parse(localStorage.getItem("emberfall_v1"))); ok(saved.daily.best > 0 && saved.streak.count === 1, "best score and streak are saved");
  await p.click("#again"); await p.waitForFunction(() => window.__ember.mode === "play"); ok(/try 2/.test(await p.textContent("#modeTag")), "one tap restarts, try 2");
  // same pieces on every try of the daily run
  const seqA = await p.evaluate(() => { const g = window.__ember.game; return [g.piece.type, ...g.next.map((n) => n.t)].join(""); });
  await p.keyboard.press("Escape"); await p.click("#toMenu1"); await p.click("#playDaily"); await p.waitForFunction(() => window.__ember.mode === "play");
  const seqB = await p.evaluate(() => { const g = window.__ember.game; return [g.piece.type, ...g.next.map((n) => n.t)].join(""); }); ok(seqA === seqB, "every try today starts with the same pieces: " + seqA);
  await p.screenshot({ path: "/tmp/ember-play.png" });
  // endless mode
  await p.keyboard.press("Escape"); await p.click("#toMenu1"); await p.click("#playEndless"); await p.waitForFunction(() => window.__ember.mode === "play"); ok(/Endless/.test(await p.textContent("#modeTag")), "endless mode starts");
  // desktop layout
  await p.setViewportSize({ width: 1280, height: 800 }); await p.waitForTimeout(200); const db = await p.locator("#board").boundingBox(); ok(db.height <= 800 && db.width > 150, "board fits a desktop window");
  ok(errors.length === 0, "no errors " + errors.join("|"));
  await b.close(); console.log(fails ? `\n${fails} FAILED` : "\nALL PASSED"); process.exit(fails ? 1 : 0);
})();
