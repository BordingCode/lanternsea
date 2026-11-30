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
