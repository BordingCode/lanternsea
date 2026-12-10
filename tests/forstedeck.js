// Nat 21: dit første deck — K=5 (standard) kort vælges selv. Udskriver parrene i klartekst og gemmer decks pr. strategi
// (A = altid eget lys, B = altid det andet, R = tilfældig) i /tmp/draftK_*.json → mål med: node tests/beslutninger.js 200 --decks=/tmp/draftK_A.json --oer=0,1
const E = require("../engine.js"), D = require("../cards.js"), fs = require("fs");
const STARTER = ["g1","g1","g2","g3","t1","t2","t3","r1","r2","r3","n1","n1"], KIN = { glod: "g2", taage: "t3", rod: "r3" };
const TRIO = !!process.env.TRIO, pair = (d, c, sk) => TRIO ? E.draftTrio(d, c, sk) : E.draftPair(d, c, sk);
const pol = { A: [], B: [], C: [], R: [], auto: [] }; let show = 0;
for (let g = 0; g < 90; g++) {
  const L = ["glod", "taage", "rod"][g % 3], r = E.rng(g * 13 + 5), coll = {};
  const add = id => coll[id] = Math.min(E.deckLimit(id), (coll[id] || 0) + 1);
  STARTER.forEach(add); const p = E.openPack(r, L, true, {coll}); p[0] = KIN[L]; p.forEach(add); E.openPack(r, L, true, {coll}).forEach(add);
  pol.auto.push(E.autoDeck(coll, L));
  for (const k of ["A", "B", "C", "R"]) {
    const deck = E.draftCore(coll, L, +process.env.K||5), rr = E.rng(g + 99); const log = [], passed = [];
    for (let i = 0; i < (+process.env.K||5); i++) { let pr = TRIO ? E.draftNext(deck, coll, passed) : E.draftPair(deck, coll, passed); if (pr.length < 2) pr = pair(deck, coll); if (!pr.length) break; const pick = k === "A" ? pr[0] : k === "B" ? (pr[1] || pr[0]) : k === "C" ? (pr[2] || pr[1] || pr[0]) : pr[Math.floor(rr() * pr.length)]; log.push(pr.map((id, j) => D.BY[id].n + (j === 2 && D.duosOf(id).some(d => deck.includes(D.partner(d, id))) ? "✦" : "")).join(" | ")); deck.push(pick); pr.forEach(x => x !== pick && passed.push(x)); }
    while (deck.length < 15) { const pr = E.draftPair(deck, coll); if (!pr.length) break; deck.push(pr[0]); }
    pol[k].push(deck);
    if (k === "R" && show++ < 6) console.log(L, "|", log.join("  //  "));
  }
}
for (const k in pol) { fs.writeFileSync("/tmp/draftK_" + k + ".json", JSON.stringify(pol[k])); console.log(k, pol[k].map(d => d.length).join("").slice(0, 30)); }
