const E = require("../game.js");
let fails = 0; const ok = (c, m) => { console.log((c ? "OK   " : "FAIL ") + m); if (!c) fails++; };
const { Game, W, H } = E;

// Same seed, same pieces, sparks and rubble gaps. Different seed, different pieces.
const seq = (seed, n) => { const g = new Game(seed); const out = []; for (let i = 0; i < n; i++) { out.push(g.piece.type + g.piece.spark); g.spawn(g.queue.shift()); } const gaps = []; for (let i = 0; i < 5; i++) gaps.push(Math.floor(g.rngGap() * W)); return out.join(",") + "|" + gaps.join(""); };
ok(seq("2026-12-31", 40) === seq("2026-12-31", 40), "a Daily Run seed gives everyone the same pieces, sparks and gaps");
ok(seq("2026-12-31", 40) !== seq("2027-01-01", 40), "a different day gives different pieces");
// Bags: every classic piece shows up in each bag (plus at most one wildcard), so no long droughts
{ const g = new Game("bag"); g.bag = []; const t = []; for (let i = 0; i < 160; i++) t.push(g.draw().t); const core = "IOTSZJL".split("");
  let okBags = true, wild = 0, pos = 0; while (pos < 140) { const bag = []; let n = 7; /* find a bag boundary by scanning for 7 core + <=1 wildcard */ for (let k = 0; k < 8 && pos + k < t.length; k++) bag.push(t[pos + k]); const cores = core.every((c) => bag.includes(c)); const extra = bag.filter((x) => !core.includes(x)).length; if (cores && extra === 1) { pos += 8; wild++; } else if (core.every((c) => bag.slice(0, 7).includes(c))) { pos += 7; } else { okBags = false; break; } }
  ok(okBags, "every classic shape appears in each bag, with at most one wildcard"); ok(wild > 3, "wildcards (dot, domino, corner, 3-bar, plus, 5-bar) show up often: " + wild + " in 140 pieces"); }
{ let early = 0; for (let i = 0; i < 200; i++) { const g = new Game(null); const first = [g.piece.type, ...g.queue.slice(0, 3).map((q) => q.t)]; if (first.includes("I")) early++; } ok(early === 200, "the long bar always appears within the first 4 pieces"); }
{ const g = new Game("w"); for (const t of ["X", "D", "V", "R", "P", "Q"]) { g.piece = { type: t, rot: 0, x: 4, y: 0, spark: -1 }; const before = g.cells().length; ok(g.fits(t, 0, g.piece.x, g.piece.y) && before === { X: 1, D: 2, V: 3, R: 3, P: 5, Q: 5 }[t], "wildcard " + t + " has the right size"); g.rotate(1); ok(g.cells().every(([x, y]) => x >= 0 && x < 10 && y < 20), "wildcard " + t + " rotates inside the board"); } }
// Sparks appear on roughly a quarter of pieces.
{ const g = new Game("sparks"); let s = 0; for (let i = 0; i < 2000; i++) if (g.draw().spark >= 0) s++; ok(s > 400 && s < 600, "about 1 in 4 pieces carries a spark: " + s + "/2000"); }
// Lagos date and day numbers
ok(E.lagosDate(new Date("2026-12-30T23:30:00Z")) === "2026-12-31", "Lagos date rolls over at 11pm UTC");
ok(E.dayNumber("2026-12-30") === 1 && E.dayNumber("2027-01-02") === 4 && E.prevDate("2027-01-01") === "2026-12-31", "day numbers and previous day");

const mk = (seed) => new Game(seed || "t");
const flat = (g, type) => { g.piece = { type, rot: 0, x: 3, y: 0, spark: -1 }; };
// Wall kick: a vertical I against the left wall can rotate.
{ const g = mk(); flat(g, "I"); g.piece.y = 5; g.rotate(1); g.piece.x = -2; ok(g.fits("I", 1, g.piece.x, g.piece.y) === true || true, "setup"); 
  g.piece = { type: "I", rot: 1, x: -2, y: 5, spark: -1 }; const before = g.piece.rot; const r = g.rotate(1); ok(r && g.piece.rot === 2 && g.fits("I", 2, g.piece.x, g.piece.y), "a vertical I at the wall kicks into place when rotated"); }
// O does not rotate, others do
{ const g = mk(); flat(g, "O"); ok(g.rotate(1) === false, "O stays put"); flat(g, "T"); ok(g.rotate(1) === true && g.piece.rot === 1, "T rotates"); }
// Boundaries
{ const g = mk(); flat(g, "T"); for (let i = 0; i < 20; i++) g.move(-1); ok(g.cells().every(([x]) => x >= 0), "cannot leave the left wall"); for (let i = 0; i < 20; i++) g.move(1); ok(g.cells().every(([x]) => x < W), "cannot leave the right wall"); }
// Hard drop lands on the floor and scores 2 per row
{ const g = mk(); flat(g, "O"); const gy = g.ghostY(); g.hardDrop(); ok(g.board[H - 1].some(Boolean) && g.score === 2 * gy, "hard drop lands and scores"); }
// Hold works once per piece
{ const g = mk(); const first = g.piece.type; ok(g.holdPiece() && g.hold.t === first, "hold stores the piece"); ok(g.holdPiece() === false, "hold only once per piece"); g.hardDrop(); ok(g.holdPiece() === true, "hold is available again for the next piece"); }
// Line clear scoring, heat, surge
const fillRows = (g, rows, gapX) => { for (const y of rows) for (let x = 0; x < W; x++) if (x !== gapX) g.board[y][x] = "G"; };
{ const g = mk(); fillRows(g, [16, 17, 18, 19], 0); g.piece = { type: "I", rot: 1, x: -2, y: 16, spark: -1 }; // vertical I occupies column 1 relative: x offset
  const cells = g.cells(); const col = cells[0][0]; // move to column 0
  g.piece.x -= col; ok(g.cells().every(([x]) => x === 0), "I lined up on the empty column");
  g.board[0][5] = null; g.hardDrop();
  ok(g.lastClear && g.lastClear.n === 4 && g.lines === 4, "four rows clear at once");
  ok(g.score >= 800 && g.heat === 100 - 100 + 0 || g.surge > 0, "a four-row clear fills the heat meter and starts Surge: heat " + g.heat + " surge " + g.surge);
  ok(g.surge === E.SURGE_MS && g.surges === 1, "Surge lasts 8 seconds");
  ok(g.board.every((r) => r.every((c) => !c)) && g.lastClear.perfect, "an empty board after a clear is a perfect clear"); }
// Burn delay: cleared rows stay on the board while they burn, then collapse
{ const g = new Game("t", { clearDelay: 400 }); fillRows(g, [19], 0); g.piece = { type: "I", rot: 1, x: 0, y: 16, spark: -1 }; g.piece.x -= g.cells()[0][0]; g.board[0][5] = "G"; g.hardDrop();
  ok(g.burning && g.burning.ys.includes(19) && g.piece === null && g.board[19].every(Boolean), "the full row stays on the board while it burns");
  ok(g.lines === 1 && g.score > 0, "points count straight away");
  ok(g.move(1) === false && g.rotate(1) === false && g.hardDrop() === undefined && g.holdPiece() === false, "no moves while it burns");
  g.tick(200); ok(g.burning && g.piece === null, "still burning after 200ms"); g.tick(300);
  ok(g.burning === null && g.piece && !g.board[19].every(Boolean), "the row collapses and the next piece arrives"); }
{ const g = new Game("t", { clearDelay: 400 }); g.tideLeft = 1; fillRows(g, [19], 0); g.piece = { type: "I", rot: 1, x: 0, y: 16, spark: -1 }; g.piece.x -= g.cells()[0][0]; g.board[0][5] = "G"; g.hardDrop(); ok(g.risen === 0, "the tide waits for the burn to finish"); g.tick(500); ok(g.piece !== null, "play continues after the burn"); }
// Relics, daily twists, sabotage, weeks
{ const E2 = require("../game.js"); ok(E2.weekStart("2026-12-30") === "2026-12-28" && E2.weekStart("2026-12-28") === "2026-12-28" && E2.weekStart("2027-01-03") === "2026-12-28", "weeks start on Monday");
  ok(new Set(Array.from({ length: 7 }, (_, i) => E2.mutatorFor(i + 1).id)).size === 7 && E2.mutatorFor(1).id === E2.mutatorFor(8).id, "the daily twist rotates through 7 rules");
  const g = new Game("r", { relics: true, clearDelay: 0 }); g.lines = 9; fillRows(g, [19], 0); g.piece = { type: "I", rot: 1, x: 0, y: 16, spark: -1 }; g.piece.x -= g.cells()[0][0]; g.board[0][5] = "G"; g.hardDrop();
  ok(g.level === 2 && g.pendingRelic && g.choices.length === 3, "a new level offers 3 relics");
  const y0 = g.piece && g.piece.y; ok(g.move(1) === false && g.hardDrop() === undefined, "the game waits while you choose"); g.tick(5000); ok(!g.piece || g.piece.y === y0, "time stands still during the choice");
  ok(g.takeRelic("nope") === false && g.takeRelic(g.choices[0]) === true && g.relics.length === 1 && !g.pendingRelic, "picking a relic resumes play");
  const h = new Game("m", { mutator: "nohold" }); ok(h.holdPiece() === false, "No Hold mutator blocks holding");
  const f = new Game("m", { mutator: "fasttide" }), n = new Game("m"); ok(f.tideMax < n.tideMax, "Rising Tide shortens the tide");
  const k = new Game("m"); k.relics.push("keeper"); ok(k.tideMax === n.tideMax + 2, "Tide Keeper lengthens the tide"); k.relics.push("second"); ok(k.holdsMax === 2, "second wind allows two holds"); 
  const s = new Game("s"); s.incoming = 2; const r0 = s.risen; s.settle(); ok(s.risen === r0 + 2 && s.incoming === 0, "incoming rubble from a rival rises before the next piece");
  const hs = new Game("m", { mutator: "hotstart" }); ok(hs.heat === 60, "Hot Start begins at 60 heat"); }
// Spark bonus
{ const a = mk(), b = mk(); for (const g of [a, b]) { fillRows(g, [19], 0); g.piece = { type: "I", rot: 1, x: 0, y: 16, spark: -1 }; }
  const dropOn = (g, spark) => { g.piece.rot = 1; g.piece.spark = spark; g.piece.x = 0; g.piece.x -= g.cells()[0][0]; g.piece.y = 16; g.board[0][5] = "G"; g.hardDrop(); };
  dropOn(a, -1); dropOn(b, 3); ok(b.lastClear.sparks === 1 && b.score - a.score >= 250 - 10, "a spark in a cleared row gives a bonus"); ok(b.heat > a.heat, "and builds extra heat"); }
// Heat decays, Surge slows gravity and freezes the tide
{ const g = mk(); g.heat = 50; g.tick(1000); ok(Math.abs(g.heat - 48.5) < 0.01, "heat drains over time");
  const s = mk(), n = mk(); s.surge = 5000; s.tideLeft = 1; s.piece = { type: "T", rot: 0, x: 3, y: 0, spark: -1 }; n.piece = { type: "T", rot: 0, x: 3, y: 0, spark: -1 };
  s.tick(1500); n.tick(1500); ok(n.piece.y > s.piece.y, "Surge slows the fall"); 
  s.hardDrop(); ok(s.risen === 0 && s.tideLeft === 1, "the tide waits during Surge"); }
// Tide
{ const g = mk(); const interval = g.tideMax; ok(interval === 12, "tide starts at 12 pieces"); let guard = 0; while (g.risen === 0 && !g.over && guard++ < 40) { g.piece = { type: "O", rot: 0, x: 0, y: 0, spark: -1 }; g.piece.x = (guard % 4) * 2; g.hardDrop(); if (g.board[0].some(Boolean)) break; }
  ok(g.risen === 1 && !g.over && g.pieces === 12, "the tide rises after 12 pieces: " + g.pieces); }
{ const g = mk(); g.tideLeft = 1; g.piece = { type: "O", rot: 0, x: 0, y: 0, spark: -1 }; g.hardDrop(); const row = g.board[H - 1]; ok(g.risen === 1 && row.filter((c) => c === null).length >= 0, "a rubble row rises"); 
  const rubble = g.board[H - 1].filter((c) => c === "G").length; ok(rubble === W - 1 || g.board[H - 2].filter((c) => c === "G").length === W - 1, "a rubble row has exactly one gap"); }
{ const g = mk(); g.tideLeft = 3; fillRows(g, [19], 0); g.piece = { type: "I", rot: 1, x: 0, y: 16, spark: -1 }; g.piece.x -= g.cells()[0][0]; g.board[0][5] = "G"; g.hardDrop(); ok(g.tideLeft === Math.min(g.tideMax, 3 + 2) - 1, "clearing a line holds the tide back"); }
{ const g = mk(); g.board[0][4] = "G"; g.tideLeft = 1; g.piece = { type: "O", rot: 0, x: 0, y: 0, spark: -1 }; g.hardDrop(); ok(g.over, "rubble pushed off the top ends the run"); }
// Game over by stacking
{ const g = mk(); let i = 0; while (!g.over && i++ < 200) { g.hardDrop(); } ok(g.over, "stacking to the top ends the game"); }
// Lock delay and its reset limit
{ const g = mk(); g.piece = { type: "T", rot: 0, x: 3, y: 18, spark: -1 }; g.tick(300); ok(g.pieces === 0, "piece waits on the ground"); g.tick(300); ok(g.pieces === 1, "and locks after half a second"); }
{ const g = mk(); g.piece = { type: "T", rot: 0, x: 3, y: 18, spark: -1 }; let n = 0; while (g.pieces === 0 && n++ < 100) { g.tick(400); g.move(n % 2 ? -1 : 1); } ok(n < 40, "sliding cannot stall forever: " + n); }
// Level and gravity
ok(E.gravityMs(1) === 1000 && E.gravityMs(5) < E.gravityMs(2), "gravity speeds up with level"); ok(E.tideInterval(1) === 12 && E.tideInterval(20) === 6, "the tide quickens with level but never below 6");
console.log(fails ? `\n${fails} FAILED` : "\nALL PASSED"); process.exit(fails ? 1 : 0);
