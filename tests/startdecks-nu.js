// Nat 14: rigtige start-decks for den NUVÆRENDE version (lysvalg + rene første pakker + E.autoDeck) — samme opskrift som spillet.
// Brug: node tests/startdecks-nu.js  → tests/startdecks-nu.json (90 decks, 30 pr. lys) til beslutninger.js --decks=
const E = require("../engine.js"), fs = require("fs");
const STARTER = ["g1","g1","g2","g3","t1","t2","t3","r1","r2","r3","n1","n1"], KIN = { glod: "g2", taage: "t3", rod: "r3" };
const out = [];
for (let g = 0; g < 90; g++) {
  const L = ["glod", "taage", "rod"][g % 3], r = E.rng(g * 13 + 5), coll = {};
  const add = id => coll[id] = Math.min(E.deckLimit(id), (coll[id] || 0) + 1);
  STARTER.forEach(add); const p = E.openPack(r, L, true); p[0] = KIN[L]; p.forEach(add); E.openPack(r, L, true).forEach(add);
  out.push(E.autoDeck(coll, L));
}
fs.writeFileSync(__dirname + "/startdecks-nu.json", JSON.stringify(out)); console.log("skrev", out.length, "decks, fx", out[0].join(" "));
