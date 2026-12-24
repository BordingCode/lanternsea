const E = require("../engine.js"), D = require("../cards.js"), fs = require("fs"), path = require("path");
for (const f of ["app.js","engine.js","cards.js","sw.js","art.js","voyage.js","music.js"]) { try { require("child_process").execFileSync(process.execPath, ["--check", require("path").join(__dirname, "..", f)]); } catch (e) { console.log("FEJL: syntaks i " + f + "\n" + e.stderr); process.exit(1); } }
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log("FEJL:", m); } };
// 0.20.3: en kommentar indsat MIDT i en linje slugte koden efter den (0.20.2 "sad fast"-rådet talte aldrig). Find kode efter //.
for (const f of ["app.js","engine.js","cards.js","art.js","voyage.js","stars.js","music.js"]) fs.readFileSync(path.join(__dirname, "..", f), "utf8").split("\n").forEach((l, i) => {
  const m = l.match(/(?<![:"'\/\\])\/\/(.*)$/); if (m && /function\s*\(|\}\);|\)\s*\{\s*(if|return|var)\b/.test(m[1])) ok(false, "kode efter // i " + f + ":" + (i + 1) + ": " + l.trim().slice(0, 90));
});
// regler
let b = E.newBattle(["g1","g1","g1","g1","g1","g1","g1","g1","g1","g1","g1","g1"], 0, 42);
E.startTurn(b); ok(b.s[0].lys === 1, "lys tur 1");
ok(E.play(b, 0, 0), "kan lægge gnistfnug"); ok(b.s[1].hp === 9, "gnist rammer lygten (10-1)");
ok(!E.play(b, 0, 1), "ikke nok lys");
E.endTurn(b); ok(b.s[1].hp === 8, "angreb rammer lygte");
// tåge
b = E.newBattle(Array(12).fill("t1"), 0, 1); E.startTurn(b); b.s[1].board[0] = {id:"t1",a:1,h:1,mh:1,shield:true,el:"taage"};
b.s[0].board[0] = {id:"g3",a:3,h:1,mh:1,shield:false,el:"glod"}; b.s[0].hand=[]; E.endTurn(b);
ok(b.s[1].board[0] && !b.s[1].board[0].shield, "tåge tog første slag");
// rally
{ const side = { board: [{id:"g3",a:3,h:1,mh:1,el:"glod"}, {id:"r8",a:1,h:3,mh:3,el:"rod"}, null, {id:"g3",a:3,h:1,mh:1,el:"glod"}] };
  ok(E.attackOf(side, 0) === 4, "rally giver naboen +1"); ok(E.attackOf(side, 3) === 3, "rally rammer ikke ikke-naboer"); ok(E.attackOf(side, 1) === 1, "rally giver ikke sig selv"); }
// ambush
b = E.newBattle(Array(12).fill("g1"), 0, 5); E.startTurn(b); b.s[1].board[2] = {id:"r2",a:1,h:4,mh:4,shield:false,el:"rod"};
b.s[0].hand = ["g3","t1"]; b.s[0].lys = 5; E.play(b, 0, 2); ok(!b.s[0].board[2], "ambush dræber Ashrunner (1 liv) der lander overfor");
E.play(b, 0, 2); ok(b.s[0].board[2] && !b.s[0].board[2].shield, "Veil tager ambush-skaden");
// 0.39.2: nye duoer (sæt 1c) — Snare Shrimp + Fogtrap Crab som naboer: begge +1/+1
{ const bb = E.newBattle(Array(12).fill("g3"), 0, 9); E.startTurn(bb); bb.s[0].lys = 8; bb.s[0].hand = ["t10", "t11"];
  E.play(bb, 0, 1); E.play(bb, 0, 2);
  const d = bb.log.filter(e => e.t === "duo"); ok(d.length === 1 && d[0].duo === "t10+t11", "Ny duo Tidepool Trap " + JSON.stringify(d));
  ok(bb.s[0].board[1].a === 1 && bb.s[0].board[1].h === 3 && bb.s[0].board[2].a === 3 && bb.s[0].board[2].h === 6, "Tidepool Trap: begge +1/+1"); }
// Duo (0.35.0): kun DINE ånder, kun lige ved siden af hinanden, begge +1/+1; ukendte par gør intet
{ const bb = E.newBattle(Array(12).fill("g3"), 0, 9); E.startTurn(bb); bb.s[0].lys = 8;
  bb.s[0].hand = ["g1", "n1", "n1", "g8"]; E.play(bb, 0, 0); E.play(bb, 0, 2); // Spark Mote på 0, Moth på 2: ikke naboer
  ok(!bb.log.some(e => e.t === "duo") && bb.s[0].board[0].a === 1, "Duo: ikke naboer → intet");
  E.play(bb, 0, 1); // Moth på 1 ved siden af Spark Mote (0) — og Moth på 2 er ikke en partner til Moth
  const d = bb.log.filter(e => e.t === "duo"); ok(d.length === 1 && d[0].duo === "g1+n1" && d[0].from === 0, "Duo: én hændelse ved naboskab " + JSON.stringify(d));
  ok(bb.s[0].board[0].a === 2 && bb.s[0].board[0].h === 2 && bb.s[0].board[0].mh === 2, "Duo: Spark Mote +1/+1");
  ok(bb.s[0].board[1].a === 2 && bb.s[0].board[1].h === 3, "Duo: Moth +1/+1 (Kindle vokser ikke af Moth selv)");
  ok(D.DUOS.every(x => D.BY[x.a] && D.BY[x.b] && x.a !== x.b), "Duo: alle par findes og er to forskellige kort");
  ok(new Set(D.DUOS.map(x => x.id)).size === D.DUOS.length, "Duo: ingen dobbelte par");
  const fb = E.newBattle(Array(12).fill("g3"), 0, 9); fb.who = 1; fb.s[1].lys = 8; fb.s[1].hand = ["g1", "n1"]; E.play(fb, 0, 0); E.play(fb, 0, 1);
  ok(!fb.log.some(e => e.t === "duo"), "Duo: vogteren får ingen duoer"); }
// Kindle (0.21.0): vokser +1/+1 når en anden ånd med samme lys lægges, højst 3 gange; andre lys tæller ikke
b = E.newBattle(Array(12).fill("g1"), 0, 9); E.startTurn(b); b.s[1].board = [null,null,null,null];
b.s[0].hand = ["n1","g3","t2","g2","g1","g3"]; b.s[0].lys = 20; E.play(b, 0, 0);
ok(b.s[0].board[0].a === 1 && !b.s[0].board[0].kd, "Kindle: lagt uden vækst");
E.play(b, 0, 1); ok(b.s[0].board[0].a === 2 && b.s[0].board[0].h === 3 && b.s[0].board[0].kd === 1, "Kindle: Blaze → +1/+1");
E.play(b, 0, 2); ok(b.s[0].board[0].a === 2, "Kindle: Mist tæller ikke for Lantern Moth");
b.s[0].board[1] = null; b.s[0].board[2] = null; E.play(b, 0, 1); E.play(b, 0, 2); b.s[0].board[1] = null; E.play(b, 0, 1);
ok(b.s[0].board[0].a === 4 && b.s[0].board[0].kd === 3, "Kindle: højst 3 gange");
ok(b.log.filter(e => e.t === "kindle").length === 3, "Kindle: 3 hændelser");
{ const bb = E.newBattle(Array(12).fill("g1"), 0, 9); E.startTurn(bb); bb.s[1].hand = ["g3","n1"]; const mv = E.chooseMoves(bb, 1, 3); ok(mv[0] && mv[0].id === "n1", "AI lægger Kindle-ånden først"); }
// Byt ind (0.22.0): svageste først, aldrig samme kort, unikke, holder kort med samme lys som det nye
{ const dk = ["g1","g1","g2","g2","g3","g3","n1","n1","g8","t1","t2","r2","r5","g6","g5"]; const o = E.swapOut(dk, "g4", 3);
  ok(o.length === 3 && new Set(o.map(i => dk[i])).size === 3, "swapOut: 3 forskellige"); ok(!o.some(i => dk[i] === "g4"), "swapOut: ikke sig selv");
  ok(o.every(i => !D.hasLight(D.BY[dk[i]], "glod")), "swapOut: Blaze-kort holdes, når Blaze kommer ind: " + o.map(i => dk[i])); }
// vogter-evner
const isl = n => D.ISLANDS.findIndex(i => i.trait === n);
b = E.newBattle(Array(12).fill("g1"), isl("gale"), 3); E.startTurn(b); ok(!E.canPlay(b, 0, 0) && E.canPlay(b, 0, 1), "gale lukker bane 1");
ok(b.plan.every(m => m.slot !== 0), "gale: vogterens plan bruger ikke bane 1");
b = E.newBattle(Array(12).fill("r2"), isl("embers"), 3); E.startTurn(b); E.endTurn(b);
b.s[1].hand = ["n1"]; b.s[1].lys = 1; const hp0 = b.s[0].hp; E.play(b, 0, 2); ok(b.s[0].hp === hp0 - 1, "embers: Blaze-ånd får Spark 1");
b = E.newBattle(Array(12).fill("r2"), isl("regrow"), 3); E.startTurn(b); E.endTurn(b);
b.s[1].board[1] = {id:"r2",a:1,h:2,mh:4,shield:false,el:"rod"}; b.s[1].hand = []; b.plan = []; E.aiTurn(b); ok(b.s[1].board[1].h === 3, "regrow heler 1");
b = E.newBattle(Array(12).fill("r2"), isl("tide"), 3); E.startTurn(b); E.endTurn(b); b.s[1].hp = 10; b.s[1].hand = []; b.plan = []; E.aiTurn(b); ok(b.s[1].hp === 12, "tide heler lygten 2");
b = E.newBattle(Array(12).fill("r2"), isl("night"), 3); E.startTurn(b); const h1 = b.s[1].hand.length; E.endTurn(b); ok(b.s[1].hand.length === h1 + 2, "night trækker 2");
D.ISLANDS.forEach(i => ok(!i.trait || D.TRAITS[i.trait], "evne findes " + i.n));
// pakker
const r = E.rng(7); for (let i = 0; i < 200; i++) { const p = E.openPack(r); ok(p.length === 5 && p.every(id => D.BY[id]), "pakke gyldig"); }
// 0.28.0: ren pakke nr. 2 gentager ikke finalen — har du lysets sjældne, kommer en ny sjælden fra et andet lys
for (let i = 0; i < 300; i++) { const p = E.openPack(r, "rod", true, { coll: { r6: 1, r3: 2 } }); const t = D.BY[p[4]]; ok(t.id !== "r6" && (t.r === "m" ? t.id === "r7" || true : !t.set), "ren Root-pakke med r6 giver ny finale: " + p[4]); ok(p.slice(0, 4).every(id => D.BY[id].el === "rod"), "ren pakke: resten stadig Root"); }
// 0.28.0: aldrig to ens i samme pakke (alle slags pakker, også med fast første kort og samling)
for (const el of [null, "glod", "taage", "rod", "star", "deep"]) for (let i = 0; i < 200; i++) { const p = E.openPack(r, el, i % 2 === 0, { first: i % 3 === 0 && el && el.length > 3 && el !== "star" && el !== "deep" ? ({glod:"g2",taage:"t3",rod:"r3"})[el] : null, coll: i % 5 ? { g1: 1, t1: 2 } : null }); ok(new Set(p).size === 5, "ingen dubletter i pakke " + el + ": " + p.join(",")); }
for (const el of ["glod","taage","rod"]) for (let i = 0; i < 100; i++) { const p = E.openPack(r, el); ok(p.slice(0, 4).every(id => D.BY[id].el === el), "temapakke " + el); ok(p.length === 5, "temapakke 5 kort"); }
ok(Array.isArray(E.migrate({sv:1,coll:{},deck:[]}).packq), "gammel gemt tilstand får packq"); ok(typeof E.migrate({sv:1,coll:{},deck:[]}).miles === "object", "gammel gemt tilstand får miles");
// sejladsen (0.8.0)
{ const V = require("../voyage.js"), rv = E.rng(11);
  for (let i = 0; i < 300; i++) { const L = V.makeLeg(1 + i % 6, rv), f = L.nodes[0].concat(L.nodes[1]);
    ok(f.includes("wild") && f.filter(x => x === "haven").length <= 1 && L.nodes.every(p => p[0] !== p[1] && p.every(t => V.NODES[t])), "overfart gyldig"); }
  for (let to = 1; to < 7; to++) for (let i = 0; i < 30; i++) { const w = V.wildEncounter(to, rv); ok(w.deck.length >= 10 && w.deck.every(id => D.BY[id] && !D.BY[id].sea) && w.hp > 0, "vildt møde gyldigt");
    const bb = E.newBattle(Array(12).fill("g2"), w, i + 1); E.startTurn(bb); let n = 0; while (!bb.over && n < 200) { E.aiTurn(bb); n++; } ok(bb.over, "vild kamp slutter");
    if (w.leader) ok(D.BY[w.leader].r === "r" && w.deck.includes(w.leader) && V.rewardChoices(w.el, {}, rv, w.leader).includes(w.leader), "leder kan vindes");
    const ch = V.rewardChoices(w.el, {}, rv, w.leader); ok(ch.length === 3 && new Set(ch).size === 3 && ch.every(id => D.BY[id]), "3 forskellige belønninger"); }
  ok(D.CARDS.filter(c => c.sea).length === 6, "6 drifters");
  for (let i = 0; i < 500; i++) ok(E.openPack(rv).every(id => !D.BY[id].sea), "drifters aldrig i pakker");
  for (const ev of V.EVENTS) for (const ch of ev.ch) for (let k = 0; k < 20; k++) {
    const S = E.newSave(); ["g1","g1","g2","g3","t1","t2","t3","r1","r2","r3","n1","n1","r4"].forEach(id => S.coll[id] = (S.coll[id]||0)+1); S.deck = ["g1","g1","g2","g3","t1","t2","t3","r1","r2","r3","n1","n1"]; S.island = 2; S.embers = k;
    S.voy = V.makeLeg(2, rv); if (ch.need && !ch.need(S)) continue; const res = ch.fx(S, rv);
    ok(res && typeof res.t === "string" && res.t.length > 5, "hændelse " + ev.id + " giver tekst"); ok(S.embers >= 0 && S.flames <= 3, "hændelse " + ev.id + " holder tilstand gyldig");
    ok(Object.keys(S.coll).every(id => S.coll[id] >= 1 && S.coll[id] <= E.deckLimit(id)) && S.deck.every(id => S.coll[id] >= S.deck.filter(x => x === id).length), "hændelse " + ev.id + " samling/deck konsistent");
    if (res.card) ok(D.BY[res.card], "hændelse kort findes"); }
  { const S = E.newSave(); S.flames = 2; S.voy = V.makeLeg(1, rv); V.rest(S); ok(S.flames === 3, "havn tænder flamme"); V.rest(S); ok(S.flames === 3 && S.voy.boon.hp === 2, "havn ved fulde flammer giver liv"); }
  { const b2 = E.newBattle(Array(15).fill("g2"), 1, 3, { hp: 4, draw: 1 }); ok(b2.s[0].hp === 19 && b2.s[0].hand.length === 5, "voyage-bonus: liv og ekstra kort"); }
  { const b3 = E.newBattle(Array(15).fill("g2"), 1, 3, { hp: -40 }); ok(b3.s[0].hp >= 1, "lygten starter aldrig på 0"); }
  ok(E.migrate({sv:1,coll:{},deck:[]}).voy === null, "gammel gemt tilstand får voy");
  { const S = E.newSave(); S.island = 2; S.quest = { to: 3 }; const L = V.placeTreasure(S, V.makeLeg(3, rv), rv); ok(L.nodes[1].includes("treasure") && !S.quest, "skattekort giver skat på næste overfart");
    const L2 = V.placeTreasure(S, V.makeLeg(4, rv), rv); ok(!L2.nodes[0].concat(L2.nodes[1]).includes("treasure"), "ingen skat uden kort");
    const res = V.dig(S, rv); ok(D.BY[res.card] && S.coll[res.card] >= 1, "skatten giver en ånd");
    const S6 = E.newSave(); S6.island = 6; ok(!V.EVENTS.find(e => e.id === "map").need(S6), "intet skattekort på sidste overfart"); }
  ok(V.NODES.treasure && V.EVENTS.length === 12, "12 historier"); }
// Darkness (0.9.0)
ok(E.newSave().dark === 0 && E.migrate({sv:1,coll:{},deck:[]}).dark === 0, "dark i gemt tilstand");
ok(E.warden(6, 0).hp === D.ISLANDS[6].hp && E.warden(6, 5).hp === Math.round(D.ISLANDS[6].hp * 1.2) && E.warden(1, 0).deck === D.ISLANDS[1].deck, "vogter skaleres med mørke");
ok(E.warden(3, 1).deck.length === D.ISLANDS[3].deck.length && E.warden(3, 1).deck.filter(id => D.BY[id].set === 2).length === 2 && D.STARLIT.every(x => x[0].every((id, k) => D.BY[id].c === D.BY[x[1][k]].c)) && D.ISLANDS.every((is, i) => E.warden(i, 1).deck.filter(id => D.BY[id].set === 2).length === 2) && D.STARLIT.length === D.ISLANDS.length, "Starlit-vogtere i Darkness");
ok(D.ISLANDS[1].hp === 19, "Root Witch 19 liv (0.18.1, nat 12)");
// 0.10.0 Starfall: twin-lys, Shine, Bloom, Starfall-pakker
{ const U = id => ({ id, a: D.BY[id].a, h: D.BY[id].h, mh: D.BY[id].h, shield: !!D.BY[id].kw.taage, el: D.BY[id].el });
  let side = { board: [U("g2"), U("s1"), U("t3"), null] };
  ok(E.attackOf(side, 0) === 3, "Blaze Kin tæller Blaze/Mist-twin"); ok(E.attackOf(side, 2) === 3, "Mist Kin tæller Blaze/Mist-twin");
  ok(E.attackOf(side, 1) === 4, "twin Kin tæller begge lys");
  side = { board: [U("r3"), U("s13"), null, null] }; ok(E.attackOf(side, 0) === 3 && E.attackOf(side, 1) === 5, "alle-lys-mytisk deler lys med alle");
  let bb = E.newBattle(Array(12).fill("r2"), 0, 9); E.startTurn(bb); bb.s[0].board[0] = U("r2"); bb.s[0].board[2] = U("r2"); bb.s[0].hand = ["s5"]; bb.s[0].lys = 5;
  E.play(bb, 0, 1); ok(bb.s[0].board[0].a === 2 && bb.s[0].board[0].h === 5 && bb.s[0].board[2].mh === 5, "Shine giver naboer +1/+1");
  bb = E.newBattle(Array(12).fill("r2"), 0, 9); E.startTurn(bb); bb.s[0].hand = ["s4"]; bb.s[0].lys = 2; E.play(bb, 0, 3); bb.s[1].board = [null, null, null, null];
  E.endTurn(bb); ok(bb.s[0].board[3] && bb.s[0].board[3].a === 1 && bb.s[0].board[3].h === 3, "Bloom vokser +1/+1 ved tur-slut");
  const sd = bb.s[0].board[3]; for (let t = 0; t < 4; t++) { bb.who = 0; bb.s[1].board = [null, null, null, null]; bb.s[1].hp = 99; E.endTurn(bb); }
  ok(sd.a === 3 && sd.mh === 5, "Bloom højst 3 gange");
  const rr = E.rng(11); for (let i = 0; i < 200; i++) { const st = E.openPack(rr, "star"); ok(st.length === 5 && st.every(id => D.BY[id].set === 2), "Starfall-pakke kun sæt 2");
    ok(E.openPack(rr).every(id => !D.BY[id].set) && E.openPack(rr, "rod").every(id => !D.BY[id].set), "almindelige pakker uden sæt 2"); }
  ok(D.CARDS.length === 75 && new Set(D.CARDS.map(c => c.id)).size === 75, "75 unikke kort"); // 0.39.0: +12 i grundsættet
  for (let i = 0; i < 200; i++) { ok(E.openPack(rr, "deep").every(id => D.BY[id].set === 3), "Deep-pakke kun sæt 3");
    ok(!E.openPack(rr).some(id => D.BY[id].set === 3) && !E.openPack(rr, "star").some(id => D.BY[id].set === 3), "andre pakker uden sæt 3"); }
  ok(D.CARDS.every(c => Object.keys(c.kw).every(k => D.KW[k])), "alle nøgleord forklaret"); }
{ const V = require("../voyage.js"), r5 = E.rng(5);
  for (let i = 0; i < 100; i++) { ok(V.traderStock({ bestDark: 1, coll: {} }, r5).some(id => D.BY[id].set === 2), "handler har Starfall-ånd efter oplåsning");
    ok(!V.traderStock({ bestDark: 0, coll: {} }, r5).some(id => D.BY[id].set), "handler uden Starfall før oplåsning"); }
  const st = V.EVENTS.find(e => e.id === "star");
  for (let i = 0; i < 100; i++) { const S1 = { bestDark: 1, coll: {}, deck: [], embers: 0 }, S0 = { bestDark: 0, coll: {}, deck: [], embers: 0 };
    ok(D.BY[st.ch[0].fx(S1, r5).card].set === 2 && !D.BY[st.ch[0].fx(S0, r5).card].set, "stjernehændelse giver Starfall kun efter oplåsning"); } }
// 0.11.0 Darkness-regler
{ ok(D.DARK.length === E.MAXDARK + 1 && D.DARK.slice(1).every(x => x.n && x.t), "Darkness-regler beskrevet");
  for (let sd = 1; sd < 60; sd++) { const b2 = E.newBattle(Array(12).fill("g1"), E.warden(0, 2), sd), b1 = E.newBattle(Array(12).fill("g1"), E.warden(0, 1), sd);
    ok(b2.s[1].board.filter(Boolean).length === 1 && b1.s[1].board.filter(Boolean).length === 0, "Vanguard fra Darkness II"); }
  { const g = E.newBattle(Array(12).fill("g1"), E.warden(3, 2), 4); ok(!g.s[1].board[0], "Vanguard respekterer Gale"); }
  { const d5 = E.newBattle(Array(12).fill("g1"), E.warden(5, 5), 4), d4 = E.newBattle(Array(12).fill("g1"), E.warden(5, 4), 4); ok(d5.s[1].hand.length === d4.s[1].hand.length + 2, "Deep Night: +2 startkort"); }
  { const t = E.newBattle(Array(12).fill("r2"), E.warden(0, 4), 3); E.startTurn(t); E.endTurn(t); t.s[1].hp = 5; t.s[1].hand = []; t.plan = []; E.aiTurn(t); ok(t.s[1].hp === 6, "Black Tide heler 1"); }
  { const t = E.newBattle(Array(12).fill("r2"), E.warden(0, 3), 3); E.startTurn(t); E.endTurn(t); t.s[1].hp = 5; t.s[1].hand = []; t.plan = []; E.aiTurn(t); ok(t.s[1].hp === 5, "ingen Black Tide før IV"); }
  { const w = E.newBattle(Array(12).fill("g1"), { hp: 9, deck: Array(12).fill("g1") }, 4); ok(w.dark === 0 && !w.s[1].board.some(Boolean), "vilde møder uden Darkness-regler"); } }
// 0.9.6: fair starthånd — et 1-lys-kort på hånden, når decket har ét
for (let sd = 1; sd < 400; sd++) { const dk = ["g1","g2","g2","g3","g3","g4","g4","g5","g5","g6","t3","t3","r3","r3"]; const bb = E.newBattle(dk, 0, sd);
  ok(bb.s[0].hand.some(id => D.BY[id].c <= 1) && bb.s[0].hand.length === 4 && bb.s[0].hand.length + bb.s[0].deck.length === dk.length, "fair starthånd " + sd); }
{ const bb = E.newBattle(Array(12).fill("g2"), 0, 5); ok(bb.s[0].hand.length === 4, "fair starthånd uden 1-lys-kort rører intet"); }
// 0.12.0: Constellations
// 0.29.0 Stjernejagt: vælger et uopdaget billede i rækkevidde (opnåelige først), aldrig et fundet; fremskridt følger brættet
{ const ST = require("../stars.js"); const u = id => ({ id, a: D.BY[id].a, h: D.BY[id].h, mh: D.BY[id].h, shield: !!D.BY[id].kw.taage, el: D.BY[id].el });
  const mist = ["t1","t1","t2","t2","t3","t3","t8","t8","t4","n3","g1","g2","r1","r2","g3"];
  ok(ST.pickHunt(mist, {}) === "mistwall", "jagt: Mist-deck jager Mist Wall"); ok(ST.pickHunt(mist, { mistwall: 1 }) === "wildfire", "jagt: fundne springes over");
  ok(ST.pickHunt(["s4","s4"], {}, false) === null || !ST.BY[ST.pickHunt(["s4","s4"], {}, false)].set2, "jagt: ingen Starfall-billeder før Starfall");
  const b = { s: [{ board: [u("t1"), u("t2"), null, null] }, { board: [null, null, null, null] }] };
  let pr = ST.progress(b, "mistwall"); ok(pr.n === 2 && pr.need === 3, "jagt: Mist Wall 2/3");
  b.s[0].board[3] = u("t8"); ok(ST.progress(b, "mistwall").n === 3 && ST.boardFeats(b).includes("mistwall"), "jagt: 3/3 = billedet");
  b.s[0].board = [u("g8"), u("g1"), null, null]; ok(ST.progress(b, "warband").n === 2, "jagt: Warband 2/3"); b.s[0].board[2] = u("r8"); ok(ST.progress(b, "warband").n === 3 && ST.boardFeats(b).includes("warband"), "jagt: Warband 3/3 = billedet");
  b.s[0].board = [u("g1"), u("g3"), u("n1"), u("g8")]; ok(ST.progress(b, "wildfire").n === 3 && !ST.boardFeats(b).includes("wildfire"), "jagt: Wildfire uden Kin står på 3/4");
  b.s[0].board[3] = u("g2"); ok(ST.progress(b, "wildfire").n === 4 && ST.boardFeats(b).includes("wildfire"), "jagt: Wildfire med Kin = 4/4 = billedet");
  ok(ST.progress(b, "trap") === null, "jagt: hændelses-billeder har intet tal"); }
{ const ST = require("../stars.js"); const u = id => ({ id, a: D.BY[id].a, h: D.BY[id].h, mh: D.BY[id].h, shield: !!D.BY[id].kw.taage, el: D.BY[id].el });
  const mk = () => { const b = E.newBattle(Array(12).fill("g1"), { hp: 30, deck: Array(12).fill("r1") }, 7); b.s[1].board = [null, null, null, null]; return b; };
  let b = mk(); b.s[0].board = [u("g2"), u("g3"), u("g1"), u("n1")]; ok(ST.check(b, []).includes("wildfire"), "Wildfire: Kin + 3 af samme lys");
  b.s[0].board = [u("g2"), u("g3"), u("t1"), u("n1")]; ok(!ST.check(b, []).includes("wildfire"), "ikke Wildfire med kun 2 slægt");
  b.s[0].board = [u("g8"), u("g3"), u("r8"), null]; ok(ST.check(b, []).includes("warband"), "Warband: mellem to Rally");
  b.s[0].board = [u("t1"), u("t2"), null, u("n3")]; ok(ST.check(b, []).includes("mistwall"), "Mist Wall");
  b.s[0].board = [u("s1"), u("g3"), u("t1"), null]; ok(ST.check(b, []).includes("twin"), "Twin Fire: Steamling med Blaze + Mist");
  b.s[0].board = [u("s1"), u("g3"), u("g1"), null]; ok(!ST.check(b, []).includes("twin"), "ikke Twin Fire med kun ét lys");
  b.s[0].board = [Object.assign(u("s4"), { bl: 3 }), null, null, null]; ok(ST.check(b, []).includes("bloom"), "Full Bloom");
  // hændelser: spil rigtige træk
  b = mk(); b.s[0].board = [null, null, null, null]; b.s[1].board = [u("r2"), null, null, null]; b.s[0].hand = ["g5", "g4"]; b.s[0].lys = 8; b.turn = 8;
  const st = b.log.length; E.play(b, 0, 1); ok(!ST.check(b, b.log.slice(st)).includes("feast"), "ikke Feast uden Devour-drab");
  b.s[1].board = [null, Object.assign(u("r5"), {}), null, null];
  b = mk(); b.s[1].board = [null, u("r3"), null, null]; b.s[0].hand = ["g5", "g4"]; b.s[0].lys = 8; b.turn = 8; b.s[0].board = [null, null, null, null];
  let s0 = b.log.length; E.play(b, 0, 1); /* Spark 3 på Rootsnake (4) → 1 liv */ b.s[0].board[1] = null; E.play(b, 0, 1); E.endTurn(b);
  ok(ST.check(b, b.log.slice(s0)).includes("feast"), "Feast: Spark og Devour-drab i samme tur");
  b = mk(); b.s[0].board = [u("r6"), u("r7"), null, null]; b.s[0].hp = 5; s0 = b.log.length; E.endTurn(b); ok(ST.check(b, b.log.slice(s0)).includes("deeproots"), "Deep Roots: Mend 5");
  b = mk(); b.s[0].board = [u("g7"), u("g6"), null, null]; s0 = b.log.length; E.endTurn(b); ok(ST.check(b, b.log.slice(s0)).includes("strike"), "Lantern Strike: 6+5 ≥ 10");
  b = mk(); b.s[0].board = [u("g7"), u("g7"), u("g7"), null]; b.s[1].board = [u("r1"), u("r1"), u("r1"), null]; s0 = b.log.length; E.endTurn(b); ok(ST.check(b, b.log.slice(s0)).includes("sweep"), "Clean Sweep");
  b = mk(); b.s[0].board = [u("s5"), null, u("g3"), null]; b.s[0].hand = ["s12"]; b.s[0].lys = 8; b.s[0].board[0] = u("g3"); s0 = b.log.length; E.play(b, 0, 1); ok(ST.check(b, b.log.slice(s0)).includes("crown"), "Star Crown");
  b = mk(); b.s[0].board = [u("n3"), null, null, null]; b.who = 1; b.s[1].hand = ["g1"]; b.s[1].lys = 1; s0 = b.log.length; E.play(b, 0, 0); ok(ST.check(b, [], b.log.slice(s0)).includes("trap"), "The Trap: Ambush dræber ved landing");
  b = mk(); b.s[0].hp = 2; b.s[1].hp = 3; b.s[0].board = [u("g7"), null, null, null]; s0 = b.log.length; E.endTurn(b); ok(b.over === "win" && ST.check(b, b.log.slice(s0)).includes("lastlight"), "Last Light");
  { const r = ST.reach(["g2","g3","g1","n1","g4","g5"]); ok(r.includes("wildfire") && r.includes("feast") && !r.includes("mistwall") && !r.includes("twin"), "reach: Blaze-deck"); }
  { const r = ST.reach(["s1","g3","t1","t2","t8","r4","r1","n2"]); ok(r.includes("twin") && r.includes("mistwall") && r.includes("deeproots"), "reach: blandet deck"); }
  ok(ST.LIST.every(x => x.pts.length >= 3 && x.hint && x.t && x.n), "alle stjernebilleder har figur og tekst");
  ok(typeof E.migrate({ sv: 1, coll: {}, deck: [] }).stars === "object", "gammel gemt tilstand får stars"); }
// 0.15.0 The Deep: Echo, Afterglow, vogter-evner, hav-skift
{ const nb = (deck, isl) => { const b = E.newBattle(deck, isl, 3); b.s[0].hand = []; b.s[1].hand = []; return b; };
  // Echo: dør → tilbage på hånden, kun første gang
  let b = nb(Array(12).fill("g1"), { hp: 20, deck: Array(12).fill("g1") });
  b.s[0].board[1] = { id: "x2", a: 1, h: 2, mh: 2, shield: false, el: "dyb" }; b.s[1].board[1] = { id: "g3", a: 5, h: 9, mh: 9, shield: false, el: "glod" };
  E.endTurn(b); ok(!b.s[0].board[1] && b.s[0].hand.includes("x2"), "Echo: død ånd kommer tilbage på hånden");
  b.s[0].board[2] = { id: "x2", a: 1, h: 2, mh: 2, shield: false, el: "dyb" }; b.s[0].hand = []; b.s[1].board[2] = { id: "g3", a: 5, h: 9, mh: 9, shield: false, el: "glod" }; b.who = 0;
  E.endTurn(b); ok(!b.s[0].hand.includes("x2"), "Echo: kun første gang i kampen");
  // Afterglow: dør → skade på fjendens lygte
  b = nb(Array(12).fill("g1"), { hp: 20, deck: Array(12).fill("g1") });
  b.s[0].board[0] = { id: "x12", a: 1, h: 1, mh: 6, shield: false, el: "dyb" }; b.s[1].board[0] = { id: "g3", a: 5, h: 9, mh: 9, shield: false, el: "glod" };
  E.endTurn(b); ok(b.s[1].hp === 17, "Afterglow 3 rammer fjendens lygte (" + b.s[1].hp + ")");
  // vogter-evner
  E.setSea(1); ok(D.ISLANDS.length === 5 && D.ISLANDS[0].n === "Glasswater", "Deepreach aktiv");
  D.ISLANDS.forEach(is => ok(is.deck.every(id => D.BY[id]) && D.TRAITS[is.trait], "Deepreach-ø " + is.n));
  b = nb(Array(12).fill("g1"), 0); b.s[1].board[2] = { id: "t1", a: 1, h: 1, mh: 1, shield: false, el: "taage" }; b.s[0].hand = ["g3"]; b.s[0].lys = 5;
  E.play(b, 0, 2); ok(b.s[0].board[2] === null, "Glow Lure: vogterens ånder har Ambush 1");
  b = nb(Array(12).fill("g1"), 3); b.s[1].hp = 20; b.s[0].board[0] = { id: "g1", a: 1, h: 1, mh: 1, shield: false, el: "glod" }; b.s[1].board[0] = { id: "r5", a: 3, h: 6, mh: 6, shield: false, el: "rod" };
  E.endTurn(b); ok(b.s[1].hp === 22, "Feast: vogteren heler 2, når din ånd dør");
  b = nb(Array(12).fill("g1"), 1); b.who = 1; b.s[1].board[0] = { id: "r2", a: 1, h: 1, mh: 1, shield: false, el: "rod" }; b.s[0].board[0] = { id: "g3", a: 3, h: 9, mh: 9, shield: false, el: "glod" };
  E.endTurn(b); ok(b.s[1].hand.includes("r2"), "Echoes: vogterens ånder har Echo");
  // hav-skift bevarer hver rejse
  const S = E.newSave(); S.island = 4; S.dark = 2; S.flames = 2; E.switchSea(S, 1);
  ok(S.island === 0 && S.dark === 0 && S.flames === 3 && D.ISLANDS === D.SEAS[1].islands, "nyt hav starter forfra");
  S.island = 2; E.switchSea(S, 0); ok(S.island === 4 && S.dark === 2 && S.flames === 2 && S.seas[1].island === 2 && D.ISLANDS === D.SEAS[0].islands, "tilbage til Mørkhavet: rejsen er bevaret");
  const S2 = E.migrate(JSON.parse(JSON.stringify(Object.assign(S, { sea: 1 })))); ok(D.ISLANDS === D.SEAS[1].islands, "migrate vælger det gemte hav");
  E.setSea(0); }
// AI-decks gyldige
D.ISLANDS.forEach(is => ok(is.deck.every(id => D.BY[id]), "ø-deck " + is.n));
// gemte tilstande fra tidligere versioner
const dir = path.join(__dirname, "gemte");
for (const f of fs.readdirSync(dir)) { const s = E.migrate(JSON.parse(fs.readFileSync(path.join(dir, f)))); ok(s.sv === E.SAVE_VERSION && Array.isArray(s.deck) && typeof s.coll === "object", "gemt " + f); }
// balance-bot: AI mod AI med ø-decks, ingen uendelige kampe
let turns = 0, wins = 0;
E.setSea(0);
for (let g = 0; g < 300; g++) { const isl = g % 7; const bb = E.newBattle(D.ISLANDS[(isl + 1) % 7].deck, isl, g + 1); E.startTurn(bb);
  let n = 0; while (!bb.over && n < 200) { E.aiTurn(bb); n++; }
  ok(bb.over, "kamp slutter " + g); turns += n; if (bb.over === "win") wins++; }
console.log("balance: snit halv-ture", (turns / 300).toFixed(1), "spiller-side vinder", wins, "/300");
// 0.19.4: rene lys-pakker (de to første) er HELT lyset; senere lys-pakker kan have sjældne fra andre lys (variation i finalen).
{ const r = E.rng(99); let offPure = 0, offLater = 0, tops = new Set();
  for (let i = 0; i < 300; i++) { for (const L of ["glod", "taage", "rod"]) { E.openPack(r, L, true).forEach(id => { if (D.BY[id].el !== L) offPure++; }); const p = E.openPack(r, L); if (D.BY[p[4]].el !== L) offLater++; if (L === "glod") tops.add(p[4]); } }
  ok(offPure === 0, "rene lys-pakker indeholdt " + offPure + " kort fra andre lys"); ok(offLater > 0 && tops.size >= 5, "senere lys-pakker: finalen varierer ikke (" + tops.size + ")"); }
// autoDeck: maks 2 til 5+, maks 4 til 4+, mindst 7 til ≤2
{ const coll = {}; D.CARDS.filter(c => !c.set && !c.sea).forEach(c => coll[c.id] = 2);
  for (const L of [undefined, "glod", "taage", "rod"]) { const d = E.autoDeck(coll, L), c = d.map(id => D.BY[id].c);
    ok(d.length === 15 && c.filter(x => x >= 5).length <= 2 && c.filter(x => x >= 4).length <= 4 && c.filter(x => x <= 2).length >= 7 && E.validDeck(d, coll), "autoDeck-kurve " + L + ": " + c.join(",")); } }
// 0.20.0: ny hånd — én gang, tur 1, før første kort; samme antal kort i alt
{ const deck = ["g1","g1","g2","g2","g3","g3","g6","g6","g4","g4","g5","g5","n1","n1","g8"];
  const b = E.newBattle(deck, 0, 5); E.startTurn(b); const tot = b.s[0].hand.length + b.s[0].deck.length, n = b.s[0].hand.length;
  ok(E.canRedraw(b), "ny hånd mulig i tur 1"); ok(E.redraw(b), "ny hånd virker");
  ok(b.s[0].hand.length === n && b.s[0].hand.length + b.s[0].deck.length === tot, "ny hånd: samme antal kort");
  ok(b.s[0].hand.some(id => D.BY[id].c <= 1), "ny hånd: fairHand gælder"); ok(!E.canRedraw(b) && !E.redraw(b), "kun én ny hånd");
  const b2 = E.newBattle(deck, 0, 6); E.startTurn(b2); const hi = b2.s[0].hand.findIndex(id => D.BY[id].c <= 1); E.play(b2, hi, 0);
  ok(!E.canRedraw(b2), "ingen ny hånd efter et udspil"); }
// 0.24.0: fangede ånder — hver ø i hvert hav har en præmie, der findes, er sjælden/mytisk og ikke gentages i samme hav
D.SEAS.forEach(sea => { const seen = new Set(); sea.islands.forEach(is => {
  ok(is.prize && D.BY[is.prize] && /[rm]/.test(D.BY[is.prize].r), "præmie på " + is.n); ok(!seen.has(is.prize), "præmie gentaget: " + is.n); seen.add(is.prize); }); });
{ const s = E.migrate({ coll: { g1: 1 }, deck: ["g1"] }); ok(s.prizes && typeof s.prizes === "object", "migrate giver prizes {}"); }
// 0.25.0: første kamp (lektion) — ordnet starthånd 1+2+2+≤3, 5+ nederst, samme kort i alt, ingen vogter-evne
{ const deck = ["g7","g6","g9","g5","n1","n1","g2","g2","g3","g3","g1","g1","g8","g8","r2"];
  for (let seed = 1; seed < 40; seed++) { const b = E.newBattle(deck, 0, seed, E.firstFight()), p = b.s[0], all = p.hand.concat(p.deck);
    const hc = p.hand.map(id => D.BY[id].c).sort((a, b) => a - b);
    ok(hc[0] <= 1 && hc[1] === 2 && hc[2] === 2 && hc[3] <= 3, "lektion: starthånd " + hc);
    ok(all.slice().sort().join() === deck.slice().sort().join(), "lektion: samme kort");
    ok(p.deck.slice(0, 6).every(id => D.BY[id].c < 5), "lektion: ingen 5+ i de første træk");
    ok(b.lesson === 1 && b.trait === null, "lektion: ingen Dive"); }
  const n = E.newBattle(deck, 0, 3); ok(n.trait === "dive" && !n.lesson, "uden lektion: Dive som før"); }
// 0.26.0: lektionen — vogteren lægger højst én ånd pr. tur
{ const deck = ["g7","g6","g9","g5","n1","n1","g2","g2","g3","g3","g1","g1","g8","g8","r2"]; let dilN = 0;
  for (let seed = 1; seed < 30; seed++) { const b = E.newBattle(deck, 0, seed, E.firstFight()); E.startTurn(b);
    // 0.37.0: undtagen dilemma-turen (vogterens 2. tur): to svage 1-lys-ånder i to baner, hvor du intet har — og turen efter ingen.
    let pin = 0;
    for (let t = 0; t < 30 && !b.over; t++) { if (b.who === 0) E.endTurn(b); else { const tw = b.turn; const mx = b.pincer ? 2 : 1; if (b.pincer) { pin++; ok(tw === 2 && b.plan.length === 2 && b.plan.every(m => D.BY[m.id].c === 1) && b.plan[0].slot !== b.plan[1].slot && b.plan.every(m => !b.s[0].board[m.slot]), "dilemma-tur: 2 billige i 2 åbne baner"); }
      if (tw === 3 && b.hadPincer) ok(b.plan.length === 0, "dilemma-tur: turen efter puster vogteren ud");
      ok(!b.plan || b.plan.length <= mx, "lektion: vogteren planlægger " + (b.plan || []).length); const n0 = b.s[1].board.filter(Boolean).length; E.aiTurn(b); ok(b.s[1].board.filter(Boolean).length - n0 <= mx, "lektion: én ånd pr. tur (2 i dilemma-turen)"); } }
    dilN = (dilN || 0) + pin; }
  ok(dilN >= 27, "dilemma-tur i (næsten) alle lektioner (" + dilN + "/29)"); }
// 0.27.0: Drift — 1 lys, kun til en tom nabo-plads, én gang pr. ånd pr. tur, kun når b.drift
{ const b = E.newBattle(["g1","g1","g1","g1","g1","g1","g1","g1","g1","g1"], 0, 5); E.startTurn(b);
  E.play(b, 0, 1); ok(!E.canDrift(b, 1, 2), "drift kræver b.drift"); b.drift = true; b.s[0].lys = 3;
  ok(!E.canDrift(b, 1, 3) && !E.canDrift(b, 1, 1), "drift kun til nabo"); ok(E.drift(b, 1, 2) && b.s[0].board[2] && !b.s[0].board[1] && b.s[0].lys === 2, "drift flytter for 1 lys");
  ok(!E.canDrift(b, 2, 3), "én drift pr. ånd pr. tur"); E.play(b, 0, 3); ok(!E.canDrift(b, 2, 3), "ikke til en optaget plads");
  b.s[0].lys = 0; ok(!E.canDrift(b, 3, 2) && !E.canDrift(b, 2, 1), "drift kræver lys");
  E.endTurn(b); E.aiTurn(b); ok(b.who === 0 && E.canDrift(b, 2, 1) === !b.s[0].board[1] || b.over, "ny tur: kan drive igen"); }
// 0.29.0 (nat 20): dit første deck — 0.30.0: 10 kort + 5 valg fra par. Uanset valg: 15 kort, gyldigt deck, to forskellige muligheder.
{ const ST = ["g1","g1","g2","g3","t1","t2","t3","r1","r2","r3","n1","n1"], KIN = { glod: "g2", taage: "t3", rod: "r3" }; let trio3 = 0, trioN = 0;
  for (let g = 0; g < 60; g++) {
    const L = ["glod","taage","rod"][g % 3], r = E.rng(g * 7 + 3), coll = {}, add = id => coll[id] = Math.min(E.deckLimit(id), (coll[id] || 0) + 1);
    ST.forEach(add); const p1 = E.openPack(r, L, true, { coll }); p1[0] = KIN[L]; p1.forEach(add); E.openPack(r, L, true, { coll }).forEach(add);
    const deck = E.draftCore(coll, L, 5); ok(deck.length === 10, "første deck: kerne på 10 (" + deck.length + ")");
    ok(E.autoDeck(coll, L).every((id, i, a) => D.BY[id].r !== "r" || a.indexOf(id) === i), "auto-deck: højst ét af hvert sjældent kort");
    const passed = [];
    for (let k = 0; k < 5; k++) { const pr = E.draftNext(deck, coll, passed); ok(pr.length >= 2 && new Set(pr).size === pr.length, "første deck: 2–3 forskellige at vælge imellem (" + pr + ")"); trio3 += pr.length === 3; trioN++; const pk = pr[(g + k) % pr.length]; if (!coll[pk]) { ok(D.BY[pk].r === "c" || D.BY[pk].r === "u", "første deck: nye kort er c/u (" + pk + ")"); coll[pk] = 1; } deck.push(pk); pr.forEach(x => x !== pk && passed.push(x)); }
    ok(deck.length === 15 && E.validDeck(deck, coll), "første deck: 15 kort og gyldigt");
    ok(deck.every((id, i, a) => D.BY[id].r !== "r" || a.indexOf(id) === i), "første deck: højst ét af hvert sjældent (" + deck.filter(id => D.BY[id].r === "r") + ")");
    ok(deck.filter(id => D.BY[id].c >= 5).length <= 2 && deck.filter(id => D.BY[id].c >= 4).length <= 5, "første deck: kurven holder (0.47.0: højst 5 sene, så \"sen\" findes som valg)");
    ok(deck.filter(id => D.BY[id].c <= 2).length >= 5, "første deck: mindst 5 billige kort");
  }
  ok(trio3 / trioN >= 0.9, "første deck (0.36.0): tre at vælge imellem i mindst 90 % af valgene (" + trio3 + "/" + trioN + ")"); }
// 0.32.0 (nat 22): skæbnemærker — E.fate/E.doomed skal sige præcis det, der sker, når du lægger kortet og slutter turen.
{ let n = 0, bad = 0, seen = { falls: 0, kills: 0, saves: 0 };
  const DK = JSON.parse(fs.readFileSync(path.join(__dirname, "startdecks-nu.json")));
  for (let g = 0; g < 400; g++) {
    const isN = g % 4, b = E.newBattle(DK[g % DK.length], isN, 100 + g); E.startTurn(b);
    for (let t = 0; t < 30 && !b.over; t++) {
      if (b.who === 1) { E.aiTurn(b); continue; }
      const o = []; b.s[0].hand.forEach((id, hi) => { for (let s = 0; s < 4; s++) if (E.canPlay(b, hi, s)) o.push([hi, s]); });
      if (!o.length || t % 3 === 2) { E.endTurn(b); continue; }
      const x = o[(g * 7 + t) % o.length], f = E.fate(b, x[0], x[1]); if (!f || f.hidden) { E.play(b, x[0], x[1]); E.endTurn(b); continue; }
      const id = b.s[0].hand[x[0]], hp0 = b.s[0].hp, L0 = b.log.length; E.play(b, x[0], x[1]); if (!b.over) E.endTurn(b); if (!b.over && b.who === 1) E.aiTurn(b);
      const ev = b.log.slice(L0), falls = ev.some(e => e.t === "die" && e.si === 0 && e.slot === x[1]), kills = ev.filter(e => e.t === "die" && e.si === 1 && e.slot === x[1]).map(e => e.id);
      if (!f.win && f.rescues.some(j => !b.s[0].board[j])) { bad++; console.log("rescue afviger", f.rescues); } if (f.rescues.length) seen.resc = (seen.resc || 0) + 1;
      n++; if (falls !== f.falls || kills.join() !== f.kills.join() || (b.over === "win") !== f.win) { bad++; if (bad < 4) console.log("fate afviger", id, x, f, falls, kills, b.over); }
      if (f.falls) seen.falls++; if (f.kills.length) seen.kills++; if (f.saves > 0) seen.saves++;
    }
  }
  console.log("fate:", n, "træk tjekket,", bad, "afvigelser", JSON.stringify(seen)); ok(n > 500 && bad === 0, "fate = virkeligheden (" + (n - bad) + "/" + n + ")"); ok(seen.falls > 20 && seen.kills > 20 && seen.saves > 20, "fate dækker falls/kills/saves " + JSON.stringify(seen));
  const b = E.newBattle(Array(12).fill("g1"), 0, 5, { lesson: 1 }); E.startTurn(b); b.plan = [{ id: "n1", slot: 0 }]; b.s[1].hand = ["n1"];
  const f = E.fate(b, 0, 0); ok(f && f.falls && f.saves > 0, "Spark Mote overfor varslet Moth: falder, men redder lygten (" + JSON.stringify(f) + ")");
  const g = E.fate(b, 0, 1); ok(g && !g.falls && g.saves === 0, "Spark Mote i åben bane: overlever, redder intet");
  E.play(b, 0, 0); ok(E.doomed(b).me.join() === "0", "doomed: Spark Mote foran Moth"); }
// 0.33.0: rescues — Spark Mote (Blaze) får Lantern Moth til at vokse (Kindle) og overleve den varslede Coalcub.
{ const b = E.newBattle(Array(12).fill("g1"), 0, 5, { lesson: 1 }); E.startTurn(b); b.turn = 3; b.s[0].lys = 3; b.s[0].hand = ["n1", "g1", "t2"]; E.play(b, 0, 0);
  b.plan = [{ id: "g2", slot: 0 }]; b.s[1].hand = ["g2"];
  ok(E.doomed(b).me.join() === "0", "rescue: Moth er dødsdømt uden hjælp");
  const f = E.fate(b, 0, 2); ok(f && f.rescues.join() === "0", "rescue: Spark Mote redder Moth via Kindle (" + JSON.stringify(f) + ")");
  const g = E.fate(b, 1, 2); ok(g && !g.rescues.length, "rescue: Mist Eel (andet lys) redder ikke"); }
// 0.41.0 (nat 27) testkampen: første vilde møde med {test:1} får dilemma-turen HVER gang (spilleren lægger én ånd i tur 1)
{ const V = require("../voyage.js"); let pin = 0, n = 0;
  for (let g = 0; g < 200; g++) { const b = E.newBattle(["g1","g1","g2","g3","t1","t2","t3","r1","r2","r3","n1","n1","g1","t1","r1"], Object.assign({}, V.wildEncounter(1, E.rng(g * 7 + 3)), { lead: null }), g + 1, { test: 1 }); E.startTurn(b); // 0.53.0: med en fører 👑 er førerjagten testkampens spørgsmål; dilemma-løftet gælder flokke uden fører
    for (let k = 0; k < 40 && !b.over && b.turn <= 2; k++) { if (b.who === 1) { if (b.pincer) ok(b.plan.length === 2 && b.plan.every(m => D.BY[m.id].a >= 1), "testkamp: begge dilemma-ånder kan slå"); E.aiTurn(b); } else { const hi = b.s[0].hand.findIndex((id, x) => E.canPlay(b, x, g % 4)); if (hi >= 0 && b.turn === 1) E.play(b, hi, g % 4); E.endTurn(b); } }
    n++; if (b.hadPincer) pin++; }
  ok(pin === n, "testkamp: dilemma i " + pin + " af " + n); console.log("testkamp: dilemma i", pin, "af", n); }
// Nat 31 (0.50.0): lyspakker — en lys-ånd, du mangler, kommer før en kopi; ejer du alle lysets almindelige, bliver pladsen en ualmindelig.
{
  const ST = ["g1","g1","g2","g3","t1","t2","t3","r1","r2","r3","n1","n1"], KIN = { glod: "g2", taage: "t3", rod: "r3" };
  let few = 0, badUp = 0, badMiss = 0;
  for (let g = 0; g < 300; g++) {
    const L = ["glod","taage","rod"][g % 3], r = E.rng(g * 31 + 7), coll = {};
    const add = id => coll[id] = Math.min(E.deckLimit(id), (coll[id] || 0) + 1);
    ST.forEach(add); E.openPack(r, L, true, { first: KIN[L], coll }).forEach(add);
    const snap = Object.assign({}, coll), ids = E.openPack(r, L, false, { coll });
    if (ids.filter(id => !snap[id]).length < 4) few++;
    const commons = D.CARDS.filter(c => c.r === "c" && c.el === L && !c.sea && !c.set), missC = commons.filter(c => !snap[c.id]).map(c => c.id);
    ids.slice(0, 3).forEach(id => {
      if (D.BY[id].r === "u" && missC.some(m => !ids.includes(m))) badUp++;       // opgraderet, selv om der manglede en almindelig
      if (D.BY[id].r === "c" && snap[id] && missC.some(m => !ids.includes(m))) badMiss++; // kopi, selv om en manglende almindelig var ledig
    });
  }
  ok(few <= 6, "lyspakke 2 gav under 4 nye ånder i " + few + " af 300");
  ok(!badUp, "opgraderet til ualmindelig, mens en almindelig manglede: " + badUp);
  ok(!badMiss, "kopi af en almindelig, mens en manglende var ledig: " + badMiss);
}
// Nat 32 (0.51.0): fyrstrømmen — hvert vildt møde har præcis én beacon-bane; en åben bane dér rammer lygten +1 for begge sider.
{
  const V = require("../voyage.js"); let bad = 0;
  for (let g = 0; g < 200; g++) { const e = V.wildEncounter(1 + g % 5, E.rng(g + 1)); if (!e.lanes || e.lanes.filter(x => x === "beacon").length !== 1 || e.bounty !== 3) bad++; }
  ok(!bad, "vilde møder uden præcis én fyrstrøm/dusør: " + bad);
  const enc = Object.assign({}, V.wildEncounter(1, E.rng(5)), { lead: null }), L = enc.lanes.indexOf("beacon"), other = (L + 1) % 4;
  [[L, 3], [other, 2]].forEach(([slot, want]) => {
    const b = E.newBattle(["t1","t1","t1","t1","t1","t1","t1","t1","t1","t1","t1","t1"], enc, 3); E.startTurn(b);
    b.s[0].board[slot] = { id: "g1", a: 2, h: 5, mh: 5, el: "glod" }; const hp = b.s[1].hp; E.endTurn(b);
    ok(hp - b.s[1].hp === want, "spiller-ånd i bane " + slot + (slot === L ? " (fyr)" : "") + " ramte " + (hp - b.s[1].hp) + ", ventede " + want);
    const b2 = E.newBattle(["t1","t1","t1","t1","t1","t1","t1","t1","t1","t1","t1","t1"], enc, 3); b2.who = 1;
    b2.s[1].board[slot] = { id: "g1", a: 2, h: 5, mh: 5, el: "glod" }; const hp2 = b2.s[0].hp; E.endTurn(b2);
    ok(hp2 - b2.s[0].hp === want, "flok-ånd i bane " + slot + " ramte " + (hp2 - b2.s[0].hp) + ", ventede " + want);
  });
}
// Nat 33 (0.53.0): flokkens fører 👑 — står på brættet fra tur 1 (ikke i fyrstrømmen), slår ikke, rejser sig hel ved din tur, og når den falder, er kampen vundet.
{
  const V = require("../voyage.js"); let bad = 0, onBeacon = 0;
  for (let g = 0; g < 300; g++) {
    const enc = V.wildEncounter(1 + g % 5, E.rng(g + 11)), b = E.newBattle(["g1","g1","g2","g2","g3","g3","g4","g4","g5","g5","g1","g2"], enc, g + 1);
    const at = b.s[1].board.findIndex(u => u && u.lead);
    if (!enc.lead || at < 0 || b.s[1].board[at].id !== enc.lead || b.s[1].board[at].a !== 0) bad++;
    if (at >= 0 && enc.lanes[at] === "beacon") onBeacon++;
  }
  ok(!bad, "vilde møder uden fører på brættet: " + bad); ok(!onBeacon, "fører i fyrstrømmen: " + onBeacon);
  const enc = V.wildEncounter(1, E.rng(5)), b = E.newBattle(["g1","g1","g1","g1","g1","g1","g1","g1","g1","g1","g1","g1"], enc, 3); E.startTurn(b);
  const at = b.s[1].board.findIndex(u => u && u.lead), L = b.s[1].board[at];
  L.h = 1; b.who = 1; E.endTurn(b); E.startTurn(b);
  ok(b.s[1].board[at] && b.s[1].board[at].h === L.mh, "føreren rejser sig hel ved din tur (" + (b.s[1].board[at] || {}).h + "/" + L.mh + ")");
  b.s[0].board[at] = { id: "g1", a: 99, h: 5, mh: 5, el: "glod" }; E.endTurn(b);
  ok(b.over === "win" && b.scatter === 1, "føreren falder → flokken spredes (over=" + b.over + ")");
  // testkampen: føreren er flokkens midterste ånd efter liv (første gang skal førerjagten kunne lykkes) (0.61.0: testkampens vilde flok er altid spillerens første → { first: 1 }, en sværm)
  let mid = 0;
  for (let g = 0; g < 100; g++) { const e = V.wildEncounter(1, E.rng(g * 7 + 3), 0, { first: 1 }), bt = E.newBattle(["g1","g1","g2","g2","g3","g3","g4","g4","g5","g5","g1","g2"], e, g + 1, { test: 1 });
    const hs = e.deck.map(id => D.BY[id].h).sort((x, y) => x - y), u = bt.s[1].board.find(x => x && x.lead);
    if (u && u.h === hs[Math.floor(hs.length / 2)]) mid++; }
  ok(mid === 100, "testkampens fører er den midterste: " + mid + " af 100");
}
// 0.58.0: havets væddemål viser odds ("6 in 10 · ..."). De viste odds skal passe med den rigtige chance, og et tab af flamme giver glimmer.
{ const V = require("../voyage.js"), r = E.rng(36);
  V.EVENTS.forEach(ev => ev.ch.forEach(ch => { if (!ch.odds) return;
    let good = 0, N = 4000, flameNoGlim = 0;
    for (let i = 0; i < N; i++) { const S = E.newSave(); S.flames = 3; S.embers = 10; S.island = 1; S.voy = { to: 1, boon: null }; const res = ch.fx(S, r);
      if (res.card) good++; if (res.flameLost && S.embers <= 10) flameNoGlim++; }
    ok(Math.abs(good / N - ch.odds[0] / 10) < 0.03, ev.id + ": viste odds " + ch.odds[0] + "/10, målt " + (good / N).toFixed(3));
    ok(!flameNoGlim, ev.id + ": flamme tabt uden glimmer " + flameNoGlim + " gange"); })); }
{ const V = require("../voyage.js");
// 0.61.0 Swarm (nat 37): sværme har kun små almindelige ånder af flokkens lys, lavere lygte, aldrig i dybhavet; den første flok er altid en sværm.
{ let sw = 0, n = 0; const small = c => c.r === "c" && c.a > 0 && (c.c === 1 || (c.c === 2 && c.a <= 2));
  for (let g = 0; g < 400; g++) { const to = 1 + g % 4, e = V.wildEncounter(to, E.rng(g + 77)); n++; if (!e.swarm) continue; sw++;
    ok(e.deck.every(id => id === e.leader || (small(D.BY[id]) && D.BY[id].el === e.el)), "sværm: kun små ånder af flokkens lys");
    ok(e.hp === 7 + to * 2 + (e.leader ? 3 : 0) - 2 - 2 * to && e.hp > 0, "sværm: lygte 2 lavere pr. ø (" + e.hp + ")"); ok(e.lead && e.bounty === 3, "sværm: fører og dusør"); }
  ok(sw > n * 0.4 && sw < n * 0.6, "sværm: ca. halvdelen af flokkene (" + sw + "/" + n + ")");
  for (let g = 0; g < 50; g++) ok(V.wildEncounter(1, E.rng(g + 3), 0, { first: 1 }).swarm, "sværm: første flok er altid en sværm");
  console.log("sværm:", sw, "af", n); } }
// 0.61.1: starthånden har intet kort til 5+ lys, når bunken har et billigere at bytte med (også efter "New hand").
{ const decks = JSON.parse(fs.readFileSync(path.join(__dirname, "startdecks-nu.json"))); let bad = 0, n = 0;
  for (let g = 0; g < 600; g++) { const b = E.newBattle(decks[g % decks.length], g % 2 ? 1 : 0, g + 5); n++;
    if (b.s[0].hand.some(id => D.BY[id].c >= 5) && b.s[0].deck.some(id => D.BY[id].c <= 3)) bad++;
    E.startTurn(b); if (E.redraw(b) && b.s[0].hand.some(id => D.BY[id].c >= 5) && b.s[0].deck.some(id => D.BY[id].c <= 3)) bad++; }
  ok(!bad, "starthånd uden 5+-kort: " + bad + " fejl af " + n); }
console.log(fails ? fails + " fejl" : "alle tests ok"); process.exit(fails ? 1 : 0);
