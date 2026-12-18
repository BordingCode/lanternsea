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
