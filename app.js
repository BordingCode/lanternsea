// Lanternsea — UI. Rules live in engine.js, cards in cards.js.
(function () {
  "use strict";
  var VERSION = "0.61.2";
  var KEY = "lanternsea_save", OLDKEY = "lygtebaerer_save"; // the game was called Lygtebærer before 0.2.0 — same origin, so old saves are still here
  var D = window.DATA, E = window.ENG, VOY = window.VOY;
  var app = document.getElementById("app");
  var R = E.rng((Date.now() ^ (Math.random() * 1e9)) >>> 0);
  try { Telemetri.init("lanternsea", VERSION); } catch (e) {}
  function T(k, d) { try { Telemetri.log(k, d); } catch (e) {} }

  // ---------- gem ----------
  var S;
  function load() {
    var raw = null; try { raw = JSON.parse(localStorage.getItem(KEY) || localStorage.getItem(OLDKEY)); } catch (e) {}
    S = raw ? E.migrate(raw) : null;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  var STARTER = ["g1", "g1", "g2", "g3", "t1", "t2", "t3", "r1", "r2", "r3", "n1", "n1"];

  // ---------- lyd (WebAudio-syntese) ----------
  var AC = null;
  var OUT = null; // fælles forstærker → kompressor → højttaler (lydene var for svage før 0.3.3)
  // Lyd til/fra (0.16.0, Mathias 19/11): egen nøgle, så den gemte tilstand ikke ændres.
  var MUTED = false; try { MUTED = localStorage.getItem("lanternsea_mute") === "1"; } catch (e) {}
  function setMute(m) {
    MUTED = !!m; try { localStorage.setItem("lanternsea_mute", MUTED ? "1" : "0"); } catch (e) {}
    if (AC) try { MUTED ? AC.suspend() : AC.resume(); } catch (e) {}
    document.querySelectorAll(".mute").forEach(function (b) { b.textContent = soundIcon(); b.setAttribute("aria-label", soundLabel()); b.classList.toggle("off", MUTED); });
  }
  // 0.55.0 (nat 34) baggrundsmusik (music.js). Lydknappen skifter: 🔊 alt → 🔉 kun lydeffekter → 🔇 intet. Egen nøgle, ikke i den gemte tilstand.
  var MUSIC_ON = true; try { MUSIC_ON = localStorage.getItem("lanternsea_music") !== "0"; } catch (e) {}
  var MOOD = "sea";
  function soundIcon() { return MUTED ? "🔇" : MUSIC_ON ? "🔊" : "🔉"; }
  function soundLabel() { return MUTED ? "Sound off" : MUSIC_ON ? "Sound and music on" : "Music off, sound effects on"; }
  function muteBtn() { return '<button class="pill mute' + (MUTED ? " off" : "") + '" aria-label="' + soundLabel() + '">' + soundIcon() + "</button>"; }
  function music() { var M = window.LSMUSIC; if (!M || window.__lsNoMusic) return; if (MUTED || !MUSIC_ON || !AC) { if (M.playing()) M.stop(); return; } if (!M.playing()) { M.start(AC, MOOD); musicNews(); } else M.mood(MOOD); }
  // en vendt spiller hører pludselig musik: sig det én gang, og hvor den slukkes
  function musicNews() { try { if (localStorage.getItem("lanternsea_music") == null && typeof S !== "undefined" && S && S.wins > 0) { localStorage.setItem("lanternsea_music", "1"); setTimeout(function () { toast("🎵 The sea has music now — tap 🔊 to turn it off"); }, 900); } } catch (e) {} }
  function setMood(m) { MOOD = m; if (window.LSMUSIC && window.LSMUSIC.playing()) window.LSMUSIC.mood(m); }
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest(".mute"); if (!b) return; e.stopPropagation();
    if (MUTED) { MUSIC_ON = true; setMute(false); } else if (MUSIC_ON) MUSIC_ON = false; else setMute(true);
    try { localStorage.setItem("lanternsea_music", MUSIC_ON ? "1" : "0"); } catch (e2) {}
    document.querySelectorAll(".mute").forEach(function (x) { x.textContent = soundIcon(); x.setAttribute("aria-label", soundLabel()); });
    if (!MUTED) { SFX.tap(); } music(); toast(MUTED ? "🔇 Sound off" : MUSIC_ON ? "🔊 Sound and music on" : "🔉 Music off — sound effects on");
  }, true);
  // telefonen i lommen / anden fane: sluk lyden helt (batteri), tænd igen ved tilbagekomst
  document.addEventListener("visibilitychange", function () { if (!AC) return; try { if (document.hidden) AC.suspend(); else if (!MUTED) AC.resume(); } catch (e) {} });
  function ac() {
    if (MUTED) return null;
    if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} }
    if (AC && AC.state === "suspended" && !document.hidden) AC.resume();
    if (AC && MUSIC_ON && window.LSMUSIC && !window.LSMUSIC.playing() && !window.__lsNoMusic) music();
    return AC;
  }
  function out() {
    var a = ac(); if (!a) return null;
    if (!OUT || OUT.ctx !== a) {
      try {
        var g = a.createGain(), cmp = a.createDynamicsCompressor();
        g.gain.value = 2.6; cmp.threshold.value = -14; cmp.knee.value = 8; cmp.ratio.value = 6; cmp.attack.value = 0.003; cmp.release.value = 0.2;
        g.connect(cmp); cmp.connect(a.destination); OUT = g; OUT.ctx = a;
      } catch (e) { return a.destination; }
    }
    return OUT;
  }
  function tone(f, dur, type, vol, slide, delay) {
    var a = ac(); if (!a) return;
    var t = a.currentTime + (delay || 0), o = a.createOscillator(), g = a.createGain();
    o.type = type || "sine"; o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.15, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(out()); o.start(t); o.stop(t + dur + 0.05);
  }
  function noise(dur, vol, delay) {
    var a = ac(); if (!a) return;
    var n = a.sampleRate * dur, buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    var s = a.createBufferSource(), g = a.createGain(), f = a.createBiquadFilter();
    f.type = "bandpass"; f.frequency.value = 1800; s.buffer = buf; g.gain.value = vol || 0.2;
    s.connect(f); f.connect(g); g.connect(out()); s.start(a.currentTime + (delay || 0));
  }
  function duck(sek) { if (window.LSMUSIC) window.LSMUSIC.duck(sek); }
  var SFX = {
    tap: function () { tone(660, 0.06, "triangle", 0.14); },
    deep: function () { [196, 247, 294, 392].forEach(function (f, i) { tone(f, 1.2, "sine", 0.1, f * 0.98, i * 0.22); }); noise(1.2, 0.08, 0.1); [1175, 1568].forEach(function (f, i) { tone(f, 0.6, "sine", 0.04, null, 0.9 + i * 0.2); }); },
    sail: function () { noise(0.7, 0.2); tone(170, 0.7, "sine", 0.08, 110); noise(0.55, 0.13, 0.35); },
    link: function (n) { for (var i = 0; i < Math.min(n, 4); i++) tone(660 * Math.pow(1.26, i), 0.16, "triangle", 0.07, null, i * 0.09); },
    chime: function () { [784, 988, 1319].forEach(function (f, i) { tone(f, 0.28, "triangle", 0.11, null, i * 0.09); }); },
    tear: function () { noise(0.35, 0.35); tone(200, 0.3, "sawtooth", 0.05, 900); },
    flip: function (r) {
      var base = { c: 520, u: 660, r: 784, m: 988 }[r];
      tone(base, 0.18, "triangle", 0.12);
      if (r !== "c") tone(base * 1.5, 0.3, "sine", 0.1, null, 0.08);
      if (r === "r" || r === "m") tone(base * 2, 0.5, "sine", 0.08, null, 0.16);
      if (r === "r" || r === "m") { duck(2.5); noise(0.3, 0.35, 0.02); tone(base / 2, 0.6, "sine", 0.2, base / 4); }
      if (r === "m") { tone(base * 2.5, 0.7, "sine", 0.07, null, 0.26); tone(base * 3, 0.9, "sine", 0.05, null, 0.36); }
    },
    // 0.18.0 (forskning nat 12, Balatro): hvert slag i din tur får en tone højere (pentatonisk skala).
    note: function (k) { var sc = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568]; var f = sc[Math.min(k, sc.length - 1)]; tone(f, 0.2, "triangle", 0.09); tone(f * 2, 0.12, "sine", 0.03, null, 0.02); },
    strike: function (big) { tone(big ? 98 : 131, big ? 0.9 : 0.5, "sine", 0.28, big ? 41 : 65); [784, 1047, 1319].forEach(function (f, i) { tone(f, 0.3, "triangle", 0.08, null, 0.05 + i * 0.07); }); if (big) noise(0.4, 0.25, 0.02); },
    charge: function () { tone(220, 0.9, "sine", 0.06, 660); },
    play: function () { tone(330, 0.12, "triangle", 0.2, 520); },
    // 0.12.0 (dommer: "handlinger skal føles tungere"): sus før slaget, dyb bas i slaget, knas når en ånd dør.
    atk: function () { noise(0.12, 0.32); tone(460, 0.12, "triangle", 0.07, 170); },
    hit: function (big) { tone(140, 0.15, "square", 0.16, 70); tone(85, big ? 0.3 : 0.18, "sine", big ? 0.32 : 0.22, 40); noise(big ? 0.14 : 0.06, big ? 0.4 : 0.25); },
    die: function () { tone(300, 0.35, "sawtooth", 0.14, 60); noise(0.25, 0.3, 0.04); tone(70, 0.3, "sine", 0.2, 35); },
    face: function () { tone(110, 0.25, "square", 0.1, 55); noise(0.15, 0.2); tone(62, 0.4, "sine", 0.3, 32); },
    heal: function () { tone(523, 0.15, "sine", 0.08); tone(784, 0.2, "sine", 0.06, null, 0.08); },
    dodge: function () { tone(900, 0.14, "sine", 0.14, 1400); },
    win: function () { duck(3); [523, 659, 784, 1047].forEach(function (f, i) { tone(f, 0.35, "triangle", 0.12, null, i * 0.12); });
      tone(131, 1.1, "triangle", 0.12, null, 0.36); tone(196, 1.1, "sine", 0.08, null, 0.36); [1568, 2093, 2637].forEach(function (f, i) { tone(f, 0.25, "sine", 0.05, null, 0.5 + i * 0.07); }); },
    lose: function () { duck(3); [392, 330, 262, 196].forEach(function (f, i) { tone(f, 0.45, "sine", 0.1, null, i * 0.18); }); },
  };

  // ---------- hjælpere ----------
  function h(html) { var d = document.createElement("div"); d.innerHTML = html.trim(); return d.firstChild; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  // 0.16.2 (dommer: "fjendens tur føles langsom"): » i kampen spiller animationerne i dobbelt tempo. Huskes i egen nøgle.
  // 0.40.0 (nat 27, dommer: "fjendens tur langsom ved 1×"): 2× er standard efter første sejr, indtil spilleren selv vælger (Balatro/StS: en
  // hastighed gemt i en menu finder nye spillere ikke). HURRY: et tryk under fjendens tur spoler resten af turen frem (×0,3).
  var FASTSET = null; try { FASTSET = localStorage.getItem("lanternsea_fast"); } catch (e) {}
  var FAST = FASTSET === "1", HURRY = false;
  // 0.43.0 (nat 28): 2× fra allerførste kamp. Første kamp er det eneste, en ny spiller (og dommeren, 7 domme i træk: "langsomt ved 1×")
  // når at se; skæbnemærker og tur-linjen bliver stående, så intet går tabt ved at animationen er kortere.
  function fastDefault(wins) { if (FASTSET == null) { FAST = true; document.body.classList.toggle("fast", FAST); } }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms * (FAST ? 0.5 : 1) * (HURRY ? 0.3 : 1)); }); }
  function fastBtn() { return '<button class="pill fastb' + (FAST ? " on" : "") + '" aria-label="Battle speed">' + (FAST ? "»" : "›") + " " + (FAST ? "2×" : "1×") + "</button>"; }
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest(".fastb"); if (!b) return; e.stopPropagation();
    FAST = !FAST; FASTSET = FAST ? "1" : "0"; try { localStorage.setItem("lanternsea_fast", FASTSET); } catch (x) {}
    document.body.classList.toggle("fast", FAST); b.outerHTML = fastBtn(); SFX.tap();
  }, true);
  if (FAST) document.body.classList.add("fast");
  var toastT;
  function toast(msg) { var t = document.getElementById("toast"); t.textContent = msg; t.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove("on"); toastT = setTimeout(function () { t.textContent = ""; }, 350); }, 2200); }
  function modal(html, buttons, kind) {
    var m = document.getElementById("modal"); m.classList.toggle("coach", kind === "coach");
    m.innerHTML = '<div class="sheet">' + html + '<div class="row" style="width:100%"></div></div>';
    var row = m.querySelector(".row");
    return new Promise(function (res) {
      buttons.forEach(function (b) {
        var el = h('<button class="btn ' + (b.sec ? "sec" : "") + " " + (b.cls || "") + '" style="flex:1">' + b.t + "</button>");
        el.onclick = function () { SFX.tap(); hideModal(m); res(b.v); };
        row.appendChild(el);
      });
      m.classList.remove("hidden");
    });
  }
  // 0.50.0 (dommer nat 30: "et skjult #modal holder gammel Defeat-tekst i DOM'en"): en lukket boks tømmes, når den er gledet væk,
  // så skærmlæsere og en ny kamp ikke møder den gamle tekst. (Er den åbnet igen imellem, røres den ikke.)
  function hideModal(m) { m.classList.add("hidden"); setTimeout(function () { if (m.classList.contains("hidden")) m.innerHTML = ""; }, 400); }
  function hash(s) { var x = 2166136261; for (var i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return x >>> 0; }

  // Procedural ånde-kunst: hvert kort får sit eget lille lysvæsen.
  var ARTC = {};
  function art(id) {
    if (!ARTC[id]) ARTC[id] = window.ART(id, D.BY[id], E.rng(hash(id) + 7)); // tegnes i art.js
    return ARTC[id];
  }
  function kwText(c) {
    var k = c.kw, out = [];
    if (k.gnist) out.push("Spark " + k.gnist); if (k.taage) out.push("Veil"); if (k.flok) out.push("Kin");
    if (k.rod) out.push("Mend " + k.rod); if (k.sluger) out.push("Devour"); if (k.rally) out.push("Rally"); if (k.ambush) out.push("Ambush " + k.ambush);
    if (k.bloom) out.push("Bloom"); if (k.shine) out.push("Shine " + k.shine); if (k.echo) out.push("Echo"); if (k.glow) out.push("Afterglow " + k.glow);
    if (k.kindle) out.push("Kindle");
    return out.join(" · ");
  }
  function cardHTML(id, o) {
    o = o || {}; var c = D.BY[id];
    var a = o.unit ? o.unit.a + (o.bonus || 0) : c.a, hp = o.unit ? o.unit.h : c.h;
    return '<div class="card ' + c.el + " " + c.r + (c.el2 ? " tw tw-" + (c.el2 === "*" ? "all" : c.el2) : "") + (o.cls ? " " + o.cls : "") + '" data-id="' + id + '"' + (o.attr || "") + ">" +
      '<div class="face"></div><div class="art">' + art(id) + '</div><i class="sig"></i>' +
      (o.unit ? "" : '<div class="cost">' + c.c + "</div>") +
      '<div class="nm' + (c.n.length > 15 ? " xl" : c.n.length > 12 ? " l" : "") + '">' + esc(c.n) + "</div>" +
      '<div class="kw">' + kwText(c) + "</div>" +
      '<div class="st at' + (o.bonus > 0 ? " boosted" : "") + '">' + a + '</div><div class="st hp' + (o.unit && hp < o.unit.mh ? " hurt" : "") + '">' + hp + "</div>" +
      (o.unit && o.unit.shield ? '<div class="shield"></div>' : "") +
      (o.unit && c.kw.kindle ? '<div class="kpips">' + [0, 1, 2].map(function (k) { return "<i" + (k < (o.unit.kd || 0) ? ' class="on"' : "") + "></i>"; }).join("") + "</div>" : "") +
      (o.badge ? '<div class="badge">' + o.badge + "</div>" : "") +
      (o.unit ? "" : '<i class="gem" title="' + D.RAR[c.r] + '"></i>') +
      (o.isNew ? '<div class="new">NEW!</div>' : "") + (o.duo ? '<div class="duob' + (o.duo === "q" ? " q" : "") + '">✦</div>' : o.syn ? '<div class="synb">✧</div>' : "") + "</div>";
  }
  // 0.43.1 (nat 28, vindue.py: hvert tryk på et håndkort gentog "· Common · costs 2 light"): i kampen (kort=true) står pris og
  // sjældenhed allerede på kortet — kun navn, lys og hvad det gør.
  function cardInfo(id, kort) {
    var c = D.BY[id], s = "<b>" + esc(c.n) + "</b> · " + D.lightName(c) + (kort ? "" : " · " + D.RAR[c.r] + " · costs " + c.c + " light") + "<br>";
    var k = c.kw, parts = [];
    Object.keys(k).forEach(function (key) { parts.push(D.KW[key].replace(/\bN\b/g, k[key])); });
    if (c.el2) parts.push(c.el2 === "*" ? "Every light: it counts as Blaze, Mist, Root and Deep — for Kin." : D.TWIN);
    return s + (parts.length ? parts.join("<br>") : "<i>" + esc(c.t) + "</i>") + duoInfo(id);
  }
  // Duoer (0.35.0): fundne viser partneren, skjulte kun at der ER en.
  function duoFoundIds() { return (S && S.duos) || {}; }
  function duoInfo(id) {
    var F = duoFoundIds();
    var L = D.duosOf(id), hid = L.filter(function (d) { return !F[d.id]; }).length;
    return L.filter(function (d) { return F[d.id]; }).map(function (d) {
      return "<br><span class='duotxt'>✦ Duo · <b>" + esc(d.n) + "</b>: beside " + esc(D.BY[D.partner(d, id)].n) + ", both get +1/+1.</span>";
    }).join("") + (hid ? "<br><span class='duotxt q'>✦ It has " + (hid === 1 ? "a hidden duo partner" : hid + " hidden duo partners") + ".</span>" : "");
  }
  // Hvor mange af kortets duo-partnere ligger i decket? [{d, found}]
  function duoInDeck(id, deck) {
    var F = duoFoundIds();
    return D.duosOf(id).filter(function (d) { return deck.indexOf(D.partner(d, id)) >= 0; }).map(function (d) { return { d: d, found: !!F[d.id] }; });
  }
  function flamesHTML() { var s = ""; for (var i = 0; i < E.maxFlames(S); i++) s += '<i class="flame' + (i < S.flames ? "" : " out") + '"></i> '; return s; }
  function owned(id) { return S.coll[id] || 0; }
  function uniqueOwned() { return D.CARDS.filter(function (c) { return owned(c.id) > 0; }).length; }
  // Samle-milepæle: et langsigtet mål ved siden af rejsen. Belønninger gives automatisk (og indhentes, hvis de blev sprunget over).
  var MILES = [10, 15, 20, 25, 30, 36, 42, 49, 56, 63, 69, 75]; // 69/75 = sæt 1c (0.39.0) // 56/63 = Deep (0.15.0) // 42/49 = Starfall (0.10.0) // 36 = alle, også drifterne fra havet (0.8.0)
  var LURE = { c: 5, u: 10, r: 22, m: 40 }; // glimmer-pris for at lokke en bestemt ånd (som Hearthstones dust)
  function mileReward(m) { return m === 30 || m === 49 || m === 63 || m === 75 ? 3 : m === 36 ? 2 : 1; }
  // Starfall (sæt 2) låses op, første gang Den Sorte Fyr tændes.
  function starOpen() { return (S.bestDark || 0) >= 1; }
  function claimMiles() {
    var n = uniqueOwned(), got = [];
    S.miles = S.miles || {};
    // 0.38.0 (nat 25, dommer: "5 pakker i træk før første kamp"): nye spillere (S.mtok findes) får højst én milepæl pr. vundet vogterkamp.
    // Resten venter, til næste sejr. Gamle gemte (uden mtok) er uændrede.
    var paced = typeof S.mtok === "number";
    MILES.forEach(function (m) { if (n >= m && !S.miles[m] && (!paced || S.mtok > 0)) { S.miles[m] = 1; S.packs += mileReward(m); got.push(m); if (paced) S.mtok--; T("progress", { step: "collection", n: m }); } });
    if (got.length) save();
    return got;
  }

  // Søkort: øerne snor sig fra bunden (start) mod The Black Lighthouse øverst. Procedural SVG.
  function seaChart() {
    var ISLPOS = D.SEA.pos, LAST = D.ISLANDS.length - 1, DEEP = D.SEA.id === "deep";
    var W = '<svg viewBox="0 0 100 162" preserveAspectRatio="xMidYMid meet" class="chart"><defs>' +
      '<radialGradient id="lit"><stop offset="0" stop-color="#fff6d8"/><stop offset=".4" stop-color="#ffb347" stop-opacity=".6"/><stop offset="1" stop-color="#ffb347" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="dark"><stop offset=".3" stop-color="#000" stop-opacity=".75"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient><radialGradient id="sea" cx="50%" cy="100%" r="100%"><stop offset="0" stop-color="' + (DEEP ? "#3a1450" : "#1d2a55") + '"/><stop offset="1" stop-color="#080c1a"/></radialGradient></defs>' +
      '<rect width="100" height="162" fill="url(#sea)" rx="6"/>';
    var r = E.rng(77);
    for (var k = 0; k < 26; k++) { var wx = r() * 92 + 2, wy = r() * 156 + 3; W += '<path d="M' + wx.toFixed(1) + " " + wy.toFixed(1) + " q2 -1.4 4 0 t4 0" + '" stroke="#6fc3ff" stroke-opacity=".13" stroke-width=".5" fill="none"/>'; }
    // rute
    var path = "M" + ISLPOS[0][0] + " " + ISLPOS[0][1];
    for (var i = 1; i < ISLPOS.length; i++) { var a0 = ISLPOS[i - 1], a1 = ISLPOS[i]; path += " Q" + ((a0[0] + a1[0]) / 2 + (i % 2 ? 14 : -14)) + " " + ((a0[1] + a1[1]) / 2) + " " + a1[0] + " " + a1[1]; }
    W += '<path d="' + path + '" stroke="#c9a86a" stroke-opacity=".45" stroke-width=".7" stroke-dasharray="1.6 2" fill="none"/>';
    // Overfartens to stop (sejladsen mellem øerne) som små lys på ruten.
    if (S.island > 0) {
      var q0 = ISLPOS[S.island - 1], q2 = ISLPOS[S.island], q1 = [(q0[0] + q2[0]) / 2 + (S.island % 2 ? 14 : -14), (q0[1] + q2[1]) / 2], vy = S.voy && S.voy.to === S.island ? S.voy : null;
      [1 / 3, 2 / 3].forEach(function (t, k) {
        var x = (1 - t) * (1 - t) * q0[0] + 2 * t * (1 - t) * q1[0] + t * t * q2[0], y = (1 - t) * (1 - t) * q0[1] + 2 * t * (1 - t) * q1[1] + t * t * q2[1], done = vy && vy.step > k;
        W += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="2.2" fill="' + (done ? "#ffd27a" : "#0b1020") + '" stroke="#c9a86a" stroke-width=".5"/>' + (done ? "" : '<text x="' + x.toFixed(1) + '" y="' + (y + 1.1).toFixed(1) + '" font-size="2.8" text-anchor="middle" fill="#c9a86a">?</text>');
      });
    }
    D.ISLANDS.forEach(function (is, i) {
      var p = ISLPOS[i], st = i < S.island ? "done" : i === S.island ? "cur" : "lock", rr = E.rng(hash(is.n));
      var n = 9, R = i === LAST ? 9.5 : 7.5 + rr() * 1.5, pts = [];
      for (var j = 0; j < n; j++) { var ang = j / n * Math.PI * 2, rad = R * (0.75 + rr() * 0.4); pts.push([p[0] + Math.cos(ang) * rad * 1.25, p[1] + Math.sin(ang) * rad * 0.8]); }
      function mid(u, v) { return ((u[0] + v[0]) / 2).toFixed(1) + " " + ((u[1] + v[1]) / 2).toFixed(1); }
      var d = "M" + mid(pts[n - 1], pts[0]);
      for (j = 0; j < n; j++) d += " Q" + pts[j][0].toFixed(1) + " " + pts[j][1].toFixed(1) + " " + mid(pts[j], pts[(j + 1) % n]);
      var land = st === "lock" ? "#1a2036" : st === "done" ? "#4a7a44" : "#56664e", rim = st === "lock" ? "#2a3150" : "#c9a86a";
      W += '<g class="mi ' + st + '" data-i="' + i + '">' + (i === LAST && st !== "done" ? '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="18" fill="url(#dark)" class="darkaura"/>' : "") + (st === "done" ? '<circle cx="' + p[0] + '" cy="' + (p[1] - 4) + '" r="11" fill="url(#lit)"/>' : "") +
        '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="11" fill="transparent"/>' +
        // 0.16.1: lavt vand rundt om øen, en strand og lidt bevoksning — øerne skal ligne steder, ikke klatter
        '<path d="' + d + 'Z" transform="translate(' + p[0] + " " + p[1] + ") scale(1.45) translate(" + (-p[0]) + " " + (-p[1]) + ')" fill="' + (DEEP ? "#f06bd0" : "#6fc3ff") + '" opacity="' + (st === "lock" ? ".04" : ".1") + '"/>' +
        '<path d="' + d + 'Z" transform="translate(' + p[0] + " " + p[1] + ") scale(1.14) translate(" + (-p[0]) + " " + (-p[1]) + ')" fill="' + (st === "lock" ? "#232a46" : "#cdb57e") + '" opacity="' + (st === "lock" ? "1" : ".85") + '"/>' +
        '<path d="' + d + 'Z" fill="' + land + '" stroke="' + rim + '" stroke-width=".5"/>' +
        (st === "lock" ? "" : [[-3.5, 1.5, 1.5], [3.2, 2.4, 1.2], [-1, 3.2, 1]].map(function (t) { return '<circle cx="' + (p[0] + t[0] * (1 + rr() * 0.3)).toFixed(1) + '" cy="' + (p[1] + t[1]).toFixed(1) + '" r="' + t[2] + '" fill="' + (st === "done" ? "#2a5a2e" : "#2f4636") + '"/>'; }).join("")) +
        // fyrtårn
        '<rect x="' + (p[0] - 0.9) + '" y="' + (p[1] - 6) + '" width="1.8" height="5" fill="' + (st === "lock" ? "#2a3150" : "#e8e0d0") + '"/>' +
        '<circle cx="' + p[0] + '" cy="' + (p[1] - 6.5) + '" r="1.3" fill="' + (st === "done" ? "#fff1a8" : st === "cur" ? "#553" : "#223") + '"/>' +
        '<text x="' + p[0] + '" y="' + (p[1] + 11) + '" text-anchor="middle" font-size="3.4" fill="' + (st === "lock" ? "#5a6388" : "#dfe3ff") + '" font-weight="700">' + (st === "lock" && i !== LAST && i > S.island + 1 && i > (S.best || 0) ? "?" : esc(is.n)) + "</text>" +
        // 0.20.1 (dommer: mål 6): det endelige mål står altid på kortet — navn + "★ your goal".
        (i === LAST && st !== "done" ? '<text x="' + p[0] + '" y="' + (p[1] + 14.6) + '" text-anchor="middle" font-size="2.9" fill="#ffd27a" font-weight="700" letter-spacing=".2">★ YOUR GOAL ★</text>' : "") +
        prizeMark(i, p) +
        (st === "cur" ? '<g class="boat"><path d="M' + (p[0] + 7) + " " + (p[1] + 2) + " l6 0 l-1.2 2 l-3.6 0z" + '" fill="#c9a86a"/><path d="M' + (p[0] + 10) + " " + (p[1] + 2) + " l0 -6 l3 5z" + '" fill="#eef0ff"/><circle cx="' + (p[0] + 9) + '" cy="' + (p[1] + 0.6) + '" r=".9" fill="#ffd27a"/></g>' : "") +
        "</g>";
    });
    return W + "</svg>";
  }

  // ---------- Fangede ånder (0.24.0, nat 16; dommer: "øerne er '?' og giver intet stærkt træk fremad") ----------
  // Hver vogter holder en sjælden ånd fanget. Den ses på søkortet (navn + kort, når øen er kendt; ellers kun sjældenheden),
  // og den første sejr over vogteren i hvert hav befrier den. Ét konkret "det vil jeg have" pr. ø.
  function prizeKey(i) { return (D.SEA.id || "dark") + ":" + i; }
  function prizeOf(i) {
    var is = D.ISLANDS[i]; if (!(is && is.prize && D.BY[is.prize] && !(S.prizes || {})[prizeKey(i)])) return null;
    // 0.37.1 (nat 24 — dommeren fik "Freed: Darkfisher! … it melted into 4 ✦" efter sin første sejr): har du allerede alle, du kan bruge,
    // holder vogteren en anden ånd af samme sjældenhed og samme sæt — den du har færrest af (dit decks lys først). Smelter kun, når du har dem alle.
    var base = D.BY[is.prize]; if (owned(base.id) < E.deckLimit(base.id)) return base.id;
    var cnt = {}; (S.deck || []).forEach(function (x) { var c = D.BY[x]; if (c) cnt[c.el] = (cnt[c.el] || 0) + 1; });
    var alt = D.CARDS.filter(function (c) { return c.r === base.r && (c.set || 0) === (base.set || 0) && !c.sea && owned(c.id) < E.deckLimit(c.id); })
      .sort(function (a, b) { return owned(a.id) - owned(b.id) || (cnt[b.el] || 0) - (cnt[a.el] || 0) || (a.id < b.id ? -1 : 1); });
    // 0.39.1 (nat 26): med nye sjældne i sæt 1c valgte flere øer SAMME erstatning (Forgeheart på både Kelpwood og Ash Holm).
    // Hver ø, der skal have en erstatning af samme sjældenhed, tager den næste i rækken.
    var k = 0; for (var j = 0; j < i; j++) { var bj = D.ISLANDS[j] && D.ISLANDS[j].prize && D.BY[D.ISLANDS[j].prize]; if (bj && bj.r === base.r && (bj.set || 0) === (base.set || 0) && !(S.prizes || {})[prizeKey(j)] && owned(bj.id) >= E.deckLimit(bj.id)) k++; }
    return k < alt.length ? alt[k].id : base.id;
  }
  function freedId(i) { var v = (S.prizes || {})[prizeKey(i)]; return typeof v === "string" && D.BY[v] ? v : D.ISLANDS[i].prize; }
  function freePrize(i) {
    var id = prizeOf(i); if (!id) return null;
    S.prizes = S.prizes || {}; S.prizes[prizeKey(i)] = id; // 0.37.1: hvilken ånd (før: 1)
    var had = owned(id), melt = 0;
    if (had >= E.deckLimit(id)) { melt = { c: 1, u: 2, r: 4, m: 8 }[D.BY[id].r]; S.embers += melt; } else S.coll[id] = had + 1;
    T("prize", { id: id, island: i, sea: S.sea || 0, melt: melt });
    if (!melt) S.freedNew = id; // pakkeskærmen efter sejren tilbyder at sætte den ind i decket
    return { id: id, isNew: !had, melt: melt };
  }
  function freedHTML(f) {
    var c = D.BY[f.id];
    return "<div class='freed'><div class='freedcard'>" + cardHTML(f.id, { isNew: f.isNew }) + "</div><div><b style='color:var(--" + c.r + ")'>Freed: " + esc(c.n) + "!</b><br><span class='dim' style='font-size:13px'>" +
      (f.melt ? "You already had all you can use — it melted into " + f.melt + " ✦." : f.isNew ? "The warden’s captive light is yours." + (S.seen.predraft ? "" : " Put it in your deck.") : "A second copy joins your collection.") + "</span></div></div>";
  }
  function prizeHTML(i, known) {
    var id = prizeOf(i); if (!id) return (D.ISLANDS[i] && D.ISLANDS[i].prize && (S.prizes || {})[prizeKey(i)]) ? "<br><span class='dim' style='font-size:13px'>✓ You freed " + esc(D.BY[freedId(i)].n) + " here.</span>" : "";
    var c = D.BY[id], R = { r: "rare", m: "mythic" }[c.r] || "";
    if (!known) return "<div class='captive unknown'><span class='cq'>?</span><span>Its warden holds a captive <b style='color:var(--" + c.r + ")'>" + R + "</b> spirit.</span></div>";
    return "<div class='captive'><div class='capcard'>" + cardHTML(id, {}) + "</div><span><span class='dim'>Captive of " + esc(D.ISLANDS[i].foe) + ":</span><br><b style='color:var(--" + c.r + ")'>" + esc(c.n) + "</b> <span class='dim'>· " + R + " · " + D.lightName(c) + "</span><br><span style='color:var(--gold);font-size:13px'>Win here to free it.</span></span></div>";
  }
  function prizeMark(i, p) {
    var id = prizeOf(i); if (!id) return "";
    var col = D.BY[id].r === "m" ? "#ff8ad8" : "#ffd27a", x = p[0] - 12.5, y = p[1] - 9;
    return '<g class="capmark"><rect x="' + x + '" y="' + y + '" width="5" height="7" rx=".8" fill="#141a33" stroke="' + col + '" stroke-width=".6"/><text x="' + (x + 2.5) + '" y="' + (y + 5) + '" font-size="4" text-anchor="middle" fill="' + col + '" font-weight="700">?</text></g>';
  }

  // Kampens baggrund: horisont, bølger og vogterens ø med et slukket fyrtårn. Tændes ved sejr.
  function battleScene(wild) {
    var r = E.rng(hash(wild ? "open sea " + wild : D.ISLANDS[S.island].n)), waves = "";
    for (var k = 0; k < 14; k++) { var x = r() * 96, y = 26 + r() * 13; waves += '<path d="M' + x.toFixed(1) + " " + y.toFixed(1) + ' q1.5 -1 3 0 t3 0" stroke="#6fc3ff" stroke-opacity="' + (0.08 + (y - 26) / 100).toFixed(2) + '" stroke-width=".35" fill="none"/>'; }
    var iw = 18 + r() * 8, top = 20 - r() * 3;
    if (wild) return '<svg class="scene" viewBox="0 0 100 40" preserveAspectRatio="xMidYMid slice"><rect width="100" height="24.5" fill="#0b1020" fill-opacity=".3"/><rect y="24.5" width="100" height="16" fill="#0d1430"/>' +
      (function () { var mx = 20 + r() * 60, st = ""; for (var q = 0; q < 9; q++) st += '<circle cx="' + (r() * 100).toFixed(1) + '" cy="' + (2 + r() * 18).toFixed(1) + '" r=".25" fill="#fff" fill-opacity="' + (0.3 + r() * 0.5).toFixed(2) + '"/>';
        return st + '<path d="M' + mx.toFixed(1) + ' 6.4 A1.6 1.6 0 1 0 ' + mx.toFixed(1) + ' 9.6 A1.25 1.25 0 1 1 ' + mx.toFixed(1) + ' 6.4Z" fill="#eef0ff" fill-opacity=".8"/>'; })() /* 0.11.2: måne-segl + stjerner (en stor grå cirkel lignede en fejl på tablet) */ + waves + waves.replace(/stroke-opacity="[^"]*"/g, 'stroke-opacity=".12" transform="translate(4 -3)"') + "</svg>";
    return '<svg class="scene" viewBox="0 0 100 40" preserveAspectRatio="xMidYMid slice"><defs>' +
      '<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b1020" stop-opacity="0"/><stop offset="1" stop-color="#1a2348"/></linearGradient>' +
      '<radialGradient id="beam"><stop offset="0" stop-color="#fff1a8" stop-opacity=".9"/><stop offset="1" stop-color="#ffb347" stop-opacity="0"/></radialGradient></defs>' +
      '<rect width="100" height="24.5" fill="url(#sky)"/><rect y="24.5" width="100" height="16" fill="#0d1430"/>' +
      '<path d="M' + (50 - iw / 2) + ' 24.6 Q' + (50 - iw / 4) + " " + top + " 50 " + (top + 0.5) + " Q" + (50 + iw / 4) + " " + top + " " + (50 + iw / 2) + ' 24.6Z" fill="#141a33"/>' +
      '<rect x="49.2" y="' + (top - 7) + '" width="1.6" height="7.5" fill="#1f2747"/><rect x="48.8" y="' + (top - 8.2) + '" width="2.4" height="1.4" fill="#1f2747"/>' +
      '<g class="lamp"><circle cx="50" cy="' + (top - 8.8) + '" r="7" fill="url(#beam)"/><circle cx="50" cy="' + (top - 8.8) + '" r=".9" fill="#fff6d8"/></g>' +
      waves + isleArt(D.ISLANDS[S.island] && D.ISLANDS[S.island].n, r) + "</svg>";
  }
  // 0.60.0 (verden PLATEAU i 5 domme): hver ø har sit eget landskab bag kampen — samme fyrtårn i midten, men måger,
  // tang, gløder, lyn, tåge, sunkne tårne … i siderne. Svagt (teksten i midten skal kunne læses); bevægelse slås fra ved reduced motion.
  function isleArt(name, r) {
    var o = "", i, x, y, f = function (n) { return n.toFixed(1); };
    var rocks = function (x0, w, hgt, col) { var d = "M" + f(x0) + " 24.6", n = 5; for (var k = 1; k < n; k++) d += " L" + f(x0 + w * k / n) + " " + f(24.6 - hgt * (0.4 + r() * 0.6)); return '<path d="' + d + " L" + f(x0 + w) + ' 24.6Z" fill="' + (col || "#1a2342") + '"/>'; };
    switch (name) {
      case "Skerrystone":
        o += rocks(4, 16, 4) + rocks(80, 15, 3.5);
        for (i = 0; i < 3; i++) { x = 14 + i * 27 + r() * 8; y = 13 + r() * 6; o += '<path class="ia-gull" style="animation-delay:-' + f(r() * 6) + 's" d="M' + f(x) + " " + f(y) + ' q1 -1 2 0 q1 -1 2 0" stroke="#dfe6ff" stroke-opacity=".75" stroke-width=".4" fill="none"/>'; }
        break;
      case "Kelpwood":
        for (i = 0; i < 7; i++) { x = i < 3 ? 4 + i * 9 + r() * 4 : 64 + (i - 3) * 9 + r() * 4; var tp = 10 + r() * 8;
          o += '<path class="ia-kelp" style="animation-delay:-' + f(r() * 5) + 's" d="M' + f(x) + " 40 Q" + f(x - 2) + " " + f((40 + tp) / 2) + " " + f(x + 1) + " " + f(tp + 6) + " T" + f(x) + " " + f(tp) + '" stroke="#2f9c5a" stroke-opacity=".5" stroke-width=".7" fill="none"/><circle cx="' + f(x) + '" cy="' + f(tp) + '" r=".55" fill="#8ff0a6" fill-opacity=".7"/>'; }
        break;
      case "Ash Holm":
        o += '<path d="M30 24.6 Q40 23.6 50 23.9 Q60 23.6 70 24.6Z" fill="#ff6a2a" fill-opacity=".22"/>';
        for (i = 0; i < 10; i++) o += '<circle class="ia-ember" style="animation-delay:-' + f(r() * 4) + 's" cx="' + f(22 + r() * 56) + '" cy="' + f(21 + r() * 4) + '" r="' + f(0.25 + r() * 0.3) + '" fill="#ffb347"/>';
        break;
      case "Storm Skerry":
        o += '<path d="M24 24.6 L31 13 L37 24.6Z M63 24.6 L69 11.5 L76 24.6Z" fill="#1d2648"/>';
        o += '<polyline class="ia-bolt" points="69,4 66.5,8.5 69,9 66,13" stroke="#eaf6ff" stroke-width=".45" fill="none"/>';
        o += '<rect class="ia-flash" width="100" height="24.5" fill="#cfe6ff"/>';
        break;
      case "Mist Sound":
        for (i = 0; i < 4; i++) o += '<ellipse class="ia-fog" style="animation-delay:-' + f(r() * 14) + 's" cx="' + f(10 + r() * 80) + '" cy="' + f(18 + i * 3.5) + '" rx="' + f(18 + r() * 14) + '" ry="1.6" fill="#9fd8ff" fill-opacity="' + f(0.11 + r() * 0.07) + '"/>';
        break;
      case "Deadwater":
        for (i = 0; i < 4; i++) { x = i < 2 ? 10 + i * 12 + r() * 4 : 66 + (i - 2) * 12 + r() * 4; var hh = 4 + r() * 5;
          o += '<path d="M' + f(x) + " 40 V" + f(26 + hh) + " L" + f(x + 1.6) + " " + f(25.4 + hh - 2.4) + " L" + f(x + 3.2) + " " + f(26 + hh) + ' V40Z" fill="#1d2652" fill-opacity=".55"/>'; }
        o += '<path class="ia-bell" d="M18 31.5 q0 -2.2 1.6 -2.2 q1.6 0 1.6 2.2 l.5 .6 h-4.2Z" fill="#ffd27a" fill-opacity=".28"/>';
        break;
      case "The Black Lighthouse":
        o += '<radialGradient id="ia-dk"><stop offset="0" stop-color="#6a2a9c" stop-opacity=".45"/><stop offset="1" stop-color="#6a2a9c" stop-opacity="0"/></radialGradient><circle class="ia-aura" cx="50" cy="14" r="16" fill="url(#ia-dk)"/>';
        break;
      case "Glasswater":
        for (i = 0; i < 9; i++) o += '<circle class="ia-glow" style="animation-delay:-' + f(r() * 3) + 's" cx="' + f(5 + r() * 90) + '" cy="' + f(28 + r() * 11) + '" r=".5" fill="#9fd8ff"/>';
        break;
      case "Bonereef":
        for (i = 0; i < 5; i++) { x = i < 3 ? 6 + i * 6 : 74 + (i - 3) * 7; o += '<path d="M' + f(x) + " 24.6 Q" + f(x + 2.5) + " " + f(16 + r() * 3) + " " + f(x + 5) + ' 24.6" stroke="#e8e2cf" stroke-opacity=".35" stroke-width=".7" fill="none"/>'; }
        break;
      case "The Gulf of Teeth":
        for (i = 0; i < 12; i++) { x = i < 6 ? 2 + i * 4.5 : 70 + (i - 6) * 4.6; y = 24.6 - (2 + r() * 3); o += '<path d="M' + f(x) + " 24.6 L" + f(x + 1.5) + " " + f(y) + " L" + f(x + 3) + ' 24.6Z" fill="#e8e2cf" fill-opacity=".28"/>'; }
        break;
      case "Coralspire":
        o += '<path d="M18 24.6 V15 M18 19 L14 15 M18 17 L22 12 M82 24.6 V14 M82 18 L86 14 M82 20 L78 16" stroke="#f06bd0" stroke-opacity=".45" stroke-width=".9" stroke-linecap="round" fill="none"/>';
        break;
      case "The Sunless Trench":
        o += '<path class="ia-eye" d="M38 33 Q50 28.5 62 33 Q50 35.5 38 33Z" fill="#ffd27a" fill-opacity=".14"/>';
        break;
    }
    return o ? '<g class="isle-art">' + o + "</g>" : "";
  }

  // ---------- skærme ----------
  function show(el) { app.innerHTML = ""; app.appendChild(el); setMood(el.classList.contains("battle") ? "battle" : el.querySelector(".packzone") ? "pack" : D.SEA && D.SEA.id === "deep" ? "deep" : "sea"); var t = document.getElementById("toast"); clearTimeout(toastT); t.classList.remove("on"); t.textContent = ""; } // 0.29.0 (dommer: gammel toast-tekst hang ved på næste skærm)

  function intro() {
    var el = h('<div class="screen intro"><div class="grow" style="display:flex;flex-direction:column;justify-content:center;gap:8px">' +
      '<div style="width:140px;margin:0 auto">' + document.createElement("div").outerHTML + "</div>" +
      '<h1 style="text-align:center">Lanternsea</h1>' +
      '<p class="lead">The light has left the <b>Dark Sea</b>.</p>' +
      '<p class="lead">Catch spirits. Build a deck.<br>Relight <b>the Black Lighthouse</b>.</p>' +
      '<p class="dim" style="text-align:center">🔥🔥🔥 Lose them all, and the voyage restarts.</p>' +
      '</div><div class="bottom"><button class="btn" id="go">Open your first pack</button></div></div>');
    el.querySelector("div[style*='140px']").innerHTML = '<img src="icon.svg" alt="" style="width:140px;filter:drop-shadow(0 0 30px #ffb34788)">';
    el.querySelector("#go").onclick = function () {
      SFX.tap();
      S = E.newSave(); STARTER.forEach(function (id) { S.coll[id] = (S.coll[id] || 0) + 1; }); S.seen.tide1c = 1; S.seen.duonews = 1; // 0.46.0: nye spillere møder duoerne i kampen (glimt), ikke i en boks
      S.deck = STARTER.slice(); save(); T("progress", { step: "start" });
      lightPick();
    };
    show(el);
  }
  // 0.17.0 (dommer: "startdecket er bygget for én"): spillerens første valg — hvilket lys kalder på dig?
  // Første pakke bliver det lys (med lysets Kin-ånd nr. 2), og det første deck bygges omkring det.
  var FIRSTKIN = { glod: "g2", taage: "t3", rod: "r3" };
  var LIGHTPICK = [["glod", "Blaze", "Hit hard. Burn them before they land."], ["taage", "Mist", "Slip past blows. Strike from the fog."], ["rod", "Root", "Hold the line. Heal your lantern."]];
  function lightPick() {
    var el = h('<div class="screen lightpick"><div class="grow" style="display:flex;flex-direction:column;justify-content:center;gap:10px">' +
      '<h2 style="text-align:center;margin:0">Which light calls to you?</h2><p class="dim" style="text-align:center;margin:0">Your first packs come in that light.<br>You’ll find the others on your voyage.</p>' +
      '<div class="lpicks">' + LIGHTPICK.map(function (L) { return '<button class="lpick" data-el="' + L[0] + '" aria-label="Choose ' + L[1] + '"><div class="pack p-' + L[0] + '"><div class="lbl">' + PACKNAME[L[0]] + "</div></div><b>" + L[1] + "</b><small>" + L[2] + "</small></button>"; }).join("") + "</div>" +
      '<p class="dim" id="lpinfo" style="text-align:center;margin:0;min-height:2.6em"></p></div></div>');
    el.querySelectorAll(".lpick").forEach(function (b2) {
      b2.onclick = function () {
        if (el.dataset.took) return; el.dataset.took = 1;
        var L = b2.dataset.el; S.seen.firstlight = L; S.packq = S.packq || []; S.packq.unshift(L, L); save(); T("progress", { step: "light", el: L });
        SFX.chime(); b2.classList.add("chosen"); el.querySelectorAll(".lpick").forEach(function (o) { if (o !== b2) o.classList.add("gone"); });
        particles(b2.querySelector(".pack"), ELCOL[L], 18, 100);
        setTimeout(function () { packScreen(true); }, 650);
      };
    });
    show(el);
  }

  function home() {
    if (S.seen.predraft && S.wins && (S.packs < 1 || S.seen.pw)) return firstDeckScreen(); // afbrudt før "Your first deck" → tilbage dertil
    var caught = claimMiles();
    var el = h('<div class="screen"><div class="hud"><div class="flames">' + flamesHTML() + '</div><div class="row">' + muteBtn() + '<span class="pill">✦ ' + S.embers + '</span><button class="pill" id="binder">📖 ' + uniqueOwned() + "/" + D.CARDS.length + " spirits</button></div></div>" +
      '<h2 style="margin-top:10px" id="seaname">' + esc(D.SEA.n) + (seasOpen() ? ' <span class="seaswap">⇄</span>' : "") + (S.runs > 1 ? ' <span class="dim" style="font-size:14px">· voyage ' + S.runs + "</span>" : "") + (S.dark ? ' <span class="darkpill">Darkness ' + ROMAN[S.dark] + "</span>" : "") + '</h2><div class="goalstrip"></div><div class="homemid"><div class="map"></div><div class="homeside"><div class="info" id="islinfo" style="min-height:64px"></div><div class="voylog"></div></div></div>' +
      '<div class="bottom"><div class="row"><button class="btn sec" id="deck">Deck (' + S.deck.length + ')</button><button class="btn sec" id="packs">Packs (' + S.packs + ')' + (S.packs > 0 ? '<i class="dot"></i>' : "") + '</button><button class="btn sec" id="ship">⚓ Ship' + (shipReady() ? '<i class="dot"></i>' : "") + "</button></div>" +
      '<button class="btn" id="sail">' + (legDone() ? "Land on " : "Set sail for ") + esc(D.ISLANDS[S.island].n) + "</button></div></div>");
    var map = el.querySelector(".map");
    map.innerHTML = seaChart();
    var islInfo = el.querySelector("#islinfo");
    function showIsl(i) {
      var is = D.ISLANDS[i], known = i <= Math.max(S.island, S.best || 0);
      islInfo.innerHTML = "<b>" + (i + 1) + ". " + esc(is.n) + "</b>" + (i < S.island ? " <span style='color:var(--gold)'>· lit ✦</span>" : i === S.island ? " <span style='color:var(--gold)'>· next</span>" : "") + "<br>" +
        (known ? "<i class='dim'>" + esc(is.lore) + "</i><br><span class='dim'>Warden: " + esc(is.foe) + " · " + E.warden(i, S.dark).hp + " life</span>" + (is.trait ? "<br><span class='trait'>⚑ " + D.TRAITS[is.trait].n + ":</span> " + D.TRAITS[is.trait].t + (i === 0 && !S.wins && !S.sea && !S.dark ? " <i class='dim'>(not in your first fight)</i>" : "") : "") +
          (S.dark >= 1 && D.STARLIT[i] ? "<br><span style='color:#fff1a8'>★ Starlit:</span> <span class='dim'>also calls " + D.STARLIT[i][0].map(function (id) { return esc(D.BY[id].n); }).join(" & ") + "</span>" : "") +
          (S.dark >= 2 ? "<br><span class='dim' style='font-size:13px'>Darkness " + ROMAN[S.dark] + ": " + darkRules(S.dark).replace("<b>Starlit</b> · ", "") + "</span>" : "") : "<span class='dim'>Beyond the dark. Unknown.</span>") +
        (i === S.island && S.voy && S.voy.to === i && S.voy.boon && VOY.boonText(S.voy.boon) ? "<br><span style='color:#8dffb0'>✧ Voyage: " + VOY.boonText(S.voy.boon) + "</span>" : "") +
        (S.quest && S.quest.to === i ? "<br><span style='color:var(--gold)'>🗺️ Your torn map marks treasure on the way here.</span>" : "") + prizeHTML(i, known);
      map.querySelectorAll(".mi").forEach(function (g) { g.classList.toggle("picked", +g.dataset.i === i); });
    }
    map.onclick = function (ev) { var g = ev.target.closest(".mi"); if (g) { SFX.tap(); showIsl(+g.dataset.i); } };
    // 0.42.0 (nat 27, dommer: "tablet: info-panelet svæver tomt" + "vis fremgang og langsigtet mål tydeligere"): rejselog under øens info (kun tablet, CSS).
    var vlog = el.querySelector(".voylog"), seenTo = Math.max(S.island, S.best || 0), nI = D.ISLANDS.length;
    vlog.innerHTML = "<div class='vlh'>Your voyage · " + Math.min(S.island, nI) + "/" + nI + " lit</div>" + D.ISLANDS.map(function (is, i) {
      var st = i < S.island ? "lit" : i === S.island ? "next" : "dark", known = i <= seenTo;
      return "<button class='vlr " + st + "' data-i='" + i + "'><span class='vli'>" + (st === "lit" ? "✦" : st === "next" ? "⛵" : i === nI - 1 ? "★" : "·") + "</span>" +
        "<span class='vln'>" + (i + 1) + ". " + (known || i === nI - 1 ? esc(is.n) : "???") + "</span><span class='vls'>" + (st === "lit" ? "lit" : st === "next" ? "next" : i === nI - 1 ? "your goal" : "") + "</span></button>";
    }).join("") + "<div class='vlf'>📖 " + uniqueOwned() + "/" + D.CARDS.length + " spirits · ✦ " + Object.keys(duoFoundIds()).length + "/" + D.DUOS.length + " duos</div>";
    vlog.onclick = function (ev) { var r = ev.target.closest(".vlr"); if (r) { SFX.tap(); showIsl(+r.dataset.i); } };
    // 0.57.0 (dommer nat 34: "vis fremgang mod Black Lighthouse"): på telefon en kort perlerække under havets navn — tændt ✦ · næste ⛵ · mørk · mål ★.
    // Tabletten har rejseloggen i højre side og skjuler den.
    var gs = el.querySelector(".goalstrip"), lit = Math.min(S.island, nI);
    gs.innerHTML = "<span class='gsp'>" + D.ISLANDS.map(function (is, i) {
      var st = i < S.island ? "lit" : i === S.island ? "next" : "dark";
      return "<i class='gs-" + st + (i === nI - 1 ? " gs-goal" : "") + "'>" + (st === "lit" ? "✦" : st === "next" ? "⛵" : i === nI - 1 ? "★" : "") + "</i>";
    }).join("") + "</span><span class='gst'><b>" + lit + "/" + nI + "</b> lit · " + (lit >= nI ? "the Dark is pushed back" : "goal <b>" + esc(D.ISLANDS[nI - 1].n.replace(/^The /, "")) + "</b>") + "</span>";
    showIsl(S.island);
    el.querySelector("#deck").onclick = function () { SFX.tap(); deckScreen(); };
    el.querySelector("#binder").onclick = function () { SFX.tap(); binderScreen(); };
    el.querySelector("#ship").onclick = function () { SFX.tap(); shipScreen(); };
    el.querySelector("#seaname").onclick = function () { if (seasOpen()) { SFX.tap(); seasModal(); } };
    var pb = el.querySelector("#packs"); pb.disabled = S.packs < 1 && S.embers < 12;
    if (S.packs < 1 && S.embers >= 12) pb.textContent = "Buy pack (12 ✦)";
    pb.onclick = function () {
      SFX.tap();
      if (S.packs < 1 && S.embers >= 12) { S.embers -= 12; S.packs++; if (D.SEA.id === "deep") { S.packq = S.packq || []; S.packq.unshift("deep"); } save(); }
      if (S.packs > 0) packScreen(false);
    };
    el.querySelector("#sail").onclick = function () {
      SFX.tap();
      if (!E.validDeck(S.deck, S.coll)) { toast("Your deck needs 12–20 cards"); deckScreen(); return; }
      if (!legDone()) return voyageScreen();
      battleScreen();
    };
    show(el);

    // Skibet (0.15.0): præsenteres én gang, når man har vundet et par kampe (Mathias havde masser af glimmer og intet at bruge det på).
    if (S.wins >= 3 && !S.seen.ship) {
      S.seen.ship = 1; save();
      modal("<h1>⚓ Your ship</h1><div style='width:220px;margin:0 auto'>" + boatSVG() + "</div><p style='text-align:center'>Glimmer can now <b>build your ship</b>: brighter lantern glass, a spare wick for a 4th flame…</p>" +
        "<p style='text-align:center'>…and, one day, the hull, sails and compass to cross into <b style='color:var(--dyb)'>a sea no one has charted</b>.</p>", [{ t: "Show me", v: 1 }, { t: "Later", v: 0, sec: true }]).then(function (v) { if (v) shipScreen(); });
      return;
    }
    // Deepreach (0.15.0): første ankomst — en lille begivenhed og 2 Deep-pakker.
    if (D.SEA.id === "deep" && !S.seen.deep) {
      S.seen.deep = 1; S.packs += 2; S.packq = S.packq || []; S.packq.unshift("deep", "deep"); save();
      T("progress", { step: "deepreach" });
      var bub = h('<div class="bubbles"></div>'); for (var qb = 0; qb < 16; qb++) { var bb = h("<i></i>"); bb.style.left = (4 + Math.random() * 92) + "%"; bb.style.animationDelay = (Math.random() * 2.4).toFixed(2) + "s"; bub.appendChild(bb); }
      document.body.appendChild(bub); setTimeout(function () { bub.remove(); }, 6000); SFX.deep();
      modal("<h1 style='color:var(--dyb)'>🐚 The Deepreach</h1><p style='text-align:center'>Your new sails catch a wind no one has felt in a hundred years. Past the Black Lighthouse, the water turns violet — and far below, <b>something glows back</b>.</p>" +
        "<p style='text-align:center;line-height:1.5'>A new light: <b style='color:var(--dyb)'>Deep</b> — 14 spirits to catch.<br><span class='dim'>✧ <b>Echo</b> — comes back to your hand the first time it dies<br>✧ <b>Afterglow</b> — hits the enemy lantern when it dies</span></p>" +
        "<p style='text-align:center'>5 new islands, 5 new wardens. Here are <b>2 Deep packs</b>.<br><span class='dim' style='font-size:13px'>Your voyage on the Dark Sea waits for you — tap the sea’s name to switch.</span></p>", [{ t: "Open them", v: 1 }, { t: "Later", v: 0, sec: true }]).then(function (v) { if (v) packScreen(false); });
      return;
    }
    // Sæt 1c (0.39.0, nat 26): 12 nye ånder i Det Mørke Hav. Én gang for spillere fra før (nye spillere får S.seen.tide1c ved start).
    if (!S.seen.tide1c && S.wins + S.losses > 0) {
      S.seen.tide1c = 1; S.packs += 1; save(); T("progress", { step: "tide1c" });
      SFX.chime();
      modal("<h1 style='color:#9fd8ff'>🌊 A new tide</h1><p style='text-align:center'>A warm current swept through the Dark Sea last night. It carried <b>12 new spirits</b> into the islands.</p>" +
        "<p style='text-align:center;line-height:1.5'><span class='dim'>4 for each light — and more of them set traps:<br>✧ <b>Ambush</b> — hurts whatever lands opposite. Watch where the warden plans to play, and wait there.</span></p>" +
        "<p style='text-align:center'>Here is <b>1 pack</b> to start looking.</p>", [{ t: "Open it", v: 1 }, { t: "Later", v: 0, sec: true }]).then(function (v) { if (v) packScreen(false); });
      return;
    }
    // Duoer (0.35.0): én gang for spillere, der allerede har spillet — nye spillere finder dem selv i første kamp.
    if (S.wins + S.losses > 0 && !S.seen.duonews) {
      S.seen.duonews = 1; save();
      modal("<h1 style='color:#fff1a8'>✦ Duos</h1><p style='text-align:center'>Some spirits of the Dark Sea <b>trust each other</b>.<br>Play one right beside the other in battle, and <b>both get +1/+1</b>.</p>" +
        "<p style='text-align:center'>Nobody will tell you which ones. A glowing <b style='color:#fff1a8'>✦ ?</b> on a space means you’re close.<br><b style='color:var(--gold)'>Each duo you find gives a pack.</b></p>", [{ t: "I’ll find them", v: 1 }]);
      return;
    }
    // Starfall lander (0.10.0): én gang, når Den Sorte Fyr er tændt første gang — med 2 gratis Starfall-pakker.
    if (starOpen() && !S.seen.starfall) {
      S.seen.starfall = 1; S.packs += 2; S.packq = S.packq || []; S.packq.unshift("star", "star"); save();
      T("progress", { step: "starfall" });
      var fall = h('<div class="starfall"></div>'); for (var q = 0; q < 14; q++) { var st = h("<i></i>"); st.style.left = (5 + Math.random() * 90) + "%"; st.style.animationDelay = (Math.random() * 2.2).toFixed(2) + "s"; fall.appendChild(st); }
      document.body.appendChild(fall); setTimeout(function () { fall.remove(); }, 6000); SFX.chime();
      modal("<h1 style='color:#fff1a8'>★ Starfall</h1><p style='text-align:center'>The beam of the Black Lighthouse reached the sky — and the sky answered.<br>Stars are falling into the Dark Sea, and new spirits climb out of the water.</p>" +
        "<p style='text-align:center;line-height:1.5'><b>13 Starfall spirits</b> to catch:<br><span class='dim'>✧ <b>Twin light</b> — counts as two lights for Kin<br>✧ <b>Bloom</b> — grows each turn it survives (3 times)<br>✧ <b>Shine</b> — blesses the spirits beside it</span></p>" +
        "<p style='text-align:center'>Here are <b>2 Starfall packs</b>. After every warden, you can now choose a Starfall pack.</p>", [{ t: "Open them", v: 1 }, { t: "Later", v: 0, sec: true }]).then(function (v) { if (v) packScreen(false); });
      return;
    }
    // Constellations (0.12.0): præsenteres én gang, når man har vundet to kampe (ikke i de allerførste minutter).
    if (window.STARS && S.wins >= 2 && !S.seen.cst) {
      S.seen.cst = 1; save();
      var ex = STARS.BY.wildfire;
      modal("<h1 style='color:#fff1a8'>✦ Constellations</h1><div style='width:120px;margin:0 auto'>" + starSVG(ex, true) + "</div><p style='text-align:center'>Old sailors read <b>12 combinations</b> in the stars — spirits that are stronger together.</p>" +
        "<p style='text-align:center;line-height:1.5'>Pull one off in battle to discover it.<br><b style='color:var(--gold)'>Each one gives a pack</b> the first time.</p><p class='dim' style='text-align:center;font-size:13px'>Find them under 📖 Collection.</p>",
        [{ t: "Show me", v: 1 }, { t: "Later", v: 0, sec: true }]).then(function (v) { if (v) starsScreen(home); });
      return;
    }
    if (caught.length) toast("🏆 Milestone: " + caught[caught.length - 1] + " spirits — bonus pack!");
    else if (S.packs > 0 && !S.seen.packhint) { S.seen.packhint = 1; save(); toast("You have an unopened pack!"); }
  }

  // ---------- pakke-ritualet ----------
  var RORD = { c: 0, u: 1, r: 2, m: 3 };
  var PACKNAME = { glod: "BLAZE TIDE", taage: "MIST TIDE", rod: "ROOT TIDE", star: "STARFALL", deep: "THE DEEP" };
  // 0.22.0: kan kortet komme (mere) i decket? (ejet, under deck-grænsen)
  function swapable(id) { var d = S.deck.filter(function (x) { return x === id; }).length; return d < Math.min(owned(id), E.deckLimit(id)); }
  function swapSheet(id, sc) {
    if (!swapable(id)) { toast(D.BY[id].n + " is already in your deck"); return; }
    var outs = E.swapOut(S.deck, id, 3), c = D.BY[id];
    var m = document.getElementById("modal");
    m.innerHTML = '<div class="sheet swapsheet"><div class="swaphead">' + cardHTML(id, {}) + '<div><b>Put ' + esc(c.n) + ' in your deck?</b><div class="dim" style="font-size:13px;margin-top:4px">' + (kwText(c) ? esc(kwText(c)) + " · " : "") + D.lightName(c) + "</div>" + synText(c) + "</div></div>" +
      '<div class="dim" style="font-size:14px">Choose a spirit to take out:</div><div class="swapouts">' +
      outs.map(function (i) { return '<button class="swapout" data-i="' + i + '" aria-label="Swap out ' + esc(D.BY[S.deck[i]].n) + '">' + cardHTML(S.deck[i], {}) + "<span>Take out</span></button>"; }).join("") +
      '</div><div class="row" style="width:100%"><button class="btn sec" id="swapno" style="flex:1">Not now</button></div></div>';
    m.classList.remove("hidden");
    m.querySelector("#swapno").onclick = function () { SFX.tap(); hideModal(m); };
    m.querySelectorAll(".swapout").forEach(function (bt) {
      bt.onclick = function () {
        var i = +bt.dataset.i, old = S.deck[i]; S.deck[i] = id; save(); SFX.chime(); hideModal(m);
        T("swap", { inn: id, out: old }); toast(c.n + " joins your deck · " + D.BY[old].n + " rests in your binder");
        if (sc) { sc.classList.add("swapped"); sc.classList.toggle("canswap", swapable(id)); var bd = h('<div class="indeck">IN DECK</div>'); sc.appendChild(bd); }
      };
    });
  }
  function packScreen(first) {
    if (S.packs < 1) return home();
    var ptype = S.packq && S.packq.length ? S.packq[0] : null;
    var el = h('<div class="screen"><div class="hud"><span class="pill">' + packPill(1) + '</span><span class="pill" id="ucount">' + uniqueOwned() + "/" + D.CARDS.length + ' spirits</span></div>' +
      '<div class="packzone"><div class="pack"><div class="lbl">' + (ptype ? PACKNAME[ptype] : "THE DARK SEA") + '<br><span style="font-size:13px;color:#dfe3ff">5 light-spirits</span></div></div></div>' +
      '<div class="bottom"><div class="dim" style="text-align:center" id="hint">Tap the pack to tear it open</div><div class="row" id="btns"></div></div></div>');
    var pack = el.querySelector(".pack"), zone = el.querySelector(".packzone");
    if (ptype) pack.classList.add("p-" + ptype);
    var opened = false;
    // 0.9.6 (dommer): reaktionen skal ses med det samme, og et ekstra tryk springer rysten over.
    var revealed = false, tTear = null, tRev = null;
    zone.onclick = function () {
      if (opened) { if (!revealed) { clearTimeout(tTear); clearTimeout(tRev); pack.classList.remove("shake"); SFX.tear(); reveal(); } return; }
      opened = true;
      ac(); pack.classList.add("shake"); SFX.charge();
      el.querySelector("#hint").textContent = "Tearing it open…";
      tTear = setTimeout(function () { pack.classList.remove("shake"); pack.classList.add("tear"); SFX.tear(); }, 420);
      tRev = setTimeout(function () { reveal(); }, 760);
    };
    // 0.19.2 (dommer: "'Tap the pack' er et overlay, pakken er svær at ramme"): teksten under pakken åbner den også.
    el.querySelector("#hint").onclick = function () { if (!revealed) zone.onclick(); };
    function reveal() {
      if (revealed) return; revealed = true; el.querySelector("#hint").onclick = null;
      S.packs--; if (ptype) S.packq.shift();
      if (!first && S.seen.predraft && S.wins) S.seen.pw = 1; // 0.43.0: en pakke efter første sejr er åbnet → "Your first deck" er næste
      el.querySelector(".hud .pill").textContent = packPill();
      // 0.13.0 (dommer: "vis kombinationer tidligt"): den allerførste pakke er Blaze og giver Coalcub nr. 2 — Kin kan mærkes i første kamp.
      var veryFirst = first && !S.seen.firstpack; if (veryFirst) S.seen.firstpack = 1;
      var fl = S.seen.firstlight || "glod";
      var ids = E.openPack(R, veryFirst ? fl : ptype, first && ptype === fl, { first: veryFirst ? FIRSTKIN[fl] : null, coll: S.coll });
      // 0.50.0: en almindelig plads, der blev opgraderet (du havde alle lysets almindelige ånder) — siges højt i pakkens slutlinje.
      var upg = ptype && PACKNAME[ptype] && ptype !== "star" && ptype !== "deep" ? ids.slice(0, 3).filter(function (id) { return D.BY[id].r === "u"; }).length : 0;
      ids = ids.sort(function (a, b) { return RORD[D.BY[a].r] - RORD[D.BY[b].r]; });
      var newOnes = {}, newAt = [], melted = 0, shownU = uniqueOwned(); // 0.11.2 (dommer): tælleren stiger, efterhånden som nye ånder vendes
      ids.forEach(function (id, i) {
        if (!owned(id)) { newOnes[id] = 1; newAt[i] = 1; } // 0.16.1 (dommer): kun den FØRSTE af to ens nye er "NEW!" og tæller op
        S.coll[id] = owned(id) + 1;
        var lim = E.deckLimit(id);
        if (S.coll[id] > lim) { S.coll[id] = lim; melted += { c: 1, u: 2, r: 4, m: 8 }[D.BY[id].r]; }
      });
      S.embers += melted; save();
      T("pack_open", { rar: ids.map(function (i) { return D.BY[i].r; }), ids: ids, uniq: uniqueOwned() });
      zone.innerHTML = '<div class="reveal"></div>';
      var rv = zone.querySelector(".reveal"), left = ids.length;
      el.querySelector("#hint").textContent = "Tap the cards to turn them over";
      // Finalen (0.8.2): det sidste, sjældne kort ligger stort for sig selv og kan først vendes til sidst.
      var finale = null, rush = false, canSwap = false, finWanted = false;
      ids.forEach(function (id, i) {
        var c = D.BY[id], fin = i === ids.length - 1;
        var sc = h('<div class="slotc ' + c.r + (fin ? " finale" : "") + '"><div class="flip"><div class="back"></div>' + cardHTML(id, { isNew: newAt[i] }) + "</div></div>");
        if (fin) sc.style.setProperty("--w", "calc(var(--wr) * 1.45)");
        // 0.34.0 (dommer: "kortene i pakken er ikke knapper for hjælpeteknologi"): knap-rolle, navn og Enter/mellemrum.
        sc.setAttribute("role", "button"); sc.tabIndex = 0; sc.setAttribute("aria-label", fin ? "The big card — tap to turn it over" : "Face-down card — tap to turn it over");
        sc.onkeydown = function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sc.click(); } };
        sc.style.width = "var(--w)"; sc.querySelector(".flip").style.aspectRatio = "5/7";
        sc.style.animation = (fin ? "finalein .6s " : "fadein .3s ") + i * 0.08 + "s both";
        var busy = false, tOpen = null, openNow = null;
        sc.onclick = function () {
          // 0.23.0 (dommer: "klik for tidligt ramte tit ikke noget"): et ekstra tryk, mens kortet lader op, vender det med det samme.
          if (busy && openNow && !sc.classList.contains("open")) { clearTimeout(tOpen); var f0 = openNow; openNow = null; f0(); return; }
          if (busy || sc.classList.contains("open")) { if (sc.classList.contains("open")) { if (canSwap) swapSheet(id, sc); else cardNote(id); } return; }
          // 0.23.0: tryk på det store kort før de andre → de andre vendes hurtigt, og det store vendes bagefter (før: kun en afvisning).
          if (fin && left > 1) { finWanted = true; el.querySelector("#hint").textContent = "Turning the others first — then the big one…"; sc.classList.remove("nudge"); void sc.offsetWidth; sc.classList.add("nudge"); if (!rush && all.parentNode && !all.disabled) all.onclick(); return; }
          busy = true;
          var wait0 = fin ? { c: 200, u: 350, r: 650, m: 1000 }[c.r] : { c: 0, u: 150, r: 450, m: 800 }[c.r]; // 0.15.1 (dommer: "lange glowing-pauser")
          if (rush) wait0 = Math.min(wait0, fin ? 700 : 0);
          var spot = null;
          if (fin) { var rc = sc.getBoundingClientRect(); spot = h('<div class="spot"></div>'); spot.style.background = "radial-gradient(circle at " + (rc.left + rc.width / 2) + "px " + (rc.top + rc.height / 2) + "px," + "transparent " + (rc.height * 0.62) + "px,#000c " + (rc.height * 1.4) + "px)"; document.body.appendChild(spot); }
          if (wait0) { sc.classList.add("charge"); SFX.charge(); if (fin) el.querySelector("#hint").textContent = { c: "…", u: "Something stirs…", r: "It’s glowing…", m: "The whole pack is shaking…" }[c.r]; }
          openNow = function () {
            if (spot) { spot.classList.add("off"); setTimeout(function () { spot.remove(); }, 600); }
            sc.classList.remove("charge"); sc.classList.add("open"); SFX.flip(c.r); sc.setAttribute("aria-label", c.n + " — " + D.RAR[c.r] + ". Tap to read it.");
            if (newAt[i]) { var uc = el.querySelector("#ucount"); uc.textContent = ++shownU + "/" + D.CARDS.length + " spirits"; uc.classList.remove("bump"); void uc.offsetWidth; uc.classList.add("bump"); }
            if (c.r === "m" || c.r === "r") { var f = h('<div class="flash"></div>'); if (c.r === "r") f.style.background = "radial-gradient(#ffc861aa,#ffc86100 60%)"; document.body.appendChild(f); setTimeout(function () { f.remove(); }, 800); burst(sc, c.r);
              // 0.50.2 (dommer nat 30: "en tydeligere sjælden-åbning med lyd/skærmryst"): pakkefeltet ryster kort — mytisk mere end sjælden.
              zone.classList.remove("quake", "quakem"); void zone.offsetWidth; zone.classList.add(c.r === "m" ? "quakem" : "quake"); }
            if (navigator.vibrate && c.r !== "c") try { navigator.vibrate(c.r === "m" ? [30, 40, 60] : 25); } catch (e) {}
            left--; if (!left) done();
            else if (left === 1 && finale) {
              finale.classList.add("ready"); el.querySelector("#hint").textContent = "And now… tap the big one ↑"; el.querySelector("#hint").onclick = function () { finale.click(); }; if (!all.disabled) all.remove();
              // 0.20.3 (dommer: "det store kort kan kun åbnes ved at ramme et bestemt lag"): til sidst vender et tryk HVOR SOM HELST udenfor de vendte kort finalen.
              zone.onclick = function (e) { if (!e.target.closest(".slotc")) finale.click(); };
              if (finWanted) setTimeout(function () { if (!finale.classList.contains("open")) finale.click(); }, 350);
            }
          };
          tOpen = setTimeout(function () { var f1 = openNow; openNow = null; if (f1) f1(); }, wait0);
        };
        if (fin) { finale = sc; rv.appendChild(h('<div class="brk"></div>')); sc.addEventListener("animationend", function (e) { if (e.animationName === "nudge") sc.classList.remove("nudge"); }); }
        rv.appendChild(sc);
      });
      // 0.28.0 (dommer nat 18: "tooltip'en dækkede pakketællerne"): et tryk på et vendt kort viser dets tekst i linjen under kortene.
      var noteT = null, hintSaved = null;
      function cardNote(cid) {
        var hn = el.querySelector("#hint"); if (hintSaved === null) hintSaved = hn.innerHTML;
        hn.innerHTML = "<b>" + esc(D.BY[cid].n) + "</b> — " + esc(D.BY[cid].t) + (D.duosOf(cid).some(function (d) { return !duoFoundIds()[d.id]; }) ? " <span class='duotxt q' style='display:inline'>✦ It has a hidden duo partner.</span>" : "") + (finale && finale.classList.contains("ready") && !finale.classList.contains("open") && !finale.classList.contains("charge") ? "<br><b style='color:var(--gold)'>And now… tap the big one ↑</b>" : ""); clearTimeout(noteT); var mine = hn.innerHTML; // 0.34.0: læser du et kort, står opfordringen til det store kort der stadig
        noteT = setTimeout(function () { if (hn.innerHTML === mine) hn.innerHTML = hintSaved; hintSaved = null; }, 2600);
      }
      var btns = el.querySelector("#btns");
      // 0.18.0 (dommer: "Reveal all dræber spændingen"): vender de små hurtigt, men det store kort vender du selv.
      var all = h('<button class="btn sec">Turn the rest</button>');
      // 0.9.6 (dommer: "6–8 sekunders venten"): vend resten hurtigt, og finalen kort efter — ca. 1,5 s i alt.
      all.onclick = function () {
        rush = true; var k = 0;
        rv.querySelectorAll(".slotc:not(.open):not(.finale)").forEach(function (s) { setTimeout(function () { s.click(); }, k++ * 90); });
        all.disabled = true; all.textContent = "Turning…"; // 0.13.0 (dommer): knappen forsvandt uden feedback
        setTimeout(function () { all.remove(); }, k * 90 + 200);

      };
      btns.appendChild(all);
      function done() {
        el.querySelector("#hint").onclick = null;
        zone.onclick = null;
        var nNew = Object.keys(newOnes).length;
        // 0.35.1: en ny ånd, hvis duo-partner du allerede ejer (og parret er ikke fundet) — en lille hemmelighed at gå efter.
        var dnew = Object.keys(newOnes).filter(function (id) { return D.duosOf(id).some(function (d) { return !duoFoundIds()[d.id] && owned(D.partner(d, id)); }); });
        el.querySelector("#hint").innerHTML = (nNew ? "<b style='color:var(--gold)'>" + nNew + (nNew === 1 ? " new spirit!" : " new spirits!") + "</b> " : "") + (melted ? "Duplicates melted into <b>" + melted + " ✦ glimmer</b>." : "") + (!nNew && !melted ? "More spirits for your collection." : "") + (upg ? "<br><span style='color:#8dffb0'>⬆ All common " + esc(D.lightName({ el: ptype })) + " spirits found — " + (upg === 1 ? "an uncommon" : upg + " uncommons") + " instead!</span>" : "") + (dnew.length ? "<br><span class='duotxt q' style='display:inline'>✦ " + esc(D.BY[dnew[0]].n) + " has a duo partner in your collection…</span>" : "");
        btns.innerHTML = "";
        // 0.22.0 (nat 15, plateau "beslutninger"): efter en pakke må du sætte ét kort ind i decket — du vælger hvad der ryger ud.
        if (!first && !S.seen.predraft && S.deck.length >= 12 && ids.some(swapable)) { // 0.38.2: ikke før 'Your first deck' (det bygger decket forfra)
          canSwap = true; rv.classList.add("swapping");
          rv.querySelectorAll(".slotc").forEach(function (s2, k) { s2.classList.toggle("canswap", swapable(ids[k])); });
          el.querySelector("#hint").innerHTML = "<b style='color:#8dffb0'>✧ Tap a glowing spirit to put it in your deck</b><br>" + el.querySelector("#hint").innerHTML;
        }
        if (veryFirst) el.querySelector("#hint").innerHTML += "<br><span class='trait'>Kin:</span> +1 attack for each other spirit of yours with the same light — for " + D.BY[FIRSTKIN[S.seen.firstlight || "glod"]].n + ", that’s " + D.lightName(D.BY[FIRSTKIN[S.seen.firstlight || "glod"]]) + ".";
        var got = claimMiles();
        el.querySelector(".hud .pill").textContent = packPill(); // 0.38.0: dommer så "Packs: 0" ved siden af "Next pack (1)"
        if (got.length) {
          el.querySelector("#hint").innerHTML += "<br><b style='color:var(--m)'>🏆 Milestone: " + got[got.length - 1] + " spirits!</b> Bonus pack" + (got.reduce(function (a, m) { return a + mileReward(m); }, 0) > 1 ? "s" : "") + " earned.";
          SFX.win();
        }
        var next = h('<button class="btn">' + (S.packs > 0 ? "Next pack (" + S.packs + ")" : "Continue") + "</button>");
        next.onclick = function () {
          SFX.tap();
          // 0.43.0 (nat 28, vindue.py): deck-valget kom først efter 44–47 tryk (2–3 pakker efter sejren) — i kanten af hvad en ny
          // spiller når. Nu: én pakke efter sejren, så "Your first deck"; resten venter under Packs og kan byttes ind bagefter.
          if (!first && S.seen.predraft && S.wins) return firstDeckScreen();
          if (S.packs > 0) return packScreen(first);
          // 0.29.0 (nat 20, dommer: "lad spilleren selv tage de første deck-valg"): de sidste 3 kort vælger du selv.
          // Det automatiske deck gemmes først, så en afbrudt vælger aldrig efterlader et dårligt deck.
          // 0.38.0 (nat 25): ny spiller → én pakke, så første kamp med et lagt deck; "Your first deck" vælges efter sejren,
          // når de næste pakker er åbnet (S.seen.predraft). Gamle gemte, der stod midt i det gamle forløb, følger det gamle.
          if (first && typeof S.mtok === "number" && !S.wins) { S.deck = autoDeck(S.seen.firstlight); S.seen.predraft = 1; save(); T("progress", { step: "predeck" }); home(); toast("Your starter deck is ready — land on Skerrystone!"); return; }
          if (first) { S.deck = autoDeck(S.seen.firstlight); save(); return firstDeckScreen(); }
          if (S.seen.predraft && S.wins) return firstDeckScreen();
          else if (Object.keys(newOnes).length) toast("Add new spirits to your deck under 'Deck'");
          home();
        };
        // 0.24.1: den ånd, du lige har befriet, kan sættes ind i decket med det samme (samme byt-ark som pakkens kort).
        var fz = S.freedNew; S.freedNew = null; save();
        if (fz && D.BY[fz] && !S.seen.predraft && S.deck.length >= 12 && swapable(fz)) {
          var fb = h('<button class="btn sec freedbtn" aria-label="Put ' + esc(D.BY[fz].n) + ' in your deck">⛓ Put ' + esc(D.BY[fz].n) + " in your deck</button>");
          fb.onclick = function () { SFX.tap(); swapSheet(fz, null); var t0 = setInterval(function () { if (!document.body.contains(fb)) return clearInterval(t0); if (!swapable(fz)) { fb.disabled = true; fb.textContent = "✓ " + D.BY[fz].n + " is in your deck"; clearInterval(t0); } }, 300); };
          btns.appendChild(fb);
        }
        btns.appendChild(next);
      }
    }
    show(el);
  }

  // ---------- dit første deck (0.29.0, nat 20) ----------
  // 10 kort er lagt (0.30.0: før 12 — dommer nat 20: "12 af 15 fyldt automatisk"); fem gange vælger du mellem to: et kort i dit lys (Kin/Kindle vokser) eller et fra et andet lys.
  // Under hvert kort står, hvad det giver i DETTE deck — kombinationerne bliver noget, du vælger, ikke noget der sker.
  function draftWhy(id, deck) {
    var C = D.BY[id], O = deck.map(function (x) { return D.BY[x]; }), out = [];
    var same = O.filter(function (o) { return D.shareLight(C, o); }).length, LN = D.lightName(C);
    var duoL = []; // 0.37.3: duo-hintet som linje 2 — hvert valg starter med sin egen grund (før stod den samme duo-linje øverst på alle tre)
    duoInDeck(id, deck).slice(0, 1).forEach(function (x) { duoL.push(x.found ? "<span class='duotxt'>✦ <b>Duo</b> with " + esc(D.BY[D.partner(x.d, id)].n) + " in your deck</span>" : "<span class='duotxt q'>✦ Secret duo with <b>" + esc(D.BY[D.partner(x.d, id)].n) + "</b> — land them side by side</span>"); });
    // 0.59.0 (dommer nat 35: "skjulte duo-partnere er svære at mærke og udnytte"): partneren nævnes nu — hvad duoen gør, er stadig hemmeligt.
    if (C.kw.flok) out.push("<b>Kin</b> — +1 attack for every other " + LN + " spirit you have on the board (" + same + " in your deck)");
    else if (C.kw.kindle) out.push("<b>Kindle</b> — grows when you play " + LN + " (" + same + " in deck)");
    else { var kin = O.filter(function (o) { return (o.kw.flok || o.kw.kindle) && D.shareLight(C, o); }).length; if (kin) out.push("<b>Feeds " + kin + "</b> Kin/Kindle spirit" + (kin === 1 ? "" : "s") + " of yours"); }
    if (C.kw.rally) out.push("<b>Rally</b> — +1 attack to spirits beside it");
    if (C.kw.gnist) out.push("<b>Spark " + C.kw.gnist + "</b> — hits the moment it lands");
    if (C.kw.taage) out.push("<b>Veil</b> — shrugs off the first hit");
    if (C.kw.rod) out.push("<b>Mend " + C.kw.rod + "</b> — heals your lantern each turn");
    if (C.kw.sluger) out.push("<b>Devour</b> — grows with every kill");
    if (C.kw.ambush) out.push("<b>Ambush " + C.kw.ambush + "</b> — hurts whatever lands opposite");
    if (!same && !C.kw.flok) out.push("The only " + LN + " spirit in your deck");
    if (!out.length) out.push("<b>" + C.a + "/" + C.h + "</b> for " + C.c + " — solid and simple");
    if (duoL.length) out.splice(1, 0, duoL[0]);
    // 0.44.0 (dommer nat 28: "Mythic (6 lys) sad fast i hånden i 3 ture — advar allerede ved deckbygning")
    var late = C.c >= 5 ? "<br><span class='fdlate'>⏳ Costs " + C.c + " light — you can’t play it before turn " + C.c + ".</span>" : "";
    // 0.47.0 (nat 30): valgene er nu ét billigt · ét mellem · ét dyrt kort — skriv prisen og gevinsten, så afvejningen kan ses.
    var tag = C.c <= 2 ? "<span class='fdtag fdt-e'>Early</span> on the board from turn " + Math.max(1, C.c) + " — but small"
      : C.c === 3 ? "<span class='fdtag fdt-m'>Middle</span> from turn 3"
      : "<span class='fdtag fdt-l'>Late</span> waits until turn " + C.c + " — but hits hard";
    return "<span class='fdcost'>" + tag + "</span>" + (S.coll[id] ? "" : "<span class='fdnewc'>✧ New spirit — joins your collection</span>") + out.slice(0, 2).join("<br>") + late;
  }
  function firstDeckScreen() {
    var L = S.seen.firstlight || "glod", PICKS = 5, deck = E.draftCore(S.coll, L, PICKS), picks = 0, busy = false, passed = [];
    var el = h('<div class="screen fdeck"><div class="hud"><h2 style="margin:0">Your first deck</h2><span class="pill" id="fdn"></span></div>' +
      '<div class="dim fdlead">' + (S.wins ? "You’ve seen a fight — now make the deck your own. " : "") + 'Pick the last ' + PICKS + ' spirits yourself. <b>Early</b> spirits come out fast, <b>late</b> ones hit hard — speed or strength?</div>' +
      '<div class="fdstrip"></div><div id="elmix" class="elmix"></div>' +
      '<div class="fdq" id="fdq"></div><div class="fdpair"></div>' +
      '<div class="bottom"><div class="dim" style="text-align:center" id="fdhint"></div><div class="row" id="btns"></div></div></div>');
    var strip = el.querySelector(".fdstrip"), pairEl = el.querySelector(".fdpair");
    function drawDeck(added, glow) {
      strip.innerHTML = "";
      deck.forEach(function (id, i) {
        var g = glow && i !== deck.length - 1 && syn(D.BY[glow], D.BY[id]);
        var w = h(cardHTML(id, { cls: (added && i === deck.length - 1 ? "fdnew" : "") + (g ? " syn" : "") }));
        strip.appendChild(w);
      });
      el.querySelector("#fdn").textContent = deck.length + "/15";
      var ec = { glod: 0, taage: 0, rod: 0 }; deck.forEach(function (id) { if (ec[D.BY[id].el] !== undefined) ec[D.BY[id].el]++; });
      el.querySelector("#elmix").innerHTML = "<span class='e glod'>🔥 Blaze " + ec.glod + "</span><span class='e taage'>🌫 Mist " + ec.taage + "</span><span class='e rod'>🌱 Root " + ec.rod + "</span>";
    }
    function finish() {
      while (deck.length < 15) { var f = E.draftPair(deck, S.coll); if (!f.length) break; deck.push(f[0]); }
      if (E.validDeck(deck, S.coll)) S.deck = deck.slice();
      delete S.seen.predraft; delete S.seen.pw; save(); T("progress", { step: "firstdeck", n: S.deck.length });
      el.querySelector("#fdq").textContent = "Your deck is ready!";
      strip.classList.add("done"); // 0.46.0 (dommer: "kortene i deck-oversigten er for små", "stor tom plads"): færdigt deck vises stort
      // 0.29.1: hvad kan decket nu? Én linje pr. kombination, så valgene peger frem mod kampen.
      var C = deck.map(function (x) { return D.BY[x]; }), kw = function (k) { return C.filter(function (c) { return c.kw[k]; }).length; };
      var ec2 = {}; C.forEach(function (c) { ec2[c.el] = (ec2[c.el] || 0) + 1; }); var top = Object.keys(ec2).sort(function (a, b) { return ec2[b] - ec2[a]; })[0];
      var sum = [];
      // 0.30.0: kun Kin/Kindle i deckets hovedlys tælles (en Blaze-Kindle i et Root-deck bliver ikke fodret af Root).
      var kk = C.filter(function (c) { return (c.kw.flok || c.kw.kindle) && D.hasLight(c, top); }).length;
      if (kk) sum.push("<b>" + kk + "</b> " + D.EL[top] + " Kin/Kindle spirits, and <b>" + ec2[top] + "</b> " + D.EL[top] + " to feed them");
      if (kw("rally")) sum.push("<b>" + kw("rally") + "</b> Rally — place them between your strongest");
      if (kw("gnist")) sum.push("<b>" + kw("gnist") + "</b> Spark — they hit as they land");
      if (kw("taage")) sum.push("<b>" + kw("taage") + "</b> Veil — they survive the first blow");
      if (kw("rod")) sum.push("<b>" + kw("rod") + "</b> Mend — they heal your lantern");
      pairEl.innerHTML = sum.length ? "<div class='fdsum'>✦ " + sum.join("<br>✦ ") + "</div>" : "";
      el.querySelector("#fdhint").innerHTML = (S.packs > 0 ? "<b>" + S.packs + " more pack" + (S.packs > 1 ? "s" : "") + "</b> wait for you — new spirits can join this deck.<br>" : "") + "You can change it any time under <b>Deck</b>.";
      var go = h('<button class="btn">Set sail</button>');
      go.onclick = function () { SFX.tap(); home(); };
      el.querySelector("#btns").appendChild(go);
    }
    function nextPair() {
      if (picks >= PICKS) return finish();
      // Et kort, du har sagt nej til, kommer ikke igen (hvis der er andre at vælge imellem).
      var pr = E.draftNext(deck, S.coll, passed); // 0.36.0: tre at vælge imellem
      if (!pr.length) return finish();
      el.querySelector("#fdq").innerHTML = "Pick <b>" + (picks + 1) + "</b> of " + PICKS + " — which of these three joins your deck?";
      pairEl.innerHTML = ""; pairEl.classList.toggle("trio", pr.length > 2);
      pr.forEach(function (id) {
        var C = D.BY[id];
        var b = h('<button class="fdopt" aria-label="Choose ' + esc(C.n) + '">' + cardHTML(id) + '<span class="fdwhy">' + draftWhy(id, deck) + "</span></button>");
        b.onclick = function () {
          if (busy) return; busy = true; ac(); SFX.play();
          b.classList.add("chosen"); pairEl.querySelectorAll(".fdopt").forEach(function (o) { if (o !== b) o.classList.add("gone"); });
          T("first_draft", { pick: id, from: pr, n: picks + 1 }); pr.forEach(function (x) { if (x !== id) passed.push(x); });
          setTimeout(function () {
            if (!S.coll[id]) { S.coll[id] = 1; save(); toast("✧ " + C.n + " joins your collection"); } // 0.47.0: valget kan være en ny ånd
            deck.push(id); picks++; drawDeck(true, id); busy = false;
            var ns = deck.filter(function (x, i) { return i < deck.length - 1 && syn(C, D.BY[x]); }).length;
            el.querySelector("#fdhint").innerHTML = ns ? "<span style='color:#8dffb0'>✦ " + esc(C.n) + " works with " + ns + " glowing spirit" + (ns === 1 ? "" : "s") + "</span>" : "";
            nextPair();
          }, 380);
        };
        pairEl.appendChild(b);
      });
      // 0.59.0: en duo-partner i decket gløder guld i rækken øverst, mens valget står åbent — kombinationen kan ses, før du vælger.
      pr.forEach(function (id) { duoInDeck(id, deck).forEach(function (x) { var k = deck.indexOf(D.partner(x.d, id)); var sc = strip.children[k]; if (sc && !sc.classList.contains("duohint")) strip.replaceChild(h(cardHTML(deck[k], { cls: sc.className.replace(/^card\s*/, "") + " duohint", duo: "q" })), sc); }); });
    }
    drawDeck(false); nextPair(); show(el);
  }

  // Gnister + banner + rystelse, når et sjældent/mytisk kort vendes.
  function particles(target, col, n, reach) {
    var rc = target.getBoundingClientRect(), cx = rc.left + rc.width / 2, cy = rc.top + rc.height / 2;
    for (var i = 0; i < n; i++) {
      var sp = document.createElement("div"), ang = Math.random() * Math.PI * 2, d = reach * (0.4 + Math.random() * 0.6);
      sp.className = "spark"; sp.style.left = cx + "px"; sp.style.top = cy + "px"; sp.style.background = col[i % 3];
      sp.style.setProperty("--dx", Math.cos(ang) * d + "px"); sp.style.setProperty("--dy", Math.sin(ang) * d + "px");
      sp.style.animationDelay = Math.random() * 0.12 + "s"; document.body.appendChild(sp);
      (function (e) { setTimeout(function () { e.remove(); }, 1200); })(sp);
    }
  }
  var ELCOL = { glod: ["#ffb347", "#ff6a2a", "#fff1c9"], taage: ["#9fd8ff", "#4a7dff", "#eaf6ff"], rod: ["#8ff0a6", "#2f9c5a", "#eaffef"], dyb: ["#ffa8e8", "#c03aa8", "#ffe8fa"] };
  function burst(target, r) {
    particles(target, r === "m" ? ["#d48bff", "#fff", "#9fd8ff"] : ["#ffc861", "#fff1c9", "#ff9a3d"], r === "m" ? 28 : 16, r === "m" ? 220 : 160);
    var bn = h('<div class="rarebanner">' + (r === "m" ? "MYTHIC!" : "RARE!") + "</div>");
    // 0.56.0: banneret sidder på selve det sjældne kort (før: øverst på skærmen, oven i de andre kort) og er væk efter 1,3 s.
    var rc = target.getBoundingClientRect();
    bn.style.left = rc.left + rc.width / 2 + "px"; bn.style.top = rc.top + rc.height * 0.32 + "px";
    bn.style.fontSize = Math.max(24, Math.min(42, rc.width * 0.27)) + "px";
    bn.style.color = r === "m" ? "var(--m)" : "var(--r)"; document.body.appendChild(bn); setTimeout(function () { bn.remove(); }, 1350);
    app.classList.remove("quake"); void app.offsetWidth; app.classList.add("quake");
  }

  // Automatisk deck: ligger i engine.js (0.19.0), så balancetests bruger præcis samme kode.
  function autoDeck(prefer) { return E.autoDeck(S.coll, prefer); }

  // Et konkret råd efter et nederlag, så tabet peger fremad (kort: maks ~12 ord).
  var TRAITTIP = {
    dive: "Block the gulls: open lanes let them dive at your lantern.",
    regrow: "Hit hard: wounded spirits of hers heal. Kill in one blow.",
    embers: "Keep fragile spirits out of lanes where his Blaze will land.",
    gale: "Only three lanes — every space counts. Pack stronger spirits.",
    fog: "No plan to read. Veil spirits survive the surprise.",
    tide: "His lantern heals. Push many lanes at once.",
    night: "It draws fast. End it quickly, or build to outlast.",
  };
  var TIPS = [
    "Faded cards show the warden’s next move. Block them.",
    "Kin spirits grow stronger with friends of the same light.",
    "Rally spirits boost the spirits beside them.",
    "Spark hits the moment you play it — aim it.",
    "An empty lane hits the enemy lantern. Find open lanes.",
    "Lure missing spirits with glimmer in the Collection.",
    "Choose tide packs that match your deck’s light.",
  ];
  function tipHTML(isl) {
    var t = isl.trait && R() < 0.6 ? TRAITTIP[isl.trait] : TIPS[Math.floor(R() * TIPS.length)];
    return "<p class='tip'>💡 " + t + "</p>";
  }

  // ---------- samlemappe ----------
  function binderScreen() {
    var n = uniqueOwned(), next = MILES.filter(function (m) { return !S.miles || !S.miles[m]; })[0];
    var bars = ["glod", "taage", "rod"].map(function (e) {
      var all = D.CARDS.filter(function (c) { return c.el === e && !c.set; }), have = all.filter(function (c) { return owned(c.id); }).length;
      return '<div class="ebar ' + e + '"><span>' + D.EL[e] + '</span><div><i style="width:' + (have / all.length * 100) + '%"></i></div><b>' + have + "/" + all.length + "</b></div>";
    }).join("");
    var st = D.CARDS.filter(function (c) { return c.set === 2; }), stHave = st.filter(function (c) { return owned(c.id); }).length;
    var dp = D.CARDS.filter(function (c) { return c.set === 3; }), dpHave = dp.filter(function (c) { return owned(c.id); }).length;
    bars += '<div class="ebar dyb"><span>Deep</span><div><i style="width:' + (dpHave / dp.length * 100) + '%"></i></div><b>' + (S.seen.deep ? dpHave + "/" + dp.length : "🔒") + "</b></div>";
    bars += '<div class="ebar star"><span>Starfall</span><div><i style="width:' + (stHave / st.length * 100) + '%"></i></div><b>' + (starOpen() ? stHave + "/" + st.length : "🔒") + "</b></div>";
    var miles = MILES.map(function (m) { var done = S.miles && S.miles[m]; return '<span class="mile' + (done ? " done" : n >= m ? " ready" : "") + '">' + (done ? "✦ " : "") + m + "</span>"; }).join("");
    var el = h('<div class="screen"><div class="hud"><h2 style="margin:0">Collection</h2><div class="row"><span class="pill">✦ ' + S.embers + '</span><span class="pill">' + n + "/" + D.CARDS.length + "</span></div></div>" +
      '<div class="bars">' + bars + "</div>" +
      '<div class="miles">' + miles + '</div>' + (window.STARS ? '<button class="btn sec cstbtn" id="cst">✦ Constellations <b>' + Object.keys(S.stars || {}).length + "/" + STARS.LIST.filter(function (st) { return !st.set2 || starOpen(); }).length + "</b></button>" : "") + '<button class="btn sec cstbtn" id="duob">✦ Duos <b>' + Object.keys(duoFoundIds()).length + "/" + D.DUOS.length + "</b></button>" + '<div class="dim" style="font-size:13px;text-align:center;margin:2px 0 8px">' +
      (next ? "Catch " + (next - n) + " more for a bonus pack" + (next === 30 ? " — and the Keeper's reward" : "") + "." : "Every spirit in the sea is yours.") + "</div>" +
      '<div class="grid"></div><div class="info" id="binfo">Tap a spirit to read it — or lure one you’re missing with ✦ glimmer.</div>' +
      '<div class="bottom" style="margin-top:8px"><button class="btn" id="back">Back</button></div></div>');
    var grid = el.querySelector(".grid"), binfo = el.querySelector("#binfo");
    D.CARDS.forEach(function (c) {
      var o = owned(c.id);
      var lock = (c.set === 2 && !o && !starOpen()) || (c.set === 3 && !o && !S.seen.deep);
      if (c.id === "s1") grid.appendChild(h('<div class="sethead">★ Starfall' + (starOpen() ? "" : " · <span class='dim'>locked</span>") + "</div>"));
      if (c.id === "x1") grid.appendChild(h('<div class="sethead" style="color:var(--dyb)">🐚 The Deep' + (S.seen.deep ? "" : " · <span class='dim'>locked</span>") + "</div>"));
      var w = h('<div>' + (o ? cardHTML(c.id, { badge: "×" + o }) : '<div class="card unknown ' + c.r + (c.sea ? " sea" : "") + (c.set ? " star" : "") + '"><div class="q">' + (c.sea ? "🌊" : c.set ? "★" : "?") + '</div><div class="nm">' + (c.sea ? "Found at sea" : lock ? "Starfall" : D.RAR[c.r]) + "</div></div>") + "</div>");
      w.onclick = function () {
        SFX.tap();
        if (lock && c.set === 3) { binfo.innerHTML = "<b>The Deep.</b> <span class='dim'>Spirits of a sea beyond the Black Lighthouse. Build your ship (⚓ Ship) to sail there.</span>"; return; }
        if (lock) { binfo.innerHTML = "<b>Starfall.</b> <span class='dim'>Something is waiting beyond the Black Lighthouse. Light it, and see what falls from the sky.</span>"; return; }
        if (c.sea && !o) { binfo.innerHTML = "<b>A drifter.</b> <span class='dim'>Some spirits never come in packs. Look for them on the voyage between islands — catch wild spirits, trade with the Fog Trader, or brave strange waters.</span>"; return; }
        binfo.innerHTML = (o ? cardInfo(c.id) : "<span class='dim'>Not caught yet:</span><br>" + cardInfo(c.id)) + (c.sea ? "<br><span style='color:#6fc3ff'>🌊 Drifter — found only at sea.</span>" : "");
        if (o < E.deckLimit(c.id) && !c.sea) {
          var cost = LURE[c.r], btn = h('<button class="btn lure"' + (S.embers < cost ? " disabled" : "") + ">Lure it · " + cost + " ✦</button>");
          if (S.embers < cost) btn.textContent = "Lure it · " + cost + " ✦ (you have " + S.embers + ")";
          btn.onclick = function (ev) {
            ev.stopPropagation(); if (S.embers < cost) return;
            S.embers -= cost; S.coll[c.id] = owned(c.id) + 1; save();
            T("lure", { id: c.id, r: c.r, cost: cost });
            SFX.flip(c.r); if (c.r === "r" || c.r === "m") burst(w, c.r); else particles(w, ELCOL[c.el], 14, 90);
            var got = claimMiles(), msg = got.length ? "🏆 Milestone: " + got[got.length - 1] + " spirits — bonus pack!" : c.n + " joins you" + (o ? "" : " — add it under 'Deck'");
            setTimeout(function () { binderScreen(); toast(msg); }, 900);
          };
          binfo.appendChild(btn);
        }
      };
      grid.appendChild(w);
    });
    el.querySelector("#back").onclick = function () { SFX.tap(); home(); };
    if (el.querySelector("#cst")) el.querySelector("#cst").onclick = function () { SFX.tap(); starsScreen(); };
    el.querySelector("#duob").onclick = function () { SFX.tap(); duosScreen(); };
    show(el);
  }

  // ---------- deckbygger ----------
  // Synergi (0.10.0, dommer: "vis synergier eksplicit"): spiller to kort sammen?
  function syn(a, b) {
    return (a.kw.flok && D.shareLight(a, b)) || (b.kw.flok && D.shareLight(a, b)) || (a.kw.sluger && b.kw.gnist) || (b.kw.sluger && a.kw.gnist);
  }
  function synText(c) {
    var others = S.deck.slice(); var k = others.indexOf(c.id); if (k >= 0) others.splice(k, 1);
    var O = others.map(function (id) { return D.BY[id]; }), out = [];
    if (c.kw.flok) out.push("Kin: <b>" + O.filter(function (o) { return D.shareLight(c, o); }).length + "</b> spirits in your deck share its light.");
    else { var kin = O.filter(function (o) { return o.kw.flok && D.shareLight(c, o); }).length; if (kin) out.push("It powers up <b>" + kin + "</b> Kin spirits in your deck."); }
    duoInDeck(c.id, others).forEach(function (x) { out.push(x.found ? "✦ Duo partner in your deck: <b>" + esc(D.BY[D.partner(x.d, c.id)].n) + "</b> — place them side by side." : "✦ Secret duo with <b>" + esc(D.BY[D.partner(x.d, c.id)].n) + "</b> (in your deck) — land them side by side to find out."); });
    if (c.kw.sluger) out.push("Spark spirits soften foes for it to devour (<b>" + O.filter(function (o) { return o.kw.gnist; }).length + "</b> in your deck).");
    if (c.kw.rally || c.kw.shine) out.push("Place it between your strongest spirits.");
    if (c.kw.bloom) out.push(c.kw.taage ? "Its Veil keeps it alive while it grows." : "Put it where nothing attacks it — then watch it grow.");
    if (c.kw.ambush) out.push("Place it where the warden’s faded cards will land.");
    if (c.kw.kindle) out.push("Play it first: it grows each time you play another " + D.lightName(c) + " spirit (<b>" + O.filter(function (o) { return D.shareLight(c, o); }).length + "</b> in your deck). Keep it alive!");
    return out.length ? "<br><span style='color:#8dffb0'>✦ " + out.join("<br>✦ ") + "</span><br><span class='dim' style='font-size:12px'>Glowing cards work well with it.</span>" : "";
  }
  function deckScreen() {
    var filter = "all", focus = null;
    var el = h('<div class="screen"><div class="hud"><h2 style="margin:0">Your deck</h2><div class="row"><div class="curve"></div><span class="pill" id="cnt"></span></div></div>' +
      '<div class="dim" style="font-size:13px;margin:4px 0 8px">Tap a spirit to add it. Tap − to remove. 12–20 cards. <span class="feed fd-hi inl">🔗</span> = spirits in your deck that feed a Kin/Kindle card.</div><div id="elmix" class="elmix"></div><div id="reach" class="reach"></div>' +
      '<div class="filters"><button class="chip on" data-f="all">All</button><button class="chip" data-f="deck">In deck</button><button class="chip" data-f="glod">Blaze</button><button class="chip" data-f="taage">Mist</button><button class="chip" data-f="rod">Root</button>' + (S.seen.deep ? '<button class="chip" data-f="dyb">Deep</button>' : "") + '<button class="chip" data-f="missing">Missing</button></div>' +
      '<div class="grid"></div><div class="info" id="dinfo">Tap a card to read it.</div>' +
      '<div class="bottom" style="margin-top:8px"><div class="row"><button class="btn sec" id="auto">Build for me</button><button class="btn" id="back">Done</button></div></div></div>');
    var grid = el.querySelector(".grid");
    el.querySelector("#reach").onclick = function () { SFX.tap(); if (window.STARS) starsScreen(deckScreen); };
    var starFocus = null;
    function inDeck(id) { return S.deck.filter(function (x) { return x === id; }).length; }
    function render() {
      grid.innerHTML = "";
      D.CARDS.forEach(function (c) {
        var o = owned(c.id), d = inDeck(c.id);
        if (filter === "deck" && !d) return;
        if (filter === "missing" ? o : !o) return;
        if (c.set === 2 && !o && !starOpen()) return;
        if (c.set === 3 && !o && !S.seen.deep) return;
        if (["glod", "taage", "rod", "dyb"].indexOf(filter) >= 0 && !D.hasLight(c, filter)) return;
        var wrap = h('<div style="position:relative">' + cardHTML(c.id, { cls: (o ? (d ? "" : "notin") : "unowned") + ((focus && o && focus !== c.id && syn(D.BY[focus], c)) || (starFocus && o && !focus && STARS.piece(starFocus, c)) ? " syn" : "") + (focus === c.id ? " focus" : ""), badge: o ? d + "/" + o : "?" }) + "</div>");
        // 0.31.0 (nat 21, dommer: "vis tydeligere hvorfor Kin-kort kræver flere Blaze-venner"): et Kin/Kindle-kort viser,
        // hvor mange af decket der fodrer det — 🔗 12 på Coalcub i et Blaze-deck, 🔗 1 på Mirror Gull. Grøn ≥ 7, gul 4–6, rød ≤ 3.
        if (o && (c.kw.flok || c.kw.kindle)) {
          var fd = 0, skip1 = d > 0; S.deck.forEach(function (x) { if (x === c.id && skip1) { skip1 = false; return; } if (D.shareLight(c, D.BY[x])) fd++; });
          wrap.appendChild(h('<span class="feed ' + (fd >= 7 ? "fd-hi" : fd >= 4 ? "fd-mid" : "fd-lo") + '" title="' + fd + ' ' + esc(D.lightName(c)) + ' spirits in your deck feed it">🔗 ' + fd + "</span>"));
        }
        if (d) {
          var minus = h('<button class="chip" style="position:absolute;left:50%;bottom:-17px;transform:translateX(-50%);padding:0 16px;line-height:24px;font-size:18px;background:#5a1f12">−</button>');
          minus.onclick = function (ev) { ev.stopPropagation(); S.deck.splice(S.deck.indexOf(c.id), 1); save(); SFX.tap(); render(); };
          wrap.appendChild(minus);
        }
        wrap.onclick = function () {
          focus = o ? c.id : null; starFocus = null;
          el.querySelector("#dinfo").innerHTML = o ? cardInfo(c.id) + synText(c) : c.sea ? "🌊 A drifter — found only at sea, on the voyage between islands." : "You haven't caught this spirit yet.";
          if (!o) return;
          if (d >= Math.min(o, E.deckLimit(c.id))) { render(); toast(d >= E.deckLimit(c.id) ? "Max " + E.deckLimit(c.id) + " of each in a deck" : "You only own " + o); return; }
          if (S.deck.length >= 20) { render(); toast("Deck is full (20)"); return; }
          S.deck.push(c.id); save(); SFX.play(); render();
        };
        grid.appendChild(wrap);
      });
      var n = S.deck.length, cnt = el.querySelector("#cnt");
      cnt.textContent = n + " cards"; cnt.style.background = n < 12 || n > 20 ? "#5a1f12" : "#14402a";
      // 0.12.0: hvilke Constellations kan decket nå? Nye (ikke opdaget) fremhæves — en grund til at bygge om.
      if (window.STARS) {
        var rc = STARS.reach(S.deck).filter(function (id) { return (!STARS.BY[id].set2 || starOpen()) && ["sweep", "strike", "lastlight"].indexOf(id) < 0; }), nw = rc.filter(function (id) { return !(S.stars || {})[id]; });
        // 0.19.3: hvert navn er en knap — tryk, så lyser brikkerne op, og opskriften står i infofeltet.
        el.querySelector("#reach").innerHTML = "✦ " + (nw.length ? "Undiscovered in reach — tap one: " + nw.map(function (id) { return '<button class="rchip' + (starFocus === id ? " on" : "") + '" data-st="' + id + '">' + esc(STARS.BY[id].n) + "</button>"; }).join(" ") : "No undiscovered constellations in reach — try other spirits.");
        el.querySelectorAll(".rchip").forEach(function (bt) {
          bt.onclick = function (ev) {
            ev.stopPropagation(); SFX.tap(); focus = null;
            starFocus = starFocus === bt.dataset.st ? null : bt.dataset.st;
            var st = starFocus && STARS.BY[starFocus];
            el.querySelector("#dinfo").innerHTML = st ? "✦ <b>" + esc(st.n) + ":</b> " + esc(st.hint) + " <span class='dim'>Glowing spirits are the pieces.</span>" : "Tap a card to read it.";
            render();
          };
        });
      }
      var ec = { glod: 0, taage: 0, rod: 0, dyb: 0 }; S.deck.forEach(function (id) { ec[D.BY[id].el]++; });
      el.querySelector("#elmix").innerHTML = "<span class='e glod'>🔥 " + ec.glod + "</span><span class='e taage'>🌫 " + ec.taage + "</span><span class='e rod'>🌱 " + ec.rod + "</span>" + (ec.dyb ? "<span class='e dyb'>🐚 " + ec.dyb + "</span>" : "");
      var cv = [0, 0, 0, 0, 0, 0, 0]; S.deck.forEach(function (id) { cv[Math.min(6, D.BY[id].c - 1 < 0 ? 0 : D.BY[id].c - 1)]++; });
      var mx = Math.max.apply(null, cv) || 1;
      el.querySelector(".curve").innerHTML = cv.map(function (v) { return '<div style="height:' + (v / mx * 100) + '%"></div>'; }).join("");
    }
    el.querySelectorAll(".chip[data-f]").forEach(function (b) {
      b.onclick = function () { el.querySelectorAll(".chip[data-f]").forEach(function (x) { x.classList.remove("on"); }); b.classList.add("on"); filter = b.dataset.f; SFX.tap(); render(); };
    });
    el.querySelector("#auto").onclick = function () { var ec = {}; S.deck.forEach(function (id) { var L = D.BY[id].el; ec[L] = (ec[L] || 0) + 1; }); var top = Object.keys(ec).sort(function (a, b) { return ec[b] - ec[a]; })[0]; S.deck = autoDeck(top); save(); SFX.play(); render(); toast("Deck built"); };
    el.querySelector("#back").onclick = function () {
      if (S.deck.length < 12) { toast("At least 12 cards in your deck"); return; }
      SFX.tap(); home();
    };
    show(el); render();
  }

  // ---------- Constellations (0.12.0) ----------
  function starSVG(st, on) {
    var pts = st.pts.map(function (p) { return (p[0] * 10) + "," + (p[1] * 10); });
    return '<svg class="cst' + (on ? " on" : "") + '" viewBox="-6 -6 112 112"><polyline points="' + pts.join(" ") + '" pathLength="100"/>' +
      st.pts.map(function (p) { return '<circle cx="' + p[0] * 10 + '" cy="' + p[1] * 10 + '" r="' + (on ? 5 : 4) + '"/>'; }).join("") + "</svg>";
  }
  function starFound(id, mid) {
    var st = STARS.BY[id]; if (!st) return;
    S.stars = S.stars || {};
    if (!S.stars[id]) {
      S.stars[id] = 1; S.packs++; save(); T("constellation", { id: id, n: Object.keys(S.stars).length });
      var ov = h('<div class="stardisc">' + starSVG(st, true) + '<div class="sdk">✦ Constellation discovered ✦</div><div class="sdn">' + esc(st.n) + '</div><div class="sdt">' + esc(st.t) + '</div><div class="sdr">+1 pack</div></div>');
      document.body.appendChild(ov); SFX.chime(); setTimeout(function () { SFX.win(); }, 350);
      particles(ov.querySelector(".sdn"), ["#fff1a8", "#ffffff", "#c9a2ff"], 18, 120);
      ov.onclick = function () { ov.remove(); };
      setTimeout(function () { ov.classList.add("gone"); }, 2800); setTimeout(function () { ov.remove(); }, 3400);
    } else {
      var bn = h('<div class="starping">✦ ' + esc(st.n) + "</div>");
      (mid ? mid.parentNode : document.body).appendChild(bn); SFX.chime(); setTimeout(function () { bn.remove(); }, 1700);
    }
  }
  // ---------- Duoer (0.35.0, nat 23) ----------
  function duosScreen() {
    var F = duoFoundIds(), n = Object.keys(F).length;
    var el = h('<div class="screen"><div class="hud"><h2 style="margin:0">Duos</h2><span class="pill">' + n + "/" + D.DUOS.length + "</span></div>" +
      '<p class="dim" style="margin:4px 0 10px;font-size:14px">Some spirits trust each other. Play one right beside the other in battle, and both get <b style="color:#fff1a8">+1/+1</b>. Nobody tells you which — <b style="color:var(--gold)">each duo you find gives a pack</b>.</p>' +
      '<div class="dgrid"></div><div class="bottom" style="margin-top:10px"><button class="btn" id="back">Back</button></div></div>');
    var g = el.querySelector(".dgrid");
    D.DUOS.forEach(function (d) {
      var on = !!F[d.id], A = D.BY[d.a], B = D.BY[d.b];
      g.appendChild(h('<div class="dbox' + (on ? " on" : "") + '"><div class="dpair">' + (on ? cardHTML(d.a) + cardHTML(d.b) : '<div class="card unknown ' + A.el + '"><div class="q">?</div></div><div class="card unknown ' + B.el + '"><div class="q">?</div></div>') + "</div><b>" + (on ? esc(d.n) : "?") + "</b><small>" + (on ? esc(d.t) : "A " + D.EL[A.el] + " spirit and a " + D.EL[B.el] + " spirit.") + "</small></div>"));
    });
    el.querySelector("#back").onclick = function () { SFX.tap(); binderScreen(); };
    show(el);
  }
  function duoFound(d, mid) {
    S.duos = S.duos || {};
    if (!S.duos[d.id]) {
      S.duos[d.id] = 1; S.packs++; save(); T("duo", { id: d.id, n: Object.keys(S.duos).length });
      var ov = h('<div class="stardisc duodisc"><div class="dpair">' + cardHTML(d.a) + cardHTML(d.b) + '</div><div class="sdk">✦ You found a duo ✦</div><div class="sdn">' + esc(d.n) + '</div><div class="sdt">' + esc(D.BY[d.a].n) + " and " + esc(D.BY[d.b].n) + " trust each other: <b>side by side, both get +1/+1.</b></div><div class='sdt dim'>" + esc(d.t) + '</div><div class="sdr">+1 pack · ' + Object.keys(S.duos).length + "/" + D.DUOS.length + " duos</div></div>");
      document.body.appendChild(ov); SFX.chime(); setTimeout(function () { SFX.win(); }, 350);
      particles(ov.querySelector(".sdn"), ["#fff1a8", "#ffffff", "#ffd27a"], 18, 120);
      ov.onclick = function () { ov.remove(); };
      setTimeout(function () { ov.classList.add("gone"); }, 3600); setTimeout(function () { ov.remove(); }, 4200);
    } else if (mid) {
      var bn = h('<div class="starping">✦ ' + esc(d.n) + "</div>");
      mid.parentNode.appendChild(bn); setTimeout(function () { bn.remove(); }, 1700);
    }
  }
  function starsScreen(back) {
    S.stars = S.stars || {};
    var list = STARS.LIST.filter(function (st) { return !st.set2 || starOpen(); }), n = list.filter(function (st) { return S.stars[st.id]; }).length;
    var el = h('<div class="screen"><div class="hud"><h2 style="margin:0">Constellations</h2><span class="pill">' + n + "/" + list.length + "</span></div>" +
      '<p class="dim" style="margin:4px 0 10px;font-size:14px">Combinations written in the stars. Pull one off in battle to discover it — <b style="color:var(--gold)">each one gives a pack</b> the first time.</p>' +
      '<div class="cgrid"></div><div class="bottom" style="margin-top:10px"><button class="btn" id="back">Back</button></div></div>');
    var g = el.querySelector(".cgrid");
    STARS.LIST.forEach(function (st) {
      var on = !!S.stars[st.id], lock = st.set2 && !starOpen();
      g.appendChild(h('<div class="cbox' + (on ? " on" : "") + '">' + starSVG(st, on) + "<b>" + (on ? esc(st.n) : lock ? "★ Starfall" : "?") + "</b><small>" + (lock ? "Light the Black Lighthouse first." : on ? esc(st.t) : esc(st.hint)) + "</small></div>"));
    });
    el.querySelector("#back").onclick = function () { SFX.tap(); (back || binderScreen)(); };
    show(el);
  }

  // ---------- kamp ----------
  // enc: et vildt møde på havet (VOY.wildEncounter); ellers øens vogter.
  // 0.40.0 (dommer: "'Packs: 2' lige efter første pakke — forvirrende"): sig hvad tallet betyder.
  // pre = før denne pakke er åbnet (S.packs tæller den med); ellers = pakker tilbage efter den åbnede.
  function packPill(pre) { return pre ? "📦 " + S.packs + " to open" : S.packs > 0 ? "📦 " + S.packs + " more to open" : "📦 no more packs"; }
  // 0.51.0 (nat 32): de vilde møders to regler — fyrstrømmen (én bane, begge veje) og dusøren (slut med højst 3 tabt liv → to ånder).
  function bountyAt(b, enc) { return b.s[0].mhp - (enc.bounty || 0); }
  // 0.53.0 (nat 33): flokkens fører 👑 — en anden vej til sejr end at slukke lygten.
  var LEADT = "<b style='color:#ffd27a'>👑 Leader</b> — it never attacks, and it rises whole at the start of your turn. Strike it down in <b>one turn</b>, and the whole flock scatters: you win.";
  function wildRules(b, enc) {
    var out = "";
    if (enc.swarm) out += "<div><span class='trait'>≋ Swarm:</span> more than you can block — choose</div>";
    if (b.lead) out += "<div><span class='trait'>👑 Leader:</span> fell it in one turn — the flock scatters</div>";
    if (b.lanes && b.lanes.indexOf("beacon") >= 0) out += "<div><span class='trait'>🔆 Beacon lane:</span> open hits <b>+1</b>, both ways</div>";
    if (enc.bounty) out += "<div class='dim' style='font-size:12px;margin-top:2px'>★ Win with <b style='color:var(--gold)'>♥ " + bountyAt(b, enc) + "+</b>: <b>two</b> join you</div>";
    return out || "<div>Win, and one of them joins you.</div>";
  }
  function battleScreen(enc) {
    fastDefault(S.wins || 0); HURRY = false; document.body.classList.remove("hurry");
    var wild = !!enc, isl = enc || E.warden(S.island, S.dark), opt = null;
    if (!wild && S.voy && S.voy.to === S.island && S.voy.boon) { opt = S.voy.boon; S.voy.boon = null; save(); }
    var glass = (S.ship && S.ship.glass) || 0; // Lantern Glass (skibet): +1 lygteliv pr. niveau i alle kampe
    var boonOpt = opt;
    if (glass) { var o2 = {}; for (var ok in (opt || {})) o2[ok] = opt[ok]; o2.hp = (o2.hp || 0) + glass; opt = o2; }
    // 0.25.0 (nat 17, forskning: første kamp): før din allerførste sejr er vogteren på ø 1 en lektion — ordnet starthånd,
    // ingen vogter-evne endnu, og "Not yet!" hvis du vil slutte turen med en ånd, du kunne have lagt (viden/foerste-kamp.md).
    var lesson = !wild && !S.wins && S.island === 0 && !S.sea && !S.dark;
    if (lesson) { var o3 = {}; for (var ok3 in (opt || {})) o3[ok3] = opt[ok3]; o3.lesson = 1; opt = o3; }
    // 0.41.0 (nat 27): kampen lige efter lektionen er "testen" — samme dilemma-tur som lektionen, kun advarslen, ingen løsning.
    var testFight = !lesson && S.wins === 1 && !S.losses && !S.seen.testfight && !S.sea && !S.dark;
    if (testFight) { var o4 = {}; for (var ok4 in (opt || {})) o4[ok4] = opt[ok4]; o4.test = 1; opt = o4; S.seen.testfight = 1; save(); }
    if (wild && !S.seen.wild1) { S.seen.wild1 = 1; save(); }
    var b = E.newBattle(S.deck, isl, (R() * 1e9) >>> 0, opt);
    b.drift = !b.lesson; // 0.27.0 Drift: ikke i den allerførste kamp (ét begreb ad gangen)
    // 0.29.0 Stjernejagt (nat 19): ét uopdaget billede, som decket kan nå, står som sidemål i hver kamp efter den første.
    var hunt = !b.lesson && window.STARS ? STARS.pickHunt(S.deck, S.stars, starOpen()) : null, huntWas = hunt && S.stars && S.stars[hunt];
    E.startTurn(b);
    var sel = -1, busy = false;
    // 0.23.0 (nat 16, dommeren tabte 2 nætter i træk "med lys tilbage"): mens DIT kort lander (playing), bliver tryk ikke
    // længere slugt — et kort kan vælges, og et tryk på en plads/"End turn" sættes i kø og udføres, når animationen er færdig.
    var playing = false, queued = null, endArmed = false, endPhase = "";
    // 0.26.0 (dommer: "håndens layout flytter sig, når kort spilles — let at ramme forkert kort"): et lagt kort efterlader et
    // tomt hul i hånden resten af turen, så de andre kort bliver, hvor de var. holes = visningspladser; nulstilles ved ny tur.
    var holes = [], holesTurn = -1, handSig = "";
    // 0.27.0 Drift (nat 18, plateau-reglen → en mekanik med et valg; dommer: "kampen er svær at styre"): tryk på din ånd,
    // så på en lysende nabo-plads — den glider derhen for 1 lys. dsel = den valgte ånds plads.
    var dsel = -1;
    function driftsFrom(i) { return [i - 1, i + 1].filter(function (t) { return E.canDrift(b, i, t); }); }
    function doDrift(from, to) {
      if (!E.drift(b, from, to)) return;
      dsel = -1; sel = -1; endArmed = false; SFX.dodge(); T("drift", { island: S.island, turn: b.turn, id: b.s[0].board[to].id });
      info.innerHTML = "<b>" + esc(D.BY[b.s[0].board[to].id].n) + "</b> drifts " + (to > from ? "right" : "left") + ". <span class='dim'>−1 light</span>";
      info.dataset.lock = 1; full();
      var c = slotEl(0, to).querySelector(".card"), w = slotEl(0, to).getBoundingClientRect().width + 6;
      if (c) { c.style.transition = "none"; c.style.transform = "translateX(" + ((from - to) * w) + "px)"; void c.offsetWidth; c.style.transition = "transform .28s cubic-bezier(.3,1.4,.5,1)"; c.style.transform = ""; floatTxt(slotEl(0, to), "drift", "b"); }
    }
    function handPos(hi) { var d = 0, k = 0; for (;; d++) { if (holes.indexOf(d) >= 0) continue; if (k === hi) return d; k++; } }
    // Constellations (0.12.0): myStart = hvor din tur begyndte i loggen; boardOn/turnShown forhindrer, at det samme banner gentages.
    var myStart = b.log.length, boardOn = {}, turnShown = {};
    // 0.12.0 (dommer: "en flamme slukkes, uden at man kan se, hvordan man skulle have valgt anderledes"): hvad ramte dig?
    var hurt = { lanes: [0, 0, 0, 0], by: {}, spark: 0, deck: 0, dealt: 0, stuck: {} }, lastSrc = null;
    function track(e, V) {
      if (e.t === "play") lastSrc = { k: "play", si: e.si, id: e.id };
      else if (e.t === "atk") lastSrc = { k: "atk", si: e.si, slot: e.slot, id: V[e.si].board[e.slot] && V[e.si].board[e.slot].id };
      else if (e.t === "face" && e.si === 1) hurt.dealt += e.n;
      else if (e.t === "face" && e.si === 0) {
        if (lastSrc && lastSrc.si === 1 && lastSrc.k === "atk") hurt.lanes[lastSrc.slot] += e.n;
        else if (lastSrc && lastSrc.si === 1 && lastSrc.k === "play") hurt.spark += e.n;
        else hurt.deck += e.n;
        if (lastSrc && lastSrc.si === 1 && lastSrc.id) hurt.by[lastSrc.id] = (hurt.by[lastSrc.id] || 0) + e.n;
      }
    }
    function recapHTML() {
      var lanes = hurt.lanes.reduce(function (a, x) { return a + x; }, 0), tot = lanes + hurt.spark + hurt.deck; if (!tot) return "";
      var worst = Object.keys(hurt.by).sort(function (x, y) { return hurt.by[y] - hurt.by[x]; })[0], mhp = b.s[1].mhp;
      var parts = []; if (lanes) parts.push("<b>" + lanes + "</b> through open lanes"); if (hurt.spark) parts.push("<b>" + hurt.spark + "</b> from Spark"); if (hurt.deck) parts.push("<b>" + hurt.deck + "</b> from an empty deck");
      var stuckId = Object.keys(hurt.stuck).sort(function (x, y) { return hurt.stuck[y] - hurt.stuck[x]; })[0];
      var adv = (hurt.idle || 0) >= 2 && lanes >= tot * 0.5 ? "You ended " + hurt.idle + " turns with light to spend and lanes open. Even a small spirit blocks a dive — fill the lanes the faded cards point at." :
        stuckId && hurt.stuck[stuckId] >= 2 && lanes >= tot * 0.5 ? "Lanes stood open while <b>" + esc(D.BY[stuckId].n) + "</b> (costs " + D.BY[stuckId].c + ") waited in your hand for " + hurt.stuck[stuckId] + " turns. Cheaper spirits fill lanes sooner — swap big ones out under ‘Deck’." :
        hurt.deck >= 3 ? "Your deck ran dry — a few more cards would help." : (lanes >= tot * 0.6 && hurt.dealt >= mhp * 0.5) || lanes >= tot * 0.8 ? "Most of it came through lanes you left open" + (b.trait === "dive" ? " — that’s where the gulls dive" : "") + ". Put a spirit where the faded cards land." :
        hurt.dealt < mhp * 0.5 ? "They outlasted you. Build more attack — Kin, Rally, Spark — and aim for empty lanes." : "It was close. Cheaper spirits early can buy you the turn you needed.";
      return "<div class='recap'><div>💔 You took " + tot + ": " + parts.join(", ") + ".</div>" + (worst ? "<div>Hardest hitter: <b>" + esc(D.BY[worst].n) + "</b> (" + hurt.by[worst] + ")</div>" : "") +
        "<div>⚔ You hit their lantern for <b>" + hurt.dealt + "</b> of " + mhp + ".</div><div class='adv'>→ " + adv + "</div></div>";
    }
    function starCheck(evs, foeEvs) {
      if (!window.STARS) return;
      var ids = STARS.check(b, evs, foeEvs), board = STARS.boardFeats(b), on = {};
      board.forEach(function (id) { on[id] = 1; });
      ids.forEach(function (id) {
        if (on[id] ? boardOn[id] : turnShown[id]) return;
        if (!on[id]) turnShown[id] = 1;
        starFound(id, mid);
      });
      boardOn = on;
    }
    var el = h('<div class="screen battle">' +
      '<div class="hero foe"><span>' + (wild ? "🌊" : '<i class="wport">' + (window.WARDEN(isl.foe) || "🌑") + "</i>") + ' <b>' + esc(isl.foe) + '</b></span><div class="hpbar"><div></div></div><span class="warn"></span><span class="num"></span></div>' +
      '<div class="board" id="b1"></div><div class="midwrap">' + battleScene(wild && enc.el) + '<div class="mid" id="mid"></div>' + (hunt ? '<button class="hunt" id="hunt" aria-label="Star hunt"></button>' : "") + '</div><div class="lanes" id="lanes"></div><div class="board" id="b0"></div>' +
      '<div class="hero me"><span class="lys"></span><div class="hpbar"><div></div></div><span class="warn"></span><span class="num"></span></div>' +
      '<div class="info" id="info"></div><div class="hand"></div>' +
      '<div class="row"><button class="btn sec" id="quit" style="padding:12px 14px;font-size:15px">Flee</button><div class="grow dim" style="font-size:13px;text-align:center"><span id="deckn"></span><br>' + fastBtn() + " " + muteBtn() + '</div><button class="btn endbtn" id="end">End turn</button></div></div>');
    var b0 = el.querySelector("#b0"), b1 = el.querySelector("#b1"), hand = el.querySelector(".hand"), info = el.querySelector("#info"), mid = el.querySelector("#mid"), lanesEl = el.querySelector("#lanes");
    for (var i = 0; i < 4; i++) { b0.appendChild(h('<div class="slot" data-s="' + i + '"></div>')); b1.appendChild(h('<div class="slot" data-s="' + i + '"></div>')); }
    var view = null; // det viste brætstade (kan halte efter motoren under animation)
    function snap() { view = JSON.parse(JSON.stringify({ s: b.s.map(function (p) { return { hp: p.hp, mhp: p.mhp, board: p.board }; }) })); }
    snap();
    // Vogterens plan for næste tur (vises kun i din tur, mens intet animeres).
    function ghostAt(slot) {
      if (busy || b.over || b.who !== 0 || !b.plan || b.trait === "fog") return null;
      for (var k = 0; k < b.plan.length; k++) if (b.plan[k].slot === slot) return k === 0 && b.dark >= 3 ? "?" : b.plan[k].id;
      return null;
    }
    // Forhåndsvisning (0.8.4): hvor stærk bliver det valgte kort på denne plads? Viser Kin/Rally-bonus og fælder.
    function previewHTML(id, slot) {
      var c = D.BY[id], side = { board: view.s[0].board.slice() };
      side.board[slot] = { id: id, a: c.a, h: c.h, mh: c.h, shield: !!c.kw.taage, el: c.el };
      var a = E.attackOf(side, slot), up = a > c.a, foe = view.s[1].board[slot], amb = foe && E.kwOf(b, 1, foe.id, "ambush");
      var boost = 0; side.board.forEach(function (v, j) { if (v && j !== slot) boost += E.attackOf(side, j) - E.attackOf(view.s[0], j); });
      var nb = c.kw.shine ? [slot - 1, slot + 1].filter(function (j) { return view.s[0].board[j]; }).length : 0;
      var kd = kindleTargets(id, slot).length, du = duoAt(id, slot), F = duoFoundIds();
      var akill = amb && !c.kw.taage && amb >= c.h; if (akill) du = [];
      a += du.length; up = a > c.a;
      var dl = du.map(function (d) { return F[d.id] ? "<span class='duotxt'>✦ Duo +1/+1</span>" : "<span class='duotxt q'>✦ ?</span>"; }).join("");
      var line = dl + (akill ? "<span style='color:#ff8a8a'>ambush kills it</span>" : kd ? "<span style='color:var(--gold)'>✧ Kindle +1/+1" + (kd > 1 ? " ×" + kd : "") + "</span>" : nb ? "<span style='color:var(--gold)'>✧ +" + c.kw.shine + "/+" + c.kw.shine + " to " + nb + "</span>" : boost > 0 ? "<span style='color:var(--gold)'>+" + boost + " ⚔ to allies</span>" : "");
      return '<div class="pv"><b class="' + (up ? "up" : "") + '">⚔ ' + a + "</b>" + line + fateHTML(slot) + "</div>";
    }
    // 0.32.0 Skæbnemærker (nat 22 — forskning: viden/kamp-der-kan-laeses.md; dommer: "mit første kort døde uden at jeg kunne læse hvorfor").
    // Motoren spoler din tur + vogterens svar frem på en kopi: falder ånden, fælder den noget, hvor meget lygteliv redder den?
    var fbase = null;
    function fateHTML(slot) {
      var f = E.fate(b, sel, slot, fbase); if (!f) return "";
      var q = f.hidden ? "?" : "", bits = [];
      if (f.win) return "<span class='fate win'>✦ wins!</span>";
      f.rescues.forEach(function (j) { var u = b.s[0].board[j]; if (u) bits.push("<span class='fate resc'>✧ saves " + esc(D.BY[u.id].n) + "</span>"); });
      if (f.kills.length) bits.push("<span class='fate kill'>✕ kills" + (f.kills.length > 1 ? " " + f.kills.length : "") + "</span>");
      if (f.saves > 0) bits.push("<span class='fate save'>🛡 saves " + f.saves + "</span>");
      bits.push(f.falls ? "<span class='fate fall'>☠ falls" + q + "</span>" : "<span class='fate live'>✓ lives" + q + "</span>");
      return bits.join("");
    }
    var duoLinks = [], duoTetherKey = "";
    function drawBoards() {
      fbase = sel >= 0 && !busy ? E.simulate(b) : null; duoLinks = [];
      var doom = !busy && !b.over && b.who === 0 ? E.doomed(b) : { me: [], foe: [] };
      if (dsel >= 0 && (busy || !b.s[0].board[dsel] || !driftsFrom(dsel).length)) dsel = -1;
      [b0, b1].forEach(function (bd, si) {
        var side = view.s[si];
        bd.querySelectorAll(".slot").forEach(function (sl, i) {
          var u = side.board[i];
          var bonus = u ? E.attackOf(side, i) - u.a : 0;
          var g = !u && si === 1 ? ghostAt(i) : null;
          sl.innerHTML = u ? cardHTML(u.id, { unit: u, bonus: bonus }) + (si === 0 && doom.me.indexOf(i) >= 0 ? '<div class="doom" title="Falls if you end your turn now">☠ falls</div>' : "") : g === "?" ? '<div class="card ghost shroud"><div class="q">?</div><div class="badge">next</div></div>' : g ? cardHTML(g, { cls: "ghost", badge: "next" }) : "";
          if (u && u.lead && sl.firstChild) { sl.firstChild.classList.add("leadc"); sl.firstChild.insertAdjacentHTML("beforeend", '<div class="lcrown" aria-label="Leader">👑</div>'); }
          var tgt = si === 0 && sel >= 0 && !u && !busy && E.canPlay(b, sel, i);
          sl.classList.toggle("target", tgt);
          sl.classList.toggle("guide", tgt && guiding() && !!(b.s[1].board[i] || ghostAt(i)));
          if (tgt) sl.innerHTML = previewHTML(b.s[0].hand[sel], i);
          // 0.48.0 (dommer nat 29: "lad spilleren opdage duoer visuelt — glød/linje — i stedet for tekst"): pladsen ved siden af
          // en duo-partner gløder guld, og partneren på brættet glimter med, mens kortet er valgt.
          var dspot = tgt && duoAt(b.s[0].hand[sel], i).length > 0; sl.classList.toggle("duospot", dspot);
          if (dspot) duoAt(b.s[0].hand[sel], i).forEach(function (d) { var pid = D.partner(d, b.s[0].hand[sel]); [i - 1, i + 1].forEach(function (j) { var v = view.s[0].board[j]; if (v && v.id === pid) duoLinks.push([j, i]); }); });
          sl.classList.toggle("closed", E.closed(b, i));
          sl.classList.toggle("beacon", E.laneIs(b, i, "beacon"));
          // 0.50.2: pladserne kan også nås som knapper (skærmlæser/tastatur) — din side: "Your lane N", modstanderens: "Enemy lane N".
          sl.setAttribute("role", "button"); sl.tabIndex = 0;
          sl.setAttribute("aria-label", (si ? "Enemy lane " : "Your lane ") + (i + 1) + ": " + (u ? D.BY[u.id].n + ", attack " + (u.a + bonus) + ", health " + u.h : g && g !== "?" ? "empty — " + D.BY[g].n + " is coming" : "empty") + (tgt ? " — tap to play here" : ""));
          if (!sl.onkeydown) sl.onkeydown = function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sl.click(); } };
          if (si === 0) { sl.classList.toggle("dsel", dsel === i && !!u); sl.classList.toggle("drifto", dsel >= 0 && !busy && E.canDrift(b, dsel, i)); }
        });
      });
      duoLinks.forEach(function (l) { var pc = slotEl(0, l[0]).querySelector(".card"); if (pc) pc.classList.add("duoecho"); });
      var dk = sel >= 0 && duoLinks.length ? b.turn + ":" + sel + ":" + b.s[0].hand[sel] : "";
      if (dk && dk !== duoTetherKey) duoLinks.forEach(function (l, n) { tether(slotEl(0, l[0]), slotEl(0, l[1]), "#fff1a8", 120 + n * 120); });
      duoTetherKey = dk;
      // Forhåndsvisning pr. bane: hvad sker der, når du trykker "Slut tur"?
      var lanes = "";
      for (var L = 0; L < 4; L++) {
        var mine = view.s[0].board[L], theirs = view.s[1].board[L], txt = "", gh = theirs ? null : ghostAt(L);
        if (mine) {
          var am = E.attackOf(view.s[0], L);
          if (am <= 0) txt = "<span class='dim'>—</span>";
          else if (!theirs) txt = "<b style='color:var(--gold)'>↑" + (am + (E.laneIs(b, L, "beacon") ? 1 : 0)) + "</b><br><span class='dim'>lantern</span>";
          else if (theirs.shield) txt = "↑" + am + "<br><span style='color:var(--taage)'>veiled</span>";
          else txt = "↑" + am + "<br>" + (am >= theirs.h ? "<span style='color:#8dffb0'>kills</span>" : "<span class='dim'>" + theirs.h + " life</span>");
        } else if (theirs && (theirs.a > 0 || E.kwOf(b, 1, theirs.id, "ambush"))) { var amb = E.kwOf(b, 1, theirs.id, "ambush"); var fa = E.attackOf(view.s[1], L); txt = "<span style='color:#ff8a8a'>↓" + (fa + (b.trait === "dive" && fa > 0 ? 1 : 0) + (E.laneIs(b, L, "beacon") && fa > 0 ? 1 : 0)) + "</span><br><span class='" + (amb ? "trait" : "dim") + "'>" + (amb ? "ambush " + amb : "open") + "</span>"; }
        else if (gh === "?") txt = "<span style='color:#ff8a8a'>⚠ ?</span><br><span class='dim'>shrouded</span>";
        else if (gh && D.BY[gh].a > 0) txt = "<span style='color:#ff8a8a'>⚠ ↓" + (D.BY[gh].a + (b.trait === "dive" ? 1 : 0) + (E.laneIs(b, L, "beacon") ? 1 : 0)) + "</span><br><span class='dim'>next turn</span>";
        var bcn = E.laneIs(b, L, "beacon"); // fyrstrømmen (0.51.0) står altid i sin bane — også når der ellers intet er at sige
        lanes += "<div" + (bcn ? " class='beam'" : "") + ">" + (bcn ? "<i class='bcn'>🔆+1</i>" : "") + (txt || (bcn ? "<span class='dim'>beacon</span>" : "")) + "</div>";
      }
      lanesEl.innerHTML = lanes;
      [["foe", 1], ["me", 0]].forEach(function (x) {
        var p = view.s[x[1]], hero = el.querySelector(".hero." + x[0]);
        hero.querySelector(".hpbar div").style.width = Math.max(0, p.hp / p.mhp * 100) + "%";
        hero.querySelector(".num").textContent = "♥ " + Math.max(0, p.hp) + "/" + p.mhp;
      });
      var fc = forecast(), wMe = el.querySelector(".hero.me .warn"), wFoe = el.querySelector(".hero.foe .warn");
      wFoe.className = "warn" + (fc && fc.win ? " win" : ""); wFoe.textContent = fc && fc.win ? "⚔ End turn to win!" : "";
      wMe.className = "warn" + (fc && fc.lose ? " lethal" : "");
      wMe.textContent = !fc || fc.win || !fc.dmg ? "" : (fc.lose ? "☠ " : "⚠ ") + "−" + fc.dmg + (fc.hidden ? "+" : "") + " next turn";
    }
    // 0.15.1 (dommer: "10 til 0 liv uden varsel"): spil resten af turen og vogterens svar igennem på en kopi.
    function forecast() {
      if (busy || b.over || b.who !== 0) return null;
      var r = b.r; b.r = null; var c = JSON.parse(JSON.stringify(b)); b.r = r;
      var k = 1; c.r = function () { k = (k * 16807) % 2147483647; return (k % 100000) / 100000; }; c.log = [];
      var hidden = false;
      if (c.plan && b.trait === "fog") { c.plan = []; hidden = true; } // tågen skjuler planen — varslet må ikke afsløre den
      else if (c.plan && c.plan.length && b.dark >= 3) { c.plan = c.plan.slice(1); hidden = true; }
      try { E.endTurn(c); if (c.over === "win") return { win: 1 }; if (!c.over) E.aiTurn(c); } catch (e) { return null; }
      return { dmg: Math.max(0, b.s[0].hp - c.s[0].hp), lose: c.over === "lose", hidden: hidden };
    }
    function drawHand() {
      var p = b.s[0];
      // Lys (mana) som et stort tal + prikker — før 0.8.0 lignede lygtens livsbar lyset (dommer, nat 2).
      el.querySelector(".lys").innerHTML = '<span class="lysn">' + p.lys + "<small>/" + Math.min(b.turn, 8) + '</small></span><span class="lysw">light<span class="dots">' + Array.from({ length: Math.min(b.turn, 8) }, function (_, i) { return '<i class="' + (i < p.lys ? "on" : "") + '"></i>'; }).join("") + "</span></span>";
      if (holesTurn !== b.turn || b.who !== 0) { holes = []; holesTurn = b.turn; }
      // 0.61.2 (dommer nat 36: "kort-knapperne skifter reference efter valg af kort"): ændres kun VALGET, opdateres kortene på stedet.
      // Før blev hele hånden genskabt ved hvert tryk — tastaturfokus forsvandt efter Enter, og knapperne var nye elementer.
      var later0 = function (id) { return D.BY[id].c > Math.min(b.turn, 8); };
      var parts = p.hand.map(function (id) { var cc = D.BY[id].c, later = later0(id); return cardHTML(id, { cls: (cc > p.lys ? "cant" : "") + (later ? " later" : ""), badge: later ? "turn " + cc : null, syn: !busy && b.who === 0 && !later && linksIfPlayed(id), duo: !busy && b.who === 0 && !later ? duoChance(id) : null }); });
      var sig = holes.join(",") + "|" + parts.join("");
      var selMark = function (c, hi) { var cc = D.BY[p.hand[hi]].c; c.classList.toggle("sel", hi === sel); c.classList.toggle("guide", guiding() && sel < 0 && cc <= p.lys); c.setAttribute("aria-pressed", hi === sel ? "true" : "false"); };
      if (sig === handSig && hand.children.length) {
        var kk = 0; [].forEach.call(hand.children, function (c) { if (!c.classList.contains("hole")) selMark(c, kk++); });
      } else {
      handSig = sig; hand.innerHTML = "";
      var addHoles = function (upto) { while (holes.indexOf(hand.children.length) >= 0 && (upto == null || hand.children.length <= upto)) hand.appendChild(h('<div class="card hole" aria-hidden="true"></div>')); };
      p.hand.forEach(function (id, hi) {
        addHoles();
        var cc = D.BY[id].c, later = cc > Math.min(b.turn, 8); // 0.22.1 (dommer): vis tydeligt, hvornår et dyrt kort kan betales
        var c = h(parts[hi]);
        c.onclick = function () {
          if (busy && !playing) return;
          sel = sel === hi ? -1 : hi; SFX.tap(); queued = null; endArmed = false; dsel = -1;
          if (sel >= 0) { Object.keys(D.BY[id].kw).forEach(function (k) { S.seen["kw_" + k] = 1; }); if (D.BY[id].el2) S.seen.kw_twin = 1; save(); } // læst ved tryk → ingen "New word"-boks bagefter
          info.innerHTML = sel >= 0 ? (tight() ? cardInfo(id, true).replace("<br>", " — ") : cardInfo(id, true)) + (D.BY[id].c > p.lys ? "<br><span style='color:#ff8a8a'>Not enough light yet.</span>" : (tight() ? "" : "<br><span style='color:var(--gold)'>Tap an empty space.</span>")) : "<span class='dim'>" + esc(D.BY[id].n) + " goes back to your hand.</span>"; // 0.52.0: ikke stille
          drawHand(); drawBoards();
        };
        // 0.50.2 (dommer nat 30: "hånd-kortene kan ikke nås som knapper"): knap-rolle, navn og Enter/mellemrum, som pakkens kort.
        var C0 = D.BY[id]; c.setAttribute("role", "button"); c.tabIndex = 0; c.setAttribute("aria-pressed", hi === sel ? "true" : "false");
        c.setAttribute("aria-label", C0.n + " — costs " + cc + " light, attack " + C0.a + ", health " + C0.h + (cc > p.lys ? " (not enough light yet)" : ""));
        c.onkeydown = function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); c.click(); } };
        selMark(c, hi);
        hand.appendChild(c);
      });
      if (p.hand.length) addHoles(); else holes = [];
      }
      fanHand();
      // 0.20.0: tur 1, før du lægger noget: "↻ New hand" (én gang pr. kamp) i stedet for tur-teksten.
      var dn = el.querySelector("#deckn");
      if (E.canRedraw(b) && !busy) {
        dn.innerHTML = '<button class="chip redraw" aria-label="Draw a new hand">↻ New hand</button>';
        dn.firstChild.onclick = function () {
          if (busy || !E.redraw(b)) return;
          holes = [];
          SFX.flip("c"); T("redraw", { island: S.island, hand: b.s[0].hand });
          info.innerHTML = "<b>New hand.</b> <span class='dim'>Once per fight, before you play a spirit.</span>";
          full();
        };
      } else dn.textContent = "Turn " + b.turn + " · " + p.deck.length + " in deck";
      el.querySelector("#end").disabled = busy && !playing; el.querySelector("#end").classList.toggle("armed", endArmed);
      // 0.44.1 (dommer nat 28: "End turn er grå, uden synlig grund"): knappen siger, hvad der sker, mens den er låst.
      el.querySelector("#end").textContent = busy && !playing && !b.over ? (endPhase || "Wait…") : endArmed ? "End anyway" : "End turn";
      var canAny = p.hand.some(function (id, hi) { for (var k = 0; k < 4; k++) if (E.canPlay(b, hi, k)) return true; return false; });
      el.querySelector("#end").classList.toggle("ready", !busy && !b.over && b.who === 0 && !canAny);
    }
    // 0.13.0: kortene i hånden krymper, så de altid står side om side uden overlap (dommer nat 5: viften fik
    // tryk til at ramme nabokortet). Meget store hænder (>7) lægger sig i to rækker.
    function fanHand() {
      if (!document.body.contains(hand)) return window.removeEventListener("resize", fanHand);
      hand.style.removeProperty("--w");
      var n = hand.children.length, W = hand.clientWidth - 4; if (!n || !W) return;
      var base = parseFloat(getComputedStyle(hand).getPropertyValue("--w")) || 78, gap = n >= 6 ? 4 : 5; // 0.52.0: seks kort i én række på 390 px (to rækker tog pladsen fra infofeltet)
      var fit = function (k) { return Math.floor((W - (k - 1) * gap) / k); };
      var per = fit(n) >= Math.max(56, base * 0.7) ? n : Math.ceil(n / 2); // hellere to rækker læsbare kort end én række frimærker
      var w = Math.min(per < n ? Math.round(base * 0.9) : base, fit(per));
      hand.classList.toggle("rows", per < n);
      hand.classList.toggle("tiny", w < 66);
      if (w < base) hand.style.setProperty("--w", w + "px");
      roomInfo();
    }
    // 0.52.0 (dommer nat 32: "banerne flytter sig opad, når et kort er valgt — et andet tryk kan ramme forkert"):
    // infofeltet får sin højde (op til 6 linjer) fra start, taget fra den tomme midte, så et valgt korts tekst ikke skubber brættet.
    // 0.56.0: fjendens opsummering + turens besked i ÉN blok (før blev <br>/<b> til hver sin grid-række med tomme rækker imellem),
    // og passer det ikke i midten (lille telefon, lang opsummering), bliver skriften mindre og til sidst ryger opsummeringen.
    // Dommeren nat 34: "Which lane will you guard? (Or hit its lantern" blev klippet af.
    function fitMid(recap, msg) {
      mid.classList.remove("mid-sm");
      var tries = [[recap, false], [recap, true], ["", true]];
      for (var i = 0; i < tries.length; i++) {
        if (i && !tries[i][0] && !recap) continue;
        mid.classList.toggle("mid-sm", tries[i][1]);
        mid.innerHTML = "<div>" + (tries[i][0] ? tries[i][0] + "<br>" : "") + msg + "</div>";
        var cs = getComputedStyle(mid), room = mid.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
        if (mid.firstChild.offsetHeight <= room - 2) break;
      }
      return mid.innerHTML;
    }
    function tight() { var mw = el.querySelector(".midwrap"); return !!mw && mw.offsetHeight + info.offsetHeight < 56 + 110; } // lav skærm/to rækker: spar "Tap an empty space" (felterne gløder i forvejen)
    function roomInfo() {
      var mw = el.querySelector(".midwrap"); if (!mw || !el.isConnected) return;
      var lh = parseFloat(getComputedStyle(info).lineHeight) || 17, want = Math.round(lh * 6 + 12);
      var total = mw.offsetHeight + info.offsetHeight, res = Math.min(want, total - 56);
      info.style.minHeight = res > 38 ? res + "px" : "";
    }
    window.addEventListener("resize", fanHand);
    function full() { snap(); drawBoards(); drawHand(); teachKw(); drawHunt(); }
    function huntText() { var st = STARS.BY[hunt]; return "<span class='trait'>✦ Star hunt · </span><b>" + esc(st.n) + "</b><br>" + esc(st.hint) + "<br><span style='color:var(--gold)'>Pull it off in this fight: a free pack!</span>"; }
    function drawHunt() {
      var hb = el.querySelector("#hunt"); if (!hb) return;
      var st = STARS.BY[hunt], got = S.stars && S.stars[hunt] && !huntWas, p = got ? null : STARS.progress(b, hunt);
      hb.classList.toggle("done", !!got);
      hb.innerHTML = got ? "✦ <b>" + esc(st.n) + "</b> found! +1 pack" : "✦ " + esc(st.n) + (p ? " <b>" + p.n + "/" + p.need + "</b>" : " <b>?</b>");
    }
    // Første gang et nøgleord er på hånden: forklar det i info-feltet (dommer, nat 2: "Kin, Veil, Devour forklares ikke").
    var KWN = { gnist: "Spark", taage: "Veil", flok: "Kin", rod: "Mend", sluger: "Devour", rally: "Rally", ambush: "Ambush", bloom: "Bloom", shine: "Shine", echo: "Echo", glow: "Afterglow", kindle: "Kindle" };
    function teachKw() {
      if (info.dataset.lock) { delete info.dataset.lock; return; } // synergi-lektionen står lige nu — nye ord venter til næste gang
      if (sel >= 0 || b.over || b.who !== 0) return;
      // 0.41.0: testkampens dilemma-tur er stille — ingen "New ·"-boks (drift-lektionen pegede på løsningen). Den kommer næste tur.
      if (b.test && b.pincer) return;
      // 0.61.0 Swarm: første gang en sværm har lagt flere ånder, end du kan dække — én linje om valget (efter fører-lektionen).
      if (wild && enc.swarm && !S.seen.swarm && S.seen.lead && b.turn >= 2) { S.seen.swarm = 1; save(); info.innerHTML = "<span class='trait'>New · </span><b style='color:#9fe3c9'>≋ Swarm</b> — more spirits than you can block. Stop the ones that hurt most, let the small ones through — or strike down the 👑 leader."; info.classList.remove("teach"); void info.offsetWidth; info.classList.add("teach"); return; }
      if (b.lead && !S.seen.lead && b.s[1].board.some(function (u) { return u && u.lead; })) { S.seen.lead = 1; save(); info.innerHTML = "<span class='trait'>New · </span>" + LEADT; info.classList.remove("teach"); void info.offsetWidth; info.classList.add("teach"); return; }
      // 0.44.0: første gang en ånd på hånden glimter guld (✦ — en uopdaget duo-partner står på brættet): én linje, ingen regel.
      // Hvem og hvor finder spilleren selv; pladsen viser "✦ ?", når kortet vælges. Ikke på lektionens dilemma-tur (ét begreb ad gangen).
      if (!S.seen.duoglint && !b.pincer && !busy) {
        var gi = -1; b.s[0].hand.forEach(function (id, k) { if (gi < 0 && D.BY[id].c <= b.s[0].lys && duoChance(id) === "q") gi = k; });
        if (gi >= 0) {
          S.seen.duoglint = 1; save();
          info.innerHTML = "<b style='color:#fff1a8'>✦ " + esc(D.BY[b.s[0].hand[gi]].n) + " is shimmering…</b><br><span class='dim'>Something on your board knows it. Tap it and look for a glowing <b style='color:#fff1a8'>✦ ?</b></span>";
          info.classList.remove("teach"); void info.offsetWidth; info.classList.add("teach");
          return;
        }
      }
      // 0.43.1 (nat 28; dommer: "tekstmassen i hjælpeboksen"): i lektionskampen ingen "New word"-boks ved turens start — ordet
      // forklares, når kortet trykkes (og tæller så som lært). Tur 1 havde 92 nye ord på skærmen.
      if (lesson) return;
      // Stjernejagten præsenteres i tur 1, før nye ord (ellers kom den, efter målet var nået).
      if (hunt && !S.seen.hunt && !busy && !(S.stars && S.stars[hunt])) { S.seen.hunt = 1; save(); info.innerHTML = huntText().replace("✦ Star hunt · ", "New · ✦ Star hunt · "); info.classList.remove("teach"); void info.offsetWidth; info.classList.add("teach"); return; }
      if (b.drift && !S.seen.drift && !busy) {
        for (var f = 0; f < 4; f++) { var useful = driftsFrom(f).filter(function (t) { return !b.s[0].board[t] && (b.s[1].board[t] || ghostAt(t)); }); if (useful.length) break; }
        if (f < 4) {
          S.seen.drift = 1; save(); dsel = f; drawBoards();
          info.innerHTML = "<span class='trait'>New · </span><b>⇆ Drift</b><br>Your spirits can glide one space for <b>1 light</b> — once per turn each. Move " + esc(D.BY[b.s[0].board[f].id].n) + " in front of what’s coming: tap the glowing space.";
          info.classList.remove("teach"); void info.offsetWidth; info.classList.add("teach");
          return;
        }
      }
      for (var i = 0; i < b.s[0].hand.length; i++) {
        var c = D.BY[b.s[0].hand[i]];
        if (c.el2 && !S.seen.kw_twin) {
          S.seen.kw_twin = 1; save();
          info.innerHTML = "<span class='trait'>New · </span><b>Twin light</b> <span class='dim'>(on " + esc(c.n) + ")</span><br>" + (c.el2 === "*" ? "It counts as every light — for Kin." : D.TWIN);
          info.classList.remove("teach"); void info.offsetWidth; info.classList.add("teach");
          return;
        }
        for (var k in c.kw) if (!S.seen["kw_" + k]) {
          S.seen["kw_" + k] = 1; save();
          info.innerHTML = "<span class='trait'>New word · </span><b>" + KWN[k] + "</b> <span class='dim'>(on " + esc(c.n) + ")</span><br>" + D.KW[k].replace(/\bN\b/g, c.kw[k]);
          info.classList.remove("teach"); void info.offsetWidth; info.classList.add("teach");
          return;
        }
      }
    }
    if (hunt) el.querySelector("#hunt").onclick = function (e) { e.stopPropagation(); SFX.tap(); info.innerHTML = huntText(); info.classList.remove("teach"); void info.offsetWidth; info.classList.add("teach"); };
    function playAt(i) {
      var hp0 = handPos(sel), hn = b.s[0].hand.length;
      var start = b.log.length; E.play(b, sel, i);
      if (b.s[0].hand.length === hn - 1) { holes.push(hp0); holesTurn = b.turn; } else holes = []; // trak kortet noget nyt med sig, så pak hånden
      sel = -1; info.innerHTML = ""; endArmed = false; playing = true;
      animate(b.log.slice(start)).then(function () {
        playing = false; starCheck(b.log.slice(myStart)); after();
        var q = queued; queued = null;
        if (q && !b.over && !busy) { if (q.end) el.querySelector("#end").onclick(); else if (sel >= 0) slotTap(q.si, q.slot); }
      });
    }
    // 0.23.0: et tryk på fjendens række (fx det falmede kort, man vil blokere) lægger kortet i DIN bane lige overfor.
    function slotTap(si, i) {
      if (sel < 0) return false;
      if (E.canPlay(b, sel, i)) { playAt(i); return true; }
      if (si === 1) return false;
      if (b.s[0].board[i]) info.innerHTML = cardInfo(b.s[0].board[i].id) + whyAtk(0, i);
      else toast(E.closed(b, i) ? "This lane is closed (Gale)" : D.BY[b.s[0].hand[sel]].c > b.s[0].lys ? "Not enough light — you have " + b.s[0].lys : "You can’t play there");
      return true;
    }
    b0.onclick = function (ev) {
      var sl = ev.target.closest(".slot"); if (!sl) return;
      var i = +sl.dataset.s;
      if (busy) { if (playing && sel >= 0) { queued = { si: 0, slot: i }; SFX.tap(); } return; }
      if (sel < 0 && dsel >= 0 && E.canDrift(b, dsel, i)) return doDrift(dsel, i);
      if (sel < 0 && b.s[0].board[i] && !b.over && b.who === 0) {
        var dt = driftsFrom(i);
        dsel = dsel === i || !dt.length ? -1 : i; SFX.tap();
        info.innerHTML = cardInfo(b.s[0].board[i].id) + whyAtk(0, i) + (dsel >= 0 ? "<br><span style='color:var(--gold)'>⇆ Tap a glowing space beside it to drift there (1 light).</span>" : b.drift && b.s[0].board[i].dr ? "<br><span class='dim'>It has drifted this turn.</span>" : "");
        drawBoards(); return;
      }
      if (dsel >= 0) { dsel = -1; drawBoards(); }
      if (sel >= 0) {
        if (E.canPlay(b, sel, i)) {
          playAt(i);
        } else if (b.s[0].board[i]) { info.innerHTML = cardInfo(b.s[0].board[i].id) + whyAtk(0, i); }
        else toast(E.closed(b, i) ? "This lane is closed (Gale)" : D.BY[b.s[0].hand[sel]].c > b.s[0].lys ? "Not enough light — you have " + b.s[0].lys : "You can’t play there");
      } else if (b.s[0].board[i]) info.innerHTML = cardInfo(b.s[0].board[i].id) + whyAtk(0, i);
      else if (!b.over) { // 0.46.0 (dommer nat 29: "tryk på et tomt felt uden valgt kort gør ingenting") — sig det, og lad hånden vinke
        SFX.tap(); info.innerHTML = b.who === 0 ? "<b style='color:var(--gold)'>First pick a spirit from your hand</b> ↓ — then tap this space." : "<span class='dim'>Wait — it’s the warden’s turn.</span>";
        info.classList.remove("teach"); void info.offsetWidth; info.classList.add("teach");
        if (b.who === 0) hand.querySelectorAll(".card:not(.cant):not(.hole)").forEach(function (c) { c.classList.remove("nudge"); void c.offsetWidth; c.classList.add("nudge"); });
      }
    };
    el.querySelector(".hero.foe").onclick = function () {
      info.innerHTML = "<b>" + esc(isl.foe) + "</b> · " + isl.hp + " life" + (wild ? "<br>" + wildRules(b, enc) : "") + (b.trait ? "<br><span class='trait'>⚑ " + D.TRAITS[b.trait].n + ":</span> " + esc(D.TRAITS[b.trait].t) : "") + (b.dark ? "<br><span class='darkpill'>Darkness " + ROMAN[b.dark] + "</span> " + darkRules(b.dark) : "");
    };
    b1.onclick = function (ev) {
      var sl = ev.target.closest(".slot"); if (!sl) return;
      if (busy) { if (playing && sel >= 0) { queued = { si: 1, slot: +sl.dataset.s }; SFX.tap(); } return; }
      if (!b.over && b.who === 0 && sel >= 0 && slotTap(1, +sl.dataset.s)) return;
      var u = b.s[1].board[+sl.dataset.s], g = ghostAt(+sl.dataset.s);
      if (u) info.innerHTML = u.lead ? "<b>" + esc(D.BY[u.id].n) + "</b> · " + u.h + " life<br>" + LEADT : cardInfo(u.id) + whyAtk(1, +sl.dataset.s);
      else if (g === "?") info.innerHTML = "<b>Shrouded</b> <span class='dim'>(Darkness " + ROMAN[3] + ")</span><br>Something arrives here next turn — the Dark hides what.";
      else if (g) info.innerHTML = cardInfo(g) + "<br><span style='color:#ff8a8a'>Arrives here next turn.</span>";
    };
    // Kan du stadig lægge en ånd i en åben bane? → tekst til advarslen, ellers null. Nævner en truet bane, hvis der er en.
    function idleBest() {
      var p0 = b.s[0], best = null;
      p0.hand.forEach(function (id, hi) { for (var k = 0; k < 4; k++) if (E.canPlay(b, hi, k)) { var thr = !!(b.s[1].board[k] || ghostAt(k)); if (!best || (thr && !best.thr)) best = { id: id, hi: hi, k: k, thr: thr }; } });
      return best;
    }
    function idleHint() {
      var p0 = b.s[0], best = idleBest();
      if (!best) return null;
      // 0.40.0 (nat 27, nedtrapning — Renkl/George Fan): kun lektionen siger HVILKET kort og HVOR. Bagefter kun påmindelsen; valget er dit.
      if (!b.lesson) return "<b style='color:var(--gold)'>You still have " + p0.lys + " light</b> — unused light is lost. <span class='dim'>Tap <b>End anyway</b> to end your turn.</span>";
      return (b.lesson ? "<b style='color:var(--gold)'>Psst — you still have " + p0.lys + " light.</b> " : "<b style='color:var(--gold)'>You still have " + p0.lys + " light.</b> ") + esc(D.BY[best.id].n) + (best.thr ? " can block " + (function (f) { return f && f !== "?" ? "the " + esc(D.BY[f].n) : "that lane"; })(b.s[1].board[best.k] ? b.s[1].board[best.k].id : ghostAt(best.k)) + " — tap it, then the space in front of it." : " can still join the fight.") + "<br><button class='chip helpplay' aria-label='Play the suggested spirit'>▶ Play it for me</button> <span class='dim'>or tap <b>End anyway</b>.</span>";
    }
    // 0.24.1 (dommer: "lad tutorialen guide den første placering"): allerførste kamp, før du har lagt et kort.
    function guiding() { return !wild && !S.wins && !S.losses && !busy && b.who === 0 && !b.over && b.s[0].board.every(function (u) { return !u; }) && b.turn <= 2; }
    function slotEl(si, slot) { return (si ? b1 : b0).querySelectorAll(".slot")[slot]; }
    // 0.18.0: løbende sum af din tur ("⚔ 7"), og en afslutning der vokser med summen.
    var tally = null;
    function tallyAdd(e) {
      if (!tally || e.si !== 1) return;
      tally.n += e.n; SFX.note(tally.k++);
      mid.innerHTML = "Your spirits attack… <b class='tally'>⚔ " + tally.n + "</b>";
      var tb = mid.querySelector(".tally"); if (tb) { tb.classList.remove("bump"); void tb.offsetWidth; tb.classList.add("bump"); }
    }
    // 0.30.0 (nat 21, dommer: "vis tydeligere, hvad der skete i en tur"): efter fjendens tur én linje om, hvad den gjorde ved DIG —
    // og hvad dine ånder tog i stedet for lygten, så det kan ses, at en ånd foran en fjende er et skjold.
    var foeRecap = "";
    function recapFoe(evs) {
      var face = 0, blocked = 0, lost = [], by = {};
      evs.forEach(function (e) {
        if (e.t === "face" && e.si === 0) face += e.n;
        if (e.t === "hit" && e.si === 0) blocked += e.n;
        if (e.t === "play" && e.si === 1) by[e.slot] = e.id;
        // 0.32.0 (dommer: "vis hvad der faldt og hvorfor"): hvem fældede den? Ånden overfor (den, der lige blev lagt, eller den, der stod der).
        if (e.t === "die" && e.si === 0 && D.BY[e.id]) { var k = by[e.slot] || (b.s[1].board[e.slot] && b.s[1].board[e.slot].id); lost.push(k && D.BY[k] ? esc(D.BY[k].n) + " felled your " + esc(D.BY[e.id].n) : "your " + esc(D.BY[e.id].n) + " fell"); }
      });
      var out = [];
      if (face) out.push("<b style='color:#ff8a8a'>−" + face + " to your lantern</b>");
      if (blocked) out.push("<b style='color:#8dffb0'>🛡 your spirits took " + blocked + "</b>");
      if (lost.length) out.push(lost.slice(0, 2).join(", ") + (lost.length > 2 ? " +" + (lost.length - 2) + " more fell" : ""));
      return out.length ? "<span class='frecap'>" + (wild ? "Their turn: " : esc(isl.foe) + ": ") + out.join(" · ") + "</span>" : "";
    }
    function tallyEnd() {
      var t = tally; tally = null;
      if (!t || !t.n || b.over) return Promise.resolve();
      var foeMax = b.s[1].mhp || 20, big = t.n >= foeMax * 0.3;
      if (t.n < 4 && !t.links) return Promise.resolve();
      var sz = Math.min(1.7, 0.85 + t.n / 14);
      var cb = h('<div class="combo strike">Strike! ' + t.n + (t.links ? "<small>" + t.links + (t.links === 1 ? " link" : " links") + " powered it</small>" : "") + "</div>");
      cb.style.fontSize = Math.round(38 * sz) + "px"; el.appendChild(cb); setTimeout(function () { cb.remove(); }, 1300);
      SFX.strike(big);
      if (big) { app.classList.remove("quake"); void app.offsetWidth; app.classList.add("quake"); if (navigator.vibrate) try { navigator.vibrate([20, 30, 40]); } catch (x) {} }
      return wait(big ? 700 : 500);
    }
    // 0.45.0 (nat 29; dommer: "fjendens personlighed bærer ikke verdenen hjem"): vogteren reagerer — én kort replik, når dens ånd
    // falder (0), når den rammer din lygte (1), og én gang, når dens egen lygte er næsten slukket (2). Højst én pr. tur, aldrig ved sejr/tab.
    // Hver replik højst én gang pr. kamp (skærmbillede nat 29: samme to linjer hver tur blev til støj).
    var barkAt = -1, barked = {};
    function bark(k) {
      if (wild || !isl.bark || b.over || el.querySelector(".speech") || barked[k] || barkAt === b.turn * 2 + b.who) return;
      barked[k] = 1; barkAt = b.turn * 2 + b.who;
      var he = el.querySelector(".hero.foe"); if (!he) return;
      var old = he.querySelector(".bark"); if (old) old.remove();
      var f = h('<div class="bark">“' + esc(isl.bark[k]) + '”</div>'); he.appendChild(f); setTimeout(function () { f.remove(); }, 2200);
    }
    function floatTxt(target, txt, cls) { var f = h('<div class="float ' + (cls || "") + '">' + txt + "</div>"); target.appendChild(f); setTimeout(function () { f.remove(); }, 800); }
    // Synlig synergi: når en ånd lander, vis hvem der fik mere angreb (Kin/Rally), og hvorfor.
    // 0.17.0 (dommer: "synergierne bliver ikke tydelige"): hver bonus får en lysende tråd fra kilden til modtageren,
    // med nøgleordets navn. Flere tråde på én gang = "Combo!".
    function bonusParts(side, slot) {
      var u = side.board[slot], c = D.BY[u.id], out = [];
      if (c.kw.flok) side.board.forEach(function (v, i) { if (v && i !== slot && D.shareLight(c, D.BY[v.id])) out.push({ k: "Kin", from: i }); });
      [slot - 1, slot + 1].forEach(function (j) { var v = side.board[j]; if (v && D.BY[v.id].kw.rally) out.push({ k: "Rally", from: j }); });
      return out;
    }
    function tether(a, b2, col, delay) {
      if (!a || !b2) return;
      setTimeout(function () {
        var A = a.getBoundingClientRect(), B = b2.getBoundingClientRect(); if (!A.width || !B.width) return;
        var x1 = A.left + A.width / 2, y1 = A.top + A.height * 0.35, x2 = B.left + B.width / 2, y2 = B.top + B.height * 0.35;
        var lift = Math.min(70, 26 + Math.abs(x2 - x1) * 0.25), mx = (x1 + x2) / 2, my = Math.min(y1, y2) - lift;
        var NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg"); svg.setAttribute("class", "tether");
        svg.innerHTML = '<path d="M' + x1 + " " + y1 + " Q" + mx + " " + my + " " + x2 + " " + y2 + '" stroke="' + col + '" style="color:' + col + '"/><circle r="5" fill="#fff"><animateMotion dur=".55s" fill="freeze" path="M' + x1 + " " + y1 + " Q" + mx + " " + my + " " + x2 + " " + y2 + '"/></circle>';
        document.body.appendChild(svg); setTimeout(function () { svg.remove(); }, 1100);
      }, delay || 0);
    }
    function kinPing(si, slot) {
      var side = view.s[si], u = side.board[slot]; if (!u) return 0;
      var links = 0;
      side.board.forEach(function (v, j) {
        if (!v) return;
        var parts = bonusParts(side, j).filter(function (p) { return j === slot || p.from === slot; });
        if (!parts.length) return;
        var by = {}; parts.forEach(function (p) { by[p.k] = (by[p.k] || 0) + 1; tether(slotEl(si, p.from), slotEl(si, j), ELCOL[D.BY[side.board[p.from].id].el][0], links++ * 90); });
        floatTxt(slotEl(si, j), Object.keys(by).map(function (k) { return k + " +" + by[k]; }).join(" · "), "g syn");
      });
      if (links && si === 0 && !S.seen.links) { S.seen.links = 1; save(); info.innerHTML = "<b style='color:#8dffb0'>✧ Your spirits power each other!</b><br><span class='trait'>Kin:</span> +1 ⚔ for each ally of the same light. <span class='trait'>Rally:</span> +1 ⚔ to its neighbours. <b style='color:#8dffb0'>✧</b> in your hand = it would link."; info.dataset.lock = 1; info.classList.remove("teach"); void info.offsetWidth; info.classList.add("teach"); }
      if (links) { if (si === 0 && links >= 3) { var cb = h('<div class="combo">Combo! <small>' + links + " links</small></div>"); el.appendChild(cb); setTimeout(function () { cb.remove(); }, 1300); SFX.chime(); } else SFX.link(links); }
      return links;
    }
    // 0.35.0: duo-partnere lige ved siden af pladsen (samme regel som motoren: kun din række, kun naboer).
    function duoAt(id, slot) {
      return D.duosOf(id).filter(function (d) { var pid = D.partner(d, id); return [slot - 1, slot + 1].some(function (j) { var v = view.s[0].board[j]; return v && v.id === pid; }); });
    }
    // 0.44.0 (nat 29; telemetri: 1 duo fundet på 14 dage, selvom 91 % af første kampe har en mulighed — den gemte sig under
    // det grønne ✧ sammen med Kin/Kindle): kan kortet lande lige ved siden af en duo-partner NU? "q" = uopdaget, "f" = kendt.
    function duoChance(id) {
      var F = duoFoundIds(), best = null;
      for (var k = 0; k < 4; k++) {
        if (view.s[0].board[k] || E.closed(b, k)) continue;
        duoAt(id, k).forEach(function (d) { if (!F[d.id]) best = "q"; else if (!best) best = "f"; });
      }
      return best;
    }
    // 0.21.0: hvilke af dine Kindle-ånder vokser, hvis kortet lægges (samme regel som motoren).
    function kindleTargets(id, slot) {
      var c = D.BY[id], out = [];
      view.s[0].board.forEach(function (v, j) { if (v && j !== slot && D.BY[v.id].kw.kindle && (v.kd || 0) < 3 && D.shareLight(D.BY[v.id], c)) out.push(j); });
      return out;
    }
    // 0.17.2: kan kortet på hånden danne en forbindelse (Kin/Rally) med dine ånder, hvis det lægges et sted?
    function linksIfPlayed(id) {
      var c = D.BY[id];
      if (kindleTargets(id, -1).length) return true;
      for (var k = 0; k < 4; k++) {
        if (view.s[0].board[k] || E.closed(b, k)) continue;
        if (duoAt(id, k).length) return true;
        var side = { board: view.s[0].board.slice() }; side.board[k] = { id: id, a: c.a, h: c.h, mh: c.h, el: c.el };
        for (var j = 0; j < 4; j++) if (side.board[j] && bonusParts(side, j).some(function (q) { return j === k || q.from === k; })) return true;
      }
      return false;
    }
    // Tryk på din egen ånd: hvorfor har den det angreb, den har?
    function whyAtk(si, slot) {
      return whyAtk0(si, slot) + (si === 0 ? doomWhy(slot) : "");
    }
    // 0.32.0: tryk på en ånd med "☠ falls" — hvem fælder den, hvis du slutter turen nu?
    function doomWhy(slot) {
      if (busy || b.over || b.who !== 0) return "";
      if (E.doomed(b).me.indexOf(slot) < 0) return "";
      var f = b.s[1].board[slot], pl = (b.plan || []).filter(function (m) { return m.slot === slot; })[0], hid = b.trait === "fog" || b.dark >= 3;
      var k = f ? f.id : pl && !hid ? pl.id : null;
      return "<br><span style='color:#ff8a8a'>☠ Falls if you end your turn now" + (k && D.BY[k] ? " — " + esc(D.BY[k].n) + " strikes it." : ".") + "</span> <span class='dim'>" + (b.drift ? "Drift it away — or let it fall and shield your lantern." : "Falling in front of a foe still shields your lantern.") + "</span>";
    }
    function whyAtk0(si, slot) {
      var side = b.s[si], u = side.board[slot]; if (!u) return "";
      var parts = bonusParts(side, slot); if (!parts.length) return "";
      var by = {}; parts.forEach(function (p) { by[p.k] = (by[p.k] || 0) + 1; });
      return "<br><span style='color:#8dffb0'>⚔ " + E.attackOf(side, slot) + " = " + u.a + " own" + Object.keys(by).map(function (k) { return " + " + by[k] + " " + k; }).join("") + "</span>";
    }
    // Afspil motorens hændelser én for én på det viste brætstade.
    function animate(evs) {
      busy = true; drawHand();
      var p = Promise.resolve();
      evs.forEach(function (e) {
        p = p.then(function () {
          var V = view.s; track(e, V);
          if (e.t === "play") { V[e.si].board[e.slot] = JSON.parse(JSON.stringify(b.s[e.si].board[e.slot] || { id: e.id, a: D.BY[e.id].a, h: D.BY[e.id].h, mh: D.BY[e.id].h, shield: !!D.BY[e.id].kw.taage, el: D.BY[e.id].el })); var u0 = V[e.si].board[e.slot]; u0.h = D.BY[e.id].h; u0.a = D.BY[e.id].a; u0.mh = u0.h; u0.shield = !!D.BY[e.id].kw.taage; drawBoards(); var c = slotEl(e.si, e.slot).querySelector(".card"); if (c) c.classList.add("drop"); SFX.play(); if (e.si === 1) mid.textContent = wild ? "A wild " + D.BY[e.id].n + " joins the fight" : isl.foe + " calls " + D.BY[e.id].n; var lk = kinPing(e.si, e.slot); return wait(380 + Math.min(lk, 4) * 110); }
          if (e.t === "ambush") { var ca = slotEl(e.si, e.slot).querySelector(".card"); if (ca) { ca.classList.remove("lunge0", "lunge1"); void ca.offsetWidth; ca.classList.add("lunge" + e.si); } floatTxt(slotEl(e.si, e.slot), "Ambush!", "b"); SFX.atk(); return wait(320); }
          if (e.t === "atk") {
            // 0.18.0: synergien vises, når den BETALER SIG — "2 +2 Kin" på angriberen, tråde fra kilderne, så slaget.
            var pre = Promise.resolve(), parts0 = e.si === 0 && V[0].board[e.slot] ? bonusParts(V[0], e.slot) : [];
            if (parts0.length) {
              var byk = {}; parts0.forEach(function (p, i) { byk[p.k] = (byk[p.k] || 0) + 1; var src = V[0].board[p.from]; if (src) tether(slotEl(0, p.from), slotEl(0, e.slot), ELCOL[D.BY[src.id].el][0], i * 70); });
              var u7 = V[0].board[e.slot], col = ELCOL[D.BY[u7.id].el][0];
              floatTxt(slotEl(0, e.slot), "<span style='color:#fff'>" + u7.a + "</span>" + Object.keys(byk).map(function (k) { return " <span style='color:" + col + "'>+" + byk[k] + " " + k + "</span>"; }).join("") + " = " + (u7.a + parts0.length) + " ⚔", "g syn sum" + (e.slot === 0 ? " edgeL" : e.slot === 3 ? " edgeR" : ""));
              if (tally) tally.links += parts0.length;
              pre = wait(240 + Math.min(parts0.length, 4) * 60);
            }
            return pre.then(function () { var c2 = slotEl(e.si, e.slot).querySelector(".card"); if (c2) { c2.classList.remove("lunge0", "lunge1"); void c2.offsetWidth; c2.classList.add("lunge" + e.si); } SFX.atk(); return wait(200); });
          }
          if (e.t === "hit") { var u = V[e.si].board[e.slot]; if (u) u.h -= e.n; drawBoards(); var se = slotEl(e.si, e.slot), c3 = se.querySelector(".card"); if (c3) c3.classList.add("hitfx"); floatTxt(se, "−" + e.n, e.n >= 4 ? "big" : ""); SFX.hit(e.n >= 4); tallyAdd(e); return wait(260); }
          if (e.t === "dodge") { var u2 = V[e.si].board[e.slot]; if (u2) u2.shield = false; drawBoards(); floatTxt(slotEl(e.si, e.slot), "veiled!", "b"); SFX.dodge(); return wait(260); }
          if (e.t === "die" && e.si === 1 && V[1].board[e.slot] && V[1].board[e.slot].lead) { floatTxt(el.querySelector(".hero.foe"), "👑 The flock scatters!", "g"); SFX.heal(); }
          if (e.t === "lheal") { var ul = V[e.si].board[e.slot]; if (ul) ul.h = ul.mh; drawBoards(); floatTxt(slotEl(e.si, e.slot), "👑 rises", "g"); SFX.heal(); return wait(260); }
          if (e.t === "die") { if (e.si === 1) bark(0); var c4 = slotEl(e.si, e.slot).querySelector(".card"); if (c4) { c4.classList.add("die"); particles(c4, ELCOL[D.BY[e.id].el], 12, 70); } SFX.die(); return wait(330).then(function () { V[e.si].board[e.slot] = null; drawBoards(); }); }
          if (e.t === "grow") { var u3 = V[e.si].board[e.slot]; if (u3) { u3.a++; u3.h++; u3.mh++; } drawBoards(); floatTxt(slotEl(e.si, e.slot), e.bloom ? "bloom +1/+1" : "+1/+1", "g"); SFX.heal(); return wait(e.bloom ? 300 : 260); }
          if (e.t === "kindle") { var uk = V[e.si].board[e.slot]; if (uk) { uk.a++; uk.h++; uk.mh++; uk.kd = (uk.kd || 0) + 1; } drawBoards(); var ck = slotEl(e.si, e.slot).querySelector(".card"), kc = ELCOL[D.BY[(uk || { id: "n1" }).id].el];
            tether(slotEl(e.si, e.from), slotEl(e.si, e.slot), kc[0]); if (ck) { ck.classList.remove("kindled"); void ck.offsetWidth; ck.classList.add("kindled"); particles(ck, kc, 10, 50); }
            floatTxt(slotEl(e.si, e.slot), "Kindle +1/+1" + (uk && uk.kd >= 3 ? " · full!" : ""), "g syn"); SFX.note(2 + (uk ? uk.kd : 1) * 2);
            if (e.si === 0 && uk && !S.seen.kindled) { S.seen.kindled = 1; S.seen.kw_kindle = 1; save(); var kmsg = "<b style='color:#8dffb0'>✧ Kindle!</b> " + esc(D.BY[uk.id].n) + " grew, because you played another " + D.lightName(D.BY[uk.id]) + " spirit." + "<br><span class='dim'>Play Kindle spirits first — and keep them alive. It grows 3 times.</span>";
              info.innerHTML = info.dataset.lock ? info.innerHTML + "<br>" + kmsg : kmsg; info.dataset.lock = 1; info.classList.remove("teach"); void info.offsetWidth; info.classList.add("teach"); }
            return wait(360); }
          if (e.t === "duo") {
            [e.slot, e.from].forEach(function (j) { var ud = V[0].board[j]; if (ud) { ud.a++; ud.h++; ud.mh++; } }); drawBoards();
            tether(slotEl(0, e.from), slotEl(0, e.slot), "#fff1a8");
            [e.slot, e.from].forEach(function (j) { var cd = slotEl(0, j).querySelector(".card"); if (cd) { cd.classList.remove("duofx"); void cd.offsetWidth; cd.classList.add("duofx"); particles(cd, ["#fff1a8", "#ffffff", "#ffd27a"], 10, 50); } floatTxt(slotEl(0, j), "✦ Duo +1/+1", "g syn"); });
            SFX.chime(); var dd = D.DUOS.filter(function (x) { return x.id === e.duo; })[0]; if (dd) duoFound(dd, mid);
            return wait(560); }
          if (e.t === "shine") { var u6 = V[e.si].board[e.slot]; if (u6) { u6.a += e.n; u6.h += e.n; u6.mh += e.n; } drawBoards(); var c6 = slotEl(e.si, e.slot).querySelector(".card"); if (c6) particles(c6, ["#fff1a8", "#ffffff", "#ffd27a"], 10, 50); floatTxt(slotEl(e.si, e.slot), "✧ +" + e.n + "/+" + e.n, "g"); SFX.heal(); return wait(320); }
          if (e.t === "face") { V[e.si].hp -= e.n; drawBoards(); if (e.si === 0) bark(1); else if (V[1].hp > 0 && V[1].hp <= V[1].mhp * 0.3) bark(2); var he = el.querySelector(e.si ? ".hero.foe" : ".hero.me"); he.classList.remove("hit"); void he.offsetWidth; he.classList.add("hit"); floatTxt(he, "−" + e.n + (e.bcn ? " 🔆" : "") + (e.si === 0 && b.trait === "dive" && e.n > 1 ? " dive!" : "")); SFX.face(); tallyAdd(e);
            if (e.si === 0) { var vg = h('<div class="vignette"></div>'); document.body.appendChild(vg); setTimeout(function () { vg.remove(); }, 520); app.classList.remove("quake"); void app.offsetWidth; app.classList.add("quake"); }
            else particles(he, ["#ffc861", "#fff1c9", "#ff9a3d"], 10, 60); if (navigator.vibrate && e.si === 0) try { navigator.vibrate(30); } catch (x) {} return wait(300); }
          if (e.t === "echo") { if (e.si === 0) drawHand(); floatTxt(el.querySelector(e.si ? ".hero.foe" : ".hero.me"), "echo ↺", "b"); SFX.dodge(); return wait(280); }
          if (e.t === "glow") { floatTxt(el.querySelector(e.si ? ".hero.foe" : ".hero.me"), "afterglow", "g"); return wait(160); }
          if (e.t === "regrow") { var u5 = V[e.si].board[e.slot]; if (u5) u5.h = Math.min(u5.mh, u5.h + 1); drawBoards(); floatTxt(slotEl(e.si, e.slot), "+1", "g"); SFX.heal(); return wait(200); }
          if (e.t === "heal") { V[e.si].hp = Math.min(V[e.si].mhp, V[e.si].hp + e.n); drawBoards(); var hh = el.querySelector(e.si ? ".hero.foe" : ".hero.me"); if (e.slot != null && V[e.si].board[e.slot]) { tether(slotEl(e.si, e.slot), hh.querySelector(".num") || hh, ELCOL.rod[0]); floatTxt(slotEl(e.si, e.slot), "Mend", "g syn"); } floatTxt(hh, "+" + e.n, "g"); SFX.heal(); return wait(e.slot != null ? 300 : 220); }
          return null;
        });
      });
      return p.then(function () { busy = false; });
    }
    // 0.40.0: tryk hvor som helst i kampen, mens den spiller af (ikke dit eget kort der lander) → resten af turen ×0,3.
    el.addEventListener("pointerdown", function (ev) {
      if (!busy || playing || HURRY || b.over || (ev.target.closest && ev.target.closest(".fastb,.mute,#quit"))) return;
      HURRY = true; document.body.classList.add("hurry");
    }, true);
    function after() {
      if (HURRY) { HURRY = false; document.body.classList.remove("hurry"); }
      endPhase = "";
      if (b.over) return finish();
      full();
    }
    el.querySelector("#end").onclick = function () {
      if (b.over) return;
      if (busy) { if (playing) { queued = { end: 1 }; SFX.tap(); } return; }
      // 0.23.0 (nat 16): i de første kampe advarer første tryk, hvis du kan lægge en ånd i en åben bane — andet tryk slutter turen.
      // Som "ubrugte enheder"-advarslen i taktikspil: et nederlag skal være dit valg, ikke en glemt tur.
      var warnIdle = (S.wins || 0) < 3 && !endArmed && idleHint();
      // 0.50.1 (nat 31, dommer tabte lektionen 2× — "ended 4 turns with light to spend"): advarslen var kun en stiplet kant, så andet
      // tryk kom uden at man så den. Nu skifter knappen selv til "End anyway", og andet tryk er et valg.
      if (warnIdle) { endArmed = true; SFX.tap(); info.innerHTML = warnIdle; el.querySelector("#end").textContent = "End anyway";
        // 0.26.0 (dommer: "Not yet! spærrer End turn gentagne gange"): andet tryk slutter altid turen, og "▶ Play it for me" lægger forslaget.
        var hb = info.querySelector(".helpplay"); if (hb) hb.onclick = function () { var bb = idleBest(); if (busy || !bb) return; endArmed = false; sel = bb.hi; playAt(bb.k); }; info.classList.remove("teach"); void info.offsetWidth; info.classList.add("teach"); el.querySelector("#end").classList.toggle("armed", endArmed); hand.querySelectorAll(".card:not(.cant)").forEach(function (c) { c.classList.remove("nudge"); void c.offsetWidth; c.classList.add("nudge"); }); return; }
      endArmed = false; el.querySelector("#end").classList.remove("armed"); el.querySelector("#end").textContent = "End turn";
      SFX.tap(); sel = -1; info.innerHTML = "";
      // 0.19.2 (dommer: "dyre kort hænger i hånden", "svært at gennemskue hvorfor jeg tabte"): tæl ture, hvor en bane stod åben,
      // mens et dyrt kort (4+) ventede på hånden — så nederlags-rådet kan pege på decket.
      var p0 = b.s[0], openL = 0; for (var ol = 0; ol < 4; ol++) if (!p0.board[ol] && !E.closed(b, ol)) openL++;
      var couldPlay = p0.hand.some(function (id, hi) { for (var k = 0; k < 4; k++) if (E.canPlay(b, hi, k)) return true; return false; });
      if (openL && couldPlay) hurt.idle = (hurt.idle || 0) + 1;
      // 0.20.2: kun kort der var for dyre for HELE turens lys (ikke bare det, der var tilbage). 0.20.3: kommentaren stod før midt i linjen og slog tællingen fra.
      else if (openL) p0.hand.forEach(function (id) { if (id != null && D.BY[id].c >= 4 && D.BY[id].c > Math.min(b.turn, 8)) hurt.stuck[id] = (hurt.stuck[id] || 0) + 1; });
      var start = b.log.length; E.endTurn(b);
      mid.classList.remove("mid-sm"); mid.textContent = "Your spirits attack…"; tally = { n: 0, k: 0, links: 0 }; endPhase = "Attacking…";
      animate(b.log.slice(start)).then(tallyEnd).then(function () {
        starCheck(b.log.slice(myStart));
        if (b.over) return finish();
        mid.innerHTML = esc(wild ? "The wild spirits move…" : isl.foe + "'s turn…") + (HURRY ? "" : " <span class='dim' style='font-size:12px'>· tap to hurry</span>");
        // 0.44.1: mellem dit angreb og fjendens tur var busy falsk i ~150 ms — End turn blev trykbar midt i turskiftet (fundet nat 29).
        endPhase = wild ? "Their turn…" : "Its turn…"; busy = true; drawHand();
        return wait(150).then(function () { // 0.40.0: 350 → 150 ms (Runeterra 0.9.1: fjern buffere mellem animationer)
          var s2 = b.log.length; E.aiTurn(b);
          return animate(b.log.slice(s2)).then(function () { turnShown = {}; starCheck([], b.log.slice(s2)); foeRecap = recapFoe(b.log.slice(s2)); myStart = b.log.length; });
        }).then(function () {
          mid.textContent = b.over ? "" : b.trait === "fog" ? "Fog hides the pilot's plan" : (b.plan && b.plan.length ? "Faded cards: " + (wild ? "the spirits’" : "the warden’s") + " next move" : "Your turn — light: " + b.s[0].lys);
          // 0.37.0 dilemma-turen i første kamp: to små ånder på vej, lys til at stoppe én. Turen efter puster vogteren ud.
          var dil = !b.over && b.test && b.pincer ? "<b style='color:var(--gold)'>⚠ Two are coming.</b>" :
            !b.over && b.lesson && b.pincer ? "<b style='color:var(--gold)'>⚠ Two are coming — you have light to stop one.</b> Which lane will you guard? (Or hit its lantern instead.)" :
            !b.over && b.lesson && b.hadPincer && b.turn === 3 && !(b.plan || []).length ? "<b style='color:var(--gold)'>" + esc(isl.foe) + " circles, catching its breath.</b> No faded cards — open lanes hit its lantern." : "";
          if (dil) { mid.innerHTML = fitMid(foeRecap, dil); if (b.pincer) { SFX.tap && SFX.tap(); T("pincer", { turn: b.turn }); } }
          else if (!b.over && foeRecap) mid.innerHTML = fitMid(foeRecap, esc(mid.textContent));
          after();
        });
      });
    };
    el.querySelector("#quit").onclick = function () {
      if (busy) return;
      modal("<h2>Flee the battle?</h2><p class='dim' style='text-align:center'>" + (b.lesson ? "You can try this first fight again — no flame lost." : "Fleeing counts as a defeat — one flame goes out.") + "</p>", [{ t: "Stay", v: 0, sec: true }, { t: "Flee", v: 1 }]).then(function (v) {
        if (v) { b.over = "lose"; finish(true); }
      });
    };
    function finish(fled) {
      HURRY = false; document.body.classList.remove("hurry");
      busy = true; mid.classList.remove("mid-sm"); mid.textContent = ""; lanesEl.innerHTML = "";
      // 0.57.1: sejren siges med det samme — før stod midten tom i ~0,7 s før sejrsskærmen (dommer nat 34: "ventede uden at se noget ske").
      if (b.over === "win") { el.querySelector(".scene").classList.add("lit"); mid.innerHTML = "<div class='midwin'>Victory!</div>"; }
      var won = b.over === "win";
      T("battle_end", { scatter: b.scatter ? 1 : undefined, won: won, fled: !!fled, island: S.island, sea: S.sea || 0, turns: b.turn, deck: S.deck, hp: b.s[0].hp, wild: wild ? enc.el : undefined, swarm: wild && enc.swarm ? 1 : undefined });
      if (wild) return finishWild(won, enc, won || fled ? "" : recapHTML(), b);
      var msg;
      var freed = won ? freePrize(S.island) : null;
      if (won) {
        S.wins++; S.packs++; S.island++; if (typeof S.mtok === "number") S.mtok = 1; S.best = Math.max(S.best, S.island); S.voy = null;
        var dg = 3 * (S.dark || 0); S.embers += dg; // dybere mørke → rigere belønning
        SFX.win();
        if (S.island >= D.ISLANDS.length) {
          var was = S.dark || 0;
          T("progress", { step: "victory", runs: S.runs, dark: was, sea: S.sea || 0 });
          S.island = 0; S.flames = E.maxFlames(S); S.runs++; S.packs += 2 + was; S.voy = null;
          S.dark = Math.min(E.MAXDARK, was + 1); S.bestDark = Math.max(S.bestDark || 0, was + 1);
          var deepWin = D.SEA.id === "deep";
          if (deepWin) { S.packq = S.packq || []; for (var dq = 0; dq < 2; dq++) S.packq.unshift("deep"); }
          msg = (deepWin ? "<h1 style='color:var(--dyb)'>The Trench glows!</h1><p style='text-align:center'>You lit the whole Deepreach" : "<h1>The Black Lighthouse burns!</h1><p style='text-align:center'>You lit the whole Dark Sea") + (was ? " — even in Darkness " + ROMAN[was] : "") + ". The spirits sing.<br>You get <b>" + (3 + was) + " packs</b>" + (deepWin ? " (2 of them Deep)" : "") + ".</p>" +
            (!was && !deepWin && !shipDeepReady() ? "<p class='dim' style='text-align:center;font-size:14px'>⚓ Far beyond the lighthouse lies another sea. Build your ship to reach it.</p>" : "") +
            (was < E.MAXDARK ? "<p class='quote'>“…then I will sink deeper.”</p><p style='text-align:center'>The Dark returns as <b class='darkpill'>Darkness " + ROMAN[S.dark] + "</b>.<br>New rule — <b>" + D.DARK[S.dark].n + ":</b> " + D.DARK[S.dark].t + "<br><span class='dim'>Wardens have a little more life. Wild spirits are tougher. Every victory pays more glimmer.</span></p>"
              : "<p style='text-align:center'>You have driven the Dark to its very bottom. Darkness V is yours to sail, again and again.</p>");
        } else {
          T("progress", { island: S.island, sea: S.sea || 0 });
          msg = "<h1>Victory!</h1><p style='text-align:center'>" + esc(isl.foe) + " is defeated, and the lighthouse on " + esc(isl.n) + " is lit.<br>You get <b>1 pack</b>.</p>" + (S.seen.predraft ? "<p class='dim' style='text-align:center;margin:0'>Then build your own deck — now you know how a fight goes.</p>" : "") + (dg ? "<p class='dim' style='text-align:center;margin:0'>Darkness bonus: +" + dg + " ✦</p>" : "") + (isl.beaten ? "<p class='quote'>“" + esc(isl.beaten) + "”</p>" : "");
        }
      } else {
        S.losses++; SFX.lose(); if (!b.lesson) S.flames--;
        // 0.54.0 "Not yet": lektionen koster ingen flamme — man taber kampen, ikke rejsen, før reglerne er lært (nat 34: dommeren tabte den 2× og mistede flammer)
        if (b.lesson) { msg = "<h1 style='color:#b46bff'>Not yet!</h1><p style='text-align:center'>" + esc(isl.foe) + " wins this round.<br><b>Your first fight costs no flame</b> — try again.</p>" + (fled ? "<p class='tip'>💡 Spend your light every turn, and put a spirit in front of each faded card.</p>" : recapHTML()); T("lesson_lost", { turns: b.turn, fled: !!fled }); }
        else if (keeperSaves()) msg = KEEPER + (fled ? "" : recapHTML()) + tipHTML(isl);
        else if (S.flames <= 0) {
          T("progress", { step: "voyage_lost", reached: S.island });
          S.island = 0; S.flames = E.maxFlames(S); S.runs++; S.voy = null;
          msg = "<h1 style='color:#b46bff'>The lantern goes out</h1><p style='text-align:center'>Your last flame died. The Dark takes the islands back, and the voyage must begin again.<br><br>But the spirits are still yours.</p>" + (fled ? "" : recapHTML()) + tipHTML(isl);
        } else {
          msg = "<h1 style='color:#b46bff'>Defeat</h1><p style='text-align:center'>" + esc(isl.foe) + " put out one of your flames.<br>" + S.flames + " flame" + (S.flames === 1 ? "" : "s") + " left.</p>" + (fled ? "" : recapHTML()) + tipHTML(isl);
        }
      }
      if (freed) msg += freedHTML(freed);
      save();
      setTimeout(function () {
        if (won && S.island > 0 && !S.seen.predraft) {
          // Vælg selv belønningen: en temapakke, så man kan bygge mod et lys (Kin) — Rosewater: lad spillerne vælge deres spil.
          msg = msg.replace("<br>You get <b>1 pack</b>.", "") + "<p style='text-align:center;margin:10px 0 0'><b>Choose your pack:</b></p><p class='dim' style='text-align:center;font-size:13px;margin:0'>Commons and uncommons of that light. The rare can be anything.</p>";
          var pbs = [{ t: "🔥 Blaze", v: "glod", cls: "pb-glod" }, { t: "🌫 Mist", v: "taage", cls: "pb-taage" }, { t: "🌱 Root", v: "rod", cls: "pb-rod" }];
          if (D.SEA.id === "deep") pbs.push({ t: "🐚 Deep", v: "deep", cls: "pb-deep" });
          if (starOpen()) { pbs.push({ t: "★ Starfall", v: "star", cls: "pb-star" }); msg = msg.replace("The rare can be anything.", "The rare can be anything. ★ Starfall: only Starfall spirits."); }
          modal(msg, pbs).then(function (v) {
            S.packq = S.packq || []; S.packq.unshift(v); save(); T("pack_choice", { el: v, island: S.island }); packScreen(false);
          });
        } else if (!won && b.lesson) modal(msg, [{ t: "Map", v: 0, sec: true }, { t: "Try again", v: 1 }]).then(function (v) { if (v) battleScreen(); else home(); });
        else modal(msg, [{ t: won ? "Open the pack" : "To the map", v: 1 }]).then(function () { if (won) packScreen(false); else home(); });
      }, 500);
    }
    // Dusørmærket (0.51.0): en guld-stjerne på din lygtebjælke, hvor dusøren går — så målet kan ses hele kampen, også på små skærme.
    if (wild && enc.bounty) { var bb = el.querySelector(".hero.me .hpbar"); bb.style.position = "relative"; bb.appendChild(h("<i class='bmark' style='left:" + (100 * bountyAt(b, enc) / b.s[0].mhp) + "%' title='Bounty'></i>")); }
    show(el); full(); roomInfo();
    if (boonOpt && VOY.boonText(boonOpt)) toast("✧ Voyage: " + VOY.boonText(boonOpt));
    if (!wild && isl.say) { var sp = h('<div class="speech"><b>' + esc(isl.foe) + ':</b> “' + esc(isl.say) + '”</div>'); var mw = el.querySelector(".midwrap"); mw.appendChild(sp); mw.classList.add("talking"); var spGo = function () { if (!sp.parentNode || sp.classList.contains("gone")) return; sp.classList.add("gone"); setTimeout(function () { sp.remove(); mw.classList.remove("talking"); }, 600); };
      setTimeout(spGo, 4200); el.addEventListener("click", spGo, { once: true }); } // 0.43.1: første tryk fjerner boblen (den dækkede "First fight", når et kort blev valgt)
    if (wild) mid.innerHTML = wildRules(b, enc);
    else if (b.trait || b.dark >= 2) { mid.innerHTML = (b.trait ? "<div><span class='trait'>⚑ " + D.TRAITS[b.trait].n + ":</span> " + esc(D.TRAITS[b.trait].t) + "</div>" : "") + (b.trait === "dive" && !S.wins ? "<div class='dim' style='font-size:12px;margin-top:2px'>Put spirits in front of its faded cards.</div>" : "") + (b.dark >= 2 ? "<div class='dim' style='font-size:12px;margin-top:2px'>Darkness " + ROMAN[b.dark] + ": " + darkRules(b.dark) + "</div>" : ""); }
    else if (b.lesson) mid.innerHTML = "<div><b>First fight.</b> Light left over is light wasted.</div><div class='dim' style='font-size:12px;margin-top:2px'>Put spirits in front of its faded cards — an open lane lets them hit your lantern.</div>";
    else mid.textContent = "Pick a card and place it on an empty space";
    if (!S.seen.battlehint) {
      S.seen.battlehint = 1; save();
      // 0.46.0 (dommer nat 29: "vejledningsbokse dækker store dele af skærmen"): kort ark i bunden, brættet ses ovenover.
      modal("<h2 style='margin:0'>How to fight</h2><p style='line-height:1.45;margin:0'>Tap a card, then an empty space. <b>End turn</b>: each spirit hits the one straight across — or the lantern, if that lane is open.<br><span class='dim'>Faded cards = where the warden plays next.</span></p>", [{ t: "Got it", v: 1 }], "coach");
    }
  }

  // ---------- sejladsen (The Voyage, 0.8.0) ----------
  var ROMAN = ["", "I", "II", "III", "IV", "V"];
  // Darkness-reglerne, der gælder på niveau d (alle fra I op til d).
  function darkRules(d, sep) { var out = []; for (var k = 1; k <= (d || 0); k++) out.push("<b>" + D.DARK[k].n + "</b>" + (sep ? ": " + D.DARK[k].t : "")); return out.join(sep || " · "); }
  function legDone() { return S.island < 1 || !!(S.voy && S.voy.to === S.island && S.voy.step >= 2); }
  function ensureLeg() {
    if (!S.voy || S.voy.to !== S.island) { var seen = S.voy && S.voy.seenEv; S.voy = VOY.placeTreasure(S, VOY.makeLeg(S.island, R), R); S.voy.seenEv = (seen || []).slice(-4); save(); }
    return S.voy;
  }
  function nodeHTML(type, cls) { var N = VOY.NODES[type], dis = /took|skip/.test(cls || ""); return '<button class="node ' + type + " " + (cls || "") + '" data-t="' + type + '"' + (dis ? " disabled" : "") + ' aria-label="' + (/open/.test(cls || "") ? "Sail to " : /ahead/.test(cls || "") ? "Later: " : "Passed: ") + N.n + '"><span class="ni">' + N.i + '</span><b>' + N.n + "</b><small>" + N.t + "</small></button>"; }
  function voyageScreen() {
    var v = ensureLeg(), to = D.ISLANDS[S.island], from = D.ISLANDS[S.island - 1];
    var rows = "";
    for (var k = 1; k >= 0; k--) {
      var pair = v.nodes[k].map(function (t) {
        var cls = k < v.step ? (v.done[k] === t ? "took" + (k === v.step - 1 ? " here" : "") : "skip") : k === v.step ? "open" : "ahead";
        return nodeHTML(t, cls);
      }).join("");
      rows += '<div class="fork' + (k === v.step ? " now" : "") + '">' + pair + "</div>";
    }
    var done = v.step >= 2;
    var el = h('<div class="screen voyage"><div class="hud"><div class="flames">' + flamesHTML() + '</div><span class="pill">✦ ' + S.embers + " glimmer</span></div>" +
      '<h2 style="margin:14px 0 2px">' + (done ? "Land ho!" : "Crossing to " + esc(to.n)) + '</h2><p class="dim" style="margin:0 0 6px;font-size:14px">' + (done ? "<i>" + esc(to.lore) + "</i><br>" + esc(to.foe) + " waits on the shore." : "Choose your course. You can see what lies ahead.") + "</p>" +
      '<div class="route"><div class="port to">⚑ ' + esc(to.n) + "</div>" + rows + '<div class="port from' + (v.step === 0 ? " here" : "") + '">' + (v.step === 0 ? "⛵ " : "⚓ ") + esc(from.n) + "</div></div>" +
      '<div class="info" id="vinfo">' + (v.boon && VOY.boonText(v.boon) ? "<span style='color:#8dffb0'>✧ For the next warden: " + VOY.boonText(v.boon) + "</span>" : "<span class='dim'>Tap a glowing waypoint to sail there.</span>") + "</div>" +
      '<div class="bottom"><div class="row"><button class="btn sec" id="back">Chart</button>' + (done ? '<button class="btn" id="land">Land on ' + esc(to.n) + "</button>" : "") + "</div></div></div>");
    el.querySelectorAll(".node.open").forEach(function (nb) {
      nb.onclick = function () {
        if (el.dataset.going) return; el.dataset.going = 1;
        SFX.sail(); var t = nb.dataset.t;
        v.done[v.step] = t; v.step++; save(); // forpligt valget med det samme (ingen gen-valg ved genindlæsning)
        T("voyage", { to: S.island, node: t, step: v.step });
        // lille sejltur: båden glider fra sin plads hen til det valgte stop
        var from0 = el.querySelector(".here"), boat = h('<div class="sailboat">⛵</div>');
        if (from0) { var a0 = from0.getBoundingClientRect(), a1 = nb.getBoundingClientRect(); boat.style.left = (a0.left + a0.width / 2) + "px"; boat.style.top = (a0.top + a0.height / 2) + "px"; document.body.appendChild(boat);
          requestAnimationFrame(function () { requestAnimationFrame(function () { boat.style.left = (a1.left + a1.width / 2) + "px"; boat.style.top = (a1.top - 4) + "px"; }); }); } // 0.11.2: lægger til ved kanten, ikke oven på teksten
        nb.classList.add("chosen"); el.querySelectorAll(".node.open").forEach(function (o) { if (o !== nb) o.classList.add("skip"); });
        setTimeout(function () { boat.remove(); nodeScreen(t); }, 750);
      };
    });
    el.querySelectorAll(".node.ahead").forEach(function (nb) { nb.onclick = function () { SFX.tap(); var inf = el.querySelector("#vinfo"); inf.innerHTML = "<b>" + VOY.NODES[nb.dataset.t].i + " " + VOY.NODES[nb.dataset.t].n + "</b> — " + VOY.NODES[nb.dataset.t].t + "<br><span style='color:var(--gold)'>Not yet — first sail to a glowing waypoint below.</span>"; el.querySelectorAll(".node.open").forEach(function (o) { o.classList.remove("nudge"); void o.offsetWidth; o.classList.add("nudge"); setTimeout(function () { o.classList.remove("nudge"); }, 500); }); }; });
    el.querySelector("#back").onclick = function () { SFX.tap(); home(); };
    // Forgreningslinjer mellem stoppene (tegnes efter layout, så de passer på alle skærme).
    requestAnimationFrame(function () {
      var route = el.querySelector(".route"); if (!route) return;
      var R0 = route.getBoundingClientRect(), NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg");
      svg.setAttribute("class", "links"); svg.setAttribute("width", R0.width); svg.setAttribute("height", R0.height);
      function c(e, top) { var q = e.getBoundingClientRect(); return [q.left - R0.left + q.width / 2, (top ? q.top : q.bottom) - R0.top]; }
      function line(a, b, on) { var l = document.createElementNS(NS, "path"), my = (a[1] + b[1]) / 2; l.setAttribute("d", "M" + a[0] + " " + a[1] + " C" + a[0] + " " + my + " " + b[0] + " " + my + " " + b[0] + " " + b[1]); l.setAttribute("class", on ? "on" : ""); svg.appendChild(l); }
      var forks = el.querySelectorAll(".fork"), r1 = forks[0].querySelectorAll(".node"), r0 = forks[1].querySelectorAll(".node"), fromP = el.querySelector(".port.from"), toP = el.querySelector(".port.to");
      r0.forEach(function (n) { line(c(fromP, true), c(n, false), v.step === 0 || n.classList.contains("took")); });
      r0.forEach(function (n) { r1.forEach(function (m) { line(c(n, true), c(m, false), (n.classList.contains("took") && v.step === 1) || (n.classList.contains("took") && m.classList.contains("took"))); }); });
      r1.forEach(function (m) { line(c(m, true), c(toP, false), m.classList.contains("took")); });
      route.insertBefore(svg, route.firstChild);
    });
    if (!S.seen.voyhint && !done) {
      S.seen.voyhint = 1; save();
      // 0.49.0 (dommer nat 29: "Open sea"-boksen dækker skærmen): kort ark i bunden, så ruten kan ses ovenover.
      modal("<h2 style='margin:0'>The open sea</h2><p style='line-height:1.45;margin:0'>At each fork, <b>choose your course</b> — you can see what waits on both paths.<br><span class='dim'>⚔️ Wild spirits can join you · 🌊 some live only at sea.</span></p>", [{ t: "Set sail", v: 1 }], "coach");
    }
    var land = el.querySelector("#land");
    if (land) land.onclick = function () { SFX.tap(); if (!E.validDeck(S.deck, S.coll)) { toast("Your deck needs 12–20 cards"); deckScreen(); return; } battleScreen(); };
    show(el);
  }
  // Fælles skærm for et stop på havet: ikon, titel, tekst, plads til kort og knapper.
  function stopScreen(type, title, text, icon) {
    var el = h('<div class="screen stop ' + type + '"><div class="hud"><div class="flames">' + flamesHTML() + '</div><span class="pill" id="emb">✦ ' + S.embers + " glimmer</span></div>" +
      '<div class="grow stopbody"><div class="vista">' + battleScene(type + S.island) + (!icon && window.VISTA(type) ? '<div class="bigvista">' + window.VISTA(type) + "</div>" : '<div class="bigicon">' + (icon || VOY.NODES[type].i) + "</div>") + '</div><h2>' + esc(title) + '</h2><p class="lead">' + text + '</p><div class="stopcards"></div><p class="result"></p></div>' +
      '<div class="bottom" id="sbtns"></div></div>');
    show(el); return el;
  }
  function continueBtn(el, label) {
    var b2 = el.querySelector("#sbtns"); b2.innerHTML = "";
    var c = h('<button class="btn">' + (label || "Sail on") + "</button>");
    c.onclick = function () { SFX.tap(); var got = claimMiles(); voyageScreen(); if (got.length) toast("🏆 Milestone: " + got[got.length - 1] + " spirits — bonus pack!"); };
    b2.appendChild(c);
  }
  function showCard(el, id, isNew) {
    var c = D.BY[id], box = el.querySelector(".stopcards");
    box.innerHTML = '<div class="gift">' + cardHTML(id, { isNew: isNew }) + "</div>";
    SFX.flip(c.r); if (c.r === "r" || c.r === "m") burst(box.firstChild, c.r); else particles(box.firstChild, ELCOL[c.el], 14, 90);
    box.firstChild.onclick = function () { el.querySelector(".result").innerHTML = cardInfo(id); };
  }
  function nodeScreen(type) {
    var v = S.voy, el, res;
    if (type === "wild") {
      // 0.61.0: den allerførste vilde flok er altid en sværm (S.seen.wild1 sættes, når kampen begynder) — flere små trusler, end du kan dække.
      var enc = VOY.wildEncounter(S.island, R, S.dark, { first: !S.seen.wild1 && !S.sea && !S.dark });
      var rumour = D.CARDS.some(function (c) { return c.sea && c.el === enc.el && c.r !== "m" && !owned(c.id); });
      el = stopScreen("wild", enc.foe + "!", (enc.swarm ? "<span style='color:#9fe3c9'>≋ <b>A swarm</b> — more small spirits than you can block. Choose which ones to stop.</span><br>" : "") + "Wild spirits block your way. <b>Win</b>, and one joins you — <b style='color:var(--gold)'>lose 3 life or less, and two do.</b>" + (enc.lead ? "<br><span style='color:#ffd27a'>👑 Led by " + esc(D.BY[enc.lead].n) + " — strike it down in one turn, and they scatter.</span>" : "") + (rumour ? "<br><span style='color:#6fc3ff'>🌊 A drifter swims with them…</span>" : "") + "<br><span style='color:#ff8a8a'>Lose, and a flame goes out.</span>");
      el.querySelector(".stopcards").innerHTML = '<div class="peek">' + (enc.lead ? [enc.lead] : []).concat(enc.deck.filter(function (id, i, a) { return a.indexOf(id) === i && id !== enc.lead; })).slice(0, 4).map(function (id, k) { return k === 0 && enc.lead ? cardHTML(id).replace(/^<div class="card/, '<div class="card leadc').replace(/<\/div>$/, '<div class="lcrown" aria-label="Leader">👑</div></div>') : cardHTML(id); }).join("") + "</div>";
      var fb = h('<button class="btn">Fight · ' + enc.hp + " life</button>");
      fb.onclick = function () { SFX.tap(); battleScreen(enc); };
      el.querySelector("#sbtns").appendChild(fb);
      return;
    }
    if (type === "event") {
      var ev = VOY.pickEvent(S, R); v.seenEv = (v.seenEv || []).concat([ev.id]); save();
      el = stopScreen("event", ev.n, esc(ev.t), ev.i);
      var bx = el.querySelector("#sbtns");
      ev.ch.forEach(function (ch) {
        var ok = !ch.need || ch.need(S);
        // 0.58.0: et væddemål viser sine odds som to linjer (grøn chance, rød risiko) — tab skal kunne mærkes, men ikke komme bag på dig.
        var sub = ch.odds ? "<span class='odd g'>🎲 " + ch.odds[0] + " in 10 · " + esc(ch.odds[1]) + "</span><span class='odd b'>" + (10 - ch.odds[0]) + " in 10 · " + esc(ch.odds[2]) + "</span>" : esc(typeof ch.sub === "function" ? ch.sub(S) : ch.sub);
        var cb = h('<button class="btn choice' + (ok ? "" : " sec") + '"' + (ok ? "" : " disabled") + '><b>' + esc(ch.t) + "</b><small>" + sub + "</small></button>");
        cb.onclick = function () {
          if (!ok) return; SFX.tap();
          var before = {}; for (var k in S.coll) before[k] = S.coll[k];
          res = ch.fx(S, R); save();
          T("voyage_event", { ev: ev.id, ch: ch.t, card: res.card || null });
          el.querySelector(".result").innerHTML = esc(res.t);
          el.querySelector("#emb").textContent = "✦ " + S.embers + " glimmer"; el.querySelector(".flames").innerHTML = flamesHTML();
          if (res.flameLost) { SFX.lose(); app.classList.remove("quake"); void app.offsetWidth; app.classList.add("quake"); }
          if (res.card) showCard(el, res.card, !before[res.card]); else if (!res.flameLost) SFX.chime();
          continueBtn(el);
        };
        bx.appendChild(cb);
      });
      return;
    }
    if (type === "treasure") {
      el = stopScreen("treasure", "X marks the spot", "A small beach, a crooked palm, and the X from your map.");
      var bt = {}; for (var kk in S.coll) bt[kk] = S.coll[kk];
      res = VOY.dig(S, R); save(); T("voyage_treasure", { card: res.card });
      el.querySelector(".result").innerHTML = esc(res.t); el.querySelector("#emb").textContent = "✦ " + S.embers + " glimmer";
      showCard(el, res.card, !bt[res.card]); SFX.chime();
      continueBtn(el); return;
    }
    if (type === "wreck") {
      el = stopScreen("wreck", "A wreck", "Broken timbers and a cold lamp, half under water.");
      var before = {}; for (var k in S.coll) before[k] = S.coll[k];
      res = VOY.salvage(S, R); save();
      el.querySelector(".result").innerHTML = esc(res.t);
      if (res.card) showCard(el, res.card, !before[res.card]); else SFX.chime();
      continueBtn(el); return;
    }
    if (type === "haven") {
      el = stopScreen("haven", "A quiet haven", "A sheltered cove with a small, warm fire. Old keepers left it lit for travellers.");
      res = VOY.rest(S); save();
      el.querySelector(".result").innerHTML = esc(res.t); el.querySelector(".flames").innerHTML = flamesHTML(); SFX.heal();
      continueBtn(el); return;
    }
    if (type === "trader") {
      el = stopScreen("trader", "The Fog Trader", "A lantern-eyed figure in a small boat. “Spirits for glimmer. One each, sailor.”");
      var stock = VOY.traderStock(S, R), box = el.querySelector(".stopcards");
      box.innerHTML = '<div class="shop"></div>';
      stock.forEach(function (id) {
        var price = VOY.PRICE[D.BY[id].r], w = h('<div class="ware">' + cardHTML(id, { isNew: !owned(id) }) + '<button class="btn buy">' + price + " ✦</button></div>");
        var bb = w.querySelector(".buy"); bb.disabled = S.embers < price;
        w.querySelector(".card").onclick = function () { el.querySelector(".result").innerHTML = cardInfo(id); };
        bb.onclick = function () {
          if (S.embers < price) return;
          S.embers -= price; var m = VOY.give(S, id); save(); T("voyage_buy", { id: id, price: price });
          box.querySelectorAll(".buy").forEach(function (x) { x.disabled = true; });
          bb.textContent = "Yours"; w.classList.add("bought");
          SFX.flip(D.BY[id].r); particles(w, ELCOL[D.BY[id].el], 14, 90);
          el.querySelector("#emb").textContent = "✦ " + S.embers + " glimmer";
          el.querySelector(".result").innerHTML = esc(D.BY[id].n) + " climbs into your lantern." + (m ? " (A spare — melted into " + m + " ✦.)" : "");
          continueBtn(el);
        };
        box.firstChild.appendChild(w);
      });
      // 0.17.0: med (næsten) fuld samling havde handleren intet at sælge og stod tom — nu sælger hun en forseglet pakke.
      if (!stock.length) {
        var pw = h('<div class="ware"><div class="pack mini"><div class="lbl">SEALED PACK<span>5 light-spirits</span></div></div><button class="btn buy">10 ✦</button></div>'), pbb = pw.querySelector(".buy");
        pbb.disabled = S.embers < 10;
        el.querySelector(".lead").innerHTML = "“You’ve caught every spirit I carry, sailor. But this one’s still sealed…”";
        pbb.onclick = function () {
          if (S.embers < 10) return;
          S.embers -= 10; S.packs++; if (D.SEA.id === "deep") { S.packq = S.packq || []; S.packq.unshift("deep"); } save(); T("voyage_buy", { id: "pack", price: 10 });
          pbb.disabled = true; pbb.textContent = "Yours"; pw.classList.add("bought"); SFX.flip("u"); particles(pw, ["#ffc861", "#fff1c9", "#ff9a3d"], 14, 90);
          el.querySelector("#emb").textContent = "✦ " + S.embers + " glimmer";
          el.querySelector(".result").innerHTML = "A sealed pack — open it on the chart.";
          continueBtn(el);
        };
        box.firstChild.appendChild(pw);
      }
      if (S.embers < 4) el.querySelector(".result").innerHTML = "<span class='dim'>You have " + S.embers + " ✦. Win battles and open packs to gather more.</span>";
      continueBtn(el, "Leave");
      return;
    }
  }
  // Efter en kamp mod vilde ånder.
  function finishWild(won, enc, recap, b) {
    save();
    if (won) {
      SFX.win();
      var ch = VOY.rewardChoices(enc.el, S.coll, R, enc.leader);
      // Dusøren (0.51.0): lygten på ♥ (maks − 3) eller mere → vælg TO. Ellers siges det ærligt, hvor tæt du var.
      var need = b && enc.bounty ? bountyAt(b, enc) : 0, hp = b ? b.s[0].hp : 0, picks = need && hp >= need ? 2 : 1;
      // Bekræft valget (forskning nat 32, princip 8): hvad gav fyrstrømmen hver side?
      var bc = [0, 0]; if (b) b.log.forEach(function (e) { if (e.t === "face" && e.bcn) bc[e.si] += e.bcn; });
      // 0.56.0: hel sætning (dommeren nat 34: "you hit +0 · they hit +3" var kryptisk). Ingen linje, hvis fyrstrømmen ikke gjorde noget.
      var bcLine = b && b.lanes && b.lanes.indexOf("beacon") >= 0 && (bc[0] || bc[1]) ? "<br><span class='dim'>🔆 The beacon lane added +1 to each open hit: <b style='color:var(--gold)'>+" + bc[1] + " damage</b> for you, <b style='color:#ff8a8a'>+" + bc[0] + "</b> against you." + (bc[0] > bc[1] ? " Next time, hold that lane." : "") + "</span>" : "";
      T("voyage_bounty", { got: picks === 2, hp: hp, need: need });
      setTimeout(function () {
        var lw = b && b.scatter ? "<b style='color:#ffd27a'>👑 Their leader fell — the flock scatters!</b><br>" : ""; // 0.53.0
        var el = stopScreen("wild", "Victory!", lw + (picks === 2 ? "<b style='color:var(--gold)'>★ Bounty! Your lantern kept ♥ " + hp + ".</b> Two spirits stay, curious. <b>Choose two.</b>" + bcLine :
          "The shoal scatters — but one spirit stays, curious. <b>Choose who joins you.</b>" + (need ? "<br><span class='dim'>Bounty missed: ♥ " + hp + " of " + need + " — guard your lantern a little better, and two will come.</span>" : "") + bcLine));
        var box = el.querySelector(".stopcards"); box.innerHTML = '<div class="shop catch"></div>';
        ch.forEach(function (id) {
          var w = h('<div class="ware">' + cardHTML(id, { isNew: !owned(id) }) + "</div>");
          w.onclick = function () {
            if (w.classList.contains("bought") || +(el.dataset.took || 0) >= picks) return; el.dataset.took = +(el.dataset.took || 0) + 1;
            var m = VOY.give(S, id); save(); T("voyage_catch", { id: id, el: enc.el });
            var last = +el.dataset.took >= picks;
            if (last) box.querySelectorAll(".ware").forEach(function (x) { if (x !== w && !x.classList.contains("bought")) x.classList.add("gone"); });
            w.classList.add("bought"); SFX.flip(D.BY[id].r);
            if (D.BY[id].r === "r" || D.BY[id].r === "m") burst(w, D.BY[id].r); else particles(w, ELCOL[D.BY[id].el], 16, 90);
            el.querySelector(".result").innerHTML = (last ? "" : "<b style='color:var(--gold)'>Pick one more.</b><br>") + "<b class='joined'>✓ " + esc(D.BY[id].n) + " joins you!</b>" + /* 0.56.0: tydelig bekræftelse (dommer nat 34) */ (D.BY[id].sea ? " <span style='color:#6fc3ff'>🌊 A drifter — never found in packs.</span>" : "") + (m ? " (A spare — melted into " + m + " ✦.)" : "") + (swapable(id) && S.deck.length >= 12 ? "" : "<br><span class='dim'>Add it to your deck under ‘Deck’.</span>");
            if (last) continueBtn(el);
            // 0.28.1: som ved vogterens fange — sæt den i decket med det samme (byt-arket), primærknappen står stadig sidst.
            if (swapable(id) && S.deck.length >= 12) {
              var sb = el.querySelector("#sbtns"), pb = h('<button class="btn sec freedbtn" aria-label="Put ' + esc(D.BY[id].n) + ' in your deck">Put ' + esc(D.BY[id].n) + " in your deck</button>");
              pb.onclick = function () { SFX.tap(); swapSheet(id, null); var t0 = setInterval(function () { if (!document.body.contains(pb)) return clearInterval(t0); if (!swapable(id)) { pb.disabled = true; pb.textContent = "✓ " + D.BY[id].n + " is in your deck"; clearInterval(t0); } }, 300); };
              sb.insertBefore(pb, sb.firstChild);
            }
          };
          box.firstChild.appendChild(w);
        });
      }, 700);
      return;
    }
    S.losses++; S.flames--; SFX.lose();
    var msg;
    if (keeperSaves()) msg = KEEPER + (recap || "");
    else if (S.flames <= 0) {
      T("progress", { step: "voyage_lost", reached: S.island, at: "sea" });
      S.island = 0; S.flames = E.maxFlames(S); S.runs++; S.voy = null;
      msg = "<h1 style='color:#b46bff'>The lantern goes out</h1><p style='text-align:center'>The wild spirits put out your last flame. The Dark takes the islands back, and the voyage must begin again.<br><br>But the spirits are still yours.</p>";
    } else msg = "<h1 style='color:#b46bff'>Driven off</h1><p style='text-align:center'>The wild spirits put out one of your flames.<br>" + S.flames + " flame" + (S.flames === 1 ? "" : "s") + " left. You sail on, shaken.</p>" + (recap || "");
    save();
    setTimeout(function () { modal(msg, [{ t: S.voy ? "Sail on" : "To the map", v: 1 }]).then(function () { if (S.voy) voyageScreen(); else home(); }); }, 500);
  }

  // 0.52.0 (dommer nat 32: "et nederlag i en vild kamp nulstiller sejladsen — frustrerende, før man har lært synergierne"):
  // den allerførste rejse får ÉN redning, når sidste flamme går ud. Tabet mærkes stadig (flammerne er væk), og spilleren får at vide, at det kun sker én gang.
  function keeperSaves() {
    if (S.flames > 0 || S.runs !== 1 || (S.sea || 0) || S.seen.keeper) return false;
    S.seen.keeper = 1; S.flames = 1; T("progress", { step: "keeper", reached: S.island }); return true;
  }
  var KEEPER = "<h1 style='color:#ffd27a'>The lantern gutters…</h1><p style='text-align:center'>Your last flame shrinks to a spark — and an old lighthouse keeper cups her hands around it. It lives.<br><b>1 flame left.</b> Your voyage goes on.</p><p class='quote'>“Only once, sailor. Next time the Dark takes the islands back.”</p>";

  // ---------- skibet (0.15.0): glimmer får et formål, og vejen til et nyt hav ----------
  // Mathias (18/11): "vildt meget glimmer og ikke så meget man kan bruge det på … rejse til nye steder".
  var SHIP = [
    { k: "glass", i: "🏮", n: "Lantern Glass", t: "+1 lantern life in every battle.", cost: [40, 90, 160] },
    { k: "wick", i: "🔥", n: "Spare Wick", t: "A 4th flame on every voyage.", cost: [150] },
    { k: "hull", i: "🪵", n: "Deep Hull", t: "Thick enough for deep water.", cost: [100], deep: 1 },
    { k: "sails", i: "⛵", n: "Storm Sails", t: "Catch the wind beyond the edge of the map.", cost: [150], deep: 1 },
    { k: "compass", i: "🧭", n: "Star Compass", t: "Points past the Black Lighthouse.", cost: [200], deep: 1, need: function () { return (S.bestDark || 0) >= 1; }, needT: "Light the Black Lighthouse first." },
  ];
  function shipLv(k) { return (S.ship && S.ship[k]) || 0; }
  function shipDeepReady() { return SHIP.every(function (u) { return !u.deep || shipLv(u.k) > 0; }); }
  function seasOpen() { return shipDeepReady(); }
  function nextCost(u) { var lv = shipLv(u.k); return lv < u.cost.length ? u.cost[lv] : 0; }
  function shipReady() { return SHIP.some(function (u) { var c = nextCost(u); return c && S.embers >= c && (!u.need || u.need()); }); }
  function boatSVG() {
    var on = function (k) { return shipLv(k) > 0; };
    return '<svg viewBox="0 0 120 70" class="boatsvg"><defs><radialGradient id="lg"><stop offset="0" stop-color="#fff6d8"/><stop offset="1" stop-color="#ffb347" stop-opacity="0"/></radialGradient></defs>' +
      '<path d="M0 58 Q15 54 30 58 T60 58 T90 58 T120 58 V70 H0Z" fill="#14204a"/>' +
      '<path d="M22 50 L98 50 L88 62 L32 62Z" fill="' + (on("hull") ? "#7a5a3a" : "#3a3a4a") + '" stroke="' + (on("hull") ? "#c9a86a" : "#555") + '" stroke-width="1"/>' +
      (on("hull") ? '<path d="M28 55 H92" stroke="#c9a86a" stroke-width=".6" stroke-dasharray="2 2"/>' : "") +
      '<rect x="59" y="12" width="2" height="38" fill="#c9a86a"/>' +
      (on("sails") ? '<path d="M61 14 Q84 28 61 46Z" fill="#eef0ff"/><path d="M59 16 Q40 30 59 44Z" fill="#dfe3ff"/>' : '<path d="M61 18 L72 34 L61 40Z" fill="#555a70" opacity=".7"/>') +
      (on("compass") ? '<circle cx="60" cy="9" r="3" fill="#fff1a8"/><path d="M60 5 L61 9 L60 13 L59 9Z" fill="#ff7a3d"/>' : "") +
      '<circle cx="36" cy="44" r="' + (6 + 3 * shipLv("glass")) + '" fill="url(#lg)" opacity="' + (0.35 + 0.2 * shipLv("glass")) + '"/><rect x="34" y="40" width="4" height="7" rx="1" fill="#ffd27a"/>' +
      (on("wick") ? '<circle cx="86" cy="45" r="5" fill="url(#lg)" opacity=".6"/><path d="M86 41 q2 3 0 5 q-2 -2 0 -5" fill="#ff9a3d"/>' : "") + "</svg>";
  }
  function shipScreen() {
    var parts = SHIP.filter(function (u) { return u.deep; }), have = parts.filter(function (u) { return shipLv(u.k); }).length;
    var el = h('<div class="screen ship"><div class="hud"><h2 style="margin:0">⚓ Your ship</h2><span class="pill" id="emb">✦ ' + S.embers + ' glimmer</span></div>' +
      '<div class="boatbox">' + boatSVG() + '</div>' +
      '<div class="goal">' + (have < parts.length ? "<b>Goal:</b> ready the ship for the <b style='color:var(--dyb)'>Deepreach</b> — a sea beyond the Black Lighthouse. <b>" + have + "/" + parts.length + "</b> parts" : "<b style='color:var(--dyb)'>Your ship can reach the Deepreach.</b>") + "</div>" +
      '<div class="ups"></div><div class="bottom" style="margin-top:8px"><button class="btn" id="back">Back</button></div></div>');
    var ups = el.querySelector(".ups");
    SHIP.forEach(function (u) {
      var lv = shipLv(u.k), c = nextCost(u), locked = c && u.need && !u.need(), maxed = !c;
      var lvTxt = u.cost.length > 1 ? " <span class='dim'>" + lv + "/" + u.cost.length + "</span>" : "";
      var row = h('<div class="up' + (maxed ? " done" : "") + (u.deep ? " deep" : "") + '"><span class="ui">' + u.i + '</span><div class="ut"><b>' + u.n + "</b>" + lvTxt + "<br><span class='dim'>" + (locked ? u.needT : u.t) + "</span></div>" +
        (maxed ? '<span class="built">Built ✓</span>' : '<button class="btn ubtn"' + (locked || S.embers < c ? " disabled" : "") + ">" + c + " ✦</button>") + "</div>");
      var bt = row.querySelector("button");
      if (bt) bt.onclick = function () {
        if (S.embers < c || locked) return;
        var wasReady = shipDeepReady();
        S.embers -= c; S.ship = S.ship || {}; S.ship[u.k] = lv + 1;
        if (u.k === "wick") S.flames = Math.min(E.maxFlames(S), S.flames + 1);
        save(); T("ship", { k: u.k, lv: lv + 1, cost: c });
        SFX.chime(); particles(row, ["#ffc861", "#fff1c9", "#ff9a3d"], 14, 90); bt.disabled = true;
        setTimeout(function () {
          shipScreen();
          if (!wasReady && shipDeepReady()) {
            T("progress", { step: "ship_ready" });
            modal("<h1 style='color:var(--dyb)'>The ship is ready</h1><div style='width:200px;margin:0 auto'>" + boatSVG() + "</div><p style='text-align:center'>Hull, sails and compass. For the first time, your boat can sail past the Black Lighthouse — into the <b style='color:var(--dyb)'>Deepreach</b>.</p><p class='dim' style='text-align:center;font-size:13px'>Your voyage on the Dark Sea is kept. You can sail back any time.</p>",
              [{ t: "Set sail!", v: 1 }, { t: "Later", v: 0, sec: true }]).then(function (v) { if (v) goSea(1); });
          }
        }, 450);
      };
      ups.appendChild(row);
    });
    if (seasOpen()) { var sb = h('<button class="btn sec" id="seas" style="margin-top:10px">🧭 Choose a sea</button>'); sb.onclick = function () { SFX.tap(); seasModal(); }; ups.appendChild(sb); }
    el.querySelector("#back").onclick = function () { SFX.tap(); home(); };
    show(el);
  }
  function seaProgress(k) { var o = k === S.sea ? S : S.seas && S.seas[k]; if (!o) return "Not yet visited"; return "Island " + (o.island + 1) + "/" + D.SEAS[k].islands.length + (o.dark ? " · Darkness " + ROMAN[o.dark] : ""); }
  function seasModal() {
    var btns = D.SEAS.map(function (sea, k) { return { t: (k === 0 ? "🏮 " : "🐚 ") + sea.n + "<br><small style='font-weight:400;opacity:.8'>" + seaProgress(k) + (k === S.sea ? " · you are here" : "") + "</small>", v: k, sec: k === S.sea, cls: "seabtn" }; });
    modal("<h2>🧭 Choose a sea</h2><p class='dim' style='text-align:center;font-size:14px'>Each sea keeps its own voyage — islands, flames and Darkness. Your spirits, deck and glimmer come with you.</p>", btns).then(function (v) { if (v !== S.sea) goSea(v); else home(); });
  }
  function goSea(k) {
    E.switchSea(S, k); save(); T("progress", { step: "sea", sea: k });
    SFX.sail(); home();
  }

  // ---------- start ----------
  load();
  if (!S) intro(); else home();
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(function () {});
  window.__ls = { get S() { return S; }, SFX: SFX, cardHTML: function (id, o) { return cardHTML(id, o); }, setMute: setMute, resetAudio: function () { OUT = null; } }; // til fejlsøgning i browseren
})();
