// Beslutningsmåler (nat 7, forskningsnat): betyder spillerens valg noget i kamp?
// Tre spillere med samme deck mod samme vogter:
//   tilfældig — lægger tilfældige kort på tilfældige pladser, til lyset er brugt
//   grådig   — "læg det dyreste du har råd til" (vogterens egen AI)
//   tænker   — prøver ALLE lovlige træk denne tur, simulerer hele runden (min tur + vogterens svar)
//              og vælger den bedste stilling bagefter.
// Mål for beslutninger:
//   - kløften tænker − grådig (sejrsrate): hvor meget det betaler sig at tænke
//   - "enig %": hvor tit tænkerens træk er præcis det samme som det grådige (høj = valget er trivielt)
//   - "reelle valg": gennemsnitligt antal træk-sæt pr. tur, der ender i en mærkbart forskellig stilling
// WILD=1: første vilde møde (overfart til ø 2) i stedet for vogteren; TEST=1: testkampen (nat 27).
// Brug: node tests/beslutninger.js [N] [--regel=navn]   (regler: se RULES nederst — prøves KUN her, ikke i spillet)
const E = require("../engine.js"), D = require("../cards.js");
const STARTER = ["g1","g1","g2","g3","t1","t2","t3","r1","r2","r3","n1","n1"];
function deckAfter(packs, seed) {
  const r = E.rng(seed), coll = {}; STARTER.forEach(id => coll[id] = (coll[id]||0)+1);
  for (let i = 0; i < packs; i++) E.openPack(r).forEach(id => coll[id] = Math.min(E.deckLimit(id), (coll[id]||0)+1));
  const pool = []; Object.keys(coll).forEach(id => { for (let k = 0; k < coll[id]; k++) pool.push(id); });
  pool.sort((a,b) => { const A=D.BY[a],B=D.BY[b]; const R={c:0,u:1,r:2,m:3}; return (R[B.r]*3+B.a+B.h-B.c*1.6)-(R[A.r]*3+A.a+A.h-A.c*1.6); });
  return pool.slice(0, 15);
}
// --decks=fil.json: brug rigtige decks (fx hentet fra browseren med vaerktoejer/tmp/n7_startdeck.py) i stedet for deckAfter.
const DECKS = (a => a ? JSON.parse(require("fs").readFileSync(a.slice(8))) : null)(process.argv.find(a => a.startsWith("--decks=")));
function clone(b) { const r = b.r; b.r = null; const c = JSON.parse(JSON.stringify(b)); b.r = r; c.r = E.rng(7); c.log = []; return c; }
// Alle lovlige træk-sæt (rækkefølge-uafhængige): liste af [{hi-id, slot}] — kortene identificeres ved id.
function allMoveSets(b, cap) {
  const out = [], p = b.s[0];
  const BL = b.blood && !p.oc && p.hp > (b.blood || 2); // nat 24-forsøg: "blodpris" — ét kort pr. tur må koste 1 lys mere end du har
  (function rec(hand, lys, taken, cur, oc) {
    out.push(cur.slice()); if (out.length >= cap) return;
    const seen = new Set();
    hand.forEach((id, hi) => {
      if (id == null) return; const c = D.BY[id]; const over = c.c > lys; if ((over && !(BL && !oc && lys >= 0 && c.c === lys + 1)) || seen.has(id)) return; seen.add(id);
      // undgå dubletter af samme sæt: kun kort med indeks ≥ sidste valgte kortposition
      if (cur.length && hi < cur[cur.length - 1].hi) return;
      for (let s = 0; s < E.SLOTS; s++) {
        if (taken[s] || E.closed(b, s)) continue;
        taken[s] = true; cur.push({ id, slot: s, hi });
        rec(hand.map((x, k) => k === hi ? null : x), lys - c.c, taken, cur, oc || over);
        cur.pop(); taken[s] = false;
        if (out.length >= cap) return;
      }
    });
  })(p.hand.slice(), p.lys, p.board.map(u => !!u), [], false);
  return out;
}
function applySet(b, set) { set = set.filter(m => D.BY[m.id].kw.kindle).concat(set.filter(m => !D.BY[m.id].kw.kindle)); set.forEach(m => { const hi = b.s[0].hand.indexOf(m.id); if (hi >= 0) E.play(b, hi, m.slot); }); }
function boardVal(side) { return side.board.reduce((t, u) => t + (u ? u.a * 1.2 + u.h * 0.8 + (u.shield ? 1 : 0) : 0), 0); }
function evalState(b) {
  if (b.over === "win") return 1e6; if (b.over === "lose") return -1e6;
  const P = b.s[0], F = b.s[1];
  return (P.hp - F.hp) * 1.5 + boardVal(P) - boardVal(F) + P.hand.length * 0.6 - F.hand.length * 0.3;
}
function scoreSet(b, set) {
  const c = clone(b); applySet(c, set);
  if (!c.over) E.endTurn(c);
  if (!c.over) E.aiTurn(c); // vogterens tur (følger sin plan)
  return evalState(c);
}
const key = set => set.map(m => m.id + "@" + m.slot).sort().join(",");
const stats = { turns: 0, agree: 0, real: 0 };
function thinkerTurn(b, rec) {
  const sets = allMoveSets(b, 4000);
  let best = null, bestSc = -Infinity; const scores = [];
  sets.forEach(s => { const sc = scoreSet(b, s); scores.push(sc); if (sc > bestSc) { bestSc = sc; best = s; } });
  if (rec) {
    const greedy = E.chooseMoves(b, 0, b.s[0].lys);
    stats.turns++; if (key(greedy) === key(best)) stats.agree++;
    // "reelle valg": træk der ligger inden for 3 point af det bedste, men ikke er identiske i udfald
    const near = new Set(scores.filter(x => x >= bestSc - 3 && x > -1e5).map(x => x.toFixed(1)));
    stats.real += near.size;
    // PLACERING=1 (nat 36, forberedelse til forskningsnat 37 "placering, der betyder noget"): hvor meget betyder HVOR, i forhold til HVILKE kort?
    //   stedkløft = bedste stilling − gennemsnittet af de samme kort lagt på andre pladser
    //   kortkløft = bedste stilling − bedste stilling med et andet sæt kort
    //   "sted afgør" = andel ture, hvor de samme kort et forkert sted koster ≥3 point (målt mod medianen)
    if (process.env.PLACERING && best && best.length) {
      const cardKey = set => set.map(m => m.id).sort().join(","), bk = cardKey(best), same = [], other = {};
      sets.forEach((st, k) => { const sc = scores[k]; if (sc < -1e5) return; const ck = cardKey(st); if (ck === bk) same.push(sc); else other[ck] = Math.max(other[ck] == null ? -Infinity : other[ck], sc); });
      if (same.length > 1 && bestSc > -1e5 && bestSc < 1e5) {
        const avg = same.reduce((a, x) => a + x, 0) / same.length, med = same.slice().sort((a, b) => a - b)[Math.floor(same.length / 2)];
        const ob = Math.max.apply(null, Object.values(other).concat([-Infinity]));
        stats.pl = (stats.pl || 0) + 1; stats.plGap = (stats.plGap || 0) + (bestSc - avg); stats.plDec = (stats.plDec || 0) + (bestSc - med >= 3 ? 1 : 0);
        if (ob > -1e5) { stats.cdN = (stats.cdN || 0) + 1; stats.cdGap = (stats.cdGap || 0) + (bestSc - ob); }
      }
    }
  }
  const hp0 = b.s[0].hp; applySet(b, best); if (b.s[0].oc) { stats.blod = (stats.blod || 0) + 1; } stats.tt = (stats.tt || 0) + 1; if (!b.over) E.endTurn(b);
}
// --drift (nat 18): Drift er slået til; "drift-tænker" prøver også at flytte én ånd (1 lys) før sine kort.
const DRIFT = process.argv.includes("--drift");
// (Nat 19 prøvede "fyrets stråle": +1/+2 angreb i én bane, der fejer videre hver runde. Kløft tænker−grådig 14,0 → 11,8/12,0,
// reelle valg 1,71 → 1,63/1,52 — afvist. Se viden/beslutninger-i-kamp.md.)
function driftThinkerTurn(b) {
  const opts = [null];
  for (let f = 0; f < E.SLOTS; f++) for (const t of [f - 1, f + 1]) if (E.canDrift(b, f, t)) opts.push([f, t]);
  let best = null, bestSc = -Infinity;
  opts.forEach(o => {
    const c = clone(b); if (o) E.drift(c, o[0], o[1]);
    allMoveSets(c, o ? 800 : 4000).forEach(set => { const sc = scoreSet(c, set); if (sc > bestSc) { bestSc = sc; best = { o, set }; } });
  });
  if (best.o) { E.drift(b, best.o[0], best.o[1]); stats.drifts = (stats.drifts || 0) + 1; }
  stats.dturns = (stats.dturns || 0) + 1;
  applySet(b, best.set); if (!b.over) E.endTurn(b);
}
function greedyTurn(b) { E.aiTurn(b); }
function randomTurn(b) {
  const p = b.s[0];
  for (let g = 0; g < 8; g++) {
    const opts = []; p.hand.forEach((id, hi) => { for (let s = 0; s < E.SLOTS; s++) if (E.canPlay(b, hi, s)) opts.push([hi, s]); });
    if (!opts.length) break; const o = opts[Math.floor(b.r() * opts.length)]; E.play(b, o[0], o[1]); if (b.over) return;
  }
  E.endTurn(b);
}
// "venstre": sådan spiller testrobotten (spiltest.py) — sidste spilbare kort på hånden, på den første ledige plads.
function leftTurn(b) {
  const p = b.s[0];
  for (let g = 0; g < 8; g++) {
    let hi = -1; p.hand.forEach((id, k) => { if (D.BY[id].c <= p.lys) hi = k; });
    if (hi < 0) break; let s = -1; for (let k = 0; k < E.SLOTS; k++) if (E.canPlay(b, hi, k)) { s = k; break; }
    if (s < 0) break; E.play(b, hi, s); if (b.over) return;
  }
  E.endTurn(b);
}
// "venstre+sted" (nat 37): VÆLGER kort som venstre, men lægger dem på de bedste pladser (prøver alle, simulerer runden).
// Kløften venstre+sted − venstre = hvad placering alene er værd for en spiller, der vælger kort naivt.
function leftPlaceTurn(b) {
  const p = b.s[0], lys0 = p.lys, hand = p.hand.slice(), ids = []; let lys = lys0;
  for (let g = 0; g < 8; g++) { let hi = -1; hand.forEach((id, k) => { if (id != null && D.BY[id].c <= lys) hi = k; }); if (hi < 0) break; ids.push(hand[hi]); lys -= D.BY[hand[hi]].c; hand[hi] = null; }
  const free = []; for (let k = 0; k < E.SLOTS; k++) if (!p.board[k] && !E.closed(b, k)) free.push(k);
  let best = null, bestSc = -Infinity; const n = Math.min(ids.length, free.length);
  (function rec(i, used, cur) {
    if (i === n) { const sc = scoreSet(b, cur.slice()); if (sc > bestSc) { bestSc = sc; best = cur.slice(); } return; }
    free.forEach(s => { if (used.has(s)) return; used.add(s); cur.push({ id: ids[i], slot: s }); rec(i + 1, used, cur); cur.pop(); used.delete(s); });
  })(0, new Set(), []);
  if (best && process.env.HVOR) { // nat 37: hvad gør den gode placering? klassificér hvert kort-sted
    const F = b.s[1], plan = new Set((b.plan || []).map(m => m.slot)), H = global.HVOR = global.HVOR || {};
    best.forEach(m => { const k = m.slot, u = F.board[k];
      const t = u && u.lead ? "overfor fører" : u ? (D.BY[m.id].a >= u.h ? "overfor fjende (dræber)" : "overfor fjende (dræber ikke)") : plan.has(k) ? "foran planlagt" : E.laneIs(b, k, "beacon") ? "fyrstrøm, åben" : "åben bane";
      H[t] = (H[t] || 0) + 1; H.n = (H.n || 0) + 1; });
    const lf = []; let fi = 0; free.forEach(s => { if (fi < n) lf.push(s); fi++; }); // venstre ville lægge i de første ledige
    H.diff = (H.diff || 0) + (best.some((m, i) => m.slot !== free[i]) ? 1 : 0); H.ture = (H.ture || 0) + 1;
  }
  if (best) applySet(b, best); if (!b.over) E.endTurn(b);
}
// "læser" (nat 37): vælger kort som venstre, men lægger hvert kort der, hvor spillets EGEN forhåndsvisning (E.fate) ser bedst ud.
// læs-forsvar ser kun det, skærmen viser i dag (saves/kills/falls/wins); læs-begge ser også skaden på fjendens lygte (dealt).
function readerTurn(b, both) {
  const p = b.s[0];
  for (let g = 0; g < 8; g++) {
    let hi = -1; p.hand.forEach((id, k) => { if (D.BY[id].c <= p.lys) hi = k; }); if (hi < 0) break;
    const base = E.simulate(b); let bs = -1, bsc = -Infinity;
    for (let k = 0; k < E.SLOTS; k++) { const f = E.canPlay(b, hi, k) && E.fate(b, hi, k, base); if (!f) continue;
      const sc = (f.win ? 100 : 0) + (f.lose ? -100 : 0) + f.saves + 1.5 * f.kills.length - (f.falls ? 2 : 0) + f.rescues.length * 2 + (both ? f.dealt : 0);
      if (sc > bsc) { bsc = sc; bs = k; } }
    if (bs < 0) break; E.play(b, hi, bs); if (b.over) return;
  }
  E.endTurn(b);
}
// "rådet": følger kampens ene råd — dyreste kort først, men læg det foran vogterens ånder/falmede kort, hvis muligt.
function adviceTurn(b) {
  const p = b.s[0], want = new Set((b.plan || []).map(m => m.slot)); b.s[1].board.forEach((u, k) => { if (u) want.add(k); });
  for (let g = 0; g < 8; g++) {
    let hi = -1; p.hand.forEach((id, k) => { if (D.BY[id].c <= p.lys && (hi < 0 || D.BY[id].c > D.BY[p.hand[hi]].c)) hi = k; });
    if (hi < 0) break; let s = -1;
    for (let k = 0; k < E.SLOTS; k++) if (E.canPlay(b, hi, k) && want.has(k)) { s = k; break; }
    if (s < 0) for (let k = 0; k < E.SLOTS; k++) if (E.canPlay(b, hi, k)) { s = k; break; }
    if (s < 0) break; E.play(b, hi, s); if (b.over) return;
  }
  E.endTurn(b);
}
// "én-kort" (nat 34): sådan spiller vindue.py's forsigtige nybegynder — ÉT billigste kort pr. tur, foran en fjende hvis muligt.
function oneTurn(b) {
  const p = b.s[0]; let hi = -1; p.hand.forEach((id, k) => { if (D.BY[id].c <= p.lys && (hi < 0 || D.BY[id].c < D.BY[p.hand[hi]].c)) hi = k; });
  if (hi >= 0) { let s = -1; for (let k = 0; k < E.SLOTS; k++) if (E.canPlay(b, hi, k) && b.s[1].board[k]) { s = k; break; }
    if (s < 0) for (let k = 0; k < E.SLOTS; k++) if (E.canPlay(b, hi, k)) { s = k; break; }
    if (s >= 0) { E.play(b, hi, s); if (b.over) return; } }
  E.endTurn(b);
}
function run(kind, N, islands) {
  const res = [];
  islands.forEach(i => {
    let w = 0;
    for (let g = 0; g < N; g++) {
      const deck = DECKS ? DECKS[g % DECKS.length] : deckAfter(2 + i, g * 31 + i), b = E.newBattle(deck, process.env.WILD ? require("../voyage.js").wildEncounter(+(process.env.WILDTO || 1), E.rng(g * 7 + 3), 0, process.env.FIRST ? { first: 1 } : null) : i, g + 1000 * i + 1, process.env.TEST ? { test: 1 } : null); b.drift = DRIFT; E.startTurn(b);
      let n = 0;
      while (!b.over && n < 200) {
        if (b.who === 1) E.aiTurn(b);
        else if (kind === "tænker") thinkerTurn(b, true);
        else if (kind === "drift-tænker") driftThinkerTurn(b);
        else if (kind === "grådig") greedyTurn(b);
        else if (kind === "venstre") leftTurn(b);
        else if (kind === "venstre+sted") leftPlaceTurn(b);
        else if (kind === "læs-forsvar") readerTurn(b, false);
        else if (kind === "læs-begge") readerTurn(b, true);
        else if (kind === "rådet") adviceTurn(b);
        else if (kind === "én-kort") oneTurn(b);
        else randomTurn(b);
        n++;
      }
      if (b.over === "win") w++;
      if (process.env.KVAL) { const z = (global.SC = global.SC || {})[kind] = global.SC[kind] || { sc: 0, lt: 0, l: 0 }; if (b.scatter) z.sc++; if (b.over === "lose") { z.l++; z.lt += b.turn; } } // nat 33: sejre ved at fælde føreren, tabenes tur
      if (process.env.KVAL) { (global.KV = global.KV || {})[kind] = global.KV[kind] || { hp: 0, t: 0, n: 0, h10: 0, t5: 0 }; const q = global.KV[kind]; q.n++; if (b.over === "win") { q.hp += b.s[0].hp; q.t += b.turn; if (b.s[0].hp >= 12) q.h10++; if (b.turn <= 5) q.t5++; } }
    }
    res.push(Math.round(100 * w / N));
  });
  return res;
}
// Regler, der kun prøves af her (omskriver motoren i hukommelsen):
const arg = (process.argv.find(a => a.startsWith("--regel=")) || "").slice(8);
const RULES = require("./regler-forsoeg.js");
if (arg) { if (!RULES[arg]) { console.log("ukendt regel", arg, Object.keys(RULES)); process.exit(1); } RULES[arg](E, D); console.log("REGEL:", arg); }
const N = +process.argv[2] || 60, ISL = (process.argv.find(a => a.startsWith("--oer=")) || "--oer=0,1,2,3,4").slice(6).split(",").map(Number);
const t0 = Date.now();
const lft = run("venstre", N, ISL), adv = run("rådet", N, ISL), rnd = run("tilfældig", N, ISL), gr = run("grådig", N, ISL), th = run("tænker", N, ISL);
const one = run("én-kort", N, ISL);
const lps = run("venstre+sted", N, ISL);
const lf = process.env.LAES ? run("læs-forsvar", N, ISL) : null, lb = process.env.LAES ? run("læs-begge", N, ISL) : null;
const dth = DRIFT ? run("drift-tænker", N, ISL) : null;
if (dth) { console.log("drift-tænker" + dth.map(x => (x + "%").padStart(5)).join("").slice(3)); console.log(`drift brugt i ${(100 * stats.drifts / stats.dturns).toFixed(0)}% af ture`); }
console.log("ø        " + ISL.map(i => ("ø" + (i + 1)).padStart(5)).join(""));
console.log("venstre  " + lft.map(x => (x + "%").padStart(5)).join(""));
console.log("v+sted   " + lps.map(x => (x + "%").padStart(5)).join(""));
if (lf) { console.log("læs-fors " + lf.map(x => (x + "%").padStart(5)).join("")); console.log("læs-begge" + lb.map(x => (x + "%").padStart(5)).join("")); }
console.log("én-kort  " + one.map(x => (x + "%").padStart(5)).join(""));
console.log("tilfældig" + rnd.map(x => (x + "%").padStart(5)).join(""));
console.log("rådet    " + adv.map(x => (x + "%").padStart(5)).join(""));
console.log("grådig   " + gr.map(x => (x + "%").padStart(5)).join(""));
console.log("tænker   " + th.map(x => (x + "%").padStart(5)).join(""));
const avg = a => a.reduce((s, x) => s + x, 0) / a.length;
console.log(`kløft tænker−grådig: ${(avg(th) - avg(gr)).toFixed(1)} point · grådig−tilfældig: ${(avg(gr) - avg(rnd)).toFixed(1)} point`);
console.log(`enig med grådig: ${(100 * stats.agree / stats.turns).toFixed(0)}% af ${stats.turns} ture · reelle valg pr. tur: ${(stats.real / stats.turns).toFixed(2)}`);
if (stats.pl) console.log(`PLACERING: stedkløft ${(stats.plGap / stats.pl).toFixed(1)} point · kortkløft ${stats.cdN ? (stats.cdGap / stats.cdN).toFixed(1) : "–"} point · stedet afgør (≥3 point) i ${(100 * stats.plDec / stats.pl).toFixed(0)}% af ${stats.pl} ture`);
if (stats.blod) console.log(`tænkeren betaler blodpris i ${(100 * stats.blod / stats.tt).toFixed(0)}% af sine ture`);
console.log(`(${((Date.now() - t0) / 1000).toFixed(1)} s)`);
if (global.HVOR) { const H = global.HVOR; console.log("v+sted lægger:", Object.keys(H).filter(k => !["n","diff","ture"].includes(k)).map(k => k + " " + Math.round(100 * H[k] / H.n) + "%").join(" · "), "| afviger fra venstre i", Math.round(100 * H.diff / H.ture) + "% af ture"); }
if (global.SC) for (const k in global.SC) { const z = global.SC[k], q = global.KV[k]; console.log(k.padEnd(10), "fører-sejre", Math.round(100 * z.sc / q.n) + "%", "tab ved tur", z.l ? (z.lt / z.l).toFixed(1) : "-"); }
if (global.KV) for (const k in global.KV) { const q = global.KV[k]; console.log(k.padEnd(10), "lygte", (q.hp / q.n).toFixed(1), "ture", (q.t / q.n).toFixed(1), "lygte≥12", Math.round(100 * q.h10 / q.n) + "%", "sejr≤tur5", Math.round(100 * q.t5 / q.n) + "%"); }
