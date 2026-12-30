// Relics, twists, sabotage, weekly mode, friends and the share card in a phone-sized browser. Needs a static server on port 3600.
const { chromium } = require("playwright");
let fails = 0; const ok = (c, m) => { console.log((c ? "OK   " : "FAIL ") + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true, permissions: [] });
  await ctx.addInitScript(() => { window.__emberTransport = () => ({ send() {}, close() {} }); });
  const p = await ctx.newPage(); const errors = []; p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("http://localhost:3600/"); await p.waitForSelector("#menu:not(.hidden)");
  ok(/No Hold/.test(await p.textContent("#dailyInfo")), "menu shows today's twist: " + (await p.textContent("#dailyInfo")));
  ok(/Weekly/.test(await p.textContent("#playWeekly")), "weekly tournament button is on the menu");
  await p.screenshot({ path: "/tmp/f-menu.png" });
  // relic choice
  await p.click("#playWeekly"); await p.waitForFunction(() => window.__ember.mode === "play");
  ok(/Weekly · try 1/.test(await p.textContent("#modeTag")), "weekly run starts");
  await p.evaluate(() => { const g = window.__ember.game; g.lines = 9; for (let x = 1; x < 10; x++) g.board[19][x] = "G"; g.piece = { type: "I", rot: 1, x: 0, y: 14, spark: -1 }; g.piece.x -= g.cells()[0][0]; g.hardDrop(); });
  await p.waitForSelector("#relic:not(.hidden)", { timeout: 4000 }); ok((await p.locator("#relicList button").count()) === 3, "a level up offers 3 relics");
  await p.screenshot({ path: "/tmp/f-relic.png" });
  const name = await p.textContent("#relicList button:first-child span"); await p.click("#relicList button:first-child");
  await p.waitForFunction(() => window.__ember.mode === "play"); ok((await p.textContent("#relicBar")).includes(name), "picked relic shows on screen: " + name);
  // mirror: left is right
  await p.evaluate(() => { window.__ember.game.mut = "mirror"; }); const x0 = await p.evaluate(() => window.__ember.game.piece.x); await p.keyboard.press("ArrowLeft"); const x1 = await p.evaluate(() => window.__ember.game.piece.x); ok(x1 > x0, "Mirror twist swaps the controls");
  // share card
  await p.evaluate(() => { const g = window.__ember.game; for (let i = 0; i < 80 && !g.over; i++) { g.tick(1000); g.hardDrop(); } });
  await p.waitForSelector("#over:not(.hidden)", { timeout: 5000 }); await p.click("#share");
  const dataUrl = await p.evaluate(async () => { return await new Promise((res) => { const orig = HTMLCanvasElement.prototype.toBlob; HTMLCanvasElement.prototype.toBlob = function (cb, t) { orig.call(this, (bl) => { res(this.toDataURL("image/png")); cb(bl); }, t); }; document.getElementById("shImg").click(); }); });
  ok(dataUrl.startsWith("data:image/png") && dataUrl.length > 20000, "share as image draws a card"); require("fs").writeFileSync("/tmp/f-card.png", Buffer.from(dataUrl.split(",")[1], "base64"));
  await p.click("#shClose");
  // friends
  await p.click("#toMenu2"); await p.click("#openFriends"); const code = await p.textContent("#myCode"); ok(/^[A-Z0-9]{8}$/.test(code), "friends screen shows your code: " + code);
  await p.fill("#friendCode", "ABCDEFGH"); await p.fill("#friendName", "Ada"); await p.click("#friendAdd"); ok(/Ada/.test(await p.textContent("#friendList")), "a friend can be added by code");
  await p.click("#friendsBack"); ok(/1 saved/.test(await p.textContent("#friendsInfo")), "menu shows the friend count");
  ok(errors.length === 0, "no errors " + errors.join("|"));
  await b.close(); console.log(fails ? `\n${fails} FAILED` : "\nALL PASSED"); process.exit(fails ? 1 : 0);
})();
