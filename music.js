// Lanternsea — generativ baggrundsmusik (0.55.0, nat 34). Ingen lydfiler: alt syntetiseres med WebAudio.
// Fire stemninger: "sea" (søkort, menuer), "deep" (Deepreach), "battle" (kamp), "pack" (pakken: næsten stille, så vendelydene skinner).
// Lag: blød pad (akkorder), bas, havbølger (filtreret støj), spredte klokketoner med ekko; i kamp en sagte puls.
// M.span(ctx, dest, st, fra, til) planlægger lyd i et tidsvindue — den samme kode bruges live (AudioContext) og i testen (OfflineAudioContext).
(function () {
  function hz(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  var MOODS = {
    // D-dorisk, rolig: Dm9 – B♭maj7 – Fmaj7 – C6/9 (8 s pr. akkord)
    sea: { len: 8, chords: [[50, 57, 62, 65, 69], [46, 53, 57, 62, 65], [41, 53, 57, 60, 64], [48, 55, 62, 64, 69]], bells: [62, 65, 67, 69, 72, 74, 76, 79], bell: [2.2, 5.5], waves: 1, pulse: 0, pad: 1, cut: 950 },
    // dybhavet: lavere, mørkere (C-æolisk)
    deep: { len: 9, chords: [[36, 48, 55, 58, 63], [44, 51, 56, 60, 63], [39, 51, 55, 58, 62], [43, 50, 55, 58, 62]], bells: [60, 63, 65, 67, 70, 72], bell: [3, 7], waves: 1.2, pulse: 0, pad: 1, cut: 700 },
    // kamp: A-mol, lidt mere bevægelse og en sagte puls (76 slag/min, 8 slag pr. akkord)
    battle: { len: 6.32, chords: [[45, 57, 60, 64, 71], [41, 57, 60, 65, 69], [43, 55, 59, 62, 67], [40, 55, 59, 64, 67]], bells: [69, 72, 74, 76, 79, 81], bell: [1.4, 3.2], waves: 0.35, pulse: 0.79, pad: 0.85, cut: 1300 },
    // pakken: kun en svag pad
    pack: { len: 8, chords: [[50, 57, 62, 69], [46, 53, 62, 65], [41, 53, 60, 69], [48, 55, 64, 67]], bells: [], bell: null, waves: 0.3, pulse: 0, pad: 0.55, cut: 800 }
  };
  var M = { MOODS: MOODS };

  // én tilstand pr. afspilning (live eller test)
  M.state = function (mood, seed) {
    var s = seed || 12345;
    return { mood: mood, chord: 0, nChord: 0, nBell: 1.5, nWave: 0, nBeat: 0, beat: 0, r: function () { s = (s * 16807) % 2147483647; return s / 2147483647; } };
  };
  // kæden for et AudioContext: pad-filter, klokke-ekko, bølge-støj → dest
  function chain(ctx, dest) {
    if (dest.__lsm) return dest.__lsm;
    var c = {};
    c.pad = ctx.createBiquadFilter(); c.pad.type = "lowpass"; c.pad.frequency.value = 950; c.pad.Q.value = 0.4; c.pad.connect(dest);
    c.bell = ctx.createGain(); c.bell.gain.value = 1; c.bell.connect(dest);
    var dl = ctx.createDelay(1.5), fb = ctx.createGain(), lp = ctx.createBiquadFilter();
    dl.delayTime.value = 0.42; fb.gain.value = 0.38; lp.type = "lowpass"; lp.frequency.value = 2200;
    c.bell.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(dest);
    // havbølger: 4 s rosa-agtig støj i løkke, lavpas, styret af en gain-kurve
    var n = Math.floor(ctx.sampleRate * 4), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0), last = 0;
    for (var i = 0; i < n; i++) { last = 0.97 * last + 0.03 * (Math.random() * 2 - 1); d[i] = last * 3.2; }
    var src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    var wf = ctx.createBiquadFilter(); wf.type = "lowpass"; wf.frequency.value = 520;
    c.wave = ctx.createGain(); c.wave.gain.value = 0.0001;
    src.connect(wf); wf.connect(c.wave); c.wave.connect(dest); src.start();
    c.src = src;
    dest.__lsm = c; return c;
  }
  function env(ctx, g, t, a, peak, hold, rel) {
    // lineær stigning (en eksponentiel lå næsten stille i det meste af ansatsen → hul mellem akkorderne), eksponentiel udklang
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.setValueAtTime(peak, t + a + hold); g.gain.exponentialRampToValueAtTime(0.0001, t + a + hold + rel);
  }
  function voice(ctx, to, f, type, t, a, peak, hold, rel, det) {
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = f; if (det) o.detune.value = det;
    env(ctx, g, t, a, peak, hold, rel); o.connect(g); g.connect(to); o.start(t); o.stop(t + a + hold + rel + 0.1);
  }
  // planlæg alt, der starter i [fra, til)
  M.span = function (ctx, dest, st, fra, til) {
    var c = chain(ctx, dest), md = MOODS[st.mood] || MOODS.sea;
    c.pad.frequency.setTargetAtTime(md.cut, fra, 1.5);
    while (st.nChord < til) {
      var t = Math.max(st.nChord, fra), ch = md.chords[st.chord % md.chords.length], len = md.len;
      ch.forEach(function (m, k) {
        var v = (k === 0 ? 0.05 : 0.026) * md.pad;
        voice(ctx, c.pad, hz(m), k === 0 ? "sine" : "triangle", t, 2.2, v, len - 2.2, 2.6, 0);
        if (k) voice(ctx, c.pad, hz(m), "sine", t, 2.6, v * 0.7, len - 2.6, 2.6, 7); // let forstemt makker → "kor"
      });
      st.chord++; st.nChord = t + len - 1.2; // næste akkord begynder, mens denne klinger ud
    }
    if (md.bell) while (st.nBell < til) {
      var tb = Math.max(st.nBell, fra), sc = md.bells, nn = sc[Math.floor(st.r() * sc.length)];
      var f = hz(nn), pk = 0.018 + st.r() * 0.012;
      voice(ctx, c.bell, f, "sine", tb, 0.006, pk, 0.02, 2.4, 0);
      voice(ctx, c.bell, f * 2, "sine", tb, 0.004, pk * 0.35, 0.01, 1.1, 0);
      voice(ctx, c.bell, f * 3.01, "sine", tb, 0.003, pk * 0.12, 0.0, 0.5, 0);
      if (st.r() < 0.3) { var n2 = sc[Math.floor(st.r() * sc.length)]; voice(ctx, c.bell, hz(n2), "sine", tb + 0.21, 0.006, pk * 0.7, 0.02, 2, 0); }
      st.nBell = tb + md.bell[0] + st.r() * (md.bell[1] - md.bell[0]);
    } else st.nBell = Math.max(st.nBell, til);
    while (st.nWave < til) {
      var tw = Math.max(st.nWave, fra), up = 2.5 + st.r() * 1.5, dn = 3.5 + st.r() * 2, pkw = (0.03 + st.r() * 0.025) * md.waves;
      c.wave.gain.setValueAtTime(0.0001, tw); c.wave.gain.exponentialRampToValueAtTime(Math.max(pkw, 0.0002), tw + up);
      c.wave.gain.exponentialRampToValueAtTime(0.0001, tw + up + dn);
      st.nWave = tw + up + dn + 0.3 + st.r() * 1.5;
    }
    if (md.pulse) while (st.nBeat < til) {
      var tp = Math.max(st.nBeat, fra), root = md.chords[(st.chord + md.chords.length - 1) % md.chords.length][0];
      voice(ctx, c.pad, hz(root - 12), "sine", tp, 0.01, st.beat % 2 ? 0.035 : 0.06, 0.05, 0.45, 0);
      st.beat++; st.nBeat = tp + md.pulse;
    } else st.nBeat = Math.max(st.nBeat, til);
  };

  // ---- live ----
  var L = { ctx: null, master: null, st: null, timer: null, vol: 0.55 };
  M.start = function (ctx, mood) {
    if (!ctx) return;
    if (L.ctx !== ctx) { L.ctx = ctx; L.master = ctx.createGain(); L.master.gain.value = 0.0001; L.master.connect(ctx.destination); L.st = null; }
    if (!L.st) { L.st = M.state(mood || "sea", (Date.now() % 100000) + 1); L.st.nChord = L.st.nWave = L.st.nBeat = ctx.currentTime + 0.05; L.st.nBell = ctx.currentTime + 2; }
    if (mood) M.mood(mood);
    var g = L.master.gain, t = ctx.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(Math.max(g.value, 0.0001), t); g.exponentialRampToValueAtTime(L.vol, t + 2.5);
    if (!L.timer) L.timer = setInterval(tick, 400);
    tick();
  };
  function tick() {
    if (!L.ctx || !L.st || L.ctx.state !== "running") return;
    var now = L.ctx.currentTime;
    if (L.st.nChord < now) L.st.nChord = now; if (L.st.nWave < now) L.st.nWave = now; if (L.st.nBeat < now) L.st.nBeat = now; if (L.st.nBell < now) L.st.nBell = now + 0.5;
    M.span(L.ctx, L.master, L.st, now, now + 1.6);
  }
  M.mood = function (mood) {
    if (!L.st || L.st.mood === mood || !MOODS[mood]) return;
    var was = L.st.mood; L.st.mood = mood;
    // skift akkord inden for ~1 s (de gamle toner klinger ud af sig selv), så stemningen følger skærmen
    if (L.ctx) { var now = L.ctx.currentTime; if (L.st.nChord > now + 1) L.st.nChord = now + 0.6; if (mood === "battle" && was !== "battle") L.st.nBeat = now + 0.6; L.st.chord = 0; }
  };
  M.stop = function () {
    if (L.timer) { clearInterval(L.timer); L.timer = null; }
    if (L.ctx && L.master) { var g = L.master.gain, t = L.ctx.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(Math.max(g.value, 0.0001), t); g.exponentialRampToValueAtTime(0.0001, t + 0.8); }
    L.st = null;
  };
  // dukker musikken et øjeblik (store lyde: sjælden i pakken, sejr, nederlag)
  M.duck = function (sek) {
    if (!L.ctx || !L.master || !L.st) return;
    var g = L.master.gain, t = L.ctx.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(Math.max(g.value, 0.0001), t);
    g.exponentialRampToValueAtTime(L.vol * 0.25, t + 0.15); g.setValueAtTime(L.vol * 0.25, t + (sek || 2)); g.exponentialRampToValueAtTime(L.vol, t + (sek || 2) + 2);
  };
  M.info = function () { return { mood: L.st && L.st.mood, ctx: L.ctx && L.ctx.state, gain: L.master ? +L.master.gain.value.toFixed(3) : null, time: L.ctx ? +L.ctx.currentTime.toFixed(1) : 0 }; };
  M.playing = function () { return !!L.timer && !!L.st; };
  window.LSMUSIC = M;
})();
