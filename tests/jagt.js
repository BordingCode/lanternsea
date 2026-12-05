// Stjernejagt (nat 19): hvor tit når en spiller, der IKKE jagter, kampens jagt-billede alligevel? (højt = intet valg)
// og hvor tit når en simpel "jæger" det (lægger brikkerne efter billedet)? Ø 1–3, decks som i beslutninger.js.
const E = require("../engine.js"), D = require("../cards.js"), ST = require("../stars.js");
const STARTER = ["g1","g1","g2","g3","t1","t2","t3","r1","r2","r3","n1","n1"];
const KIN = { glod: "g2", taage: "t3", rod: "r3" }, LYS = ["glod", "taage", "rod"];
// Som en ny spiller: start-ånder + to rene pakker i det valgte lys (den første med Kin-ånd nr. 2) + `extra` tilfældige, autoDeck(lyset).
function deckAfter(extra, seed) {
  const r = E.rng(seed), coll = {}, L = LYS[seed % 3]; const add = id => coll[id] = Math.min(E.deckLimit(id), (coll[id]||0)+1);
  STARTER.forEach(add);
  E.openPack(r, L, true, { first: KIN[L], coll }).forEach(add); E.openPack(r, L, true, { coll }).forEach(add);
  for (let i = 0; i < extra; i++) E.openPack(r, null, false, { coll }).forEach(add);
  return E.autoDeck(coll, L);
}
function play(kind, N, isl) {
  let reached = 0, hunts = 0, wins = 0; const by = {};
  for (let g = 0; g < N; g++) {
    const deck = deckAfter(1 + isl, g * 17 + isl), hunt = ST.pickHunt(deck, {}, false); if (!hunt) continue; hunts++;
    const b = E.newBattle(deck, isl, g + 1); E.startTurn(b); let got = false, n = 0, foeEvs = [];
    while (!b.over && n++ < 100) {
      if (b.who === 1) { const k = b.log.length; E.aiTurn(b); foeEvs = b.log.slice(k); continue; }
      const k = b.log.length;
      if (kind === "jæger") hunterTurn(b, hunt); else E.aiTurn(b);
      if (ST.check(b, b.log.slice(k), foeEvs).includes(hunt) || ST.boardFeats(b).includes(hunt)) got = true;
    }
    if (got) { reached++; by[hunt] = (by[hunt] || 0) + 1; } if (b.over === "win") wins++;
    by["n_" + hunt] = (by["n_" + hunt] || 0) + 1;
  }
  return { reached: Math.round(100 * reached / hunts), wins: Math.round(100 * wins / hunts), by };
}
// Jæger: grådig, men brikker til billedet lægges efter formationen (Rally ude, andre i midten; Kin/samme lys samlet).
function hunterTurn(b, hunt) {
  const p = b.s[0];
  const moves = E.chooseMoves(b, 0, p.lys);
  const free = [0, 1, 2, 3].filter(s => !p.board[s] && !E.closed(b, s));
  moves.forEach(m => {
    const c = D.BY[m.id]; let want = m.slot;
    if (hunt === "wildfire" || hunt === "mistwall") return; // håndteres nedenfor
    if (hunt === "warband") want = c.kw.rally ? [0, 2, 3, 1].find(s => free.includes(s)) : [1, 2].find(s => free.includes(s));
    if (want == null || !free.includes(want)) want = free[0];
    const hi = p.hand.indexOf(m.id); if (hi >= 0 && want != null && E.play(b, hi, want)) free.splice(free.indexOf(want), 1);
  });
  // Wildfire/Mist Wall: fyld brættet med brikker — billigste brikke først, så der kommer flest muligt ud (lys før styrke).
  if (hunt === "wildfire" || hunt === "mistwall") {
    const cnt = {}; p.hand.concat(p.board.filter(Boolean).map(u => u.id)).forEach(id => cnt[D.BY[id].el] = (cnt[D.BY[id].el] || 0) + 1);
    const main = Object.keys(cnt).sort((a, z) => cnt[z] - cnt[a])[0];
    const isPiece = id => hunt === "mistwall" ? !!D.BY[id].kw.taage : D.BY[id].el === main;
    for (let g = 0; g < 6; g++) {
      const order = p.hand.map((id, hi) => ({ id, hi })).filter(o => D.BY[o.id].c <= p.lys).sort((x, y) => (isPiece(y.id) - isPiece(x.id)) || (D.BY[x.id].c - D.BY[y.id].c));
      const fr = [0, 1, 2, 3].filter(s => !p.board[s] && !E.closed(b, s)); if (!order.length || !fr.length) break;
      // læg brikken, hvor den overlever: overfor en tom plads eller en svag fjende
      const s = fr.slice().sort((x, y) => (b.s[1].board[x] ? E.attackOf(b.s[1], x) : 0) - (b.s[1].board[y] ? E.attackOf(b.s[1], y) : 0))[0];
      if (!E.play(b, order[0].hi, s) || b.over) break;
    }
  }
  if (!b.over) E.endTurn(b);
}
const N = +process.argv[2] || 300;
for (const isl of [0, 1, 2]) for (const k of ["grådig", "jæger"]) { const r = play(k, N, isl); console.log("ø" + (isl + 1), k.padEnd(7), "når billedet:", r.reached + "%", "· sejr:", r.wins + "%", JSON.stringify(r.by)); }
// Alle billeder: hvor tit sker hvert af sig selv (grådig), med rigtige decks, ø 1–2?
if (process.argv.includes("--alle")) {
  const cnt = {}, inReach = {}; let n = 0;
  for (const isl of [0, 1]) for (let g = 0; g < N; g++) {
    const deck = deckAfter(1 + isl, g * 17 + isl), r = ST.reach(deck); r.forEach(id => inReach[id] = (inReach[id] || 0) + 1);
    const b = E.newBattle(deck, isl, g + 1); E.startTurn(b); const seen = new Set(); let foeEvs = [], k2 = 0; n++;
    while (!b.over && k2++ < 100) {
      if (b.who === 1) { const k = b.log.length; E.aiTurn(b); foeEvs = b.log.slice(k); continue; }
      const k = b.log.length; E.aiTurn(b); ST.check(b, b.log.slice(k), foeEvs).concat(ST.boardFeats(b)).forEach(id => seen.add(id));
    }
    seen.forEach(id => cnt[id] = (cnt[id] || 0) + 1);
  }
  Object.keys(inReach).forEach(id => console.log(id.padEnd(10), "i rækkevidde", Math.round(100 * inReach[id] / n) + "%", "· nået", Math.round(100 * (cnt[id] || 0) / n) + "%", "· nået når i rækkevidde", Math.round(100 * (cnt[id] || 0) / inReach[id]) + "%"));
}
