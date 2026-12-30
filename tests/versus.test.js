// Two phones racing, with an in-memory channel standing in for the network. Needs a static server on port 3600.
const { chromium } = require("playwright");
let fails = 0; const ok = (c, m) => { console.log((c ? "OK   " : "FAIL ") + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch(); const rooms = {}; const pages = [];
  async function phone(name) {
    const ctx = await b.newContext({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });
    await ctx.addInitScript(() => { window.__hs = window.__hs || {}; window.__deliver = (room, m) => { const h = window.__hs[room]; if (h) h(m); }; window.__emberTransport = (room, onmsg, onstate) => { window.__hs[room] = onmsg; setTimeout(() => onstate("open"), 10); return { send: (m) => window.__bus(room, m), close() { delete window.__hs[room]; } }; }; });
    const p = await ctx.newPage(); p.errors = []; p.on("pageerror", (e) => p.errors.push(e.message)); p.id = pages.length; pages.push(p);
    await p.exposeFunction("__bus", async (room, m) => { for (const o of pages) if (o !== p) o.evaluate(([rr, mm]) => window.__deliver && window.__deliver(rr, mm), [room, m]).catch(() => {}); });
    await p.goto("http://localhost:3600/"); await p.waitForSelector("#menu:not(.hidden)"); return p;
  }
  const A = await phone("A"), B = await phone("B");
  await A.click("#openVs"); await A.fill("#vsName", "Ada"); await A.click("#vsCreate");
  const code = await A.textContent("#vsCodeShow"); ok(/^[A-Z2-9]{5}$/.test(code), "host gets a room code: " + code);
  ok(await A.isDisabled("#vsStart"), "Start is locked until a friend joins");
  await B.click("#openVs"); await B.fill("#vsName", "Bola"); await B.fill("#vsCode", code); await B.click("#vsJoin");
  await A.waitForFunction(() => !document.getElementById("vsStart").disabled, null, { timeout: 5000 }); ok(/Bola is here/.test(await A.textContent("#vsStatus")), "host sees Bola join");
  ok(/Ada is here/.test(await B.textContent("#vsStatus")), "friend sees the host");
  await A.click("#vsStart");
  await A.waitForFunction(() => window.__ember.mode === "play", null, { timeout: 8000 }); await B.waitForFunction(() => window.__ember.mode === "play", null, { timeout: 8000 });
  const seq = (p) => p.evaluate(() => { const g = window.__ember.game; return [g.piece.type, ...g.next.map((n) => n.t)].join(""); });
  const sa = await seq(A), sb = await seq(B); ok(sa === sb, "both players get the same pieces: " + sa);
  ok(/Bola/.test(await A.textContent("#rival")) && /Ada/.test(await B.textContent("#rival")), "each screen shows the rival's name and score");
  ok(!(await A.isVisible("#pauseBtn")), "no pause button in a race");
  // A scores, B should see it
  await A.evaluate(() => { const g = window.__ember.game; g.score = 1500; });
  await B.waitForFunction(() => /1,500/.test(document.getElementById("rival").textContent), null, { timeout: 5000 }); ok(true, "B sees A's score update live");
  ok(/▼/.test(await B.textContent("#rival")) && /▲/.test(await A.textContent("#rival")), "behind/ahead markers show");
  await A.screenshot({ path: "/tmp/vs-play.png" });
  // finish: A dies first, B still plays
  await A.evaluate(() => { const g = window.__ember.game; for (let i = 0; i < 80 && !g.over; i++) { g.tick(1000); g.hardDrop(); } });
  await A.waitForSelector("#over:not(.hidden)", { timeout: 4000 }); ok(/Waiting for Bola/.test(await A.textContent("#finalMsg")), "first to finish waits for the rival");
  await B.evaluate(() => { const g = window.__ember.game; g.score = 900; for (let i = 0; i < 80 && !g.over; i++) { g.tick(1000); g.hardDrop(); } });
  await B.waitForSelector("#over:not(.hidden)", { timeout: 4000 });
  await A.waitForFunction(() => /wins|draw/i.test(document.getElementById("finalMsg").textContent), null, { timeout: 4000 }).catch(async () => console.log("A:", await A.textContent("#finalMsg"), "| B:", await B.textContent("#finalMsg")));
  ok(/You win/.test(await A.textContent("#finalMsg")) && /Ada wins/.test(await B.textContent("#finalMsg")), "result: A wins on both screens: " + (await B.textContent("#finalMsg")));
  await A.screenshot({ path: "/tmp/vs-over.png" });
  // rematch: guest asks, host auto-starts with fresh pieces
  await B.click("#again"); await A.waitForFunction(() => window.__ember.mode === "count" || window.__ember.mode === "play", null, { timeout: 5000 });
  await A.waitForFunction(() => window.__ember.mode === "play", null, { timeout: 8000 }); await B.waitForFunction(() => window.__ember.mode === "play", null, { timeout: 8000 });
  const sa2 = await seq(A), sb2 = await seq(B); ok(sa2 === sb2, "rematch starts for both with the same pieces: " + sa2);
  ok((await A.evaluate(() => window.__ember.game.score)) === 0, "rematch starts from zero");
  ok(A.errors.length + B.errors.length === 0, "no errors " + A.errors.concat(B.errors).join("|"));
  await b.close(); console.log(fails ? `\n${fails} FAILED` : "\nALL PASSED"); process.exit(fails ? 1 : 0);
})();
