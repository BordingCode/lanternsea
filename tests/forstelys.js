// 0.17.0: "Vælg dit lys" — kan alle tre første valg vinde de første øer? Start + 1 temapakke (med Kin-ånd nr. 2) + 1 tilfældig,
// deck bygget som autoDeck(prefer) i app.js. Kør: node tests/forstelys.js [N]
const E = require("../engine.js"), D = require("../cards.js");
const STARTER = ["g1","g1","g2","g3","t1","t2","t3","r1","r2","r3","n1","n1"], KIN = { glod: "g2", taage: "t3", rod: "r3" }, R = {c:0,u:1,r:2,m:3};
function deckFor(L, seed, extra) {
  const r = E.rng(seed), coll = {}; const add = id => coll[id] = Math.min(E.deckLimit(id), (coll[id]||0)+1);
  STARTER.forEach(add);
  if (L) { const p = E.openPack(r, L); p[0] = KIN[L]; p.forEach(add); } else E.openPack(r, "glod").map((id,i)=>i?id:"g2").forEach(add);
  for (let i = 0; i < 1 + extra; i++) E.openPack(r).forEach(add);
  const pool = []; Object.keys(coll).forEach(id => { for (let k = 0; k < coll[id]; k++) pool.push(id); });
  const pf = C => L && D.hasLight(C, L) ? 3 : 0;
  pool.sort((a,b) => { const A=D.BY[a],B=D.BY[b]; return (R[B.r]*3+B.a+B.h-B.c*1.6+pf(B))-(R[A.r]*3+A.a+A.h-A.c*1.6+pf(A)); });
  return pool.slice(0, 15);
}
const N = +process.argv[2] || 600;
for (const L of [null, "glod", "taage", "rod"]) {
  const row = [];
  for (let i = 0; i < 4; i++) {
    let w = 0;
    for (let g = 0; g < N; g++) { const deck = deckFor(L, g * 7 + 1, i), b = E.newBattle(deck, i, g + 1000 * i); E.startTurn(b); let n = 0; while (!b.over && n < 300) { E.aiTurn(b); n++; } if (b.over === "win") w++; }
    row.push((100 * w / N).toFixed(0) + "%");
  }
  const d = deckFor(L, 1, 0), cnt = {}; d.forEach(id => cnt[D.BY[id].el] = (cnt[D.BY[id].el]||0)+1);
  console.log((L || "før (Blaze-pakke, intet valg)").padEnd(30), "ø1–4:", row.join(" "), " eksempel-deck lys:", JSON.stringify(cnt));
}
