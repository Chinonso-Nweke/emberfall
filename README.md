# Emberfall

A fast falling-blocks game with its own rules. Plain HTML, CSS and JavaScript, no build step, no sign-up.

- **Tide:** a row of rubble rises every 12 pieces (faster at higher levels, never faster than 6). Clearing lines holds it back.
- **Heat and Surge:** every cleared line builds Heat. Full Heat starts Surge for 8 seconds: time slows, points double, the tide is frozen.
- **Sparks:** about 1 in 4 pieces has a glowing block. Clear a line with one for a bonus and extra Heat.
- **Daily Run:** everyone gets the same pieces, sparks and rubble gaps each day (Lagos time). Unlimited tries, best score kept, day streak, one-tap share.
- **Endless:** same rules, random pieces.

Controls: drag to move, tap to rotate, flick down to drop, flick up to hold. Keyboard: arrows, Z/X, Space, C, P.

Files: `game.js` (rules, works in Node), `main.js` (screen, sound, input), `tests/`.
Tests: `node tests/logic.test.js`; for the browser test run `python3 -m http.server 3600` and then `NODE_PATH=$(npm root -g) node tests/ui.test.js`.
