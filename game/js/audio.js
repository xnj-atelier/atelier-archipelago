/* Atelier Archipelago — audio.js
   Tiny WebAudio synth: every sound is generated, no audio files needed.
   Sounds only start after a user gesture (Start button / first key). */
(function () {
  'use strict';
  var AA = window.AA = window.AA || {};

  var ctx = null, master = null, muted = false;

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      startAmbience();
    } catch (e) { ctx = null; }
  }

  /* One soft synth note with an exponential decay envelope. */
  function tone(freq, dur, type, vol, slideTo, delay) {
    if (!ctx || muted) return;
    var t0 = ctx.currentTime + (delay || 0);
    var osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    g.gain.setValueAtTime(vol || 0.18, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(master);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  /* Filtered noise burst — swings, hits, splashes of clutter. */
  function noise(dur, vol, freqFrom, freqTo) {
    if (!ctx || muted) return;
    var t0 = ctx.currentTime;
    var len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = ctx.createBufferSource(); src.buffer = buf;
    var filter = ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.Q.value = 1.1;
    filter.frequency.setValueAtTime(freqFrom, t0);
    filter.frequency.exponentialRampToValueAtTime(Math.max(60, freqTo), t0 + dur);
    var g = ctx.createGain(); g.gain.value = vol;
    src.connect(filter); filter.connect(g); g.connect(master);
    src.start(t0);
  }

  /* Gentle looping pad: two detuned sines through a slow LFO gain. */
  function startAmbience() {
    if (!ctx) return;
    var g = ctx.createGain(); g.gain.value = 0.035; g.connect(master);
    [196, 294, 392].forEach(function (f, i) {
      var osc = ctx.createOscillator(); osc.type = 'sine'; osc.frequency.value = f;
      var og = ctx.createGain(); og.gain.value = 0.5 / (i + 1);
      var lfo = ctx.createOscillator(); lfo.frequency.value = 0.07 + i * 0.045;
      var lfoG = ctx.createGain(); lfoG.gain.value = 0.22 / (i + 1);
      lfo.connect(lfoG); lfoG.connect(og.gain);
      osc.connect(og); og.connect(g);
      osc.start(); lfo.start();
    });
  }

  AA.Audio = {
    init: init,
    isMuted: function () { return muted; },
    toggle: function () {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    click:   function () { tone(660, 0.09, 'triangle', 0.14, 880); },
    swing:   function () { noise(0.16, 0.20, 2400, 500); },
    hit:     function () { noise(0.12, 0.30, 900, 220); tone(180, 0.12, 'square', 0.10, 90); },
    defeat:  function () { tone(520, 0.22, 'triangle', 0.18, 130); noise(0.25, 0.16, 1400, 300); },
    hurt:    function () { tone(220, 0.20, 'sawtooth', 0.14, 110); },
    pickup:  function () { tone(880, 0.10, 'sine', 0.16); tone(1318, 0.16, 'sine', 0.14, null, 0.07); },
    talk:    function () { tone(523, 0.08, 'triangle', 0.10); },
    quest:   function () { [523, 659, 784, 1046].forEach(function (f, i) {
                             tone(f, 0.28, 'triangle', 0.16, null, i * 0.11); }); },
    levelup: function () { [392, 523, 659, 784, 1046, 1318].forEach(function (f, i) {
                             tone(f, 0.32, 'sine', 0.15, null, i * 0.09); }); },
    splash:  function () { noise(0.20, 0.08, 700, 240); }
  };
})();
