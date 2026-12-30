// Copies the game into mobile/www (no service worker: the app already has everything offline).
const fs = require("fs"), path = require("path");
const from = path.join(__dirname, "..", ".."), to = path.join(__dirname, "..", "www");
fs.rmSync(to, { recursive: true, force: true }); fs.mkdirSync(to, { recursive: true });
for (const f of ["index.html", "game.js", "main.js", "style.css", "icon.svg", "icon-512.png", "manifest.webmanifest"]) fs.copyFileSync(path.join(from, f), path.join(to, f));
console.log("Prepared mobile/www");
