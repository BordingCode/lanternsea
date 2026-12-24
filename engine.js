// Ren spillogik — ingen DOM. Testes i node (tests/).
(function (root) {
  var D = typeof module !== "undefined" ? require("./cards.js") : root.DATA;
  var SLOTS = 4, MAXLYS = 8;

  function rng(seed) { var s = seed >>> 0 || 1; return function () { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 100000) / 100000; }; }
  function shuffle(a, r) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  function unit(id) { var c = D.BY[id]; return { id: id, a: c.a, h: c.h, mh: c.h, shield: !!c.kw.taage, el: c.el }; }
  function side(deck, hp, r) {
    var d = shuffle(deck.slice(), r);
    return { hp: hp, mhp: hp, deck: d, hand: d.splice(0, 4), board: [null, null, null, null], lys: 0, echoed: {} };
  }
  // Nøgleord inkl. dem en vogter-evne giver dens ånder (Deepreach, 0.15.0).
  var TRAITKW = { lure: ["ambush", 1], echoes: ["echo", 1], hunger: ["sluger", 1], abyss: ["glow", 1] };
  function kwOf(b, si, id, k) {
    var n = D.BY[id].kw[k] || 0, t = si === 1 && b && TRAITKW[b.trait];
    if (t && t[0] === k) n = Math.max(n, t[1]);
    return n;
  }
  // Hvilket hav er aktivt: D.ISLANDS peger på havets øer (motoren og testene læser D.ISLANDS).
  function setSea(sea) { var S0 = D.SEAS[sea] || D.SEAS[0]; D.ISLANDS = S0.islands; D.STARLIT = S0.id === "dark" ? D.STARLIT0 : []; D.SEA = S0; }
  // island: index i D.ISLANDS eller et møde-objekt {hp, deck, trait}. opt (valgfri): {hp: ±lygteliv, draw: ekstra startkort}.
  function newBattle(playerDeck, island, seed, opt) {
    var r = rng(seed || Date.now()); opt = opt || {};
    var isl = typeof island === "number" ? D.ISLANDS[island] : island;
    var b = { r: r, turn: 1, who: 0, over: null, log: [], plan: null, trait: isl.trait || null, dark: isl.dark || 0, lanes: isl.lanes || null,
      s: [side(playerDeck, Math.max(1, 15 + (opt.hp || 0)), r), side(isl.deck, isl.hp, r)] };
    if (opt.lesson) { lessonOrder(b.s[0]); b.lesson = 1; b.trait = null; }
    // ^ første kamp: vogterens evne kommer først næste gang (ét begreb ad gangen)
    // 0.41.0 (nat 27, forskning: introducér → test): kampen efter lektionen får samme dilemma-tur, men uden hjælpetekst.
    // Har modstanderen færre end tre 1-lys-ånder (én går ofte i tur 1), lægges dens eget lys' små almindelige i bunken — så dilemmaet sker HVER gang (lektion nat 24).
    if (opt.test) { b.test = 1; testOnes(b.s[1]); }
    for (var k = 0; k < (opt.draw || 0) && b.s[0].deck.length; k++) b.s[0].hand.push(b.s[0].deck.shift());
    fairHand(b.s[0]);
    // Darkness V — Deep Night: vogteren starter med 2 ekstra kort på hånden.
    if (b.dark >= 5) for (var x = 0; x < 2 && b.s[1].deck.length; x++) b.s[1].hand.push(b.s[1].deck.shift());
    // Darkness II — Vanguard: vogteren starter med sin billigste ånd på brættet (på en tilfældig åben plads).
    if (b.dark >= 2 && b.s[1].hand.some(function (id) { return D.BY[id].c <= 2; })) {
      var F = b.s[1], lo = 0; F.hand.forEach(function (id, k) { if (D.BY[id].c < D.BY[F.hand[lo]].c) lo = k; });
      var open = [0, 1, 2, 3].filter(function (k) { return !closed(b, k); }), at = open[Math.floor(r() * open.length)];
      F.board[at] = unit(F.hand.splice(lo, 1)[0]);
    }
    // 0.53.0 (nat 33, dommer: "kampene er i praksis ét åbent-bane-puslespil — giv mål ud over at blokere baner"): en vild flok har en
    // fører 👑, der står på brættet fra tur 1 (ikke i fyrstrømmen). Fæld den, og flokken spredes = sejr. To veje til sejr → et valg hver tur:
    // jag føreren (den står fast og slår igen) eller bloker og ram lygten.
    if (isl.lead) {
      // Testkampen (første vilde møde): føreren er flokkens MIDTERSTE ånd (efter liv) — første gang skal "fæld føreren" kunne lykkes.
      // Målt nat 33 (testkamp, 400 kampe): sejeste → tilfældig 70 / tænker 99; svageste → 91 / 99 (ingen valg); midterste → 82 / 100, kløft tænker−grådig 17.
      var lead0 = opt.test && !isl.swarm ? isl.deck.slice().sort(function (x, y) { return (D.BY[x].h - D.BY[y].h) || (D.BY[x].a - D.BY[y].a) || (x < y ? -1 : 1); })[Math.floor(isl.deck.length / 2)] : isl.lead;
      // 0.61.0: i en sværm (alle ånder små) er føreren den, mødet har vist — flokkens sejeste (ikke den midterste lille).
      var FL = b.s[1], hx = FL.hand.indexOf(lead0), dx = FL.deck.indexOf(lead0);
      var lid = hx >= 0 ? FL.hand.splice(hx, 1)[0] : dx >= 0 ? FL.deck.splice(dx, 1)[0] : lead0;
      var free = [0, 1, 2, 3].filter(function (k) { return !closed(b, k) && !FL.board[k] && !laneIs(b, k, "beacon"); });
      if (free.length) { var lu = unit(lid); lu.lead = 1; lu.a = 0; FL.board[free[Math.floor(r() * free.length)]] = lu; b.lead = lid; } // føreren slår ikke — den vogter (prøvet med angreb: tilfældig 78 → 43 %)
    }
    planFoe(b);
    return b;
  }
  // 0.9.6 (dommer): tur 1 har 1 lys — har du et 1-lys-kort i decket, er der mindst ét på starthånden.
  // Det dyreste kort på hånden byttes med det første billige i decket (og decket blandes ikke om).
  function fairHand(p) {
    // 0.61.1 (nat 37, dommer: "dyre kort (fx 7 lys) sidder fast i hånden"): starthånden har intet kort til 5+ lys — 31 % af starthænderne
    // havde ét, og en vild kamp slutter oftest i tur 3. Det byttes med bunkens billigste kort til ≤3 lys (kommer måske senere i kampen).
    for (var q = 0; q < p.hand.length; q++) if (D.BY[p.hand[q]].c >= 5) {
      var jj = -1; for (var z = 0; z < p.deck.length; z++) if (D.BY[p.deck[z]].c <= 3 && (jj < 0 || D.BY[p.deck[z]].c < D.BY[p.deck[jj]].c)) jj = z;
      if (jj >= 0) { var tq = p.hand[q]; p.hand[q] = p.deck[jj]; p.deck[jj] = tq; }
    }
    if (p.hand.some(function (id) { return D.BY[id].c <= 1; })) return;
    var j = -1; for (var i = 0; i < p.deck.length; i++) if (D.BY[p.deck[i]].c <= 1) { j = i; break; }
    if (j < 0 || !p.hand.length) return;
    var hi = 0; p.hand.forEach(function (id, k) { if (D.BY[id].c > D.BY[p.hand[hi]].c) hi = k; });
    var t = p.hand[hi]; p.hand[hi] = p.deck[j]; p.deck[j] = t;
  }
  // Første kamp (0.25.0, nat 17 — forskning: viden/foerste-kamp.md). Som Hearthstones tutorial er trækket ikke tilfældigt:
  // starthånden får en kurve (1 + 2 + 2 + ≤3 lys, gerne samme lys, så Kin/Kindle ses), og de første 6 kort i decket
  // stiger i pris én tur ad gangen. Kort til 5+ lys lægges nederst — de sidder ikke fast i hånden i din første kamp.
  function testOnes(F) {
    var all = F.deck.concat(F.hand), cnt = {};
    all.forEach(function (id) { var e = D.BY[id].el; cnt[e] = (cnt[e] || 0) + 1; });
    var el = Object.keys(cnt).sort(function (x, y) { return cnt[y] - cnt[x]; })[0];
    // kun ånder der kan slå (a ≥ 1): en 0-angrebs-ånd i den ene bane er ingen trussel, og så er dilemmaet falsk (skærmbillede nat 27: Mossprout 0/3)
    var small = D.CARDS.filter(function (c) { return c.c === 1 && c.r === "c" && c.el === el && !c.star && c.a >= 1; }).map(function (c) { return c.id; });
    for (var i = 0; all.filter(function (id) { return D.BY[id].c === 1 && D.BY[id].a >= 1; }).length < 3 && small.length && i < 3; i++) { var id = small[i % small.length]; F.deck.push(id); all.push(id); }
  }
  function lessonOrder(p) {
    var all = p.hand.concat(p.deck), r = function (id) { return D.BY[id].c; }, out = [];
    var cnt = {}; all.forEach(function (id) { D.lights(D.BY[id]).forEach(function (e) { cnt[e] = (cnt[e] || 0) + 1; }); });
    var main = Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a]; })[0];
    function take(f, f2) {
      var n0 = out.length; pick(f); if (out.length === n0 && f2) pick(f2);
    }
    function pick(f) {
      var best = -1, sc = function (id) { return (D.hasLight(D.BY[id], main) ? 10 : 0) + (out.length === 3 ? r(id) : 0); }; // samme lys først; 4. kort på hånden: det dyreste der passer
      all.forEach(function (id, k) { if (f(r(id)) && (best < 0 || sc(id) > sc(all[best]))) best = k; });
      if (best >= 0) out.push(all.splice(best, 1)[0]);
    }
    var eq = function (n) { return function (c) { return c === n; }; }, le = function (n) { return function (c) { return c <= n; }; };
    [[le(1)], [eq(2), le(2)], [eq(2), le(2)], [eq(3), le(3)], [le(2)], [le(3)], [le(2)], [le(3)]].forEach(function (t) { take(t[0], t[1]); });
    var big = all.filter(function (id) { return r(id) >= 5; }), mid = all.filter(function (id) { return r(id) < 5; });
    var seq = out.concat(mid, big);
    p.hand = seq.slice(0, p.hand.length); p.deck = seq.slice(p.hand.length);
  }
  function firstFight() { return { lesson: 1 }; }
  // Ny hånd (0.20.0, dommer: "dyre kort hænger i hånden"): én gang pr. kamp, i tur 1, før du har lagt noget.
  // Hele hånden blandes tilbage i decket, og lige så mange kort trækkes igen (fairHand gælder stadig).
  function canRedraw(b) { return !b.over && b.turn === 1 && b.who === 0 && !b.redrawn && !b.log.some(function (e) { return e.t === "play" && e.si === 0; }); }
  function redraw(b) {
    if (!canRedraw(b)) return false;
    var p = b.s[0], n = p.hand.length; b.redrawn = true;
    p.deck = shuffle(p.deck.concat(p.hand), b.r); p.hand = p.deck.splice(0, n); fairHand(p);
    ev(b, { t: "redraw", si: 0 }); return true;
  }
  function ev(b, e) { b.log.push(e); }
  function damageUnit(b, si, slot, n) {
    var u = b.s[si].board[slot]; if (!u || n <= 0) return false;
    if (u.shield) { u.shield = false; ev(b, { t: "dodge", si: si, slot: slot }); return false; }
    u.h -= n; ev(b, { t: "hit", si: si, slot: slot, n: n });
    if (u.h <= 0) {
      b.s[si].board[slot] = null; ev(b, { t: "die", si: si, slot: slot, id: u.id });
      if (si === 1 && u.lead && !b.over) { b.over = "win"; b.scatter = 1; ev(b, { t: "over", res: "win", scatter: 1 }); } // 0.53.0: føreren falder → flokken spredes
      onDeath(b, si, u); return true;
    }
    return false;
  }
  // Deep (0.15.0): Echo (første gang den dør i kampen → tilbage på hånden), Afterglow N (N skade på fjendens lygte), Feast (vogter-evne).
  function onDeath(b, si, u) {
    var P = b.s[si];
    if (kwOf(b, si, u.id, "echo") && !P.echoed[u.id]) { P.echoed[u.id] = 1; P.hand.push(u.id); ev(b, { t: "echo", si: si, id: u.id }); }
    var g = kwOf(b, si, u.id, "glow");
    if (g && !b.over) { ev(b, { t: "glow", si: si, n: g }); damageHero(b, 1 - si, g); }
    if (si === 0 && b.trait === "feast" && !b.over && b.s[1].hp < b.s[1].mhp) { b.s[1].hp = Math.min(b.s[1].mhp, b.s[1].hp + 2); ev(b, { t: "heal", si: 1, n: 2 }); }
  }
  function damageHero(b, si, n, bcn) {
    b.s[si].hp -= n; ev(b, bcn ? { t: "face", si: si, n: n, bcn: bcn } : { t: "face", si: si, n: n });
    if (b.s[si].hp <= 0 && !b.over) { b.over = si === 1 ? "win" : "lose"; ev(b, { t: "over", res: b.over }); }
  }
  function startTurn(b) {
    var p = b.s[b.who];
    p.lys = Math.min(b.turn, MAXLYS);
    p.board.forEach(function (u) { if (u) delete u.dr; });
    // 0.53.0: flokkens fører 👑 rejser sig hel ved starten af din tur — den skal fældes på ÉN tur (Spark + angreb, Kin, Rally …).
    if (b.who === 0) b.s[1].board.forEach(function (u, k) { if (u && u.lead && u.h < u.mh) { u.h = u.mh; ev(b, { t: "lheal", si: 1, slot: k }); } });
    var draws = b.who === 1 && b.trait === "night" ? 2 : 1;
    if (!(b.turn === 1 && b.who === 0)) for (var k = 0; k < draws; k++) { if (p.deck.length) p.hand.push(p.deck.shift()); else damageHero(b, b.who, 1); }
  }
  // Drift (0.26.0, nat 18 — plateau-reglen: en mekanik med et valg): for 1 lys glider en af dine ånder til en tom nabo-plads,
  // én gang pr. ånd pr. tur. Svaret på vogterens synlige plan: flyt en blokker foran det, der kommer, eller væk fra et for stort slag,
  // eller ind ved siden af en Rally-ånd. Ingen Ambush ved drift (den rammer kun ånder, der lander). Slås til med b.drift.
  function canDrift(b, from, to) {
    var p = b.s[b.who], u = p.board[from];
    return !!b.drift && !b.over && b.who === 0 && !!u && !u.dr && Math.abs(from - to) === 1 && to >= 0 && to < SLOTS && !p.board[to] && !closed(b, to) && p.lys >= 1;
  }
  function drift(b, from, to) {
    if (!canDrift(b, from, to)) return false;
    var p = b.s[b.who], u = p.board[from]; p.board[from] = null; p.board[to] = u; u.dr = 1; p.lys -= 1;
    ev(b, { t: "drift", si: b.who, from: from, to: to }); return true;
  }
  function laneIs(b, slot, k) { return !!b.lanes && b.lanes[slot] === k; }
  function closed(b, slot) { return b.trait === "gale" && slot === 0; }
  function canPlay(b, hi, slot) {
    var p = b.s[b.who], id = p.hand[hi];
    return !b.over && id != null && slot >= 0 && slot < SLOTS && !closed(b, slot) && !p.board[slot] && D.BY[id].c <= p.lys;
  }
  function play(b, hi, slot) {
    if (!canPlay(b, hi, slot)) return false;
    var p = b.s[b.who], id = p.hand.splice(hi, 1)[0], c = D.BY[id];
    p.lys -= c.c; p.board[slot] = unit(id); ev(b, { t: "play", si: b.who, slot: slot, id: id });
    // Havbund (nat 32, forskning: viden/moeder-der-kraever-valg.md): Reef — en ånd, der lander her (begge sider), får +1 liv.
    if (laneIs(b, slot, "reef")) { p.board[slot].h++; p.board[slot].mh++; ev(b, { t: "reef", si: b.who, slot: slot }); }
    // Ambush: en ånd overfor rammer den, der lander (svaret på vogterens synlige plan).
    var opp = b.s[1 - b.who].board[slot], amb = opp && kwOf(b, 1 - b.who, opp.id, "ambush");
    if (amb) { ev(b, { t: "ambush", si: 1 - b.who, slot: slot }); if (damageUnit(b, b.who, slot, amb)) return true; }
    // Kindle (0.21.0, nat 15): dine Kindle-ånder med samme lys vokser +1/+1, når du lægger en ny ånd — højst 3 gange.
    // Et aktivt valg: læg Kindle-ånden først, beskyt den, og spil flere billige kort af dets lys.
    p.board.forEach(function (v, j) { if (v && j !== slot && D.BY[v.id].kw.kindle && (v.kd || 0) < 3 && D.shareLight(D.BY[v.id], c)) { v.kd = (v.kd || 0) + 1; v.a++; v.h++; v.mh++; ev(b, { t: "kindle", si: b.who, slot: j, from: slot }); } });
    // Shine (Starfall): naboerne i din egen række får +N/+N.
    if (c.kw.shine) [slot - 1, slot + 1].forEach(function (j) { var v = p.board[j]; if (v) { v.a += c.kw.shine; v.h += c.kw.shine; v.mh += c.kw.shine; ev(b, { t: "shine", si: b.who, slot: j, n: c.kw.shine }); } });
    // Duo (0.35.0): kun DINE ånder kender deres duo-partner. Lander den ene LIGE VED SIDEN AF den anden: begge +1/+1.
    if (b.who === 0 && !b.noDuo) D.duosOf(id).forEach(function (d) {
      var pid = D.partner(d, id), u = p.board[slot];
      for (var j = slot - 1; j <= slot + 1; j += 2) { var v = p.board[j]; if (v && v.id === pid) { u.a++; u.h++; u.mh++; v.a++; v.h++; v.mh++; ev(b, { t: "duo", si: 0, slot: slot, from: j, duo: d.id }); break; } }
    });
    var spark = (c.kw.gnist || 0) + (b.who === 1 && b.trait === "embers" && D.hasLight(c, "glod") ? 1 : 0);
    if (spark) {
      var o = 1 - b.who;
      if (b.s[o].board[slot]) damageUnit(b, o, slot, spark); else damageHero(b, o, spark);
    }
    return true;
  }
  function attackOf(p, slot) {
    var u = p.board[slot], c = D.BY[u.id], a = u.a;
    if (c.kw.flok) p.board.forEach(function (v, i) { if (v && i !== slot && D.shareLight(c, D.BY[v.id])) a++; });
    [slot - 1, slot + 1].forEach(function (j) { var v = p.board[j]; if (v && D.BY[v.id].kw.rally) a++; });
    return a;
  }
  function endTurn(b) {
    if (b.over) return;
    var me = b.who, o = 1 - me, P = b.s[me], O = b.s[o];
    for (var i = 0; i < SLOTS && !b.over; i++) {
      var u = P.board[i]; if (!u) continue;
      var a = attackOf(P, i);
      if (a <= 0) continue;
      ev(b, { t: "atk", si: me, slot: i });
      var v = O.board[i];
      if (v) {
        var back = attackOf(O, i);
        var killed = damageUnit(b, o, i, a);
        if (back > 0 && P.board[i]) damageUnit(b, me, i, back);
        if (killed && P.board[i] && kwOf(b, me, u.id, "sluger")) { u.a++; u.h++; u.mh++; ev(b, { t: "grow", si: me, slot: i }); }
      } else { var bc = laneIs(b, i, "beacon") ? 1 : 0; damageHero(b, o, a + (me === 1 && b.trait === "dive" ? 1 : 0) + bc, bc); } // Beacon: åben bane rammer lygten +1 (begge sider) // Dive (Skerrystone): mågens ånder rammer åbne baner hårdere
    }
    P.board.forEach(function (u, i) { if (u && D.BY[u.id].kw.bloom && (u.bl || 0) < 3) { u.bl = (u.bl || 0) + 1; u.a++; u.h++; u.mh++; ev(b, { t: "grow", si: me, slot: i, bloom: 1 }); } });
    P.board.forEach(function (u, i) { if (u && D.BY[u.id].kw.rod) { var n = D.BY[u.id].kw.rod; P.hp = Math.min(P.mhp, P.hp + n); ev(b, { t: "heal", si: me, n: n, slot: i }); } });
    // Darkness IV — Black Tide: vogterens lygte heler 1 efter dens tur.
    if (me === 1 && b.dark >= 4 && P.hp < P.mhp) { P.hp = Math.min(P.mhp, P.hp + 1); ev(b, { t: "heal", si: 1, n: 1 }); }
    if (me === 1 && b.trait === "tide" && P.hp < P.mhp) { P.hp = Math.min(P.mhp, P.hp + 2); ev(b, { t: "heal", si: 1, n: 2 }); }
    if (me === 1 && b.trait === "regrow") P.board.forEach(function (u, i) { if (u && u.h < u.mh) { u.h++; ev(b, { t: "regrow", si: 1, slot: i }); } });
    if (b.over) return;
    b.who = o; if (o === 0) b.turn++;
    startTurn(b);
  }
  // AI: vælg træk (uden at ændre noget) for side si med lys `lys`. Dyreste først; foretræk at
  // slå spillerens ånder, ellers tomme baner. Returnerer [{id, slot}].
  function chooseMoves(b, si, lys) {
    var p = b.s[si], opp = b.s[1 - si], hand = p.hand.slice(), taken = p.board.map(function (u, i) { return !!u || closed(b, i); }), out = [];
    for (var guard = 0; guard < 8; guard++) {
      var best = -1, bestSlot = -1, bestScore = -1e9;
      hand.forEach(function (id, hi) {
        var c = D.BY[id]; if (c.c > lys) return;
        for (var s = 0; s < SLOTS; s++) {
          if (taken[s]) continue;
          var foe = opp.board[s], sc = c.c * 10, amb = foe && kwOf(b, 1 - si, foe.id, "ambush");
          if (amb) sc -= c.h <= amb && !c.kw.taage ? 25 : 4;
          if (foe) { sc += (c.a >= foe.h ? 8 : 0) + (c.h > foe.a ? 4 : -3) + (c.kw.gnist ? 6 : 0); }
          else sc += 3 + (laneIs(b, s, "beacon") ? 4 : 0);
          if (laneIs(b, s, "reef")) sc += 2;
          if (c.kw.shine) [s - 1, s + 1].forEach(function (j) { if (j >= 0 && j < SLOTS && p.board[j]) sc += 3 * c.kw.shine; });
          if (sc > bestScore) { bestScore = sc; best = hi; bestSlot = s; }
        }
      });
      if (best < 0) break;
      var id = hand.splice(best, 1)[0]; lys -= D.BY[id].c; taken[bestSlot] = true;
      out.push({ id: id, slot: bestSlot });
    }
    // Kindle-ånder lægges først, så de når at vokse af resten af turens kort.
    return out.filter(function (m) { return D.BY[m.id].kw.kindle; }).concat(out.filter(function (m) { return !D.BY[m.id].kw.kindle; }));
  }
  // Vogterens hensigt: hvad den lægger og hvor i sin NÆSTE tur. Vises for spilleren og følges ærligt.
  // 0.26.0 (nat 18, dommeren: "første kamp nåede næsten at tabe, 2/15 liv"): i lektionen lægger vogteren én ånd pr. tur.
  // tests/nybegynder.js --forste: én-kort-nybegynder 36 → 76 %, med dommerens deck 9 → 44 %.
  function planFoe(b) {
    b.plan = b.over ? [] : chooseMoves(b, 1, Math.min(b.turn, MAXLYS)); b.pincer = 0;
    if (b.test && !b.hadPincer && b.turn === 2 && !b.over) { var t2 = pincer(b); if (t2) { b.plan = t2; b.pincer = 1; b.hadPincer = 1; } }
    if (b.lesson) { var two = b.turn === 2 && !b.over ? pincer(b) : null; if (two) { b.plan = two; b.pincer = 1; } else b.plan = b.plan.slice(0, b.turn === 3 && b.hadPincer ? 0 : 1); if (two) b.hadPincer = 1; }
  }
  // Dilemma-turen (0.37.0, nat 24 — dommer: "giv kampene tidligere reelle dilemmaer: to gode placeringer, der udelukker hinanden").
  // I første kamps tur 2 sender vogteren TO små ånder i to baner, hvor du intet har. Du har 2 lys: stop den ene, eller slå igen i en tredje.
  // Turen efter puster vogteren ud (ingen plan) — målt (nybegynder.js --forste): uden pausen faldt én-kort+læs 97 → 79 %, med den 97 %.
  function pincer(b) {
    var F = b.s[1], P = b.s[0];
    var open = [0, 1, 2, 3].filter(function (k) { return !P.board[k] && !F.board[k] && !closed(b, k); });
    // Har vogteren ikke to 1-lys-kort på hånden, bytter den et dyrere kort med et 1-lys-kort fra sit deck (kun her, kun i lektionen).
    var one = function (id) { return D.BY[id].c === 1 && (!b.test || D.BY[id].a >= 1); };
    for (var g = 0; g < 2 && F.hand.filter(one).length < 2; g++) {
      var j = -1, k = -1; F.deck.forEach(function (id, x) { if (j < 0 && one(id)) j = x; });
      F.hand.forEach(function (id, x) { if ((D.BY[id].c > 1 || (b.test && !one(id))) && (k < 0 || D.BY[id].c > D.BY[F.hand[k]].c)) k = x; });
      if (j < 0 || k < 0) break; var t = F.hand[k]; F.hand[k] = F.deck[j]; F.deck[j] = t;
    }
    var ones = F.hand.filter(function (id) { return D.BY[id].c === 1 && (!b.test || D.BY[id].a >= 1); }).sort(function (x, y) { return (D.BY[x].a + D.BY[x].h) - (D.BY[y].a + D.BY[y].h); }); // de svageste: et dilemma, ikke en straf
    if (open.length < 2 || ones.length < 2 || Math.min(b.turn, MAXLYS) < 2) return null;
    // To baner så langt fra hinanden som muligt — så én ånd aldrig kan stå i vejen for begge.
    return [{ id: ones[0], slot: open[0] }, { id: ones[1], slot: open[open.length - 1] }];
  }
  function aiTurn(b) {
    var si = b.who, p = b.s[si];
    var moves = si === 1 && b.plan ? b.plan : chooseMoves(b, si, p.lys);
    moves.forEach(function (m) {
      if (b.over) return;
      var hi = p.hand.indexOf(m.id);
      if (hi >= 0) play(b, hi, m.slot);
    });
    if (si === 1) b.plan = null;
    if (b.over) return;
    endTurn(b);
    if (si === 1) planFoe(b);
  }
  // Spol frem (0.32.0, nat 22 — forskning: viden/kamp-der-kan-laeses.md, Into the Breach: "vis hvad hver enhed vil gøre, før du binder dig").
  // Kopi af kampen; fn(kopi) laver dine træk; så slutter din tur, og vogteren svarer efter sin plan. Planen skjules som i spillet
  // (Fog: ingen plan; Darkness III: første kort er skjult) — hidden fortæller, at svaret kan være værre.
  function simulate(b, fn) {
    if (b.over || b.who !== 0) return null;
    var r = b.r; b.r = null; var c = JSON.parse(JSON.stringify(b)); b.r = r;
    var k = 1; c.r = function () { k = (k * 16807) % 2147483647; return (k % 100000) / 100000; }; c.log = [];
    var hidden = false;
    if (c.plan && b.trait === "fog") { c.plan = []; hidden = true; }
    else if (c.plan && c.plan.length && b.dark >= 3) { c.plan = c.plan.slice(1); hidden = true; }
    if (fn) fn(c);
    if (!c.over) endTurn(c);
    if (!c.over && c.who === 1) aiTurn(c);
    c.hidden = hidden; return c;
  }
  // Hvad sker der med kortet hånd[hi] på plads `slot`, hvis du lægger det og slutter turen?
  // falls: det dør (ambush, modslag); kills: fjender der dør i dens bane; saves: lygteliv sparet mod at lade pladsen stå tom;
  // dealt: ekstra skade på vogterens lygte. Alt regnet af motoren selv, så det altid er sandt.
  function fate(b, hi, slot, base) {
    if (!canPlay(b, hi, slot)) return null;
    base = base || simulate(b);
    var w = simulate(b, function (c) { play(c, hi, slot); }); if (!w || !base) return null;
    var falls = false, kills = [];
    w.log.forEach(function (e) {
      if (e.t === "die" && e.si === 0 && e.slot === slot) falls = true;
      if (e.t === "die" && e.si === 1 && e.slot === slot) kills.push(e.id);
    });
    // rescues (0.33.0): dine andre ånder, der ville falde uden dette kort, men lever med det (Kindle/Shine gør dem større).
    var d0 = doomed(b, base), d1 = [], rescues = [];
    w.log.forEach(function (e) { if (e.t === "die" && e.si === 0 && e.slot !== slot) d1.push(e.slot); });
    if (w.over !== "lose") d0.me.forEach(function (j) { if (j !== slot && d1.indexOf(j) < 0) rescues.push(j); });
    return { rescues: rescues, falls: falls, kills: kills, saves: w.s[0].hp - base.s[0].hp, dealt: base.s[1].hp - w.s[1].hp, win: w.over === "win", lose: w.over === "lose", hidden: w.hidden };
  }
  // Hvilke ånder på brættet falder, hvis du slutter turen nu? {me: [pladser], foe: [pladser]} (kun ånder, der står der nu).
  function doomed(b, base) {
    base = base || simulate(b); var out = { me: [], foe: [] }; if (!base || base.over === "win") return out; // vinder turen, er et fald ligegyldigt
    base.log.forEach(function (e) {
      if (e.t !== "die") return;
      var L = e.si === 0 ? out.me : out.foe, u = b.s[e.si].board[e.slot];
      if (u && u.id === e.id && L.indexOf(e.slot) < 0) L.push(e.slot);
    });
    return out;
  }
  // Darkness (0.9.0): hver gang Den Sorte Fyr tændes, bliver Mørket dybere. Vogterne får +10 % liv pr. niveau (20 % gjorde Den Sorte Fyr umulig ved V — tests/moerke.js).
  var MAXDARK = 5;
  if (D.SEAS) setSea(0);
  function warden(i, dark) {
    var is = D.ISLANDS[i], o = {}; for (var k in is) o[k] = is[k];
    o.hp = Math.round(is.hp * (1 + 0.04 * (dark || 0))); o.dark = dark || 0; // 0.11.0: 10 % → 4 % pr. niveau, nu hvor hvert niveau har en regel
    // Starlit (Darkness): 2 kort byttes med øens 2 Starfall-ånder til samme pris (D.STARLIT[i] = [ind, ud]).
    if (dark >= 1 && D.STARLIT && D.STARLIT[i]) {
      var d = is.deck.slice(); D.STARLIT[i][1].forEach(function (id, k) { var j = d.lastIndexOf(id); if (j >= 0) d[j] = D.STARLIT[i][0][k]; });
      o.deck = d;
    }
    return o;
  }
  // Pakker
  // el (valgfri): temapakke — almindelige og ualmindelige kommer fra det lys; den sjældne kan være hvad som helst.
  // pure (0.19.4): også det sjældne/mytiske kort er lysets eget — kun de to første pakker ("all that light").
  // Ellers kommer topkortet fra alle lys: hvert lys har kun 1–2 sjældne i sæt 1, så rene pakker gav samme finale igen og igen.
  // 0.28.0 (dommer nat 18: "mange dubletter og små kort"): aldrig to ens kort i samme pakke, og opt.coll ({id: antal})
  // giver ånder, du ikke har endnu, dobbelt vægt. opt.first = et fast første kort (den allerførste pakkes Kin-ånd).
  function openPack(r, el, pure, opt) {
    opt = opt || {}; var got = opt.first ? [opt.first] : [];
    function pick(rar) {
      // "star" = Starfall-pakke (kun sæt 2); ellers aldrig sæt 2.
      // "deep" = Deep-pakke (kun sæt 3, Deepreach).
      var pool = D.CARDS.filter(function (c) { return c.r === rar && !c.sea && (el === "star" ? c.set === 2 : el === "deep" ? c.set === 3 : !c.set && (!el || (!pure && (rar === "r" || rar === "m")) || c.el === el)); });
      // Ren pakke, men du har allerede lysets sjældne (Root har kun én): så kommer finalen fra et hvilket som helst lys,
      // ellers fik pakke 1 og 2 samme finale (dommer nat 18: "spændingen falder efter den første sjældne").
      if (pure && opt.coll && (rar === "r" || rar === "m")) {
        var unseen = pool.filter(function (c) { return !opt.coll[c.id]; });
        if (!unseen.length) unseen = D.CARDS.filter(function (c) { return c.r === rar && !c.sea && !c.set && !opt.coll[c.id]; });
        if (unseen.length) pool = unseen;
      }
      var fresh = pool.filter(function (c) { return got.indexOf(c.id) < 0; }); if (fresh.length) pool = fresh;
      // 0.50.0 (nat 31, dommer: "mange kort er dubletter af samme få Blaze-kort"): et lys har kun 6–7 almindelige ånder, så
      // lyspakken efter første sejr gav i snit kun 3,1 nye af 5. Har du allerede alle lysets almindelige, bliver pladsen
      // opgraderet til en ualmindelig ånd fra samme lys, som du mangler — løftet "all that light" holder, og fundet er større.
      if (opt.coll && rar === "c" && el && el !== "star" && el !== "deep" && pool.every(function (c) { return opt.coll[c.id] || got.indexOf(c.id) >= 0; })) {
        var up = D.CARDS.filter(function (c) { return c.r === "u" && c.el === el && !c.sea && !c.set && !opt.coll[c.id] && got.indexOf(c.id) < 0; });
        if (up.length) pool = up;
      } else if (opt.coll && (rar === "c" || rar === "u") && el && el !== "star" && el !== "deep") {
        // …og mangler du stadig nogle af lysets ånder i denne sjældenhed, kommer en af dem før en kopi (kopier kommer, når lyset er samlet).
        var miss = pool.filter(function (c) { return !opt.coll[c.id]; }); if (miss.length) pool = miss;
      }
      // 0.29.0: har du allerede fuldt op af ALLE lysets kort i denne sjældenhed, kommer en ånd fra et andet lys i stedet for en dublet.
      // (Gælder kun almindelige/ualmindelige pladser; den sjældne finale har sin egen regel ovenfor.)
      if (opt.coll && (rar === "c" || rar === "u") && el !== "star" && el !== "deep" && pool.every(function (c) { return (opt.coll[c.id] || 0) >= deckLimit(c.id); })) {
        // En ren pakke (de to første) lover kun dit lys: dér kommer i stedet en ualmindelig ånd fra lyset, hvis der er en.
        var stray = D.CARDS.filter(function (c) { return (pure ? c.el === el && (c.r === "c" || c.r === "u") : c.r === rar) && !c.sea && !c.set && (opt.coll[c.id] || 0) < deckLimit(c.id) && got.indexOf(c.id) < 0; });
        if (stray.length) pool = stray;
      }
      // 0.29.0 (dommer nat 19: "de fleste kort i en pakke er dubletter, der smelter til glimmer"): et kort, du allerede har
      // så mange af, som et deck må have, kommer sjældent (vægt 0,2) — en ny ånd 2, en du kan bruge en kopi mere af 1.
      var w = pool.map(function (c) { if (!opt.coll) return 1; var n = opt.coll[c.id] || 0; return !n ? 3 : n >= deckLimit(c.id) ? 0.2 : c.r === "r" ? 0.5 : 1; }), tot = w.reduce(function (a, b) { return a + b; }, 0), x = r() * tot;
      for (var i = 0; i < pool.length; i++) { x -= w[i]; if (x < 0) break; }
      var id = pool[Math.min(i, pool.length - 1)].id; got.push(id); return id;
    }
    var top = r() < 1 / 6 ? "m" : "r";
    var ids = [opt.first || pick("c"), pick("c"), pick("c"), pick("u"), pick(top)];
    return ids;
  }
  // Automatisk deck (0.19.0, flyttet fra app.js så tests bruger præcis samme kode). coll = {id: antal}.
  // prefer = et lys: dets ånder kommer først (dommer nat 12: "Blaze-decket" var halvt Root/Mist).
  // Kurve: maks 2 kort der koster 5+, maks 4 der koster 4+, mindst 7 der koster ≤2, mindst 2 der koster 1.
  function autoDeck(coll, prefer, size) {
    size = size || 15;
    var RO = { c: 0, u: 1, r: 2, m: 3 }, pool = [];
    // 0.30.0 (nat 21, dommer: "to The Cinder King i første deck ser forkert ud"): et automatisk deck tager højst ét af hvert
    // sjældent kort — to dyre 5'ere fra start gør hånden tung. Spilleren kan selv lægge nr. 2 ind under Deck.
    D.CARDS.forEach(function (c) { for (var i = 0; i < Math.min(coll[c.id] || 0, c.r === "r" ? 1 : deckLimit(c.id)); i++) pool.push(c.id); });
    var score = function (C) { return RO[C.r] * 3 + C.a + C.h - C.c * 1.6 + (prefer && D.hasLight(C, prefer) ? 12 : 0); };
    pool.sort(function (a, b) { return score(D.BY[b]) - score(D.BY[a]); });
    var deck = [], big = 0, heavy = 0;
    pool.forEach(function (id) {
      if (deck.length >= size) return; var c = D.BY[id].c;
      if (c >= 5) { if (big >= 2 || heavy >= 4) return; big++; heavy++; }
      else if (c >= 4) { if (heavy >= 4) return; heavy++; }
      deck.push(id);
    });
    var left = pool.slice(); deck.forEach(function (id) { var k = left.indexOf(id); if (k >= 0) left.splice(k, 1); });
    var cnt = function (f) { return deck.filter(function (id) { return f(D.BY[id].c); }).length; };
    var fix = function (want, n, worse) {
      var rest = left.filter(function (id) { return want(D.BY[id].c); });
      for (var i = deck.length - 1; i >= 0 && cnt(want) < n && rest.length; i--) if (worse(D.BY[deck[i]].c)) { var nw = rest.shift(); left.splice(left.indexOf(nw), 1); left.push(deck[i]); deck[i] = nw; }
    };
    fix(function (c) { return c <= 2; }, 7, function (c) { return c >= 3; }); // 0.39.0: med flere 3-lys-kort (sæt 1c) må en 3'er også vige
    fix(function (c) { return c <= 1; }, 2, function (c) { return c >= 3; });
    while (deck.length < size && left.length) { var k = left.findIndex(function (id) { return D.BY[id].c < 4; }); deck.push(left.splice(k < 0 ? 0 : k, 1)[0]); }
    return deck;
  }
  // Første deck (0.29.0, nat 20 — dommer: "lad spilleren selv tage de første deck-valg i stedet for auto-deck").
  // Kernen er 12 kort fra autoDeck; de sidste 3 vælger spilleren, ét par ad gangen. Parret er to forskellige
  // slags kort (forskellige nøgleord), begge gode for decket, så valget er en spillestil — ikke en fælde.
  function draftRole(C) { return Object.keys(C.kw).filter(function (k) { return k !== "kindle"; }).sort().join(",") + (C.kw.kindle ? "+k" : ""); }
  function draftPair(deck, coll, skip) {
    var have = {}, big = 0, heavy = 0, cheap = 0;
    deck.forEach(function (id) { have[id] = (have[id] || 0) + 1; var c = D.BY[id].c; if (c >= 5) big++; if (c >= 4) heavy++; if (c <= 2) cheap++; });
    var RO = { c: 0, u: 1, r: 2, m: 3 }, cnt = {};
    deck.forEach(function (x) { D.lights(D.BY[x]).forEach(function (e) { cnt[e] = (cnt[e] || 0) + 1; }); });
    var main = Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a]; })[0];
    var sc = function (C) {
      var s = RO[C.r] * 3 + C.a + C.h - C.c * 1.6 + (main && D.hasLight(C, main) ? 8 : 0);
      if (C.kw.flok) s += deck.filter(function (x) { return D.shareLight(C, D.BY[x]); }).length * 0.5;
      return s;
    };
    var cands = D.CARDS.filter(function (C) {
      var n = have[C.id] || 0;
      if (n >= Math.min(coll[C.id] || 0, C.r === "r" ? 1 : deckLimit(C.id)) || (skip && skip.indexOf(C.id) >= 0)) return false; // 0.31.0: heller ikke 2 ens sjældne som valg
      if (C.c >= 5 && (big >= 2 || heavy >= 4)) return false;
      if (C.c === 4 && heavy >= 4) return false;
      return true;
    }).sort(function (a, b) { return sc(b) - sc(a); });
    if (!cands.length) return [];
    // A: det bedste kort i deckets lys (Kin/Kindle vokser). B: det bedste kort fra et andet lys (ofte en sjælden, du lige har trukket)
    // — eller, hvis alt er samme lys, en anden slags kort. Klassisk deckbygning: samhold mod rå styrke.
    var on = cands.filter(function (C) { return main && D.hasLight(C, main); }), off = cands.filter(function (C) { return !(main && D.hasLight(C, main)); });
    // 0.30.0 (nat 21): B er det fremmede kort, der er tættest på A i styrke — så valget er en retning, ikke "det bedste kort".
    var A = on[0] || cands[0], offB = off.filter(function (C) { return C !== A; }).sort(function (a, b) { return Math.abs(sc(a) - sc(A)) - Math.abs(sc(b) - sc(A)); });
    var B = offB[0] || cands.filter(function (C) { return C !== A && draftRole(C) !== draftRole(A); })[0] || cands.filter(function (C) { return C !== A; })[0];
    return B ? [A.id, B.id] : [A.id];
  }
  // Tre at vælge imellem (0.36.0, nat 24 — dommer: "2 kort ad gangen føles forudbestemt; vælg mellem 3–4, mere end ét lys").
  // A = dit lys (samhold), B = et andet lys tæt på i styrke, C = en skjult duo-partner til et kort i decket (et tredje slags
  // løfte: "noget her passer sammen"), ellers det bedste kort fra et lys, som hverken A eller B har.
  function draftTrio(deck, coll, skip) {
    var pr = draftPair(deck, coll, skip); if (pr.length < 2) return pr;
    var have = {}; deck.forEach(function (id) { have[id] = (have[id] || 0) + 1; });
    var RO = { c: 0, u: 1, r: 2, m: 3 }, sc = function (C) { return RO[C.r] * 3 + C.a + C.h - C.c * 1.6; };
    var big = deck.filter(function (x) { return D.BY[x].c >= 5; }).length, heavy = deck.filter(function (x) { return D.BY[x].c >= 4; }).length;
    var ok = function (C) {
      var n = have[C.id] || 0;
      if (pr.indexOf(C.id) >= 0 || (skip && skip.indexOf(C.id) >= 0)) return false;
      if (n >= Math.min(coll[C.id] || 0, C.r === "r" ? 1 : deckLimit(C.id))) return false;
      if (C.c >= 5 && (big >= 2 || heavy >= 4)) return false;
      if (C.c === 4 && heavy >= 4) return false;
      return true;
    };
    var cands = D.CARDS.filter(ok).sort(function (a, b) { return sc(b) - sc(a); });
    var duo = cands.filter(function (C) { return D.duosOf(C.id).some(function (d) { return have[D.partner(d, C.id)]; }); });
    var used = {}; pr.forEach(function (id) { D.lights(D.BY[id]).forEach(function (e) { used[e] = 1; }); });
    var fresh = cands.filter(function (C) { return !D.lights(C).some(function (e) { return used[e]; }); });
    var C3 = duo[0] || fresh[0] || cands[0];
    return C3 ? pr.concat([C3.id]) : pr;
  }
  // 0.47.0 (nat 30): tre kort i deckets lys, ét pr. prisklasse (≤2 · 3 · 4+) — tempo mod styrke. Målt (forstedeck+beslutninger,
  // 1000 kampe ø 2–4): før var "tag altid A" 17 point bedre end B (fremmede lys tynder Kin ud, og samlingen er for lille til at give
  // et rigtigt valg); nu ≤9 point mellem bedste og værste klasse. Også kort, du ikke ejer endnu (almindelige/ualmindelige fra
  // grundsættet): de kommer i samlingen, hvis du vælger dem. Mangler en klasse, fyldes op fra draftTrio.
  function draftCurve(deck, coll, skip, strict) {
    var have = {}, cnt = {}, heavy = 0, big = 0; deck.forEach(function (id) { have[id] = (have[id] || 0) + 1; var c = D.BY[id].c; if (c >= 4) heavy++; if (c >= 5) big++; D.lights(D.BY[id]).forEach(function (e) { cnt[e] = (cnt[e] || 0) + 1; }); });
    var main = Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a]; })[0];
    var RO = { c: 0, u: 1, r: 2, m: 3 }, sc = function (C) { return RO[C.r] * 3 + C.a + C.h - C.c * 1.6 + (C.kw.flok || C.kw.kindle ? 2 : 0); };
    var cands = D.CARDS.filter(function (C) {
      var n = have[C.id] || 0, own = coll[C.id] || 0;
      if (!own && (C.sea || C.set || C.r === "r" || C.r === "m")) return false; // nye: kun almindelige/ualmindelige fra grundsættet
      if (n >= Math.min(own || 1, C.r === "r" ? 1 : deckLimit(C.id)) || (skip && skip.indexOf(C.id) >= 0)) return false;
      if (C.c >= 5 && (big >= 2 || heavy >= 5)) return false;
      if (C.c === 4 && heavy >= 5) return false; // én mere end ellers, så "sen" findes
      return main && D.hasLight(C, main);
    }).sort(function (a, b) { return sc(b) - sc(a); });
    var out = [];
    [function (C) { return C.c <= 2; }, function (C) { return C.c === 3; }, function (C) { return C.c >= 4; }].forEach(function (f) { var x = cands.filter(f)[0]; if (x) out.push(x.id); });
    if (strict && out.length < 3) return [];
    var br = function (id) { var c = D.BY[id].c; return c <= 2 ? 0 : c === 3 ? 1 : 2; }, fill = draftTrio(deck, coll, skip).filter(function (id) { return out.indexOf(id) < 0; });
    fill.sort(function (a, b) { var ha = out.some(function (o) { return br(o) === br(a); }), hb = out.some(function (o) { return br(o) === br(b); }); return ha - hb; }); // helst en anden prisklasse
    fill.forEach(function (id) { if (out.length < 3) out.push(id); });
    return out.sort(function (a, b) { return D.BY[a].c - D.BY[b].c; });
  }
  // Næste valg i 'Your first deck': kort, du har sagt nej til, kommer helst ikke igen. Med en lille samling løber puljen tør —
  // så glemmes de ældste nej'er først (kun sidste runde huskes), og til sidst alle.
  function draftNext(deck, coll, passed) {
    var tries = [passed, passed.slice(-2), []];
    // Helst en ren tidlig/mellem/sen-trio uden kort, du lige har sagt nej til; dernæst en blandet; først til sidst kommer fravalg igen.
    var order = [[0, 1], [1, 1], [0, 0], [1, 0], [2, 1], [2, 0]];
    for (var i = 0; i < order.length; i++) { var t = draftCurve(deck, coll, tries[order[i][0]], !!order[i][1]); if (t.length >= 3 || (i === order.length - 1 && t.length)) return t; }
    return [];
  }
  // Kernen: autoDeck(15) minus de 3 svageste kort i dit lys, der koster 2+ — de kommer tilbage som valg (mod et kort fra et andet lys).
  function draftCore(coll, prefer, k) {
    var full = autoDeck(coll, prefer), RO = { c: 0, u: 1, r: 2, m: 3 };
    var sc = function (C) { return RO[C.r] * 3 + C.a + C.h - C.c * 1.6; };
    var idx = full.map(function (id, i) { return i; }).filter(function (i) { var C = D.BY[full[i]]; return C.c >= 2 && (!prefer || D.hasLight(C, prefer)); })
      .sort(function (a, b) { return sc(D.BY[full[a]]) - sc(D.BY[full[b]]); }).slice(0, k || 3);
    return full.filter(function (id, i) { return idx.indexOf(i) < 0; });
  }
  // Byt ind (0.22.0, nat 15): hvilke kort i decket er de bedste at bytte ud for `id`? De svageste først — kort uden
  // samme lys som det nye straffes ikke, men kort MED samme lys holdes (de giver Kin/Kindle). Returnerer op til n indeks.
  function swapOut(deck, id, n) {
    var RO = { c: 0, u: 1, r: 2, m: 3 }, C = D.BY[id], seen = {}, out = [];
    var cnt = {}; deck.forEach(function (x) { D.lights(D.BY[x]).forEach(function (e) { cnt[e] = (cnt[e] || 0) + 1; }); });
    var main = Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a]; })[0];
    var sc = function (x) { var c = D.BY[x]; return RO[c.r] * 3 + c.a + c.h - c.c * 1.6 + (D.shareLight(c, C) ? 6 : 0) + (main && D.hasLight(c, main) ? 4 : 0) + (c.kw.kindle || c.kw.flok ? 1 : 0); };
    deck.map(function (x, i) { return [sc(x), i, x]; }).sort(function (a, b) { return a[0] - b[0]; }).forEach(function (t) {
      if (out.length >= (n || 3) || t[2] === id || seen[t[2]]) return; seen[t[2]] = 1; out.push(t[1]);
    });
    return out;
  }
  function deckLimit(id) { return D.BY[id].r === "m" ? 1 : 2; }
  function validDeck(deck, coll) {
    if (deck.length < 12 || deck.length > 20) return false;
    var cnt = {}; for (var i = 0; i < deck.length; i++) { var id = deck[i]; cnt[id] = (cnt[id] || 0) + 1;
      if (!D.BY[id] || cnt[id] > deckLimit(id) || cnt[id] > (coll[id] || 0)) return false; }
    return true;
  }
  // Gemt tilstand + migrering
  var SAVE_VERSION = 1;
  // Hav-skift (0.15.0): hvert hav har sin egen rejse. Det aktive havs felter ligger øverst i S (så al gammel kode virker),
  // de andre havs ligger i S.seas[havnummer]. Samling, deck, glimmer, pakker og skib er fælles.
  var SEAFIELDS = ["island", "best", "flames", "voy", "quest", "dark", "runs"];
  function switchSea(s, to, flames) {
    if (to === s.sea) return s;
    var cur = {}; SEAFIELDS.forEach(function (k) { cur[k] = s[k]; }); s.seas[s.sea] = cur;
    var nx = s.seas[to] || { island: 0, best: 0, flames: maxFlames(s), voy: null, quest: null, dark: 0, runs: 1 };
    SEAFIELDS.forEach(function (k) { s[k] = nx[k]; }); delete s.seas[to];
    s.sea = to; setSea(to);
    return s;
  }
  // Skibet (0.15.0): Spare Wick giver en 4. flamme.
  function maxFlames(s) { return s && s.ship && s.ship.wick ? 4 : 3; }
  function newSave() { return { sv: SAVE_VERSION, coll: {}, deck: [], island: 0, flames: 3, best: 0, packs: 1, packq: [], mtok: 0, miles: {}, voy: null, quest: null, dark: 0, embers: 0, wins: 0, losses: 0, runs: 1, seen: {}, stars: {}, sea: 0, seas: {}, ship: {}, prizes: {} }; }
  function migrate(s) {
    if (!s || typeof s !== "object") return newSave();
    var base = newSave();
    for (var k in base) if (!(k in s)) s[k] = base[k];
    // fjern ukendte kort (hvis et kort nogensinde fjernes)
    for (var id in s.coll) if (!D.BY[id]) delete s.coll[id];
    s.deck = s.deck.filter(function (id) { return D.BY[id]; });
    s.sv = SAVE_VERSION;
    if (!D.SEAS[s.sea]) s.sea = 0;
    setSea(s.sea);
    return s;
  }
  var api = { simulate: simulate, fate: fate, doomed: doomed, maxFlames: maxFlames, kwOf: kwOf, setSea: setSea, SEAFIELDS: SEAFIELDS, switchSea: switchSea, MAXDARK: MAXDARK, warden: warden, SLOTS: SLOTS, closed: closed, laneIs: laneIs, chooseMoves: chooseMoves, planFoe: planFoe, rng: rng, newBattle: newBattle, startTurn: startTurn, canPlay: canPlay, play: play, canDrift: canDrift, drift: drift, endTurn: endTurn, aiTurn: aiTurn, attackOf: attackOf, openPack: openPack, autoDeck: autoDeck, draftCore: draftCore, draftPair: draftPair, draftTrio: draftTrio, draftNext: draftNext, draftCurve: draftCurve, swapOut: swapOut, canRedraw: canRedraw, redraw: redraw, firstFight: firstFight, lessonOrder: lessonOrder, deckLimit: deckLimit, validDeck: validDeck, newSave: newSave, migrate: migrate, SAVE_VERSION: SAVE_VERSION };
  if (typeof module !== "undefined") module.exports = api; else root.ENG = api;
})(this);
