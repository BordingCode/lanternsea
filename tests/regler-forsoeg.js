// Regel-forsøg til tests/beslutninger.js — ændrer motoren KUN i testprocessen.
module.exports = {
  // Ubrugt lys gemmes: op til 1 lys overføres til næste tur.
  gem(E) {
    const st = E.startTurn, et = E.endTurn;
    E.endTurn = function (b) { const p = b.s[b.who]; p.gemt = Math.min(1, p.lys); return et(b); };
    E.startTurn = function (b) { st(b); const p = b.s[b.who]; p.lys += p.gemt || 0; p.gemt = 0; };
  },
};
const D = require("../cards.js");
const I0 = JSON.parse(JSON.stringify(D.ISLANDS[0]));
function isl(o) { return () => Object.assign(D.ISLANDS[0], JSON.parse(JSON.stringify(I0)), o); }
Object.assign(module.exports, {
  dive: isl({ trait: "dive" }),
  ashrunners: isl({ deck: ["g3","g3","g1","g1","t1","t1","r2","r2","n1","t2","n1","g2"] }),
  dive_ash: isl({ trait: "dive", deck: ["g3","g3","g1","g1","t1","t1","r2","r2","n1","t2","n1","g2"] }),
  dive_hp12: isl({ trait: "dive", hp: 12 }),
  dive_hp8: isl({ trait: "dive", hp: 8 }),
  dive_hp9: isl({ trait: "dive", hp: 9 }),
  dive_blid: isl({ trait: "dive", deck: ["n1","n1","g1","g1","t1","t1","r2","r2","t1","t2","n1","g2"] }),
  dive_blid2: isl({ trait: "dive", deck: ["n1","n1","g1","g1","t1","t1","r2","r2","t1","t2","n1","n1"] }),
  dive_blid2_hp12: isl({ trait: "dive", hp: 12, deck: ["n1","n1","g1","g1","t1","t1","r2","r2","t1","t2","n1","n1"] }),
  ingen: isl({ trait: undefined }),
  ash_hp12: isl({ hp: 12, deck: ["g3","g3","g1","g1","t1","t1","r2","r2","n1","t2","n1","g2"] }),
});
// Nat 12: Kelpwood (ø2) — mere spænding? (greedy 91 % / tænker 99 % med lysvalg-decks)
const I1 = JSON.parse(JSON.stringify(D.ISLANDS[1]));
function isl1(o) { return () => Object.assign(D.ISLANDS[1], JSON.parse(JSON.stringify(I1)), o); }
Object.assign(module.exports, {
  kelp19: isl1({ hp: 19 }),
  kelp22: isl1({ hp: 22 }),
  kelp_deck: isl1({ deck: ["r1","r2","r2","r3","r3","r3","r4","r4","r5","r5","g2","g3","r2","n1"] }),
  kelp_deck19: isl1({ hp: 19, deck: ["r1","r2","r2","r3","r3","r3","r4","r4","r5","r5","g2","g3","r2","n1"] }),
});
// Nat 14 (egen udvikling): forsøg der kræver en ÆNDRET motor-funktion (fx attackOf, som endTurn kalder internt).
// motor([[gammel, ny], …]) læser engine.js, erstatter tekst, kører den og kopierer det nye api ind i E.
function motor(repl, ekstra) {
  return (E, D) => {
    let src = require("fs").readFileSync(__dirname + "/../engine.js", "utf8");
    for (const [a, b] of repl) { if (!src.includes(a)) throw new Error("findes ikke i engine.js: " + a.slice(0, 60)); src = src.replace(a, b); }
    const m = { exports: {} }; new Function("module", "require", src)(m, id => require(id.replace("./", "../")));
    Object.assign(E, m.exports); if (ekstra) ekstra(E, D);
  };
}
const KIN_ALLE = "if (c.kw.flok) p.board.forEach(function (v, i) { if (v && i !== slot && D.shareLight(c, D.BY[v.id])) a++; });";
const KIN_NABO = n => "if (c.kw.flok) [slot - 1, slot + 1].forEach(function (i) { var v = p.board[i]; if (v && D.shareLight(c, D.BY[v.id])) a += " + n + "; });";
Object.assign(module.exports, {
  kin_nabo1: motor([[KIN_ALLE, KIN_NABO(1)]]),
  kin_nabo2: motor([[KIN_ALLE, KIN_NABO(2)]]),
  hp14: isl({ hp: 14 }),
  kin_nabo2_hp14: motor([[KIN_ALLE, KIN_NABO(2)]], () => isl({ hp: 14 })()),
});
// Nat 14: ø 1 med en vogter, der faktisk truer (flere 2-angreb), så placering betyder noget
Object.assign(module.exports, {
  oe1_traf: isl({ deck: ["t2","t2","g1","g1","t1","t1","r2","r2","g2","g2","n1","g3"] }),
  oe1_traf_hp12: isl({ hp: 12, deck: ["t2","t2","g1","g1","t1","t1","r2","r2","g2","g2","n1","g3"] }),
  oe1_traf_kin: motor([[KIN_ALLE, KIN_NABO(2)]], () => isl({ deck: ["t2","t2","g1","g1","t1","t1","r2","r2","g2","g2","n1","g3"] })()),
});
// Nat 24: "lygtefnug" (wisp) — en lille lysånd svæver i én bane på DIN side. Har du en ånd i banen, når din tur slutter, fanger du den.
// Dilemma: bloker vogterens planlagte kort ELLER fang fnugget. Varianter: hvor det dukker op × hvad det giver.
function wispRule(where, reward) {
  const PLACE = {
    fri: "var ok = [0,1,2,3].filter(function (k) { return !b.s[0].board[k] && !closed(b, k); });",
    modplan: "var pl = (b.plan || []).map(function (m) { return m.slot; }); var ok = [0,1,2,3].filter(function (k) { return !b.s[0].board[k] && !closed(b, k) && pl.indexOf(k) < 0; });",
    plan: "var pl = (b.plan || []).map(function (m) { return m.slot; }); var ok = [0,1,2,3].filter(function (k) { return !b.s[0].board[k] && !closed(b, k) && pl.indexOf(k) < 0 && !b.s[1].board[k]; });",
  }[where];
  const GIVE = {
    kort: "if (P.deck.length) P.hand.push(P.deck.shift());",
    skade: "damageHero(b, 1, 2);",
    lys: "P.wl = 1;",
  }[reward];
  return motor([
    ["if (si === 1) planFoe(b);", "if (si === 1) { planFoe(b); if (!b.over && b.turn >= 2) { " + PLACE + " b.wisp = ok.length ? ok[Math.floor(b.r() * ok.length)] : null; } }"],
    ["var me = b.who, o = 1 - me, P = b.s[me], O = b.s[o];", "var me = b.who, o = 1 - me, P = b.s[me], O = b.s[o]; if (me === 0 && b.wisp != null) { if (P.board[b.wisp]) { b.wc = (b.wc || 0) + 1; " + GIVE + " } b.wisp = null; } if (b.over) return;"],
    ["p.lys = Math.min(b.turn, MAXLYS);", "p.lys = Math.min(b.turn, MAXLYS) + (p.wl || 0); p.wl = 0;"],
  ]);
}
for (const w of ["fri", "modplan", "plan"]) for (const r of ["kort", "skade", "lys"]) module.exports["wisp_" + w + "_" + r] = wispRule(w, r);
// Nat 24: "blodpris" — én gang pr. tur må du lægge et kort, der koster 1 lys mere, end du har; din lygte betaler N liv.
// Tempo mod sikkerhed: et valg med en pris, som en ny spiller kan se (kortet er ikke længere bare gråt).
function blood(n) {
  return motor([
    ["D.BY[id].c <= p.lys;\n  }", "(D.BY[id].c <= p.lys || (b.blood && b.who === 0 && !p.oc && D.BY[id].c === p.lys + 1 && p.hp > b.blood));\n  }"],
    ["p.lys -= c.c; p.board[slot] = unit(id);", "p.lys -= c.c; p.board[slot] = unit(id); if (p.lys < 0) { p.lys = 0; p.oc = 1; damageHero(b, b.who, b.blood); }"],
    ["p.lys = Math.min(b.turn, MAXLYS);", "p.lys = Math.min(b.turn, MAXLYS); p.oc = 0;"],
    ["var b = { r: r, turn: 1,", "var b = { blood: " + n + ", r: r, turn: 1,"],
  ]);
}
module.exports.blod2 = blood(2); module.exports.blod3 = blood(3); module.exports.blod1 = blood(1);
module.exports.blod4 = blood(4); module.exports.blod5 = blood(5);
// Variant: kortet, der er betalt med blod, er "svagt" den tur, det lander (angriber ikke før næste tur).
function bloodDim(n) {
  return motor([
    ["D.BY[id].c <= p.lys;\n  }", "(D.BY[id].c <= p.lys || (b.blood && b.who === 0 && !p.oc && D.BY[id].c === p.lys + 1 && p.hp > b.blood));\n  }"],
    ["p.lys -= c.c; p.board[slot] = unit(id);", "p.lys -= c.c; p.board[slot] = unit(id); if (p.lys < 0) { p.lys = 0; p.oc = 1; p.board[slot].dim = 1; damageHero(b, b.who, b.blood); }"],
    ["p.lys = Math.min(b.turn, MAXLYS);", "p.lys = Math.min(b.turn, MAXLYS); p.oc = 0; p.board.forEach(function (u) { if (u) delete u.dim; });"],
    ["var u = P.board[i]; if (!u) continue;", "var u = P.board[i]; if (!u || u.dim) continue;"],
    ["var b = { r: r, turn: 1,", "var b = { blood: " + n + ", r: r, turn: 1,"],
  ]);
}
module.exports.blodsvag2 = bloodDim(2); module.exports.blodsvag3 = bloodDim(3);
// Nat 32 (forskning: moeder-der-kraever-valg.md): havbund i de vilde møder — baner med en regel, der gælder begge sider.
// beacon: åben bane rammer lygten +1 · reef: ånd der lander får +1 liv. Kun via WILD=1.
function vildBaner(fn, hp) {
  return () => { const V = require("../voyage.js"), w0 = V.wildEncounter; V.wildEncounter = function (to, r, dark) { const e = w0(to, r, dark); e.lanes = fn(r); if (hp) e.hp += hp; return e; }; };
}
const tom = () => [null, null, null, null];
const en = k => r => { const L = tom(); L[Math.floor(r() * 4)] = k; return L; };
const to = (a, b) => r => { const L = tom(), i = Math.floor(r() * 4); let j = Math.floor(r() * 3); if (j >= i) j++; L[i] = a; L[j] = b; return L; };
Object.assign(module.exports, {
  v_beacon: vildBaner(en("beacon")), v_reef: vildBaner(en("reef")), v_beacon_reef: vildBaner(to("beacon", "reef")),
  v_2beacon: vildBaner(to("beacon", "beacon")),
  v_hp2: vildBaner(tom, 2), v_beacon_hp2: vildBaner(en("beacon"), 2), v_beacon_reef_hp2: vildBaner(to("beacon", "reef"), 2),
  v_2beacon_hp2: vildBaner(to("beacon", "beacon"), 2),
});
// Sværere flok: hp-tillæg + ualmindelige i puljen (som 'to >= 2').
function vildStaerk(fn, hp, to) {
  return () => { const V = require("../voyage.js"), w0 = V.wildEncounter; V.wildEncounter = function (t, r, dark) { const e = w0(to || t, r, dark); e.lanes = fn(r); e.hp = 7 + t * 2 + (hp || 0); return e; }; };
}
Object.assign(module.exports, {
  s_hp4: vildStaerk(tom, 4), s_hp6: vildStaerk(tom, 6), s_u: vildStaerk(tom, 0, 2), s_u_hp3: vildStaerk(tom, 3, 2), s_u_hp5: vildStaerk(tom, 5, 2),
  s_u_hp3_b: vildStaerk(en("beacon"), 3, 2), s_u_hp3_br: vildStaerk(to("beacon", "reef"), 3, 2), s_u_hp5_br: vildStaerk(to("beacon", "reef"), 5, 2),
  s_hp6_br: vildStaerk(to("beacon", "reef"), 6), s_hp6_b: vildStaerk(en("beacon"), 6),
});
// Nat 37 (forskningsnat: placering, der betyder noget): "skrå ånder" — nogle fjender slår skråt (pil på kortet) ind mod midten.
// Deres slag rammer nabobanen; ånden overfor dem kan slå dem uden modslag. Hvem: vælges af fn(card).
function skraa(fn, ud) {
  return motor([
    ["var v = O.board[i];\n", "var ti = i + (u.dg || 0); var v = O.board[ti];\n"],
    ["var back = attackOf(O, i);\n        var killed = damageUnit(b, o, i, a);", "var back = (O.board[ti] && O.board[ti].dg) ? 0 : attackOf(O, ti);\n        var killed = damageUnit(b, o, ti, a);"],
    ["p.lys -= c.c; p.board[slot] = unit(id);", "p.lys -= c.c; p.board[slot] = unit(id); if (b.who === 1 && global.SKRAA(c)) p.board[slot].dg = " + (ud ? "slot < 2 ? -1 : 1; if (slot === 0 || slot === 3) p.board[slot].dg = slot === 0 ? 1 : -1;" : "slot < 2 ? 1 : -1;")],
  ], () => { global.SKRAA = fn; });
}
Object.assign(module.exports, {
  skraa_lige: skraa(c => c.c % 2 === 0), skraa_alle: skraa(() => true), skraa_halv: skraa(c => c.c % 2 === 0 && c.r === "c"),
});
// Nat 37: "klumpede trusler" — flokken sender færre, men større ånder (én pr. tur, +N/+N), så én bane truer meget og de andre lidt.
function klump(n, k) {
  return motor([
    ["function planFoe(b) {\n    b.plan = b.over ? [] : chooseMoves(b, 1, Math.min(b.turn, MAXLYS)); b.pincer = 0;", "function planFoe(b) {\n    b.plan = b.over ? [] : chooseMoves(b, 1, Math.min(b.turn, MAXLYS)); b.pincer = 0; if (b.klump) b.plan = b.plan.slice(0, " + (k || 1) + ");"],
    ["p.lys -= c.c; p.board[slot] = unit(id);", "p.lys -= c.c; p.board[slot] = unit(id); if (b.who === 1 && b.klump) { p.board[slot].a += " + n + "; p.board[slot].h += " + n + "; p.board[slot].mh += " + n + "; }"],
    ["var b = { r: r, turn: 1,", "var b = { klump: !!isl.wild, r: r, turn: 1,"],
  ]);
}
Object.assign(module.exports, { klump1: klump(1), klump2: klump(2), klump1_2: klump(1, 2), klump2_2: klump(2, 2) });
// "glas": én ånd pr. tur med +N angreb men samme liv — stor trussel i ÉN bane, som enhver blokker kan stoppe.
function glas(n, k) {
  return motor([
    ["function planFoe(b) {\n    b.plan = b.over ? [] : chooseMoves(b, 1, Math.min(b.turn, MAXLYS)); b.pincer = 0;", "function planFoe(b) {\n    b.plan = b.over ? [] : chooseMoves(b, 1, Math.min(b.turn, MAXLYS)); b.pincer = 0; if (b.klump) b.plan = b.plan.slice(0, " + (k || 1) + ");"],
    ["p.lys -= c.c; p.board[slot] = unit(id);", "p.lys -= c.c; p.board[slot] = unit(id); if (b.who === 1 && b.klump) { p.board[slot].a += " + n + "; }"],
    ["var b = { r: r, turn: 1,", "var b = { klump: !!isl.wild, r: r, turn: 1,"],
  ]);
}
Object.assign(module.exports, { glas1: glas(1), glas2: glas(2), glas2_2: glas(2, 2), glas3: glas(3) });
// Nat 37 — kandidat B "rækkevidde": nogle fjender slår OGSÅ ånden på pladsen til højre (kun ånder, ikke lygten). Rødt felt i planen.
function raekke(fn, dir) {
  return motor([
    ["      } else { var bc = laneIs(b, i, \"beacon\")", "      } if (me === 1 && u.rk && P.board[i] !== undefined) { var nj = i + " + (dir || 1) + "; if (nj >= 0 && nj < SLOTS && O.board[nj]) damageUnit(b, o, nj, a); } if (v) {} else { var bc = laneIs(b, i, \"beacon\")"],
    ["p.lys -= c.c; p.board[slot] = unit(id);", "p.lys -= c.c; p.board[slot] = unit(id); if (b.who === 1 && global.RK(c)) p.board[slot].rk = 1;"],
  ], () => { global.RK = fn; });
}
// Kandidat F "yndlingsbane": nogle af DINE kort får +1/+1, når de lander i deres bane (kant = 0/3, midte = 1/2).
function yndling(fn, n) {
  return motor([
    ["p.lys -= c.c; p.board[slot] = unit(id);", "p.lys -= c.c; p.board[slot] = unit(id); var yb = b.who === 0 ? global.YB(c) : null; if (yb && (yb === 'kant') === (slot === 0 || slot === 3)) { p.board[slot].a += " + (n || 1) + "; p.board[slot].h += " + (n || 1) + "; p.board[slot].mh += " + (n || 1) + "; }"],
  ], () => { global.YB = fn; });
}
Object.assign(module.exports, {
  rk_lige: raekke(c => c.c % 2 === 0), rk_alle: raekke(() => true), rk_halv: raekke(c => c.r === "c" && c.c % 2 === 1),
  yb_23: yndling(c => c.c === 2 ? "kant" : c.c === 3 ? "midte" : null), yb_alle: yndling(c => c.c % 2 ? "midte" : "kant"),
  yb_23_2: yndling(c => c.c === 2 ? "kant" : c.c === 3 ? "midte" : null, 2),
});
// Kandidat D "sprøjt": når en sprøjt-fjende rammer din ånd, tager naboerne N skade (spred dig ↔ Rally/duo vil have dig samlet).
function sproejt(fn, n) {
  return motor([
    ["var killed = damageUnit(b, o, i, a);", "var killed = damageUnit(b, o, i, a); if (me === 1 && u.sp) [i - 1, i + 1].forEach(function (j) { if (O.board[j]) damageUnit(b, o, j, " + (n || 1) + "); });"],
    ["p.lys -= c.c; p.board[slot] = unit(id);", "p.lys -= c.c; p.board[slot] = unit(id); if (b.who === 1 && global.SP(c)) p.board[slot].sp = 1;"],
  ], () => { global.SP = fn; });
}
// Kandidat C "strøm": nogle fjender glider én bane (mod midten) ved starten af deres tur, før de slår. Pil i planen.
function stroem(fn) {
  return motor([
    ["var draws = b.who === 1 && b.trait === \"night\" ? 2 : 1;", "if (b.who === 1) { var BB = p.board; for (var q = 0; q < SLOTS; q++) { var uu = BB[q]; if (uu && uu.mv && !uu.lead && !uu.moved) { var tq = q + uu.mv; if (tq >= 0 && tq < SLOTS && !BB[tq]) { BB[tq] = uu; BB[q] = null; uu.moved = 1; } } } BB.forEach(function (x) { if (x) delete x.moved; }); }\n    var draws = b.who === 1 && b.trait === \"night\" ? 2 : 1;"],
    ["p.lys -= c.c; p.board[slot] = unit(id);", "p.lys -= c.c; p.board[slot] = unit(id); if (b.who === 1 && global.MV(c)) p.board[slot].mv = slot < 2 ? 1 : -1;"],
  ], () => { global.MV = fn; });
}
Object.assign(module.exports, {
  sp_lige: sproejt(c => c.c % 2 === 0), sp_alle: sproejt(() => true), sp_alle2: sproejt(() => true, 2),
  st_lige: stroem(c => c.c % 2 === 0), st_alle: stroem(() => true),
});
// Nat 37 — Into the Breach-princippet "flyt fjendens angreb": SKUB. Når et skub-kort lander overfor en fjende, glider fjenden én bane
// (højre, ellers venstre) til en tom plads. Før Ambush (et skub undgår fælden). Føreren kan ikke skubbes (valgfrit: fører=1).
function skub(fn, forer) {
  return motor([
    ["var opp = b.s[1 - b.who].board[slot], amb", "var OB = b.s[1 - b.who].board, ou = OB[slot]; if (b.who === 0 && ou && global.SK(c) && (" + (forer ? "true" : "!ou.lead") + ")) { var tt = [slot + 1, slot - 1].filter(function (t) { return t >= 0 && t < SLOTS && !OB[t] && !closed(b, t); })[0]; if (tt != null) { OB[tt] = ou; OB[slot] = null; ev(b, { t: \"push\", slot: slot, to: tt }); } }\n    var opp = b.s[1 - b.who].board[slot], amb"],
  ], () => { global.SK = fn; });
}
Object.assign(module.exports, {
  skub_taage: skub(c => c.el === "taage"), skub_2: skub(c => c.c === 2), skub_alle: skub(() => true), skub_23: skub(c => c.c === 2 || c.c === 3),
  skub_2f: skub(c => c.c === 2, 1),
});
// Nat 37 — knaphed: "bred flok" (flere, mindre trusler end du kan dække). Flokkens bunke = kun 1–2-lys almindelige; lygte ±hp.
function bred(hp, maxc) {
  return () => { const V = require("../voyage.js"), w0 = V.wildEncounter; V.wildEncounter = function (to, r, dark) { const e = w0(to, r, dark);
    const small = D.CARDS.filter(c => !c.sea && !c.set && c.r === "c" && c.c <= (maxc || 2) && c.el === (e.el === "dyb" ? "taage" : e.el) && c.a > 0);
    if (small.length) e.deck = e.deck.map((id, k) => small[k % small.length].id); e.hp += hp || 0;
    e.lead = e.deck.slice().sort((x, y) => (D.BY[y].h - D.BY[x].h) || (D.BY[y].a - D.BY[x].a))[0]; return e; }; };
}
Object.assign(module.exports, { bred: bred(0), bred_m2: bred(-2), bred1: bred(0, 1), bred1_p2: bred(2, 1) });
function bredH(hp, andel) {
  return () => { const V = require("../voyage.js"), w0 = V.wildEncounter; V.wildEncounter = function (to, r, dark) { const e = w0(to, r, dark);
    const small = D.CARDS.filter(c => !c.sea && !c.set && c.c === 1 && c.a > 0 && (c.el === e.el || (c.id === "n1" && e.el === "glod")));
    const fill = D.CARDS.filter(c => !c.sea && !c.set && c.c === 1 && c.a > 0);
    const pool = small.length >= 2 ? small : small.concat(fill.filter(c => small.indexOf(c) < 0)).slice(0, 3);
    e.deck = e.deck.map((id, k) => k % 10 < andel * 10 ? pool[k % pool.length].id : id); e.hp += hp || 0;
    if (!global.BEHOLD_FOERER) e.lead = e.deck.slice().sort((x, y) => (D.BY[y].h - D.BY[x].h) || (D.BY[y].a - D.BY[x].a))[0]; return e; }; };
}
Object.assign(module.exports, { bredh_m2: bredH(-2, 1), bredh_halv: bredH(0, 0.5), bredh_70: bredH(0, 0.7), bredh: bredH(0, 1) });
// som bredH, men føreren er den oprindelige flok-fører (sejere end en 1-lys-ånd)
function bredF(hp, andel) { return () => { global.BEHOLD_FOERER = 1; bredH(hp, andel)(); }; }
Object.assign(module.exports, { bredf: bredF(0, 1), bredf_m2: bredF(-2, 1), bredf_p2: bredF(2, 1), bredf_80: bredF(0, 0.8) });
Object.assign(module.exports, { v_hpm2: vildBaner(en("beacon"), -2) });
// Sværm v2: flokkens eget lys, almindelige 1-lys (angreb>0) + 2-lys med angreb ≤2; føreren som før.
function svaerm(hp, opt) {
  opt = opt || {};
  return () => { const V = require("../voyage.js"), w0 = V.wildEncounter; V.wildEncounter = function (to, r, dark) { const e = w0(to, r, dark);
    const el = e.el === "dyb" ? null : e.el; if (!el) return e;
    const pool = D.CARDS.filter(c => !c.sea && !c.set && c.r === "c" && c.el === el && c.a > 0 && (c.c === 1 || (c.c === 2 && c.a <= 2 && !opt.kun1)));
    e.deck = e.deck.map((id, k) => pool[Math.floor(r() * pool.length)].id); e.hp += hp || 0; e.swarm = 1; return e; }; };
}
Object.assign(module.exports, { sv: svaerm(0), sv_m2: svaerm(-2), sv_m1: svaerm(-1) });
function svaermTo(per) { return () => { svaerm(0)(); const V = require("../voyage.js"), w1 = V.wildEncounter; V.wildEncounter = function (to, r, dark) { const e = w1(to, r, dark); e.hp -= per * to; return e; }; }; }
Object.assign(module.exports, { svt2: svaermTo(2), svt3: svaermTo(3) });
// Nat 37: starthånden har intet kort til ≥N lys (byttes med det billigste ≤3 i bunken, som ligger øverst blandt de resterende).
function startHaand(n) {
  return motor([["function fairHand(p) {\n", "function fairHand(p) {\n    for (var q = 0; q < p.hand.length; q++) if (D.BY[p.hand[q]].c >= " + n + ") { var jj = -1; for (var z = 0; z < p.deck.length; z++) if (D.BY[p.deck[z]].c <= 3 && (jj < 0 || D.BY[p.deck[z]].c < D.BY[p.deck[jj]].c)) jj = z; if (jj >= 0) { var tq = p.hand[q]; p.hand[q] = p.deck[jj]; p.deck[jj] = tq; } }\n"]]);
}
Object.assign(module.exports, { hand5: startHaand(5), hand6: startHaand(6) });
