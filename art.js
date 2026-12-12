// Procedural ånde-kunst (0.7.0): hver ånd har sin egen form bygget af simple dele.
// window.ART(id, card, rng) → SVG-streng (viewBox 0 0 100 100). Ingen eksterne billeder.
(function (root) {
  var COL = { glod: ["#ffb347", "#ff6a2a", "#fff1c9", "#7a2a08"], taage: ["#9fd8ff", "#4a7dff", "#eaf6ff", "#1a2f6a"], rod: ["#8ff0a6", "#2f9c5a", "#eaffef", "#12401f"], dyb: ["#ffa8e8", "#c03aa8", "#ffe8fa", "#4a0f40"], dark: ["#8a7ab0", "#3a2a5a", "#d8ccff", "#0a0618"] };
  // Hver ånds opskrift: krop + ekstra dele.
  var FORM = {
    g1: ["orb:12", "flame"], g2: ["beast", "ears:round", "flame"], g3: ["runner", "trail"], g4: ["beast", "ears:point", "tail", "flame"],
    g5: ["drop", "arms:fire"], g6: ["beast:big", "ears:point", "crown"], g7: ["orb:17", "rays"], g8: ["orb:13", "horns", "wings:small"],
    g9: ["drop", "horns", "trumpet"],
    t1: ["orb:12", "veil"], t2: ["eel"], t3: ["bird"], t4: ["ray"], t5: ["drop", "hood", "mask"], t6: ["drop", "hood", "moon"],
    t7: ["orb:18", "tentacles", "waves"], t8: ["lantern"], t9: ["fish", "crest"],
    r1: ["orb:11", "sprout"], r2: ["beetle"], r3: ["snake", "sprout"], r4: ["orb:13", "fountain"], r5: ["beast", "antlers"],
    r6: ["tree"], r7: ["seed", "sprout", "rings"], r8: ["block", "sprout", "shield"], r9: ["willow"],
    g10: ["bird", "flame"], g11: ["orb:15", "crest", "flame"], g12: ["beast", "ears:round", "tail", "rays"], g13: ["beast:big", "horns", "flame", "rings"],
    t10: ["orb:10", "tentacles"], t11: ["beetle", "veil"], t12: ["fish", "veil", "rings"], t13: ["drop", "hood", "tentacles"],
    r10: ["orb:10", "sprout", "ears:round"], r11: ["beast", "horns", "sprout"], r12: ["orb:13", "cap", "sprout"], r13: ["beast:big", "ears:round", "shield"],
    n1: ["orb:10", "moth"], n2: ["drop", "hood", "lamp"], n3: ["fish", "lure"],
    s1: ["orb:13", "flame", "veil", "star"], s2: ["orb:11", "lamp", "sprout", "star"], s3: ["tree", "flame", "star"], s4: ["seed", "sprout", "star"],
    s5: ["drop", "flame", "star"], s6: ["eel", "horns", "flame", "star"], s7: ["beast", "antlers", "flame", "star"], s8: ["orb:12", "cap", "star"],
    s9: ["bird", "flame", "star"], s10: ["orb:14", "moon", "waves", "star"], s11: ["willow", "veil", "star"], s12: ["beast:big", "antlers", "rings", "star"],
    s13: ["orb:17", "rays", "crown", "star"],
    x1: ["orb:10", "lure", "bubbles"], x2: ["orb:13", "tentacles", "bubbles"], x3: ["fish", "rings", "bubbles"], x4: ["orb:12", "sprout", "crest", "bubbles"],
    x5: ["beast", "lure", "bubbles"], x6: ["fish", "lure", "horns", "bubbles"], x7: ["fish", "veil", "bubbles"], x8: ["beetle", "rays", "bubbles"],
    x9: ["drop", "hood", "waves", "bubbles"], x10: ["eel", "flame", "bubbles"], x11: ["drop", "hood", "trumpet", "bubbles"], x12: ["ray", "rings", "bubbles"],
    x13: ["tree", "tentacles", "bubbles"], x14: ["orb:18", "tentacles", "rays", "crown", "bubbles"],
    // Vogterne (0.16.2): portrætter i kampens top-bjælke
    w_gull: ["bird", "crest"], w_witch: ["drop", "hood", "sprout", "lamp"], w_reeve: ["beast:big", "ears:point", "horns", "flame"], w_twins: ["orb:13", "horns", "rays"],
    w_pilot: ["drop", "hood", "mask", "lamp"], w_king: ["orb:15", "tentacles", "crown"], w_dark: ["orb:17", "tentacles", "horns", "crown"],
    w_heron: ["bird", "crest", "bubbles"], w_choir: ["drop", "hood", "trumpet", "bubbles"], w_gulper: ["fish", "lure", "horns", "bubbles"],
    w_queen: ["tree", "crown", "bubbles"], w_dreamer: ["orb:18", "tentacles", "rays", "bubbles"],
    d1: ["drop", "hood", "veil"], d2: ["fish", "crown"], d3: ["bird", "rays"], d4: ["ray", "waves"], d5: ["drop", "hood", "lamp", "waves"], d6: ["orb:16", "rays", "crown"],
  };
  function f(n) { return n.toFixed(1); }
  function eyes(cx, cy, s, r) {
    var dx = s * (0.32 + r() * 0.1), er = Math.max(1.8, s * 0.13), sleepy = r() < 0.2;
    var e = function (x) {
      return sleepy ? '<path d="M' + f(x - er) + " " + f(cy) + " q" + f(er) + " " + f(er * 0.9) + " " + f(er * 2) + ' 0" stroke="#1a1030" stroke-width="1.6" fill="none" stroke-linecap="round"/>'
        : '<ellipse cx="' + f(x) + '" cy="' + f(cy) + '" rx="' + f(er) + '" ry="' + f(er * 1.3) + '" fill="#1a1030"/><circle cx="' + f(x + er * 0.35) + '" cy="' + f(cy - er * 0.45) + '" r="' + f(er * 0.38) + '" fill="#fff"/>';
    };
    return e(cx - dx) + e(cx + dx);
  }
  // 0.16.2: ansigtet giver personlighed — mund (smil, "o", hugtand for slugere, kattemund), kinder og et blankt lys på kroppen.
  function face(x, y, s, c, r) {
    var my = y + s * 0.42, w = Math.max(2.2, s * 0.22), o = "", k = r();
    var style = c.kw && c.kw.sluger ? "fang" : k < 0.45 ? "smile" : k < 0.65 ? "o" : k < 0.85 ? "cat" : "none";
    if (style === "smile") o += '<path d="M' + f(x - w) + " " + f(my) + " q" + f(w) + " " + f(w * 0.8) + " " + f(w * 2) + ' 0" stroke="#1a1030" stroke-width="1.3" fill="none" stroke-linecap="round"/>';
    else if (style === "o") o += '<ellipse cx="' + f(x) + '" cy="' + f(my + 0.6) + '" rx="' + f(w * 0.42) + '" ry="' + f(w * 0.55) + '" fill="#1a1030"/><ellipse cx="' + f(x) + '" cy="' + f(my + 1.1) + '" rx="' + f(w * 0.25) + '" ry="' + f(w * 0.2) + '" fill="#ff7a8a"/>';
    else if (style === "cat") o += '<path d="M' + f(x - w) + " " + f(my) + " q" + f(w * 0.5) + " " + f(w * 0.7) + " " + f(w) + " 0 q" + f(w * 0.5) + " " + f(w * 0.7) + " " + f(w) + ' 0" stroke="#1a1030" stroke-width="1.2" fill="none" stroke-linecap="round"/>';
    else if (style === "fang") o += '<path d="M' + f(x - w * 1.1) + " " + f(my - 0.4) + " q" + f(w * 1.1) + " " + f(w * 1.1) + " " + f(w * 2.2) + ' 0z" fill="#1a1030"/><path d="M' + f(x - w * 0.6) + " " + f(my) + " l" + f(w * 0.3) + " " + f(w * 0.6) + " l" + f(w * 0.3) + " " + f(-w * 0.55) + "z M" + f(x + w * 0.6) + " " + f(my) + " l" + f(-w * 0.3) + " " + f(w * 0.6) + " l" + f(-w * 0.3) + " " + f(-w * 0.55) + 'z" fill="#fff"/>';
    if (c.r === "c" || c.r === "u" ? r() < 0.7 : r() < 0.3) { var cx2 = s * 0.55; o += '<ellipse cx="' + f(x - cx2) + '" cy="' + f(y + s * 0.3) + '" rx="' + f(s * 0.14) + '" ry="' + f(s * 0.09) + '" fill="#ff7a9a" opacity=".45"/><ellipse cx="' + f(x + cx2) + '" cy="' + f(y + s * 0.3) + '" rx="' + f(s * 0.14) + '" ry="' + f(s * 0.09) + '" fill="#ff7a9a" opacity=".45"/>'; }
    o += '<ellipse cx="' + f(x - s * 0.5) + '" cy="' + f(y - s * 0.42) + '" rx="' + f(s * 0.2) + '" ry="' + f(s * 0.12) + '" transform="rotate(-30 ' + f(x - s * 0.5) + " " + f(y - s * 0.42) + ')" fill="#fff" opacity=".55"/>';
    return o;
  }
  function build(id, c, r) {
    // Twin-lys (Starfall): kroppen glider fra det ene lys til det andet; "*" = stjernelys.
    var col = c.el2 === "*" ? ["#fff1a8", "#b48bff", "#ffffff", "#3a2a6a"] : c.el2 ? [COL[c.el][0], COL[c.el2][1], COL[c.el][2], COL[c.el2][3]] : COL[c.el], B = "url(#b" + id + ")", st = ' stroke="' + col[3] + '" stroke-width="1.2" stroke-opacity=".55"';
    var parts = FORM[id] || ["orb:14"], back = "", body = "", front = "", cx = 50, cy = 56, s = 14, eyeY = 52;
    parts.forEach(function (p) {
      var k = p.split(":"), n = k[0], a = k[1];
      if (n === "orb") { s = +a; body += '<circle cx="50" cy="56" r="' + s + '" fill="' + B + '"' + st + "/>"; eyeY = 54; }
      else if (n === "drop") { s = 15; body += '<path d="M50 30 C66 46 66 72 50 72 C34 72 34 46 50 30Z" fill="' + B + '"' + st + "/>"; eyeY = 56; }
      else if (n === "beast") {
        s = a === "big" ? 17 : 14;
        back += [36, 44, 56, 64].map(function (x) { return '<rect x="' + (x - 2.5) + '" y="' + (62 + s * 0.3) + '" width="5" height="' + (8 + s * 0.2) + '" rx="2.5" fill="' + col[1] + '"/>'; }).join("");
        body += '<ellipse cx="50" cy="58" rx="' + (s * 1.25) + '" ry="' + s + '" fill="' + B + '"' + st + "/>"; eyeY = 54;
      }
      else if (n === "runner") {
        s = 12; back += '<path d="M38 66 l-6 10 M46 68 l2 11 M56 68 l-3 11 M63 65 l7 9" stroke="' + col[1] + '" stroke-width="4" stroke-linecap="round"/>';
        body += '<ellipse cx="50" cy="58" rx="19" ry="11" fill="' + B + '"' + st + ' transform="rotate(-12 50 58)"/>'; eyeY = 54; cx = 56;
      }
      else if (n === "eel") {
        s = 11; body += '<path d="M18 70 C30 40 44 80 58 52 S80 36 84 46" stroke="' + col[0] + '" stroke-width="14" fill="none" stroke-linecap="round"/>' +
          '<path d="M28 58 l-6 -8 M44 66 l2 -10 M60 50 l-2 -10" stroke="' + col[1] + '" stroke-width="3" stroke-linecap="round"/>';
        front += eyes(80, 44, 9, r); eyeY = -99; return;
      }
      else if (n === "bird") {
        s = 12; back += '<path d="M48 54 C34 30 18 36 8 30 C20 50 32 60 48 60Z M52 54 C66 30 82 36 92 30 C80 50 68 60 52 60Z" fill="' + col[0] + '" opacity=".9"' + st + "/>";
        body += '<ellipse cx="50" cy="58" rx="11" ry="13" fill="' + B + '"' + st + '/><path d="M47 60 l3 6 l3 -6z" fill="#ffd27a"/>'; eyeY = 53;
      }
      else if (n === "ray") {
        s = 12; back += '<path d="M50 62 C56 78 70 86 84 90" stroke="' + col[1] + '" stroke-width="3" fill="none" stroke-linecap="round"/>';
        body += '<path d="M50 36 C60 46 86 50 92 56 C78 62 60 64 50 72 C40 64 22 62 8 56 C14 50 40 46 50 36Z" fill="' + B + '"' + st + "/>"; eyeY = 54;
      }
      else if (n === "fish") {
        s = 13; back += '<path d="M66 56 l18 -12 l-4 12 l4 12z" fill="' + col[1] + '"/>';
        body += '<ellipse cx="46" cy="56" rx="22" ry="14" fill="' + B + '"' + st + '/><path d="M40 44 q8 -10 16 0" fill="' + col[1] + '"/>'; eyeY = 52; cx = 40;
      }
      else if (n === "snake") {
        s = 10; body += '<path d="M76 78 C52 84 28 76 38 62 S70 52 58 38" stroke="' + col[0] + '" stroke-width="12" fill="none" stroke-linecap="round"/>' +
          '<path d="M76 78 C52 84 28 76 38 62 S70 52 58 38" stroke="' + col[1] + '" stroke-width="3" stroke-dasharray="2 5" fill="none"/>';
        front += '<circle cx="57" cy="36" r="9" fill="' + B + '"' + st + "/>" + eyes(57, 35, 8, r) + '<path d="M57 44 l0 5 l-2 2 M57 49 l2 2" stroke="#ff4a6a" stroke-width="1.2" fill="none"/>'; eyeY = -99; return;
      }
      else if (n === "beetle") {
        s = 15; back += [0, 1, 2].map(function (i) { var y = 54 + i * 9; return '<path d="M30 ' + y + " l-10 4 M70 " + y + ' l10 4" stroke="' + col[3] + '" stroke-width="3" stroke-linecap="round"/>'; }).join("") +
          '<path d="M44 36 q-4 -10 -10 -12 M56 36 q4 -10 10 -12" stroke="' + col[3] + '" stroke-width="2" fill="none"/>';
        body += '<ellipse cx="50" cy="62" rx="20" ry="18" fill="' + B + '"' + st + '/><path d="M50 46 L50 80" stroke="' + col[3] + '" stroke-width="1.5" stroke-opacity=".6"/>' +
          '<circle cx="50" cy="42" r="9" fill="' + col[1] + '"' + st + "/>";
        front += eyes(50, 41, 9, r); eyeY = -99; return;
      }
      else if (n === "block") { s = 14; body += '<rect x="32" y="40" width="36" height="34" rx="9" fill="' + B + '"' + st + "/>"; eyeY = 53; }
      else if (n === "seed") { s = 12; body += '<path d="M50 38 C66 48 62 76 50 76 C38 76 34 48 50 38Z" fill="' + B + '"' + st + '/><path d="M50 44 L50 72" stroke="' + col[1] + '" stroke-width="1.4"/>'; eyeY = 60; }
      else if (n === "lantern") {
        s = 12; body += '<path d="M42 28 q8 -8 16 0" stroke="#c9a86a" stroke-width="2" fill="none"/><rect x="36" y="32" width="28" height="6" rx="2" fill="#c9a86a"/>' +
          '<rect x="38" y="38" width="24" height="30" rx="6" fill="' + B + '"' + st + '/><rect x="36" y="68" width="28" height="5" rx="2" fill="#c9a86a"/>'; eyeY = 52;
      }
      else if (n === "tree") {
        s = 16; back += '<rect x="44" y="58" width="12" height="28" rx="3" fill="#6a4a2a"/><path d="M44 84 l-8 4 M56 84 l8 4" stroke="#6a4a2a" stroke-width="3" stroke-linecap="round"/>';
        body += '<circle cx="34" cy="46" r="15" fill="' + col[1] + '"/><circle cx="66" cy="46" r="15" fill="' + col[1] + '"/><circle cx="50" cy="38" r="20" fill="' + B + '"' + st + "/>"; eyeY = 40;
      }
      else if (n === "willow") {
        s = 15; back += '<rect x="45" y="52" width="10" height="32" rx="3" fill="#6a4a2a"/>';
        body += '<ellipse cx="50" cy="40" rx="24" ry="16" fill="' + B + '"' + st + "/>" +
          [24, 32, 40, 60, 68, 76].map(function (x, i) { return '<path d="M' + x + ' 46 q' + (i < 3 ? -3 : 3) + " 16 " + (i < 3 ? -1 : 1) + ' 30" stroke="' + col[1] + '" stroke-width="2.4" fill="none" stroke-linecap="round"/>'; }).join("");
        eyeY = 40;
      }
      // tilbehør
      else if (n === "flame") { var fy = cy - s - 2; back += '<path d="M' + (cx - 7) + " " + (fy + 6) + " C" + (cx - 8) + " " + (fy - 6) + " " + (cx - 1) + " " + (fy - 8) + " " + cx + " " + (fy - 16) + " C" + (cx + 4) + " " + (fy - 8) + " " + (cx + 9) + " " + (fy - 4) + " " + (cx + 7) + " " + (fy + 6) + 'Z" fill="' + col[1] + '" class="flick"/>'; }
      else if (n === "ears") { var pt = a === "point"; back += '<path d="' + (pt ? "M34 48 l-4 -16 l12 10z M66 48 l4 -16 l-12 10z" : "") + '" fill="' + col[1] + '"/>' + (pt ? "" : '<circle cx="35" cy="44" r="6" fill="' + col[1] + '"/><circle cx="65" cy="44" r="6" fill="' + col[1] + '"/>'); }
      else if (n === "tail") { back += '<path d="M66 62 C80 60 84 48 80 40" stroke="' + col[1] + '" stroke-width="6" fill="none" stroke-linecap="round"/>'; }
      else if (n === "antlers") { back += '<path d="M40 46 L32 26 M35 33 L26 30 M33 28 L36 18 M60 46 L68 26 M65 33 L74 30 M67 28 L64 18" stroke="#d8c8a8" stroke-width="3" stroke-linecap="round" fill="none"/>'; }
      else if (n === "trail") { back += '<path d="M30 52 l-18 -4 M30 58 l-22 0 M30 64 l-16 4" stroke="' + col[0] + '" stroke-width="2.4" stroke-linecap="round" opacity=".7"/>'; }
      else if (n === "arms") { front += '<path d="M36 58 l-12 -6 M64 58 l12 -6" stroke="' + col[1] + '" stroke-width="4" stroke-linecap="round"/><circle cx="22" cy="50" r="5" fill="#fff1c9"/><circle cx="78" cy="50" r="5" fill="#fff1c9"/>'; }
      else if (n === "crown") { front += '<path d="M38 ' + (cy - s - 1) + " l3 -10 l5 6 l4 -9 l4 9 l5 -6 l3 10z" + '" fill="#ffd27a" stroke="#9a5f17" stroke-width=".8"/>'; }
      else if (n === "rays") { back += Array.from({ length: 12 }, function (_, i) { var t = i / 12 * Math.PI * 2; return '<path d="M' + f(50 + Math.cos(t) * 21) + " " + f(56 + Math.sin(t) * 21) + " L" + f(50 + Math.cos(t) * 31) + " " + f(56 + Math.sin(t) * 31) + '" stroke="' + col[0] + '" stroke-width="3" stroke-linecap="round"/>'; }).join(""); }
      else if (n === "horns") { var hy = (FORM[id][0] === "drop" ? 36 : 46); back += '<path d="M42 ' + hy + " q-8 -4 -8 -14 q4 6 12 8z M58 " + hy + ' q8 -4 8 -14 q-4 6 -12 8z" fill="' + col[3] + '"/>'; }
      else if (n === "wings") { back += '<path d="M38 54 q-14 -14 -24 -4 q10 2 24 12z M62 54 q14 -14 24 -4 q-10 2 -24 12z" fill="' + col[0] + '" opacity=".85"/>'; }
      else if (n === "trumpet") { front += '<path d="M60 62 l16 -8 l4 -6 l2 14 l-6 -2 l-16 6z" fill="#ffd27a" stroke="#9a5f17" stroke-width=".8"/>'; }
      else if (n === "veil") { back += '<path d="M50 34 C76 40 74 80 62 84 L50 76 L38 84 C26 80 24 40 50 34Z" fill="' + col[2] + '" opacity=".35"/>'; }
      else if (n === "hood") { front += '<path d="M34 54 C34 30 66 30 66 54 C62 44 38 44 34 54Z" fill="' + col[3] + '" opacity=".9"/>'; }
      else if (n === "mask") { front += '<rect x="38" y="52" width="24" height="7" rx="3.5" fill="#1a1030" opacity=".85"/>'; eyeY = -99; front += '<circle cx="44" cy="55.5" r="1.6" fill="#eaf6ff"/><circle cx="56" cy="55.5" r="1.6" fill="#eaf6ff"/>'; }
      else if (n === "moon") { back += '<path d="M74 20 a10 10 0 1 0 8 16 a8 8 0 1 1 -8 -16z" fill="#eaf6ff"/>'; }
      else if (n === "tentacles") { back += [0, 1, 2, 3, 4].map(function (i) { var x = 30 + i * 10; return '<path d="M' + x + " 66 q" + (i % 2 ? 6 : -6) + " 12 " + (i % 2 ? -2 : 2) + ' 24" stroke="' + col[1] + '" stroke-width="4" fill="none" stroke-linecap="round"/>'; }).join(""); }
      else if (n === "waves") { front += '<path d="M30 34 q5 -6 10 0 t10 0 t10 0 t10 0" stroke="' + col[2] + '" stroke-width="2.4" fill="none"/>'; }
      else if (n === "crest") { back += '<path d="M30 46 q10 -16 24 -8 q-6 0 -8 6" fill="' + col[2] + '" opacity=".8"/>'; }
      else if (n === "sprout") { var sy = parts[0] === "block" ? 40 : parts[0] === "snake" ? 76 : cy - s; back += '<path d="M50 ' + (sy + 2) + " L50 " + (sy - 9) + '" stroke="#2f7a3a" stroke-width="2"/><path d="M50 ' + (sy - 6) + " q-10 -8 -14 0 q8 4 14 0z M50 " + (sy - 9) + ' q10 -8 14 0 q-8 4 -14 0z" fill="#8ff0a6"/>'; }
      else if (n === "fountain") { back += '<path d="M50 42 q-10 -18 -18 -6 M50 42 q10 -18 18 -6 M50 42 l0 -14" stroke="' + col[2] + '" stroke-width="2" fill="none" stroke-linecap="round"/><circle cx="32" cy="38" r="2" fill="#9fd8ff"/><circle cx="68" cy="38" r="2" fill="#9fd8ff"/><circle cx="50" cy="26" r="2" fill="#9fd8ff"/>'; }
      else if (n === "rings") { back += '<circle cx="50" cy="58" r="26" fill="none" stroke="' + col[2] + '" stroke-width=".8" opacity=".6"/><circle cx="50" cy="58" r="33" fill="none" stroke="' + col[2] + '" stroke-width=".6" opacity=".4"/>'; }
      else if (n === "shield") { front += '<path d="M60 58 l12 -2 l0 10 q-2 8 -6 10 q-4 -2 -6 -10z" fill="#c9a86a" stroke="#6a4a2a" stroke-width=".8"/>'; }
      else if (n === "moth") { back += '<path d="M48 54 C30 30 14 40 20 54 C14 66 30 74 48 60Z M52 54 C70 30 86 40 80 54 C86 66 70 74 52 60Z" fill="' + col[0] + '" opacity=".8"/><circle cx="28" cy="48" r="4" fill="' + col[2] + '"/><circle cx="72" cy="48" r="4" fill="' + col[2] + '"/>'; }
      else if (n === "bubbles") { front += '<circle cx="18" cy="30" r="3" fill="none" stroke="#ffd0f2" stroke-width="1" opacity=".8"/><circle cx="24" cy="20" r="1.8" fill="none" stroke="#ffd0f2" stroke-width=".8" opacity=".7"/><circle cx="82" cy="26" r="2.4" fill="none" stroke="#ffd0f2" stroke-width=".9" opacity=".75"/><circle cx="20" cy="30" r="5" fill="#f06bd0" opacity=".15"/>'; }
      else if (n === "star") { front += '<path d="M50 9 l2.6 5.6 l6 .7 l-4.5 4.1 l1.3 6 l-5.4 -3.1 l-5.4 3.1 l1.3 -6 l-4.5 -4.1 l6 -.7z" fill="#fff1a8" stroke="#c9a2ff" stroke-width=".8"/><circle cx="50" cy="17" r="11" fill="#fff1a8" opacity=".18"/>'; }
      else if (n === "cap") { front += '<path d="M28 50 C30 28 70 28 72 50 Q50 44 28 50Z" fill="' + col[1] + '"' + st + '/>' + [[40, 40], [52, 35], [62, 43]].map(function (q) { return '<circle cx="' + q[0] + '" cy="' + q[1] + '" r="2.6" fill="' + col[2] + '" opacity=".85"/>'; }).join(""); eyeY = 60; }
      else if (n === "lamp") { front += '<path d="M66 60 l0 -6" stroke="#c9a86a" stroke-width="1.4"/><rect x="62" y="60" width="9" height="11" rx="2" fill="#ffd27a" stroke="#9a5f17" stroke-width=".8"/>'; }
      else if (n === "lure") { back += '<path d="M44 44 q-2 -16 -14 -18" stroke="' + col[3] + '" stroke-width="1.6" fill="none"/><circle cx="29" cy="26" r="4" fill="#fff1a8"/><circle cx="29" cy="26" r="9" fill="#fff1a8" opacity=".25"/>'; front += '<path d="M28 60 l4 -3 l4 3 l4 -3 l4 3" stroke="#eaf6ff" stroke-width="1.2" fill="none"/>'; }
    });
    var eye = eyeY > 0 ? eyes(cx, eyeY, s, r) + face(cx, eyeY, s, c, r) : "";
    // 0.16.0: kortets nye udtryk — et levested bag ånden, en mørk "blæk"-kontur rundt om figuren (læsbar i lille størrelse),
    // skygge på jorden, glorie bag sjældne. Alt er stadig ren SVG uden filtre (billigt på telefoner).
    var fig = back + body + front;
    var halo = c.r === "m" || c.r === "r" ? '<circle cx="50" cy="56" r="34" fill="url(#g' + id + ')"/>' +
      '<circle cx="50" cy="56" r="40" fill="none" stroke="' + (c.r === "m" ? "#e2b4ff" : "#ffd27a") + '" stroke-width="1" stroke-dasharray="2 4" opacity=".7"' + (c.r === "m" ? ' class="spin"' : "") + "/>" : "";
    var sparkles = c.r === "r" || c.r === "m" ? [[14, 18], [86, 24], [16, 70], [86, 66]].map(function (p) { return '<path d="M' + p[0] + " " + (p[1] - 4) + " l1.2 2.8 l2.8 1.2 l-2.8 1.2 l-1.2 2.8 l-1.2 -2.8 l-2.8 -1.2 l2.8 -1.2z" + '" fill="' + (c.r === "m" ? "#f1d8ff" : "#fff1c2") + '"/>'; }).join("") : "";
    var hc = c.r === "m" ? "#e2b4ff" : "#ffd27a";
    return '<svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice"><defs><radialGradient id="b' + id + '" cx="40%" cy="35%"><stop offset="0" stop-color="' + col[2] + '"/><stop offset=".55" stop-color="' + col[0] + '"/><stop offset="1" stop-color="' + col[1] + '"/></radialGradient>' +
      '<radialGradient id="g' + id + '"><stop offset="0" stop-color="' + hc + '" stop-opacity=".55"/><stop offset=".6" stop-color="' + hc + '" stop-opacity=".18"/><stop offset="1" stop-color="' + hc + '" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="h' + id + '"><stop offset="0" stop-color="' + col[0] + '" stop-opacity=".45"/><stop offset="1" stop-color="' + col[0] + '" stop-opacity="0"/></radialGradient>' + HAB.defs(id, c) + "</defs>" +
      HAB.draw(id, c, r) + '<circle cx="50" cy="56" r="40" fill="url(#h' + id + ')"/>' + halo +
      '<ellipse cx="50" cy="88" rx="24" ry="4.5" fill="#000" opacity=".35"/>' +
      '<g transform="translate(50 62) scale(1.15) translate(-50 -62)">' + ink(fig) + fig + eye + "</g>" + sparkles +
      '<rect width="100" height="100" fill="url(#v' + id + ')"/></svg>';
  }
  // Mørk kontur: en kopi af figuren i blæk, lidt tykkere, lagt bagved. Gennemsigtige slør/ringe springes over.
  var INK = "#140b22";
  function ink(m) {
    var outl = m.replace(/<(path|circle|ellipse|rect)\b([^>]*?)\/>/g, function (all, tag, at) {
      var op = /\bopacity="([\d.]+)"/.exec(at); if (op && +op[1] < 0.7) return "";
      var fill = /\bfill="([^"]*)"/.exec(at), sw = /stroke-width="([\d.]+)"/.exec(at), w = sw ? +sw[1] : 0;
      if (fill && fill[1] === "none" && w < 1.3) return "";
      var rest = at.replace(/\s(fill|stroke|stroke-width|stroke-opacity|opacity|stroke-dasharray)="[^"]*"/g, "");
      if (fill && fill[1] === "none") return "<" + tag + rest + ' fill="none" stroke-width="' + (w + 3.4) + '"/>';
      return "<" + tag + rest + ' fill="' + INK + '" stroke-width="' + (w + 3.4) + '"/>';
    });
    return '<g stroke="' + INK + '" stroke-linejoin="round" stroke-linecap="round" opacity=".92">' + outl + "</g>";
  }
  // Levesteder: hvert lys har sit eget sted i verden. Seedet pr. kort, så hvert kort er en smule anderledes.
  var HAB = {
    pal: {
      glod: ["#2a0a14", "#6a1c1a", "#d0602a", "#ffcf7a", "#1e0709"], taage: ["#060f2a", "#13306a", "#3d74b0", "#bfe3ff", "#050b1c"],
      rod: ["#04160d", "#0f3d22", "#2f7d47", "#c8f5a8", "#03110a"], dyb: ["#1c0626", "#3e0f4c", "#8a2a7e", "#ffb3ec", "#0b0312"],
      star: ["#0a0828", "#231a5a", "#5a3e9a", "#fff1a8", "#06041a"]
    },
    key: function (c) { return c.set === 2 || c.el === "dark" ? "star" : c.el; },
    defs: function (id, c) {
      var P = HAB.pal[HAB.key(c)];
      return '<linearGradient id="s' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + P[0] + '"/><stop offset=".55" stop-color="' + P[1] + '"/><stop offset=".78" stop-color="' + P[2] + '"/><stop offset="1" stop-color="' + P[1] + '"/></linearGradient>' +
        '<radialGradient id="v' + id + '" cx="50%" cy="48%" r="65%"><stop offset=".62" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></radialGradient>';
    },
    draw: function (id, c, r) {
      var k = HAB.key(c), P = HAB.pal[k], o = '<rect width="100" height="100" fill="url(#s' + id + ')"/>', i, x, y;
      function rnd(a, b) { return a + r() * (b - a); }
      if (k === "glod") { // gloende klipper og stigende gløder
        o += '<circle cx="' + f(rnd(25, 75)) + '" cy="74" r="30" fill="' + P[3] + '" opacity=".22"/>';
        o += '<path d="M0 78 L' + f(rnd(8, 18)) + " " + f(rnd(58, 66)) + " L" + f(rnd(24, 32)) + " " + f(rnd(68, 74)) + " L" + f(rnd(38, 46)) + " " + f(rnd(60, 68)) + " L" + f(rnd(58, 64)) + " " + f(rnd(70, 76)) + " L" + f(rnd(72, 82)) + " " + f(rnd(56, 64)) + ' L100 70 L100 100 L0 100Z" fill="' + P[4] + '" opacity=".85"/>';
        o += '<path d="M0 86 Q30 80 50 86 T100 84 L100 100 L0 100Z" fill="' + P[4] + '"/>';
        for (i = 0; i < 9; i++) { x = rnd(4, 96); y = rnd(8, 80); o += '<circle cx="' + f(x) + '" cy="' + f(y) + '" r="' + f(rnd(0.6, 1.6)) + '" fill="' + (i % 3 ? "#ffb347" : "#fff1c9") + '" opacity="' + f(rnd(0.4, 0.9)) + '"/>'; }
      } else if (k === "taage") { // måne, tågebånd og hav
        x = rnd(18, 82); o += '<circle cx="' + f(x) + '" cy="' + f(rnd(14, 24)) + '" r="9" fill="' + P[3] + '" opacity=".75"/><circle cx="' + f(x) + '" cy="20" r="18" fill="' + P[3] + '" opacity=".1"/>';
        for (i = 0; i < 14; i++) o += '<circle cx="' + f(rnd(2, 98)) + '" cy="' + f(rnd(3, 45)) + '" r="' + f(rnd(0.3, 0.8)) + '" fill="#eaf6ff" opacity="' + f(rnd(0.3, 0.8)) + '"/>';
        o += '<path d="M0 80 Q25 76 50 80 T100 79 L100 100 L0 100Z" fill="' + P[4] + '"/>';
        for (i = 0; i < 3; i++) o += '<path d="M' + f(rnd(0, 30)) + " " + f(84 + i * 5) + " q6 -2.5 12 0 t12 0" + '" stroke="' + P[2] + '" stroke-width="1" fill="none" opacity=".6"/>';
        for (i = 0; i < 3; i++) o += '<ellipse cx="' + f(rnd(10, 90)) + '" cy="' + f(rnd(52, 80)) + '" rx="' + f(rnd(26, 40)) + '" ry="' + f(rnd(3, 5)) + '" fill="' + P[3] + '" opacity=".13"/>';
      } else if (k === "rod") { // skovlysning: stammer, lysstriber, bregner, ildfluer
        o += '<path d="M30 0 L44 0 L70 100 L40 100Z" fill="' + P[3] + '" opacity=".08"/><path d="M58 0 L64 0 L86 100 L72 100Z" fill="' + P[3] + '" opacity=".06"/>';
        [[rnd(2, 10), rnd(5, 8)], [rnd(84, 92), rnd(6, 9)], [rnd(16, 22), rnd(2, 4)]].forEach(function (t, j) { o += '<rect x="' + f(t[0]) + '" y="0" width="' + f(t[1]) + '" height="100" fill="' + P[4] + '" opacity="' + (j === 2 ? ".55" : ".9") + '"/>'; });
        o += '<path d="M0 84 Q20 76 40 82 T80 80 T100 82 L100 100 L0 100Z" fill="' + P[4] + '"/>';
        for (i = 0; i < 6; i++) { x = rnd(0, 100); o += '<path d="M' + f(x) + " 92 q-4 -8 -9 -9 M" + f(x) + " 92 q3 -9 8 -10 M" + f(x) + ' 92 l0 -11" stroke="' + P[2] + '" stroke-width="1.4" fill="none" opacity=".7"/>'; }
        for (i = 0; i < 6; i++) o += '<circle cx="' + f(rnd(6, 94)) + '" cy="' + f(rnd(14, 76)) + '" r="' + f(rnd(0.7, 1.3)) + '" fill="#eaffb0" opacity="' + f(rnd(0.5, 0.95)) + '"/>';
      } else if (k === "dyb") { // dybhavet: lys fra oven, tang, bobler, morild
        o += '<path d="M30 0 L42 0 L56 100 L22 100Z" fill="' + P[3] + '" opacity=".07"/><path d="M60 0 L66 0 L84 100 L66 100Z" fill="' + P[3] + '" opacity=".05"/>';
        for (i = 0; i < 4; i++) { x = i < 2 ? rnd(2, 16) : rnd(84, 98); o += '<path d="M' + f(x) + " 100 q" + f(rnd(-6, 6)) + " -14 0 -26 t" + f(rnd(-5, 5)) + ' -26" stroke="' + P[4] + '" stroke-width="' + f(rnd(2.5, 4)) + '" fill="none" stroke-linecap="round"/>'; }
        o += '<path d="M0 88 Q50 82 100 88 L100 100 L0 100Z" fill="' + P[4] + '"/>';
        for (i = 0; i < 10; i++) o += '<circle cx="' + f(rnd(4, 96)) + '" cy="' + f(rnd(6, 86)) + '" r="' + f(rnd(0.5, 1.2)) + '" fill="' + (i % 2 ? "#ffb3ec" : "#9ff6ff") + '" opacity="' + f(rnd(0.4, 0.9)) + '"/>';
      } else { // stjernefald: stjernehimmel med et lille stjernebillede
        for (i = 0; i < 22; i++) o += '<circle cx="' + f(rnd(2, 98)) + '" cy="' + f(rnd(2, 70)) + '" r="' + f(rnd(0.3, 0.9)) + '" fill="#fff8d8" opacity="' + f(rnd(0.35, 0.95)) + '"/>';
        var pts = []; for (i = 0; i < 4; i++) pts.push([rnd(8, 92), rnd(8, 34)]);
        o += '<path d="M' + pts.map(function (q) { return f(q[0]) + " " + f(q[1]); }).join(" L") + '" stroke="#c9a2ff" stroke-width=".5" fill="none" opacity=".6"/>' + pts.map(function (q) { return '<circle cx="' + f(q[0]) + '" cy="' + f(q[1]) + '" r="1.1" fill="#fff1a8"/>'; }).join("");
        var e1 = (COL[c.el] || COL.glod)[1], e2 = c.el2 && c.el2 !== "*" ? COL[c.el2][1] : c.el2 === "*" ? "#7ad8ff" : e1;
        o += '<ellipse cx="30" cy="84" rx="40" ry="12" fill="' + e1 + '" opacity=".35"/><ellipse cx="72" cy="84" rx="40" ry="12" fill="' + e2 + '" opacity=".35"/>';
        o += '<path d="M0 86 Q50 80 100 86 L100 100 L0 100Z" fill="' + P[4] + '"/>';
      }
      return o;
    }
  };
  root.ART = function (id, card, rng) { return build(id, card, rng); };
  var WARD = { "The Hungry Gull": ["w_gull", "taage", 1], "The Root Witch": ["w_witch", "rod"], "The Coal Reeve": ["w_reeve", "glod"], "The Twins": ["w_twins", "taage"],
    "The Blind Pilot": ["w_pilot", "taage"], "The Drowned King": ["w_king", "taage"], "The Dark": ["w_dark", "dark", 1], "The Glass Heron": ["w_heron", "dyb"],
    "The Bone Choir": ["w_choir", "dyb"], "The Old Gulper": ["w_gulper", "dyb", 1], "The Coral Queen": ["w_queen", "dyb"], "The Dreamer in the Trench": ["w_dreamer", "dyb"] };
  var WC = {};
  root.WARDEN = function (name) {
    var w = WARD[name]; if (!w) return "";
    if (!WC[name]) { var x = 2166136261; for (var i = 0; i < name.length; i++) { x ^= name.charCodeAt(i); x = Math.imul(x, 16777619); } x >>>= 0;
      var r = function () { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; return x / 4294967296; };
      WC[name] = build(w[0], { el: w[1], r: "c", kw: w[2] ? { sluger: 1 } : {} }, r); }
    return WC[name];
  };
})(this);
// 0.16.5: små tegnede scener til sejladsens stop (i stedet for emoji). viewBox 0 0 120 80, gennemsigtig baggrund.
(function (root) {
  var INK = "#140b22";
  function waves(y, c) { var w = " q5 -3 10 0" + new Array(32).join(" t10 0"); // bredt nok til at dække hele udsigten (vista klipper)
    return '<path d="M-100 ' + y + w + ' L240 140 L-100 140Z" fill="' + (c || "#0d1430") + '"/><path d="M-100 ' + y + w + '" fill="none" stroke="#6fc3ff" stroke-opacity=".35" stroke-width=".8"/>'; }
  function spirit(x, y, r, c1, c2, sleepy) {
    return '<circle cx="' + x + '" cy="' + y + '" r="' + (r * 2.2) + '" fill="' + c1 + '" opacity=".18"/><circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + c1 + '" stroke="' + INK + '" stroke-width="1.6"/>' +
      '<circle cx="' + (x - r * 0.35) + '" cy="' + (y - r * 0.35) + '" r="' + (r * 0.3) + '" fill="#fff" opacity=".5"/>' +
      (sleepy ? '<path d="M' + (x - r * 0.5) + " " + y + " h" + r * 0.3 + " M" + (x + r * 0.2) + " " + y + " h" + r * 0.3 + '" stroke="' + INK + '" stroke-width="1.2"/>'
        : '<circle cx="' + (x - r * 0.35) + '" cy="' + y + '" r="' + (r * 0.16) + '" fill="' + INK + '"/><circle cx="' + (x + r * 0.35) + '" cy="' + y + '" r="' + (r * 0.16) + '" fill="' + INK + '"/>') +
      '<path d="M' + (x - r * 0.6) + " " + (y + r * 0.9) + " q" + r * 0.6 + " " + r * 0.9 + " " + r * 1.2 + ' 0" stroke="' + c2 + '" stroke-width="1.4" fill="none" opacity=".7"/>';
  }
  var V = {
    wreck: function () {
      return '<g stroke="' + INK + '" stroke-width="1.6" stroke-linejoin="round">' +
        '<path d="M22 58 L30 40 L86 34 L98 52 L92 60 Z" fill="#4a2f1c"/><path d="M30 40 L86 34 L84 40 L33 46Z" fill="#6a4426"/>' +
        '<path d="M40 44 l3 14 M52 42 l2 16 M64 40 l1 18 M76 38 l0 20" stroke="#2a180c" stroke-width="1"/>' +
        '<path d="M58 40 L50 8" stroke-width="2.4" stroke="#3a2414"/><path d="M50 8 L44 6" stroke="#3a2414" stroke-width="2"/>' +
        '<path d="M53 18 Q66 22 70 34 L56 36Z" fill="#c8bfa8" opacity=".85"/><path d="M60 24 l4 4 l-3 3" stroke="#8a826e" stroke-width=".8" fill="none"/>' +
        '<path d="M86 34 L94 24 L97 27 L90 36Z" fill="#4a2f1c"/></g>' +
        '<path d="M44 16 l0 6" stroke="#c9a86a" stroke-width=".8"/><rect x="41.5" y="22" width="5" height="6" rx="1" fill="#3a4060" stroke="' + INK + '" stroke-width="1"/>' +
        waves(56);
    },
    haven: function () {
      return '<path d="M8 60 Q30 34 60 32 Q92 34 112 60Z" fill="#cdb57e" stroke="' + INK + '" stroke-width="1.6"/><path d="M18 58 Q36 40 60 38 Q86 40 102 58Z" fill="#4a7a44"/>' +
        '<g stroke="' + INK + '" stroke-width="1.4" stroke-linejoin="round"><path d="M70 44 L70 32 L80 26 L90 32 L90 44Z" fill="#7a5436"/><path d="M68 33 L80 24 L92 33" fill="none" stroke="#3a2414" stroke-width="2.4"/>' +
        '<rect x="76" y="36" width="6" height="8" fill="#ffcf7a"/></g><circle cx="79" cy="40" r="10" fill="#ffcf7a" opacity=".15"/>' +
        '<circle cx="46" cy="44" r="12" fill="#ffb347" opacity=".22"/><path d="M40 48 l12 0 M42 50 l8 -4 M42 46 l8 4" stroke="#3a2414" stroke-width="1.6"/>' +
        '<path class="flick" d="M42 47 C41 41 45 40 46 34 C48 40 51 41 50 47Z" fill="#ff8a3d" stroke="' + INK + '" stroke-width="1"/><path class="flick" d="M44.5 47 C44 44 46 43 46.5 40 C47.5 43 48.5 44 48 47Z" fill="#ffe9a8"/>' +
        waves(60);
    },
    trader: function () {
      return '<g stroke="' + INK + '" stroke-width="1.6" stroke-linejoin="round"><path d="M28 52 L92 52 L84 62 L36 62Z" fill="#3a2a1c"/><path d="M60 52 L60 20" stroke="#3a2414" stroke-width="2"/>' +
        '<path d="M50 52 C48 36 54 28 60 28 C66 28 72 36 70 52Z" fill="#2a2440"/><path d="M53 36 C54 30 66 30 67 36 C64 33 56 33 53 36Z" fill="#1a1430"/></g>' +
        '<circle cx="57" cy="38" r="1.6" fill="#ffd27a"/><circle cx="63" cy="38" r="1.6" fill="#ffd27a"/>' +
        '<path d="M74 42 l0 -6" stroke="#c9a86a" stroke-width=".8"/><rect x="71" y="42" width="6" height="8" rx="1.4" fill="#ffcf7a" stroke="' + INK + '" stroke-width="1"/><circle cx="74" cy="46" r="9" fill="#ffcf7a" opacity=".2"/>' +
        '<ellipse cx="30" cy="44" rx="22" ry="4" fill="#bfe3ff" opacity=".12"/><ellipse cx="92" cy="40" rx="20" ry="3.5" fill="#bfe3ff" opacity=".1"/>' + waves(58);
    },
    wild: function () {
      return '<ellipse cx="60" cy="52" rx="50" ry="8" fill="#bfe3ff" opacity=".08"/>' + spirit(36, 40, 8, "#6fc3ff", "#bfe3ff") + spirit(84, 36, 9, "#ff8a3d", "#ffcf7a") + spirit(60, 28, 11, "#6fdc8c", "#c8f5a8") +
        '<path d="M20 50 q10 -8 20 0 M80 48 q10 -8 20 0" stroke="#bfe3ff" stroke-width="1" fill="none" opacity=".4"/>' + waves(56);
    },
    treasure: function () {
      return '<path d="M14 62 Q40 40 66 40 Q96 42 110 62Z" fill="#cdb57e" stroke="' + INK + '" stroke-width="1.6"/>' +
        '<path d="M80 50 C82 38 84 30 90 22" stroke="#6a4a2a" stroke-width="3" fill="none" stroke-linecap="round"/>' +
        '<g fill="#3f7a3a" stroke="' + INK + '" stroke-width="1.2"><path d="M90 22 C84 16 76 18 72 22 C78 20 84 21 90 22Z"/><path d="M90 22 C96 14 104 16 108 20 C102 19 96 20 90 22Z"/><path d="M90 22 C88 14 92 8 96 6 C94 12 92 17 90 22Z"/><path d="M90 22 C86 26 80 30 78 34 C82 28 86 25 90 22Z"/></g>' +
        '<path d="M46 46 l10 8 M56 46 l-10 8" stroke="#d8344a" stroke-width="3" stroke-linecap="round"/>' +
        '<g stroke="' + INK + '" stroke-width="1.4"><rect x="24" y="44" width="14" height="9" rx="1.5" fill="#7a5436"/><path d="M24 47 h14" stroke="#c9a86a"/><rect x="29.5" y="46" width="3" height="3" fill="#ffd27a" stroke-width=".8"/></g>' + waves(62);
    }
  };
  root.VISTA = function (type) { return V[type] ? '<svg viewBox="0 0 120 80" class="vistasvg">' + V[type]() + "</svg>" : ""; };
})(this);
