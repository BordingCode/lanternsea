// Nat 12: realistiske decks efter "vælg dit lys" (0.17.1) til tests/beslutninger.js --decks=tests/lysdecks-<extra>.json
// Samme opskrift som tests/forstelys.js. Brug: node tests/lysdecks.js <ekstra-pakker>
const fs = require("fs"), src = fs.readFileSync(__dirname + "/forstelys.js", "utf8");
const E = require("../engine.js"), D = require("../cards.js");
eval(src.slice(src.indexOf("const STARTER"), src.indexOf("const N =")));
const extra = +process.argv[2] || 0, out = [];
for (let g = 0; g < 90; g++) out.push(deckFor(["glod", "taage", "rod"][g % 3], g * 7 + 1, extra));
fs.writeFileSync(__dirname + "/lysdecks-" + extra + ".json", JSON.stringify(out)); console.log("skrev", out.length, "decks");
