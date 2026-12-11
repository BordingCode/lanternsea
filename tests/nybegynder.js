// Nybegynder-måler (nat 17, forskningsnat): hvordan klarer en SJUSKET ny spiller den første kamp?
// Mine andre bots lægger altid alt, de har råd til. Dommeren (en ny spiller) tabte ø 1 tre nætter i træk,
// mens "tilfældig" vandt 83 %. Denne måler giver tre nybegyndere:
//   tilfældig — alt den har råd til, tilfældige pladser (som i beslutninger.js)
//   én-kort   — ét tilfældigt kort pr. tur, tilfældig plads (lægger ikke alt)
//   dyr-først — ét kort pr. tur, altid det dyreste den har råd til, tilfældig plads
//   (dyr+NotYet: fra 0.26.0 kan "Not yet!" trykkes forbi — botten svarer nu til en spiller, der følger rådet)
// Brug: node tests/nybegynder.js [N] [--forste]  (--forste: med E.firstFight-reglerne, som spillet bruger før første sejr)
const E = require("../engine.js"), D = require("../cards.js");
const N = +process.argv[2] || 3000, FIRST = process.argv.includes("--forste");
const DOMMER = ["g7","g6","g9","g5","n1","n1","g2","g2","g3","g3","g1","g1","g8","g8","r2"]; // dommerens deck 3/12 (telemetri)
let DECKS = [DOMMER].concat(JSON.parse(require("fs").readFileSync(__dirname + "/startdecks-nu.json")));
// 0.38.0 (nat 25): --en-pakke = decket en ny spiller har i første kamp nu: startkort + ÉN pakke i sit lys → autoDeck.
if (process.argv.includes("--en-pakke")) { const ST = ["g1","g1","g2","g3","t1","t2","t3","r1","r2","r3","n1","n1"], KIN = { glod: "g2", taage: "t3", rod: "r3" }; DECKS = [];
  for (let g = 0; g < 60; g++) { const L = ["glod","taage","rod"][g % 3], r = E.rng(g * 17 + 3), coll = {}, add = id => coll[id] = Math.min(E.deckLimit(id), (coll[id] || 0) + 1);
    ST.forEach(add); const p = E.openPack(r, L, true, { coll }); p[0] = KIN[L]; p.forEach(add); DECKS.push(E.autoDeck(coll, L)); } }
function opts(b, p) { const o = []; p.hand.forEach((id, hi) => { for (let s = 0; s < E.SLOTS; s++) if (E.canPlay(b, hi, s)) o.push([hi, s]); }); return o; }
const BOTS = {
  "tilfældig": b => { const p = b.s[0]; for (let g = 0; g < 8; g++) { const o = opts(b, p); if (!o.length) break; const x = o[Math.floor(b.r() * o.length)]; E.play(b, x[0], x[1]); if (b.over) return; } },
  "én-kort": b => { const p = b.s[0], o = opts(b, p); if (o.length) { const x = o[Math.floor(b.r() * o.length)]; E.play(b, x[0], x[1]); } },
  // "Not yet!" (0.25.0): i første kamp kan turen ikke sluttes, mens et kort kan lægges — dyr-først må fortsætte.
  "dyr+NotYet": b => { for (let g = 0; g < 8 && !b.over; g++) { const n = b.s[0].hand.length; BOTS["dyr-først"](b); if (b.s[0].hand.length === n) break; } },
  // 0.32.0 (nat 22): "læser" = én-kort, men vælger pladsen ud fra skæbnemærkerne (E.fate): sejr > fælder/redder uden at falde > overlever > resten.
  "én-kort+læs": b => { const p = b.s[0], o = opts(b, p); if (!o.length) return; const hi = o[Math.floor(b.r() * o.length)][0];
    const sc = x => { const f = E.fate(b, x[0], x[1]); if (!f) return 0; return f.win ? 100 : (f.falls ? 0 : 10) + (f.kills.length ? 5 : 0) + f.saves + f.dealt * 0.5; };
    let best = null, bs = -Infinity; o.filter(x => x[0] === hi).forEach(x => { const v = sc(x); if (v > bs) { bs = v; best = x; } }); E.play(b, best[0], best[1]); },
  "dyr-først": b => { const p = b.s[0], o = opts(b, p); if (!o.length) return; let m = 0; o.forEach(x => { if (D.BY[p.hand[x[0]]].c > m) m = D.BY[p.hand[x[0]]].c; }); const c = o.filter(x => D.BY[p.hand[x[0]]].c === m); const x = c[Math.floor(b.r() * c.length)]; E.play(b, x[0], x[1]); },
};
function run(deck, bot, seed) {
  const b = E.newBattle(deck, 0, seed, FIRST ? E.firstFight() : undefined);
  for (let t = 0; t < 60 && !b.over; t++) { if (b.who === 0) { BOTS[bot](b); if (!b.over) E.endTurn(b); } else E.aiTurn(b); }
  return b.over === "win";
}
console.log("Ø 1 (" + D.ISLANDS[0].foe + ")" + (FIRST ? " — med første-kamp-reglerne" : "") + ", " + N + " kampe pr. felt");
Object.keys(BOTS).forEach(bot => {
  let w = 0, wd = 0; for (let i = 0; i < N; i++) { if (run(DECKS[i % DECKS.length], bot, 1000 + i)) w++; if (run(DOMMER, bot, 5000 + i)) wd++; }
  console.log(bot.padEnd(10), "alle decks " + (100 * w / N).toFixed(0).padStart(3) + " %", " dommerens deck " + (100 * wd / N).toFixed(0).padStart(3) + " %");
});
