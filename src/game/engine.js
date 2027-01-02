import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KITES, THREADS } from './kites.js';
import { drawKite } from './drawKite.js';
import { cityById } from './cities.js';
import { buildSights } from './landmarks.js';
import { joinPortal, loaded, celebrate, tellPlaying } from './portal.js';
import { Mesh3, rgb, cyl, ball, ball0, dome, cap } from './mesh.js';
import handLeft from '../assets/hand-left.glb?url';
import handRight from '../assets/hand-right.glb?url';

const SAVE = 'wokata4';

/**
 * The whole game: physics, rivals, sound and the 3D city.
 * It draws into two canvases that it adds to `host`, and knows nothing about React:
 * it calls onChange(state) when something on a screen must change, and returns the buttons' actions.
 *
 * Short names used throughout:
 *   me = my kite, E = rival kites, FL = cut kites falling, FLY = people on the roofs,
 *   P = sparks and paper bits, X = pop-up words, W/H/S = screen size in game units and its scale,
 *   g = 2D canvas for words, gl/scene/eye = three.js renderer, scene and camera,
 *   L(hindi, english) = pick the words for the current language
 */
export function createGame(host, onChange) {
  let dead = false;
  const listeners = new AbortController(),
    on = (target, type, fn, opts) => target.addEventListener(type, fn, { ...opts, signal: listeners.signal });
  const world3d = document.createElement('canvas'),
    cv = document.createElement('canvas');
  world3d.className = 'world';
  host.append(world3d, cv);
  const g = cv.getContext('2d');
  const TAU = Math.PI * 2,
    rnd = (a, b) => a + Math.random() * (b - a),
    clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
    lerp = (a, b, t) => a + (b - a) * t,
    pick = (a) => a[(Math.random() * a.length) | 0],
    hyp = Math.hypot;
  const ease = (r, dt) => 1 - Math.exp(-r * dt);
  const F = (w, s) => `${w} ${s}px "Baloo 2","Noto Sans Devanagari",sans-serif`;
  const INK = '#1a1730';
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches,
    desk = matchMedia('(hover:hover) and (pointer:fine)').matches;

  /* ---------- saved data ---------- */
  let sv = { coins: 0, own: [0], kite: 0, ownThreads: [0], thread: 0, mute: false, seen: {}, city: 'old' };
  try {
    sv = Object.assign(sv, JSON.parse(localStorage.getItem(SAVE) || '{}'));
  } catch (e) {}
  const save = () => {
    try {
      localStorage.setItem(SAVE, JSON.stringify(sv));
    } catch (e) {}
  };
  let homeSky = 2;
  let lang = sv.lang || (/^hi/i.test(navigator.language || '') ? 'hi' : 'en');
  const L = (hi, en) => (lang === 'hi' ? hi : en);
  let hush = false, // the site asked for silence
    away = false; // paused only because the player looked at another tab
  const vol = () => {
    if (mast) mast.gain.value = sv.mute || hush ? 0 : 0.7;
  };

  /* ---------- what the React screens see ---------- */
  let screen = 'loading',
    cameFrom = 'menu',
    isRecord = false,
    moving = '',
    shown = '';
  const emit = () => {
    if (screen !== 'loading') tellPlaying(screen === 'play', away);
    if (!dead)
      onChange({
        screen,
        lang,
        score,
        metres: Math.round(me.R),
        level: lvl,
        cuts,
        need,
        lives,
        strength: Math.round(clamp(me.hp, 0, 1) * 100),
        zoom,
        muted: sv.mute,
        best: sv.best4 || 0,
        coins: sv.coins,
        owned: [...sv.own],
        kite: sv.kite,
        ownedThreads: [...(sv.ownThreads || [0])],
        thread: sv.thread || 0,
        total,
        earned: got,
        isRecord,
        city: sv.city,
        moving,
      });
  };
  const show = (s) => {
    screen = s;
    emit();
  };

  /* ---------- size ---------- */
  let W = 400,
    H = 800,
    S = 1,
    dpr = 1;
  function resize() {
    const w = Math.max(1, innerWidth),
      h = Math.max(1, innerHeight);
    dpr = Math.min(devicePixelRatio || 1, 2);
    S = Math.min(h / 760, w / 360);
    if (h < 640) S = Math.max(S, Math.min(h / 600, w / 360));
    W = w / S;
    H = h / S;
    cv.width = w * dpr;
    cv.height = h * dpr;
  }
  on(window, 'resize', resize);
  resize();

  /* ---------- sound ---------- */
  let ac,
    wind,
    mast,
    nbuf,
    nextT = 0,
    step = 0;
  function audio() {
    if (ac) {
      if (ac.state !== 'running') ac.resume();
      return;
    }
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return;
    ac = new A();
    mast = ac.createGain();
    vol();
    const cp = ac.createDynamicsCompressor();
    mast.connect(cp);
    cp.connect(ac.destination);
    nbuf = ac.createBuffer(1, ac.sampleRate * 0.5, ac.sampleRate);
    const d = nbuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    nextT = ac.currentTime + 0.1;
    const wb = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate),
      wd = wb.getChannelData(0);
    let z = 0;
    for (let i = 0; i < wd.length; i++) {
      z = z * 0.985 + (Math.random() * 2 - 1) * 0.05;
      wd[i] = z * Math.min(1, i / 9000, (wd.length - i) / 9000);
    }
    const ws = ac.createBufferSource();
    ws.buffer = wb;
    ws.loop = true;
    wind = ac.createGain();
    wind.gain.value = 0.3;
    ws.connect(wind);
    wind.connect(mast);
    ws.start();
  }
  function tone(f, f2, t, dur, vol, type = 'sine') {
    const o = ac.createOscillator(),
      v = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    v.gain.setValueAtTime(vol, t);
    v.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(v);
    v.connect(mast);
    o.start(t);
    o.stop(t + dur + 0.02);
  }
  function hiss(t, dur, vol, fr, q = 1) {
    const s = ac.createBufferSource(),
      b = ac.createBiquadFilter(),
      v = ac.createGain();
    s.buffer = nbuf;
    b.type = 'bandpass';
    b.frequency.setValueAtTime(fr, t);
    b.Q.value = q;
    v.gain.setValueAtTime(vol, t);
    v.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(b);
    b.connect(v);
    v.connect(mast);
    s.start(t, Math.random() * 0.2);
    s.stop(t + dur);
  }
  const SC = [0, 2, 4, 7, 9],
    note = (n) => 294 * Math.pow(2, (Math.floor(n / 5) * 12 + SC[((n % 5) + 5) % 5]) / 12);
  const sfx = {
    cut(n) {
      const t = ac.currentTime;
      hiss(t, 0.09, 0.5, 5200);
      tone(note(n), note(n) * 1.01, t, 0.28, 0.26, 'triangle');
      tone(note(n) * 2, note(n) * 2, t + 0.03, 0.2, 0.1);
    },
    loot() {
      const t = ac.currentTime;
      tone(990, 990, t, 0.07, 0.12, 'square');
      tone(1480, 1480, t + 0.06, 0.13, 0.1, 'square');
    },
    warn() {
      const t = ac.currentTime;
      tone(520, 740, t, 0.14, 0.13, 'sawtooth');
      tone(520, 740, t + 0.18, 0.14, 0.13, 'sawtooth');
    },
    dash() {
      const t = ac.currentTime;
      hiss(t, 0.35, 0.5, 1400, 0.8);
    },
    hurt() {
      const t = ac.currentTime;
      tone(420, 60, t, 0.6, 0.4, 'sawtooth');
      hiss(t, 0.3, 0.5, 700);
    },
    boom() {
      const t = ac.currentTime;
      tone(150, 30, t, 0.6, 0.8);
      hiss(t, 0.5, 0.8, 500, 0.5);
    },
    bird() {
      const t = ac.currentTime;
      tone(1900, 2700, t, 0.08, 0.09);
      tone(2300, 1700, t + 0.1, 0.1, 0.09);
    },
    up() {
      const t = ac.currentTime;
      [0, 2, 4, 5, 7].forEach((n, i) => tone(note(n + 3), note(n + 3), t + i * 0.07, 0.25, 0.18, 'triangle'));
    },
  };
  const snd = (k, a) => {
    if (ac && ac.state === 'running' && !sv.mute)
      try {
        sfx[k](a);
      } catch (e) {}
  };
  const TUNE = [5, -9, 7, -9, 8, 7, 5, -9, 4, -9, 5, 7, 4, 2, 0, -9, 5, -9, 7, -9, 9, 8, 7, -9, 10, 9, 8, 7, 5, 7, 5, -9];
  const drum = setInterval(() => {
    // dhol loop
    if (!ac || ac.state !== 'running' || sv.mute || document.hidden) return;
    if (nextT < ac.currentTime - 0.3) nextT = ac.currentTime + 0.05;
    while (nextT < ac.currentTime + 0.14) {
      const s = step % 16,
        t = nextT,
        hot = st === 'play' && !paused;
      if (hot || st === 'menu') {
        const v = hot ? 1 : 0.5;
        if ([0, 3, 6, 8, 11, 14].includes(s)) tone(s % 8 ? 115 : 135, 48, t, 0.24, 0.42 * v);
        if ([2, 4, 7, 10, 12, 13, 15].includes(s)) {
          hiss(t, 0.045, 0.2 * v, 2600, 2);
          tone(430, 390, t, 0.06, 0.09 * v, 'triangle');
        }
        const n = TUNE[step % 32];
        if (n > -5 && ((step >> 5) % 3 || fever > 0)) tone(note(n), note(n), t, 0.22, 0.055 * v, 'triangle');
      }
      step++;
      nextT += fever > 0 ? 0.098 : 0.125 - Math.min(wave, 10) * 0.0016;
    }
  }, 45);
  const buzz = (p) => {
    try {
      navigator.vibrate && navigator.vibrate(p);
    } catch (e) {}
  };
  sfx.pull = (s) => {
    const t = ac.currentTime;
    hiss(t, 0.11, 0.22, s < 0 ? 1500 : 2100, 1.4);
    tone(s < 0 ? 190 : 235, s < 0 ? 250 : 310, t, 0.09, 0.12, 'triangle');
  };
  sfx.coin = (n) => {
    const t = ac.currentTime,
      f = note(5 + (n % 10));
    tone(f, f, t, 0.12, 0.1, 'square');
  };

  sfx.rasp = (v) => {
    const t = ac.currentTime;
    hiss(t, 0.05, 0.16 + 0.16 * Math.min(1, v), 3200 + rnd(-500, 1600) + v * 900, 5);
  };
  sfx.snap = () => {
    const t = ac.currentTime;
    hiss(t, 0.05, 0.9, 4200, 0.7);
    tone(900, 120, t, 0.12, 0.4, 'triangle');
  };
  sfx.cheer = () => {
    const t = ac.currentTime;
    for (let i = 0; i < 9; i++) hiss(t + 0.06 + i * 0.07, 0.32, 0.13, 700 + rnd(-150, 500), 2.5);
    for (let i = 0; i < 4; i++) tone(330 + i * 45, 430 + i * 50, t + 0.08 + i * 0.03, 0.5, 0.045, 'sawtooth');
  };
  /* ---------- state ----------
   Angles are seen from my roof: az (left/right), el (height), R (string let out, metres), nose (0 = up). */
  let st = 'menu',
    paused = false,
    T = 0,
    score = 0,
    wave = 1,
    lvl = 1,
    cuts = 0,
    need = 4,
    total = 0,
    combo = 0,
    maxR = 0,
    got = 0,
    lives = 3,
    fever = 0;
  let hit = 0,
    slow = 0,
    shake = 0,
    flash = 0,
    overT = 0,
    nextT0 = 0,
    hintT = 0,
    hint = '',
    sky = 2,
    skyM = 0,
    want = 2,
    zoom = false,
    fov = 55,
    rasp = 0,
    tut = 0,
    tutV = 0,
    tutS = 0;
  let E = [],
    X = [],
    P = [],
    FL = [];
  const V = () => new THREE.Vector3(),
    EYE = new THREE.Vector3(0, 14.7, 24.5),
    WIND = new THREE.Vector3(1.6, 0, -4.2);
  const newKite = () => ({
    az: 0,
    el: 0.2,
    R: 19,
    nose: 0,
    s: 0,
    w: 0,
    hp: 1,
    alive: true,
    inv: 0,
    deadT: 0,
    vs: 0,
    slk: 0,
    pos: V(),
    va: 0,
    ve: 0,
    t: rnd(0, 9),
    sag: V(),
    sv: V(),
    pts: [],
    tilt: 0,
  });
  let me = newKite();
  const cam = { az: 0, pitch: -0.1 };
  const K = () => KITES[sv.kite];
  const dirOf = (az, el, o) => o.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));

  /* ---------- finger: pull down, let out by holding up, turn by moving sideways ---------- */
  const ptr = new Map(),
    ctl = { pull: 0, out: 0, steer: 0, hand: 0, work: 0, out1: 0, down: 0 };
  function readFingers(dt) {
    let out = 0,
      steer = 0;
    for (const o of ptr.values()) {
      out = Math.max(out, clamp((o.ay - o.y) / S / 55, 0, 1));
      steer += clamp((o.x - o.ax) / S / 60, -1, 1);
    }
    if (keys.ArrowUp || keys.w) out = 1;
    steer += (keys.ArrowRight || keys.d ? 1 : 0) - (keys.ArrowLeft || keys.a ? 1 : 0);
    if (keys.ArrowDown || keys.s || keys[' ']) ctl.pull += 430 * dt;
    ctl.out = lerp(ctl.out, out < 0.12 ? 0 : out, ease(12, dt));
    ctl.steer = lerp(ctl.steer, clamp(steer, -1, 1), ease(14, dt));
    ctl.down = ptr.size;
  }
  const keys = {};
  const banner = (a, b) => {
    bn = { a, b, t: 0 };
  };
  let bn = null;
  const say = (m, t = 4) => {
      hint = m;
      hintT = t;
    },
    tell = (k, m, t) => {
      if (sv.seen[k]) return;
      sv.seen[k] = 1;
      save();
      say(m, t);
    };
  const pop = (x, y, m, c, s = 26) => {
    X.push({ x, y, m, c, s, t: 0 });
    if (X.length > 8) X.shift();
  };
  function hud() {
    const k = [score, Math.round(me.R), lives, cuts, need, lvl, Math.round(me.hp * 100)].join();
    if (k !== shown) {
      shown = k;
      emit();
    }
  }

  function start() {
    audio();
    st = 'play';
    paused = false;
    score = 0;
    lvl = wave = 1;
    cuts = 0;
    need = 4;
    total = 0;
    combo = 0;
    maxR = 0;
    got = 0;
    overT = nextT0 = 0;
    slow = 0;
    zoom = false;
    X = [];
    P = [];
    FL = [];
    lives = sv.kite === 5 ? 4 : 3;
    want = homeSky;
    launch();
    E = [];
    fillSky();
    tut = sv.seen.tut ? 9 : 0;
    tutV = 0;
    screen = 'play';
    if (tut) banner(cityById(sv.city).name[lang], L(`लेवल 1 · ${need} पतंगें काटो`, `Level 1 · Cut ${need} kites`));
    else banner(L('उड़ा दो!', 'Let it fly!'), '');
    emit();
  }
  function launch() {
    const o = newKite();
    o.az = clamp(me.az * 0.4, -0.4, 0.4);
    o.inv = 3;
    me = o;
  }

  /* ---------- rival fliers on the roofs around ---------- */
  function fillSky() {
    const n = Math.min(3 + Math.floor(lvl / 2), 6);
    while (E.filter((e) => !e.boss).length < n) rival();
  }
  function rival(boss) {
    const free = FLY.filter((f) => !E.some((e) => e.f === f) && !(f.sad > T));
    if (!free.length) return;
    const f = pick(free),
      v = f.hand.clone().sub(EYE),
      az = Math.atan2(v.x, -v.z),
      e = newKite(),
      l = pick(LOOK);
    Object.assign(e, {
      f,
      az: clamp(az + rnd(-0.1, 0.1), -1, 1),
      el: 0.02,
      d: Math.max(16, v.length() + 6),
      D: rnd(34, 72),
      look: l,
      boss,
      hp: boss ? 1.9 : 1,
      mx: boss ? 1.9 : 1,
      mode: 'roam',
      mt: rnd(3, 8),
      ta: clamp(az + rnd(-0.35, 0.35), -0.9, 0.9),
      te: rnd(0.2, 0.5),
      sp: 0.2 + Math.min(lvl, 10) * 0.012 + (boss ? 0.05 : 0),
      es: 0,
      pt: 0,
      touch: 0,
    });
    f.e = e;
    E.push(e);
    return e;
  }

  /* one kite moving the way a fighter kite does: it runs where its nose points when the string is pulled,
   and floats back, rocking, when the string is let out */
  function glide(k, dt) {
    k.va = (k.s * Math.sin(k.nose)) / Math.max(0.5, Math.cos(k.el)) + k.w;
    k.ve = k.s * Math.cos(k.nose);
    k.az += k.va * dt;
    k.el += k.ve * dt;
  }
  function fly(dt) {
    const k = me,
      spd = sv.kite === 3 || sv.kite === 8 ? 1.22 : 1;
    k.t += dt;
    if (k.inv > 0) k.inv -= dt;
    const px = ctl.pull;
    ctl.pull = 0;
    const rate = px / dt;
    if (px > 0) {
      k.s += px * 0.0031 * spd;
      k.R = Math.max(18, k.R - px * 0.018);
      ctl.hand += px / 120;
      ctl.work = 0.55;
      ctl.out1 = 0;
      tutV += px;
    }
    k.s = Math.min(k.s, 1.35) * Math.exp(-2.5 * dt);
    if (ctl.out > 0) {
      const a = ctl.out;
      k.R = Math.min(125, k.R + 19 * a * dt);
      k.el -= (0.035 + 0.05 * k.el) * a * dt;
      ctl.out1 = 0.25;
    }
    if (ctl.work > 0) ctl.work -= dt;
    if (ctl.out1 > 0) ctl.out1 -= dt;
    k.slk = lerp(k.slk, ctl.out, ease(5, dt));
    const rock = Math.sin(k.t * 2.1) * 0.1 + Math.sin(k.t * 3.7) * 0.05,
      tn = ctl.steer * 2.25 + rock * (1 + k.slk * 5) + Math.sin(k.t * 1.3) * k.slk * 0.5;
    k.nose = lerp(k.nose, tn, ease(k.slk > 0.4 ? 4 : 6.5, dt));
    k.w = ctl.steer * (0.13 + k.slk * 0.1) + Math.sin(k.t * 0.7) * 0.012;
    if (!px && ctl.out < 0.1) k.el += (clamp(k.el, 0.16, 0.38) - k.el) * 0.3 * dt - 0.008 * dt;
    glide(k, dt);
    if (k.el < 0.03) {
      k.el = 0.03;
      if (k.s > 0.25 && Math.abs(k.nose) > 1.6) {
        shake = 5;
        k.s = 0;
        k.nose = 0;
      }
    }
    if (k.el > 0.6) {
      k.el = 0.6;
      k.s *= 0.86;
    }
    if (Math.abs(k.az) > 1.02) {
      k.az = clamp(k.az, -1.02, 1.02);
      k.s *= 0.9;
    }
    k.vs = lerp(k.vs, clamp(rate / 520, 0, 1.5) + ctl.out * 0.75, ease(rate > 200 ? 14 : 5, dt));
    maxR = Math.max(maxR, k.R);
  }
  function think(e, dt) {
    e.t += dt;
    e.mt -= dt;
    const v = e.f.hand.clone().sub(EYE),
      aa = Math.atan2(v.x, -v.z);
    if (e.touch > 0) {
      e.pt -= dt;
      if (e.pt <= 0) {
        e.pt = rnd(0.3, 0.8);
        e.es = rnd(0.25, 0.8) + Math.min(lvl, 10) * 0.06 + (e.boss ? 0.15 : 0);
        e.s += e.es * 0.28;
      }
    } else {
      e.es *= Math.exp(-3 * dt);
      if (e.mode === 'roam' && e.mt <= 0) {
        const busy = E.filter((o) => o.mode === 'hunt').length;
        if (me.alive && me.inv <= 0 && tut >= 3 && busy < (lvl > 4 ? 2 : 1)) {
          e.mode = 'hunt';
          e.mt = rnd(7, 11);
          e.sd = me.az >= aa ? 1 : -1;
        } else {
          e.mt = rnd(2.5, 5);
          e.ta = clamp(me.az + rnd(-0.55, 0.55), -0.95, 0.95);
          e.te = rnd(0.14, 0.55);
          e.D = rnd(34, 75);
        }
      } else if (e.mode === 'hunt' && (e.mt <= 0 || !me.alive)) {
        e.mode = 'roam';
        e.mt = 0;
      }
    }
    if (e.mode === 'hunt') {
      e.ta = clamp(me.az + e.sd * rnd(0.12, 0.2), -1.05, 1.05);
      e.te = clamp(me.el * 0.75 + 0.02, 0.09, 0.6);
    }
    const dx = e.ta - e.az,
      dy = e.te - e.el,
      l = hyp(dx, dy),
      go = l > 0.03;
    let n = go ? Math.atan2(dx, dy) : 0,
      df = n - e.nose;
    while (df > Math.PI) df -= TAU;
    while (df < -Math.PI) df += TAU;
    e.nose += df * ease(3.4, dt) + Math.sin(e.t * 2.6) * 0.012;
    if (go && Math.cos(df) > 0.3)
      e.s = lerp(
        e.s,
        e.sp * (e.mode === 'hunt' ? 1.25 : 0.8) * clamp(l * 6, 0.3, 1) * (0.65 + 0.5 * Math.max(0, Math.sin(e.t * 4))),
        ease(4, dt),
      );
    else e.s *= Math.exp(-2.4 * dt);
    e.w = Math.sin(e.t * 0.8) * 0.015;
    glide(e, dt);
    e.el = clamp(e.el, 0.02, 0.8);
    e.d = lerp(e.d, e.D, ease(0.35, dt));
    e.slk = lerp(e.slk, go ? 0 : 0.35, ease(2, dt));
    e.R = e.d;
  }

  /* ---------- strings: they lag, belly out and whip as the kites move ---------- */
  const v1 = V(),
    v2 = V(),
    v3 = V();
  function thread(k, a, b, n, dt, out) {
    const R = a.distanceTo(b),
      tx = -k.va * R * 0.16,
      ty = -R * (0.012 + 0.075 * k.slk) + k.ve * R * -0.05;
    v1.set(Math.cos(k.az) * tx, ty, Math.sin(k.az) * tx)
      .sub(k.sag)
      .multiplyScalar(46)
      .addScaledVector(k.sv, -7.5);
    k.sv.addScaledVector(v1, Math.min(dt, 0.03));
    k.sag.addScaledVector(k.sv, Math.min(dt, 0.03));
    const m = R * 0.16;
    if (k.sag.length() > m) k.sag.setLength(m);
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1),
        u = out ? t * t * (0.35 + 0.65 * t) : t,
        p = k.pts[i] || (k.pts[i] = V());
      p.lerpVectors(a, b, u).addScaledVector(k.sag, 4 * u * (1 - u));
      if (k.buzz > 0)
        p.addScaledVector(
          v2.set(Math.sin(i * 2.1 + T * 90), Math.cos(i * 1.7 + T * 80), 0),
          k.buzz * 0.016 * Math.sin(Math.PI * u) * Math.min(1, R / 40),
        );
    }
    k.pts.length = n;
  }
  /* where two strings cross as I see them */
  const fl = (p, o) => {
    v3.copy(p).applyMatrix4(eye.matrixWorldInverse);
    if (v3.z > -0.4) return null;
    o[0] = v3.x / -v3.z;
    o[1] = v3.y / -v3.z;
    return o;
  };
  function cross(A, B) {
    const a = A.map((p) => fl(p, [0, 0])),
      b = B.map((p) => fl(p, [0, 0]));
    for (let i = a.length - 1; i > 1; i--) {
      const p = a[i - 1],
        q = a[i];
      if (!p || !q) continue;
      for (let j = b.length - 1; j > 1; j--) {
        const r = b[j - 1],
          s = b[j];
        if (!r || !s) continue;
        const dx = q[0] - p[0],
          dy = q[1] - p[1],
          ex = s[0] - r[0],
          ey = s[1] - r[1],
          d = dx * ey - dy * ex;
        if (Math.abs(d) < 1e-9) continue;
        const t = ((r[0] - p[0]) * ey - (r[1] - p[1]) * ex) / d,
          u = ((r[0] - p[0]) * dy - (r[1] - p[1]) * dx) / d;
        if (t >= 0 && t <= 1 && u >= 0 && u <= 1)
          return { i: i - 1 + t, j: j - 1 + u, p: A[i - 1].clone().lerp(A[i], t), q: B[j - 1].clone().lerp(B[j], u) };
      }
    }
    return null;
  }
  function rubs(dt) {
    let any = 0;
    me.buzz = 0;
    for (const e of E) {
      const c = me.alive && me.inv <= 0 && e.el > 0.06 && me.pts.length && e.pts.length ? cross(me.pts, e.pts) : null;
      e.c = c;
      e.buzz = 0;
      if (!c) {
        e.touch = Math.max(0, e.touch - dt * 2.5);
        if (e.touch <= 0) e.hp = Math.min(e.mx, e.hp + 0.12 * dt);
        continue;
      }
      if (e.touch <= 0) {
        snd('dash');
        buzz(15);
        const a = scr(c.p);
        if (T - penT > 1.6) {
          penT = T;
          pop(a[0], a[1] - 40, L('पेंच!', 'Tangled!'), '#ffe95c', 30);
        }
        tell(
          'pench4',
          L(
            'पेंच लग गया! रुको मत: नीचे खींचते रहो, या ऊपर रखकर ढील दो',
            'Strings crossed! Keep moving: pull down again and again, or hold up to let string run',
          ),
          4,
        );
        e.pt = 0;
      }
      e.touch = 0.45;
      any = 1;
      const v = me.vs,
        pw = sv.kite === 2 || sv.kite === 7 ? 1.25 : 1;
      e.hp -= (0.07 + 0.66 * v) * pw * dt;
      me.hp -= (0.08 + 0.46 * e.es) * (v < 0.15 ? 1.35 : 0.5) * (sv.kite === 4 ? 0.72 : 1) * dt;
      me.buzz = e.buzz = 0.35 + Math.min(1, v + e.es);
      if ((e.sk = (e.sk || 0) - dt * (8 + v * 34)) < 0) {
        e.sk = 1;
        spark(c.p, v > 0.5 ? 3 : 1);
      }
      if (e.hp <= 0) snip(e, c);
      else if (me.hp <= 0) {
        lost(e, c);
        break;
      }
    }
    if (!any && me.alive) me.hp = Math.min(1, me.hp + 0.09 * dt);
    if (any && (rasp -= dt) <= 0) {
      rasp = 0.055 + 0.05 * Math.random() - Math.min(0.03, me.vs * 0.03);
      snd('rasp', me.vs);
    }
  }
  const spark = (p, n) => {
    const s = p.distanceTo(EYE) * 0.02;
    for (let i = 0; i < n; i++)
      P.push({
        p: p.clone(),
        v: new THREE.Vector3(rnd(-1, 1), rnd(-0.4, 1.2), rnd(-1, 1)).multiplyScalar(s * 7),
        c: pick(['#ffe95c', '#fff', '#ffb03a']),
        r: s * rnd(0.25, 0.6),
        t: 0,
        d: rnd(0.2, 0.5),
        g: s * 9,
        a: rnd(0, 6),
      });
  };
  const paper = (p, cs, n) => {
    const s = p.distanceTo(EYE) * 0.02;
    for (let i = 0; i < n; i++)
      P.push({
        p: p.clone(),
        v: new THREE.Vector3(rnd(-1, 1), rnd(-0.6, 1.2), rnd(-1, 1)).multiplyScalar(s * 9),
        c: pick(cs),
        r: s * rnd(0.5, 1.2),
        t: 0,
        d: rnd(0.6, 1.4),
        g: s * 6,
        a: rnd(0, 6),
      });
  };

  /* ---------- a cut kite tumbles away with its loose string ---------- */
  function drop(k, c, ix, mat, mine) {
    const at = Math.floor(ix),
      top = k.pts.slice(at + 1),
      low = k.pts.slice(0, at + 1),
      rope = (q, o) => {
        const n = 16,
          r = [],
          L = [0];
        for (let i = 1; i < q.length; i++) L.push(L[i - 1] + q[i].distanceTo(q[i - 1]));
        let a = 0;
        for (let i = 0; i < n; i++) {
          const w = (L[L.length - 1] * i) / (n - 1);
          while (a < q.length - 2 && L[a + 1] < w) a++;
          const p = q[a].clone().lerp(q[a + 1], clamp((w - L[a]) / (L[a + 1] - L[a] || 1), 0, 1));
          r.push({ p, o: p.clone() });
        }
        return Object.assign({ r, l: Math.max(0.05, L[L.length - 1] / (n - 1)), t: 0 }, o);
      };
    if (top.length > 1)
      FL.push(
        rope([c, ...top], {
          kite: {
            p: k.pos.clone(),
            nose: k.nose,
            sp: rnd(1.2, 2.6) * (Math.random() < 0.5 ? -1 : 1),
            mat,
            size: kSize(k.R || k.d),
            d: k.d || k.R,
          },
          mine,
          v: new THREE.Vector3(rnd(-1, 2), 1.2, -2),
        }),
      );
    if (low.length > 1) FL.push(rope([...low, c], { low: 1 }));
  }
  function snip(e, c) {
    drop(e, c.q, c.j, matOf(e));
    paper(e.pos, [e.look[1], e.look[2], '#fff'], 16);
    spark(c.p, 16);
    e.dead = 1;
    e.f.e = null;
    e.f.sad = T + rnd(3.5, 5.5);
    cuts++;
    total++;
    combo++;
    const v = Math.round(100 * (1 + (lvl - 1) * 0.25) * (1 + Math.min(combo - 1, 5) * 0.25) * (e.boss ? 3 : 1));
    score += v;
    got += 2;
    me.hp = Math.min(1, me.hp + 0.35);
    const a = scr(c.p);
    pop(W / 2, H * 0.3, L('वो काटा!', 'Snip!'), '#ffc21a', 60);
    pop(a[0], a[1] + 34, '+' + v + (combo > 1 ? L(`  ${combo} लगातार`, `  ${combo} in a row`) : ''), '#fff', 24);
    hit = 0.07;
    slow = 0.75;
    shake = 10;
    flash = 0.22;
    snd('snap');
    snd('cut', Math.min(3 + combo * 2, 18));
    snd('cheer');
    buzz([25, 20, 50]);
    cheer = T + 2.2;
    tell(
      'loot4',
      L('कटी पतंग गिर रही है: अपनी पतंग उससे छुआओ और लूट लो!', 'A cut kite is falling: touch it with yours to grab it!'),
      3.6,
    );
    if (e.boss) celebrate();
    if (cuts >= need) {
      nextT0 = 2.4;
    } else if (cuts === need - 1 && lvl > 1) {
      const b = rival(1);
      if (b) banner(L('उस्ताद मैदान में!', 'The master is here!'), L('आख़िरी पतंग सबसे तेज़ है', 'The last kite is the toughest'));
    }
  }
  function lost(e, c) {
    lives--;
    combo = 0;
    drop(me, c.p, c.i, kiteM(sv.kite, ...K().colors), 1);
    spark(c.p, 14);
    me.alive = false;
    me.deadT = 0;
    hit = 0.1;
    slow = 0.8;
    shake = 14;
    flash = 0.25;
    snd('snap');
    snd('hurt');
    buzz([60, 40, 120]);
    pop(W / 2, H * 0.3, L('पतंग कट गई!', 'You got cut!'), '#ff7a6a', 46);
    for (const o of E) {
      o.mode = 'roam';
      o.mt = rnd(3, 6);
      o.touch = 0;
    }
    if (lives <= 0) overT = 2.4;
  }
  let cheer = 0,
    penT = -9;
  function loose(dt) {
    for (const f of FL) {
      f.t += dt;
      const r = f.r,
        k = f.kite;
      if (k) {
        f.v.lerp(
          v1.set(WIND.x + Math.sin(f.t * 2.3) * 2.6, -1.5 - Math.min(f.t, 4) * 0.7, WIND.z + Math.cos(f.t * 1.7) * 1.5),
          ease(1.4, dt),
        );
        k.p.addScaledVector(f.v, dt);
        k.nose += k.sp * (1 + Math.sin(f.t * 2.9)) * dt;
        if (!f.mine && me.alive && f.t > 0.45) {
          v1.copy(k.p).sub(EYE);
          const a = Math.atan2(v1.x, -v1.z),
            e = Math.atan2(v1.y, hyp(v1.x, v1.z)),
            d = hyp(a - me.az, e - me.el);
          if ((sv.kite === 1 || sv.kite === 6) && d < 0.2) k.p.lerp(me.pos, ease(2.5, dt));
          if (d < 0.075) {
            f.gone = 1;
            got += 8;
            score += 60;
            const q = scr(k.p);
            pop(q[0], q[1] - 30, L('लूट ली! +8 सिक्के', 'Grabbed! +8 coins'), '#ffe95c', 28);
            snd('loot');
            paper(k.p, ['#ffc21a', '#ffe95c'], 10);
          }
        }
      }
      for (let i = 0; i < r.length; i++) {
        const q = r[i];
        if (k && i === r.length - 1) {
          q.o.copy(q.p);
          q.p.copy(k.p);
          continue;
        }
        if (f.low && i === 0) continue;
        v1.copy(q.p)
          .sub(q.o)
          .multiplyScalar(Math.pow(0.985, dt * 60));
        q.o.copy(q.p);
        q.p.add(v1).addScaledVector(WIND, dt * dt * (k ? 1.2 : 0.7));
        q.p.y -= (k ? 2.2 : 7) * dt * dt;
      }
      for (let i = 1; i < r.length - 1; i++) {
        v2.copy(r[i - 1].p)
          .add(r[i + 1].p)
          .multiplyScalar(0.5)
          .sub(r[i].p)
          .multiplyScalar(0.22);
        r[i].p.add(v2);
        r[i].o.add(v2);
      }
      for (let z = 0; z < 8; z++)
        for (let i = 1; i < r.length; i++) {
          const a = r[i - 1].p,
            b = r[i].p,
            d = a.distanceTo(b) || 1e-4,
            m = ((d - f.l) / d) * 0.5;
          v1.copy(b).sub(a).multiplyScalar(m);
          const fa = f.low && i === 1,
            fb = k && i === r.length - 1;
          if (!fa) a.addScaledVector(v1, fb ? 2 : 1);
          if (!fb) b.addScaledVector(v1, fa ? -2 : -1);
        }
    }
    FL = FL.filter((f) => !f.gone && f.t < (f.low ? 2.4 : 9));
  }

  /* ---------- update ---------- */
  function update(rd) {
    T += rd;
    shake *= Math.exp(-8 * rd);
    flash = Math.max(0, flash - rd * 1.5);
    if (bn && (bn.t += rd) > 2.3) bn = null;
    if (hintT > 0) hintT -= rd;
    if (wind) wind.gain.value = lerp(wind.gain.value, st === 'play' ? 0.35 + me.s * 1.4 + me.vs * 0.4 : 0.25, 0.06);
    if (sky !== want) {
      skyM = Math.min(1, skyM + rd * 0.5);
      if (skyM >= 1) {
        sky = want;
        skyM = 0;
      }
    }
    for (const x of X) x.t += rd;
    X = X.filter((x) => x.t < 1.3);
    if (hit > 0) {
      hit -= rd;
      return;
    }
    let dt = rd;
    if (slow > 0) {
      slow -= rd;
      dt *= 0.38;
    }
    readFingers(dt);
    if (st === 'play') {
      if (overT > 0 && (overT -= rd) <= 0) {
        gameOver();
        return;
      }
      if (me.alive) fly(dt);
      else if ((me.deadT += dt) > 1.5 && lives > 0 && overT <= 0) launch();
      if (nextT0 > 0 && (nextT0 -= rd) <= 0) {
        lvl++;
        wave = lvl;
        cuts = 0;
        need = Math.min(3 + lvl, 9);
        lives = Math.min(lives + 1, 5);
        want = (want + 1) % 4;
        score += 200;
        banner(L(`लेवल ${lvl}`, `Level ${lvl}`), L(`${need} पतंगें काटो · एक जान और`, `Cut ${need} kites · Extra life`));
        snd('up');
      }
      if (E.length < Math.min(3 + Math.floor(lvl / 2), 6) && nextT0 <= 0 && Math.random() < dt * 0.9) rival();
      lesson();
    } else {
      ctl.pull = 0;
      me.t += dt;
      me.az = Math.sin(T * 0.4) * 0.12;
      me.el = 0.36 + Math.sin(T * 0.6) * 0.04;
      me.R = 36;
      me.nose = Math.cos(T * 0.4) * 0.35;
      me.va = Math.cos(T * 0.4) * 0.05;
      me.ve = 0;
      me.slk = 0.15;
      if (E.length < 4) rival();
    }
    for (const e of E) think(e, dt);
    place(dt);
    rubs(dt);
    loose(dt);
    E = E.filter((e) => !e.dead);
    for (const q of P) {
      q.t += dt;
      q.v.y -= q.g * dt;
      q.p.addScaledVector(q.v, dt);
      q.a += 7 * dt;
    }
    P = P.filter((q) => q.t < q.d);
    if (P.length > 280) P.splice(0, P.length - 280);
    hud();
  }
  function lesson() {
    if (tut === 0) {
      say(
        desk
          ? L(
              'ऊपर वाला तीर दबाए रखो: ढील, पतंग दूर जाएगी',
              'Hold the up arrow, or drag up and hold: string runs out and the kite flies far',
            )
          : L(
              'उंगली रखकर ऊपर सरकाओ और रोको: ढील, पतंग दूर जाएगी',
              'Slide a finger up and hold: string runs out and the kite flies far',
            ),
        0.3,
      );
      if (me.R > 46) {
        tut = 1;
        tutV = 0;
        snd('up');
      }
    } else if (tut === 1) {
      say(
        desk
          ? L(
              'नीचे वाला तीर दबाओ: डोर खिंचेगी, पतंग नोक की तरफ़ भागेगी',
              'Hold the down arrow, or drag down again and again: the kite races where its nose points',
            )
          : L('बार-बार नीचे खींचो: पतंग नोक की तरफ़ भागेगी', 'Pull down again and again: the kite races where its nose points'),
        0.3,
      );
      if (tutV > 420) {
        tut = 2;
        tutV = 0;
        snd('up');
      }
    } else if (tut === 2) {
      say(
        desk
          ? L('दायाँ-बायाँ तीर: नोक मुड़ेगी', 'Left and right arrows, or drag sideways: turn the nose')
          : L('दाएँ-बाएँ सरकाओ: नोक मुड़ेगी, फिर नीचे खींचो', 'Slide sideways to turn the nose, then pull down'),
        0.3,
      );
      tutS += Math.abs(ctl.steer) * 0.016;
      if (tutS > 1) tut = 3;
    } else if (tut === 3) {
      tut = 9;
      sv.seen.tut = 1;
      save();
      snd('up');
      banner(L('अब पेंच लड़ाओ!', 'Now fight!'), L(`${need} पतंगें काटो`, `Cut ${need} kites`));
      say(L('अपनी डोर को दूसरी पतंग की डोर के ऊपर ले जाओ', "Fly your string across another kite's string"), 4.5);
    }
  }
  function gameOver() {
    st = 'over';
    isRecord = score > (sv.best4 || 0);
    if (isRecord && score > 3000) celebrate();
    if (isRecord) sv.best4 = score;
    sv.coins += got;
    save();
    show('over');
  }

  /* ---------- small pictures and words drawn over the sky ---------- */
  function txt(m, x, y, s, c, w = 800) {
    g.font = F(w, s);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.lineWidth = s * 0.14;
    g.strokeStyle = 'rgba(24,18,34,.72)';
    g.strokeText(m, x, y);
    g.fillStyle = c;
    g.fillText(m, x, y);
  }
  function fit(m, x, y, s, c) {
    g.font = F(800, s);
    const w = g.measureText(m).width;
    txt(m, x, y, w > W - 40 ? (s * (W - 40)) / w : s, c);
  }
  function rr(x, y, w, h, r, s) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    if (s) g.stroke();
    g.fill();
  }
  /* ---------- the 3D world ----------
   Everything is built from code: textures are painted on canvases, houses are merged boxes. */
  const FOV = 50,
    V3 = THREE.Vector3;
  const gl = new THREE.WebGLRenderer({ canvas: world3d, antialias: true, powerPreference: 'high-performance' });
  gl.toneMapping = THREE.ACESFilmicToneMapping;
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(),
    eye = new THREE.PerspectiveCamera(FOV, 1, 0.1, 3200);
  scene.add(eye);
  scene.fog = new THREE.Fog('#fff', 120, 1150);
  let q = Math.min(devicePixelRatio || 1, 1.6);
  const sun = new THREE.DirectionalLight('#fff', 3),
    hemi = new THREE.HemisphereLight('#bcd', '#a87', 1.2),
    fill = new THREE.PointLight('#ffe6cc', 0.35, 1.6, 1.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -95, right: 95, top: 95, bottom: -95, near: 10, far: 700 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.25;
  scene.add(sun, sun.target, hemi);
  eye.add(fill);
  fill.position.set(0, 0.12, 0.1);
  let dice = 4711;
  const seed = () => {
      dice = (dice * 16807) % 2147483647;
      return (dice - 1) / 2147483646;
    },
    sr = (a, b) => a + seed() * (b - a),
    sp1 = (a) => a[(seed() * a.length) | 0];
  function tex(w, h, f, o = {}) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    f(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    if (o.rep) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }
  const grime = (c, w, h, n, a) => {
    for (let i = 0; i < n; i++) {
      c.fillStyle = seed() < 0.5 ? `rgba(60,40,25,${seed() * a})` : `rgba(255,250,240,${seed() * a})`;
      const s = sr(1, w * 0.05);
      c.fillRect(seed() * w, seed() * h, s, s * sr(0.4, 3));
    }
  };
  /* walls: 4 x 4 bays of 3 m, painted plaster with shaded windows, sills, stains and pipes */
  const lit = [];
  for (let i = 0; i < 16; i++) lit.push(seed() < 0.55);
  const wins = (c, f) => {
    for (let i = 0; i < 16; i++) {
      const x = (i % 4) * 256,
        y = (i >> 2) * 256;
      f(c, x, y, i);
    }
  };
  const KINDS = [];
  for (let i = 0; i < 16; i++) KINDS.push((seed() * 4) | 0);
  const wallT = tex(
    1024,
    1024,
    (c, w, h) => {
      c.fillStyle = '#efe8dc';
      c.fillRect(0, 0, w, h);
      grime(c, w, h, 900, 0.07);
      wins(c, (c, x, y, i) => {
        const k = KINDS[i];
        const g1 = c.createLinearGradient(0, y + 190, 0, y + 256);
        g1.addColorStop(0, 'rgba(80,55,35,0)');
        g1.addColorStop(1, 'rgba(80,55,35,.22)');
        c.fillStyle = g1;
        c.fillRect(x, y + 190, 256, 66);
        c.fillStyle = 'rgba(70,50,35,.35)';
        c.fillRect(x, y + 246, 256, 5);
        c.fillStyle = 'rgba(255,255,255,.35)';
        c.fillRect(x, y + 251, 256, 5);
        const wx = x + (k === 1 ? 58 : 78),
          ww = k === 1 ? 140 : 100,
          wy = y + (k === 3 ? 52 : 62),
          wh = k === 3 ? 190 : 118;
        c.fillStyle = 'rgba(40,25,18,.42)';
        c.fillRect(wx - 14, wy - 4, ww + 34, 24);
        c.fillStyle = '#d9cdb8';
        c.fillRect(wx - 16, wy - 18, ww + 32, 14); // sun shade
        c.fillStyle = ['#5b3a22', '#e9e2d2', '#2f5b57', '#6b4327'][k];
        c.fillRect(wx - 6, wy, ww + 12, wh + 6);
        const gg = c.createLinearGradient(0, wy, 0, wy + wh);
        gg.addColorStop(0, '#141a22');
        gg.addColorStop(1, '#3b4a58');
        c.fillStyle = gg;
        c.fillRect(wx, wy + 4, ww, wh - 4);
        c.fillStyle = 'rgba(190,215,235,.22)';
        c.beginPath();
        c.moveTo(wx, wy + wh);
        c.lineTo(wx + ww * 0.6, wy + 4);
        c.lineTo(wx + ww * 0.85, wy + 4);
        c.lineTo(wx + ww * 0.25, wy + wh);
        c.fill();
        c.fillStyle = ['#5b3a22', '#e9e2d2', '#2f5b57', '#6b4327'][k];
        for (let q = 1; q < 3; q++) c.fillRect(wx + (ww * q) / 3 - 2, wy, 4, wh);
        c.fillRect(wx, wy + wh * 0.42, ww, 4);
        c.fillStyle = 'rgba(20,16,14,.75)';
        if (k !== 3) for (let q = 1; q < 9; q++) c.fillRect(wx + (ww * q) / 9, wy + 4, 1.6, wh - 4);
        c.fillStyle = '#cfc2ac';
        c.fillRect(wx - 10, wy + wh + 4, ww + 20, 7);
        for (let q = 0; q < 5; q++) {
          c.fillStyle = `rgba(60,42,30,${sr(0.05, 0.16)})`;
          c.fillRect(wx + sr(-8, ww), wy + wh + 11, sr(3, 10), sr(20, 80));
        }
        if (i % 5 === 1) {
          c.fillStyle = '#8c8a86';
          c.fillRect(x + 18, y, 7, 256);
          c.fillStyle = 'rgba(0,0,0,.25)';
          c.fillRect(x + 25, y, 4, 256);
        }
        if (i % 7 === 3) {
          c.fillStyle = '#e4e4e0';
          c.fillRect(x + 202, y + 150, 44, 30);
          c.fillStyle = '#777';
          c.beginPath();
          c.arc(x + 224, y + 165, 11, 0, 7);
          c.fill();
        }
      });
    },
    { rep: 1 },
  );
  const glowT = tex(
    512,
    512,
    (c, w, h) => {
      c.fillStyle = '#000';
      c.fillRect(0, 0, w, h);
      c.scale(0.5, 0.5);
      wins(c, (c, x, y, i) => {
        if (!lit[i]) return;
        const k = KINDS[i];
        c.fillStyle = sp1(['#ffb85c', '#ffd08a', '#ff9c42', '#d8ecff']);
        c.fillRect(x + (k === 1 ? 58 : 78), y + (k === 3 ? 56 : 66), k === 1 ? 140 : 100, k === 3 ? 186 : 114);
      });
    },
    { rep: 1 },
  );
  const cemT = tex(
    512,
    512,
    (c, w, h) => {
      c.fillStyle = '#e6e0d6';
      c.fillRect(0, 0, w, h);
      grime(c, w, h, 1500, 0.1);
      c.strokeStyle = 'rgba(60,45,35,.25)';
      c.lineWidth = 2;
      for (let i = 0; i < 9; i++) {
        c.beginPath();
        let x = seed() * w,
          y = seed() * h;
        c.moveTo(x, y);
        for (let k = 0; k < 9; k++) c.lineTo((x += sr(-40, 40)), (y += sr(-40, 40)));
        c.stroke();
      }
    },
    { rep: 1 },
  );
  const wallM = new THREE.MeshStandardMaterial({
    map: wallT,
    emissiveMap: glowT,
    emissive: '#fff',
    emissiveIntensity: 0,
    vertexColors: true,
    roughness: 0.92,
  });
  const flatM = new THREE.MeshStandardMaterial({ map: cemT, vertexColors: true, roughness: 0.95, side: THREE.DoubleSide });

  const PAINT = [
    '#e8b08a',
    '#e9c9a0',
    '#d98f6a',
    '#f0dcc0',
    '#d7a48c',
    '#e6d3b0',
    '#b9cfd0',
    '#e2a07a',
    '#f3e8d6',
    '#c9b08e',
    '#dba9a0',
    '#a9c4b4',
    '#e7bd7a',
  ].map(rgb);
  const stoneM = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.78,
      side: THREE.DoubleSide,
      emissive: '#ffc98a',
      emissiveIntensity: 0,
    }),
    goldM = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.34,
      metalness: 0.25,
      side: THREE.DoubleSide,
      emissive: '#d98a1a',
      emissiveIntensity: 0.2,
    });
  /* at night the sights are floodlit from the front and below, in their own colours */
  for (const m of [stoneM, goldM])
    m.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        'totalEmissiveRadiance *= vColor * (.16 + .95 * pow(max(dot(normal, normalize(vec3(-.45, -.12, .8))), 0.), 1.6));',
      );
    };
  const LEAF = ['#4f6b2c', '#5d7a35', '#3f5a28', '#6e8038'].map(rgb),
    CL = ['#b8382f', '#e8e2d6', '#2c5f9e', '#d9a02c', '#7d3a6b', '#2f7d5b'].map(rgb),
    SKIN = rgb('#8a5a3c');
  const tree = (m, x, z, s) => {
      m.add(cyl, x, s * 0.25, z, 0.5, s * 0.55, 0.5, rgb('#5a4230'));
      const c = sp1(LEAF);
      for (let i = 0; i < 4; i++)
        m.add(
          ball,
          x + sr(-0.3, 0.3) * s,
          s * sr(0.6, 0.95),
          z + sr(-0.3, 0.3) * s,
          s * sr(0.55, 0.8),
          s * sr(0.45, 0.65),
          s * sr(0.55, 0.8),
          c,
          0.35,
        );
    },
    bush = (m, x, z, s) => {
      const c = sp1(LEAF);
      for (let i = 0; i < 2; i++)
        m.add(ball0, x + sr(-0.2, 0.2) * s, s * sr(0.5, 0.75), z + sr(-0.2, 0.2) * s, s * 0.95, s * 0.85, s * 0.95, c, 0.35);
    };
  const person = (m, x, y, z) => {
    const c = sp1(CL);
    m.add(cap, x, y + 1.05, z, 0.42, 0.42, 0.3, c, 0.8);
    m.add(cyl, x - 0.1, y + 0.38, z, 0.17, 0.76, 0.17, rgb('#3a3a48'));
    m.add(cyl, x + 0.1, y + 0.38, z, 0.17, 0.76, 0.17, rgb('#3a3a48'));
    m.add(ball, x, y + 1.63, z, 0.27, 0.32, 0.27, SKIN);
    m.add(ball, x, y + 1.72, z + 0.03, 0.29, 0.24, 0.29, rgb('#1c1512'));
  };
  const CH = 182;
  const inside = (areas, x, z, m) => (areas || []).some((a) => x > a[0] - m && x < a[1] + m && z > a[2] - m && z < a[3] + m);
  /* a palm, or the slope of a tiled roof, for cities by the sea */
  const palm = (m, x, z, h) => {
    const g = rgb(sp1(['#7fb04e', '#8fbf55', '#6ea046'])),
      lean = sr(-0.12, 0.12) * h;
    m.add(cyl, x + lean / 2, h / 2, z, 0.4, h, 0.4, rgb('#7a6248'));
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU + seed(),
        l = h * sr(0.3, 0.4),
        c = Math.cos(a),
        d = Math.sin(a),
        at = (t, up, w) => [x + lean + c * l * t - d * w, h + up * l, z + d * l * t + c * w];
      m.quad(at(0, 0, -0.1), at(0, 0, 0.1), at(0.5, 0.15, 0.5), at(0.5, 0.15, -0.5), [0, 1, 0], [0, 0, 1, 0, 1, 1, 0, 1], g);
      m.quad(
        at(0.5, 0.15, -0.5),
        at(0.5, 0.15, 0.5),
        at(1, -0.3, 0.06),
        at(1, -0.3, -0.06),
        [0, 1, 0],
        [0, 0, 1, 0, 1, 1, 0, 1],
        g,
      );
    }
  };
  const tiled = (m, x, y, z, w, d) => {
    const a = x - w / 2 - 0.5,
      b = x + w / 2 + 0.5,
      e = z - d / 2 - 0.5,
      f = z + d / 2 + 0.5,
      t = y + d * 0.3,
      c = rgb(sp1(['#b5502f', '#c0603a', '#a4472c'])),
      u = [0, 0, w / 5, 0, w / 5, 1, 0, 1];
    m.quad([a, y, f], [b, y, f], [b, t, z], [a, t, z], [0, 0.85, 0.5], u, c);
    m.quad([b, y, e], [a, y, e], [a, t, z], [b, t, z], [0, 0.85, -0.5], u, c);
    for (const q of [x - w / 2, x + w / 2])
      m.quad([q, y, z + d / 2], [q, y, z - d / 2], [q, t - 0.2, z], [q, t - 0.2, z], [q < x ? -1 : 1, 0, 0], u, rgb('#efe6d6'));
  };
  function chunk(v, cfg = {}, at = null) {
    // one stretch of city; `at` is its number along z, or null for a stretch that is reused far away
    const paint = cfg.paint ? cfg.paint.map(rgb) : PAINT;
    const A = new Mesh3(),
      B = new Mesh3(),
      D = new Mesh3();
    for (let gx = -27; gx <= 27; gx++)
      for (let gz = 0; gz < 13; gz++) {
        const x = gx * 14 + sr(-1, 1),
          z = -gz * 14 - 7 + sr(-1, 1),
          far = Math.abs(gx) > 13;
        if (at !== null && inside(cfg.open, x, z - at * CH, 7)) continue;
        if (v === 0 && Math.abs(x) < 41 && gz < 3) continue;
        if (v === 2 && Math.abs(x) < 40 && gz > 9) continue;
        if ((gx + 60) % 7 === 4) {
          if (gx && seed() < 0.35) (far ? bush : tree)(far ? B : D, x + sr(-3, 3), z, sr(6, 9));
          continue;
        }
        if (cfg.palms && seed() < 0.3) {
          for (let i = 0; i < (far ? 2 : 4); i++) palm(B, x + sr(-5, 5), z + sr(-5, 5), sr(9, 15));
          if (seed() < 0.6) continue;
        }
        if (seed() < 0.1) {
          (far ? bush : tree)(far ? B : D, x, z, sr(7, 12));
          if (!far) {
            bush(B, x, z, 8);
            tree(D, x + 5, z + 3, sr(5, 8));
          }
          continue;
        }
        const w = sr(10.5, 14),
          d = sr(10.5, 13.6),
          st = cfg.storeys
            ? cfg.storeys[0] + ((seed() * (cfg.storeys[1] + 1)) | 0)
            : Math.abs(gx) < 3
              ? 1 + ((seed() * 3) | 0)
              : 2 + ((seed() * (seed() < 0.12 ? 6 : 3)) | 0),
          h = st * 3 + 0.4,
          c = sp1(paint).map((q) => q * sr(0.82, 1.05)),
          lo = c.map((q) => q * 0.62),
          a = x - w / 2,
          b = x + w / 2,
          e = z - d / 2,
          f = z + d / 2,
          t = h + 0.9,
          o = ((seed() * 4) | 0) / 4,
          oy = ((seed() * 4) | 0) / 4,
          uv = (l) => [o, oy, o + l / 12, oy, o + l / 12, oy + t / 12, o, oy + t / 12];
        A.quad([a, 0, f], [b, 0, f], [b, t, f], [a, t, f], [0, 0, 1], uv(w), c, lo);
        A.quad([b, 0, e], [a, 0, e], [a, t, e], [b, t, e], [0, 0, -1], uv(w), c, lo);
        A.quad([b, 0, f], [b, 0, e], [b, t, e], [b, t, f], [1, 0, 0], uv(d), c, lo);
        A.quad([a, 0, e], [a, 0, f], [a, t, f], [a, t, e], [-1, 0, 0], uv(d), c, lo);
        const rc = sp1([
          [0.62, 0.57, 0.5],
          [0.72, 0.66, 0.58],
          [0.56, 0.38, 0.3],
          [0.66, 0.62, 0.58],
        ]);
        B.quad(
          [a, h, f],
          [b, h, f],
          [b, h, e],
          [a, h, e],
          [0, 1, 0],
          [a / 9, f / 9, b / 9, f / 9, b / 9, e / 9, a / 9, e / 9],
          rc,
        );
        if (cfg.tiles && seed() < 0.7) {
          tiled(B, x, h + 0.9, z, w, d);
          continue;
        }
        if (far && seed() < 0.6) continue;
        const r = 0.22,
          cc = c.map((q) => q * 0.9); // parapet with real thickness
        B.box(x, h, f - r / 2, w, 0.92, r, cc);
        B.box(x, h, e + r / 2, w, 0.92, r, cc);
        B.box(a + r / 2, h, z, r, 0.92, d, cc);
        B.box(b - r / 2, h, z, r, 0.92, d, cc);
        if (seed() < 0.6) {
          B.box(x + w * 0.28, h, z - d * 0.26, 3.4, 2.6, 3.6, c);
          B.box(x + w * 0.28, h + 2.6, z - d * 0.26, 3.9, 0.18, 4.1, rc);
        }
        if (seed() < 0.65) {
          const tx = x - w * 0.3,
            tz = z - d * 0.25,
            k = sp1([rgb('#1b1b1d'), rgb('#1b1b1d'), rgb('#e9e9e4'), rgb('#2c5f9e')]);
          D.box(tx, h, tz, 1.8, 0.9, 1.8, rc);
          D.add(cyl, tx, h + 1.6, tz, 1.5, 1.4, 1.5, k, 0.7);
          D.add(cyl, tx, h + 2.4, tz, 0.8, 0.25, 0.8, k);
        }
        if (far) continue;
        if (seed() < 0.3) {
          D.box(x, h + 1.9, z + d * 0.2, w * 0.6, 0.03, 0.03, [0.2, 0.2, 0.2]);
          for (let i = 0; i < 5; i++) D.box(x - w * 0.24 + i * w * 0.12, h + 1.05, z + d * 0.2, w * 0.09, 0.85, 0.04, sp1(CL));
        }
        if (seed() < 0.25) {
          D.add(cyl, x + w * 0.1, h + 2.2, z, 0.07, 3.6, 0.07, [0.25, 0.25, 0.27]);
          D.box(x + w * 0.1, h + 3.6, z, 1.7, 0.05, 0.05, [0.3, 0.3, 0.32]);
          D.box(x + w * 0.1, h + 3.1, z, 1.2, 0.05, 0.05, [0.3, 0.3, 0.32]);
        }
        if (seed() < 0.3) for (let i = 0; i < 1 + seed() * 3; i++) person(D, x + sr(-3, 3), h, z + sr(-1, 3));
      }
    if (v === 1 && !cfg.paint) {
      // white temple
      const x = -58,
        z = -95,
        s = rgb('#f1e9dc');
      B.box(x, 0, z, 24, 5, 24, s);
      for (const [dx, dz, k] of [
        [0, 0, 1],
        [8, 8, 0.45],
        [-8, 8, 0.45],
        [8, -8, 0.45],
        [-8, -8, 0.45],
      ]) {
        const L = new THREE.LatheGeometry(
          [
            [5, 0],
            [5, 5],
            [4.7, 10],
            [4, 15],
            [2.9, 20],
            [1.6, 24],
            [1.9, 25],
            [1.2, 26.5],
            [0.3, 27.5],
            [0.15, 31],
            [0, 31],
          ].map((a) => new THREE.Vector2(...a)),
          14,
        );
        L.scale(1 / 10, 1 / 31, 1 / 10);
        B.add(L, x + dx, 5, z + dz, 10 * k, 31 * k, 10 * k, s, 0.85);
      }
      B.box(x + 0.8, 5 + 31, z, 1.6, 1.1, 0.05, rgb('#ff7a1a'));
    }
    if (v === 2 && !cfg.paint) {
      // old palace with domes
      const x = 62,
        z = -100,
        s = rgb('#d98d6b'),
        w = rgb('#f0e4d2');
      B.box(x, 0, z, 44, 13, 24, s);
      B.box(x, 13, z, 46, 0.7, 26, w);
      for (let i = -2; i <= 2; i++) {
        B.add(cyl, x + i * 9, 16, z + 9, 5, 5.6, 5, s, 0.8);
        B.add(dome, x + i * 9, 18.6, z + 9, 6, 7, 6, w, 0.8);
        B.add(cyl, x + i * 9, 22.6, z + 9, 0.2, 2, 0.2, rgb('#d9a02c'));
      }
      B.add(cyl, x, 20, z - 3, 15, 14, 15, s, 0.8);
      B.add(dome, x, 27, z - 3, 16.5, 20, 16.5, w, 0.75);
      B.add(cyl, x, 38, z - 3, 0.35, 4, 0.35, rgb('#d9a02c'));
    }
    const G = [A.geo(), B.geo(), D.geo()];
    return () => {
      const g = new THREE.Group();
      G.forEach((o, i) => {
        const k = new THREE.Mesh(o, i ? flatM : wallM);
        k.receiveShadow = true;
        g.add(k);
      });
      return g;
    };
  }
  const cityDice = dice; // the old city always comes out the same
  dice = 1;
  const placed = (o, n) => {
    o.position.z = -n * CH;
    o.children[2].visible = n < 3;
    for (const q of o.children) q.castShadow = n < 2;
    return o;
  };
  const groundT = cemT.clone();
  groundT.repeat.set(300, 300);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(6000, 6000).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ map: groundT, color: '#a08a70', roughness: 1 }),
  );
  ground.receiveShadow = true;
  scene.add(ground);
  const hills = new THREE.Group();
  scene.add(hills);
  {
    for (let r = 0; r < 2; r++) {
      const p = [],
        al = [],
        n = 120,
        R0 = 1300 + r * 500;
      for (let i = 0; i < n; i++) {
        const a = Math.PI * (1.02 + (i / (n - 1)) * 0.96),
          h = 40 + r * 70 + 70 * Math.abs(Math.sin(i * 0.13 + r * 2) * Math.sin(i * 0.31 + r)) + 14 * seed();
        al.push(1, 1, 1, 0, 1, 1, 1, 1);
        p.push(Math.cos(a) * R0, -150, Math.sin(a) * R0, Math.cos(a) * R0, h, Math.sin(a) * R0);
      }
      const ix = [];
      for (let i = 0; i < n - 1; i++) ix.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(al, 4));
      g.setIndex(ix);
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ fog: false, side: 2, vertexColors: true, transparent: true }));
      m.renderOrder = -5 - r;
      m.material.depthWrite = false;
      m.k = r;
      hills.add(m);
    }
  }

  /* sky with drifting clouds, sun or moon, and stars */
  const SU = {
    top: { value: new THREE.Color() },
    hor: { value: new THREE.Color() },
    sc: { value: new THREE.Color() },
    sd: { value: new V3() },
    nt: { value: 0 },
    t: { value: 0 },
    cl: { value: new THREE.Color() },
  };
  const dm = new THREE.Mesh(
    new THREE.SphereGeometry(2600, 32, 20),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: SU,
      vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 d;uniform vec3 top,hor,sc,sd,cl;uniform float nt,t;
float h(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
void main(){vec3 v=normalize(d);float y=max(v.y,0.),s=max(dot(v,sd),0.);
vec3 c=mix(hor,top,pow(1.-exp(-y*3.6),.85));
c+=sc*(pow(s,6.)*.16+pow(s,60.)*.35)*(1.-nt*.75);
if(nt>.01&&v.y>0.){vec2 g=v.xz/(v.y+.35)*95.;float k=h(floor(g));vec2 f=fract(g)-.5;c+=nt*step(.965,k)*smoothstep(.22,.0,length(f))*(.5+.5*sin(t*2.+k*900.));}
c+=sc*mix(smoothstep(.9994,.9998,s)*14.,smoothstep(.9988,.9991,s)*(.85+.3*fb(v.xy*60.)),nt);
if(v.y>.015){vec2 p=v.xz/(v.y+.09)*1.15+vec2(t*.006,t*.002);float a=fb(p*1.5),b=fb(p*1.5+sd.xz*.16);float m=smoothstep(.47,.78,a)*smoothstep(.015,.2,v.y);vec3 k=mix(cl,hor*.72+top*.12,clamp((b-.42)*2.4,0.,1.));k+=sc*pow(s,8.)*.35;c=mix(c,k,m*.88);}
gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
    }),
  );
  dm.renderOrder = -10;
  dm.frustumCulled = false;
  scene.add(dm);
  const DAY = [
    {
      top: '#3f78bd',
      hor: '#f2cfa2',
      sc: '#ffcf96',
      cl: '#fff1de',
      s: 3.3,
      h: 1.35,
      hs: '#bcd3ee',
      hg: '#c09a72',
      a: -2.2,
      e: 0.5,
      n: 0,
    },
    {
      top: '#1f5fb4',
      hor: '#b9d6ea',
      sc: '#fff3dc',
      cl: '#ffffff',
      s: 3.7,
      h: 1.35,
      hs: '#c6dcf5',
      hg: '#c2a582',
      a: 2.3,
      e: 0.95,
      n: 0,
    },
    {
      top: '#8d9dbb',
      hor: '#ffc79a',
      sc: '#ffc48c',
      cl: '#ffe3c6',
      s: 3.1,
      h: 1.45,
      hs: '#cbc6d8',
      hg: '#c49a7c',
      a: 2.35,
      e: 0.46,
      n: 0,
    },
    {
      top: '#050a1c',
      hor: '#22335a',
      sc: '#a9c0f0',
      cl: '#31426b',
      s: 0.75,
      h: 0.75,
      hs: '#4a64a0',
      hg: '#4a3f48',
      a: 0.3,
      e: 0.5,
      n: 1,
    },
  ].map((d) => {
    for (const k of ['top', 'hor', 'sc', 'cl', 'hs', 'hg']) d[k] = new THREE.Color(d[k]);
    return d;
  });
  function light(a, b, m) {
    const f = (k) => lerp(a[k], b[k], m),
      c = (o, k) => o.lerpColors(a[k], b[k], m);
    c(SU.top.value, 'top');
    c(SU.hor.value, 'hor');
    c(SU.sc.value, 'sc');
    c(SU.cl.value, 'cl');
    SU.nt.value = f('n');
    SU.t.value = T;
    const A = f('a'),
      E1 = f('e');
    SU.sd.value.set(Math.sin(A) * Math.cos(E1), Math.sin(E1), -Math.cos(A) * Math.cos(E1));
    c(sun.color, 'sc');
    sun.intensity = f('s');
    c(hemi.color, 'hs');
    c(hemi.groundColor, 'hg');
    hemi.intensity = f('h') * 1.7;
    c(scene.fog.color, 'hor');
    wallM.emissiveIntensity = f('n') * 3;
    stoneM.emissiveIntensity = f('n') * 0.62;
    goldM.emissiveIntensity = 0.2 + f('n') * 1.6;
    lampM.opacity = f('n') * 0.95;
    for (const h of hills.children)
      h.material.color
        .copy(SU.hor.value)
        .lerp(SU.top.value, 0.34 - h.k * 0.15)
        .multiplyScalar(0.86 + h.k * 0.06);
  }
  /* soft cloud banks to fly through */
  const puffT = tex(256, 160, (c, w, h) => {
    for (let i = 0; i < 46; i++) {
      const a = seed() * TAU,
        r = Math.sqrt(seed()),
        x = w / 2 + Math.cos(a) * r * w * 0.32,
        y = h * 0.58 + Math.sin(a) * r * h * 0.2 - Math.cos(a * 2) * 6,
        s = sr(18, 42) * (1.1 - r * 0.5),
        g = c.createRadialGradient(x, y - s * 0.2, 0, x, y, s);
      const l = (210 + 45 * (1 - y / h)) | 0;
      g.addColorStop(0, `rgba(${l + 18},${l + 18},${l + 20},.34)`);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
    }
  });
  const puffs = [];
  for (let i = 0; i < 20; i++) {
    const s = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: puffT, transparent: true, depthWrite: false, fog: false, opacity: sr(0.55, 0.9) }),
    );
    const k = sr(26, 64);
    s.scale.set(k * 1.8, k, 1);
    s.b = [sr(-160, 160), sr(0, 300), -sr(30, 230)];
    puffs.push(s);
    scene.add(s);
  }

  /* ---------- paper kites ---------- */
  const LOOK = [
    [0, '#e6217a', '#ffc21a'],
    [1, '#1f5fd6', '#fff6e0'],
    [2, '#12a05c', '#fff6e0'],
    [3, '#ff7a1a', '#7a2bb8'],
    [4, '#7a2bb8', '#ffc21a'],
    [0, '#10b3b0', '#fff6e0'],
    [2, '#e6217a', '#fff6e0'],
    [4, '#1f5fd6', '#ff7a1a'],
    [1, '#12a05c', '#ffc21a'],
    [3, '#ffc21a', '#e6217a'],
  ];
  const kiteG = new THREE.PlaneGeometry(2.56, 2.8, 10, 10);
  {
    const P = kiteG.attributes.position;
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i),
        y = P.getY(i) - 0.12;
      P.setXYZ(i, x, y, -0.2 * x * x - 0.05 * y * y + 0.03 * Math.sin(x * 5 + y * 4));
    }
    kiteG.computeVertexNormals();
  }
  const kMat = new Map();
  function kiteM(pat, a, b, face) {
    const id = pat + a + b + (face || '');
    let m = kMat.get(id);
    if (m) return m;
    const t = tex(256, 280, (c, w, h) => {
      drawKite(c, 128, 128, 100, 0, pat, a, b, 1, '#6e4a28');
      if (face) {
        c.fillStyle = '#fff';
        c.beginPath();
        c.arc(97, 155, 16, 0, TAU);
        c.arc(159, 155, 16, 0, TAU);
        c.fill();
        c.fillStyle = INK;
        c.beginPath();
        c.arc(99, 158, 8, 0, TAU);
        c.arc(157, 158, 8, 0, TAU);
        c.fill();
        c.strokeStyle = INK;
        c.lineWidth = 7;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(76, 130);
        c.lineTo(112, 143);
        c.moveTo(180, 130);
        c.lineTo(144, 143);
        c.moveTo(108, 190);
        c.quadraticCurveTo(128, 176, 148, 190);
        c.stroke();
      }
      c.globalCompositeOperation = 'source-atop';
      for (let i = 0; i < 260; i++) {
        c.fillStyle = seed() < 0.5 ? 'rgba(255,255,255,.09)' : 'rgba(70,40,20,.07)';
        c.fillRect(seed() * w, seed() * h, sr(1, 3), sr(4, 40));
      }
      c.lineWidth = 1.2;
      for (let i = 0; i < 16; i++) {
        c.strokeStyle = i % 2 ? 'rgba(255,255,255,.3)' : 'rgba(60,30,20,.16)';
        c.beginPath();
        const x = seed() * w,
          y = seed() * h;
        c.moveTo(x, y);
        c.lineTo(x + sr(-70, 70), y + sr(-70, 70));
        c.stroke();
      }
    });
    m = new THREE.MeshStandardMaterial({
      map: t,
      emissiveMap: t,
      emissive: '#fff',
      emissiveIntensity: 0.62,
      side: THREE.DoubleSide,
      alphaTest: 0.45,
      alphaToCoverage: true,
      roughness: 0.62,
      fog: false,
    });
    kMat.set(id, m);
    return m;
  }
  const pools = [];
  function pool(make) {
    const a = [];
    let n = 0;
    const o = {
      get() {
        let m = a[n];
        if (!m) {
          m = make();
          a.push(m);
          scene.add(m);
        }
        n++;
        m.visible = true;
        return m;
      },
      end() {
        for (let i = n; i < a.length; i++) a[i].visible = false;
        n = 0;
      },
    };
    pools.push(o);
    return o;
  }
  const kiteP = pool(() => {
    const m = new THREE.Mesh(kiteG, wallM);
    m.castShadow = true;
    return m;
  });
  const RN = 18;
  const ribP = pool(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(RN * 6), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(RN * 8), 4));
    const ix = [];
    for (let i = 0; i < RN - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setIndex(ix);
    const m = new THREE.Mesh(
      g,
      new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, side: 2, fog: false, depthWrite: false }),
    );
    m.frustumCulled = false;
    m.renderOrder = 3;
    return m;
  });
  const col = new THREE.Color(),
    ta = new V3(),
    tb = new V3();
  function rib(pts, c, px, al = 1, fade = 0) {
    const m = ribP.get(),
      P = m.geometry.attributes.position,
      Q = m.geometry.attributes.color,
      n = Math.min(pts.length, RN);
    col.set(c);
    for (let i = 0; i < n; i++) {
      const p = pts[i];
      ta.copy(pts[Math.min(i + 1, n - 1)]).sub(pts[Math.max(i - 1, 0)]);
      tb.copy(eye.position).sub(p);
      const d = tb.length();
      ta.cross(tb)
        .normalize()
        .multiplyScalar((px * d * TAV) / H);
      P.setXYZ(i * 2, p.x + ta.x, p.y + ta.y, p.z + ta.z);
      P.setXYZ(i * 2 + 1, p.x - ta.x, p.y - ta.y, p.z - ta.z);
      const f = al * (fade ? clamp((i / (n - 1)) * fade, 0, 1) : 1);
      Q.setXYZW(i * 2, col.r, col.g, col.b, f);
      Q.setXYZW(i * 2 + 1, col.r, col.g, col.b, f);
    }
    m.geometry.setDrawRange(0, (n - 1) * 6);
    P.needsUpdate = Q.needsUpdate = true;
  }
  const spr = (t, o = {}) =>
    new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false, ...o }));
  const glT = tex(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.25, 'rgba(255,240,200,.5)');
    g.addColorStop(1, 'rgba(255,220,140,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
  const glowP = pool(() => spr(glT, { blending: THREE.AdditiveBlending }));
  const conf = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 0.7),
    new THREE.MeshBasicMaterial({ side: 2, fog: false }),
    300,
  );
  conf.frustumCulled = false;
  scene.add(conf);
  const M4 = new THREE.Matrix4(),
    Q4 = new THREE.Quaternion(),
    EU = new THREE.Euler(),
    S3 = new V3();

  /* ---------- my terrace and the roofs right around it ---------- */
  const FLY = [];
  const roofDice = dice;
  /* builds the roofs; gives back where the fliers stand. In the newer cities the rows behind are lower,
     so that the sights can be seen over them. */
  function roofs(cfg, into) {
    dice = roofDice;
    const spots = [];
    let count = 0;
    const A = new Mesh3(),
      B = new Mesh3(),
      D = new Mesh3(),
      c = (h) => rgb(h);
    const house = (x, z, w, d, h, col, floor, o = {}) => {
      if (cfg.near) {
        if (z < -20) return;
        if (z < -5) h = 5.6 + (count % 3) * 0.5;
        col = cfg.near[count++ % cfg.near.length];
        o = { ...o, rc: null };
      }
      const cc = c(col),
        lo = cc.map((q) => q * 0.55),
        a = x - w / 2,
        b = x + w / 2,
        e = z - d / 2,
        f = z + d / 2,
        t = h + 0.95,
        k = ((seed() * 4) | 0) / 4,
        uv = (l) => [k, 0, k + l / 12, 0, k + l / 12, t / 12, k, t / 12],
        r = 0.2;
      A.quad([a, 0, f], [b, 0, f], [b, t, f], [a, t, f], [0, 0, 1], uv(w), cc, lo);
      A.quad([b, 0, f], [b, 0, e], [b, t, e], [b, t, f], [1, 0, 0], uv(d), cc, lo);
      A.quad([a, 0, e], [a, 0, f], [a, t, f], [a, t, e], [-1, 0, 0], uv(d), cc, lo);
      A.quad([b, 0, e], [a, 0, e], [a, t, e], [b, t, e], [0, 0, -1], uv(w), cc, lo);
      const fl = c(floor),
        wl = cc.map((q) => q * 0.95);
      B.quad([a, h, f], [b, h, f], [b, h, e], [a, h, e], [0, 1, 0], [a / 7, f / 7, b / 7, f / 7, b / 7, e / 7, a / 7, e / 7], fl);
      B.box(x, h, f - r / 2, w, 0.98, r, wl);
      B.box(x, h, e + r / 2, w, 0.98, r, wl);
      B.box(a + r / 2, h, z, r, 0.98, d, wl);
      B.box(b - r / 2, h, z, r, 0.98, d, wl);
      for (const [X, Z, L, M] of [
        [x, f - r / 2, w + 0.1, r + 0.12],
        [x, e + r / 2, w + 0.1, r + 0.12],
        [a + r / 2, z, r + 0.12, d + 0.1],
        [b - r / 2, z, r + 0.12, d + 0.1],
      ])
        B.box(X, h + 0.98, Z, L, 0.07, M, c('#d9d2c4'));
      if (o.room) {
        const [X, Z, W1, D1] = o.room;
        B.box(x + X, h, z + Z, W1, 2.7, D1, c(o.rc || col));
        B.box(x + X, h + 2.7, z + Z, W1 + 0.5, 0.2, D1 + 0.5, c('#cfc6b6'));
        D.box(x + X - 0.2, h, z + Z + D1 / 2 + 0.03, 1, 2.05, 0.05, c(o.door || '#2a5f94'));
        D.box(x + X + W1 * 0.32, h + 1.1, z + Z + D1 / 2 + 0.03, 0.8, 0.8, 0.05, c('#23282e'));
      }
      if (o.tank) {
        const [X, Z, k] = o.tank;
        B.box(x + X, h, z + Z, 1.7, 0.8, 1.7, c('#b9ae9c'));
        D.add(cyl, x + X, h + 1.55, z + Z, 1.45, 1.5, 1.45, c(k || '#1c1c1e'), 0.7);
        D.add(cyl, x + X, h + 2.38, z + Z, 0.75, 0.22, 0.75, c(k || '#1c1c1e'));
      }
      if (o.line) {
        const [X, Z, L] = o.line;
        for (const s of [-1, 1]) D.add(cyl, x + X + (s * L) / 2, h + 1.1, z + Z, 0.06, 2.2, 0.06, c('#5b5b60'));
        D.box(x + X, h + 2.1, z + Z, L, 0.02, 0.02, c('#e8e8e8'));
        for (let i = 0; i < 5; i++)
          D.box(x + X - L * 0.38 + i * L * 0.19, h + 1.2 + sr(0, 0.2), z + Z, L * 0.14, 0.9, 0.03, sp1(CL));
      }
      if (o.jali)
        for (let i = 0; i < Math.floor(w / 1.4); i++)
          D.box(
            a + 0.9 + i * 1.4,
            h + 0.25,
            f + 0.01,
            0.9,
            0.5,
            0.03,
            cc.map((q) => q * 0.4),
          );
      if (o.bal) {
        B.box(x, h - 3.1, f + 0.7, w * 0.7, 0.15, 1.5, c('#cfc6b6'));
        for (let i = 0; i < 9; i++) D.box(x - w * 0.33 + i * w * 0.082, h - 2.95, f + 1.4, 0.05, 0.95, 0.05, c('#3c5e58'));
        D.box(x, h - 2, f + 1.4, w * 0.7, 0.06, 0.07, c('#3c5e58'));
      }
      for (const q of o.pots || []) {
        D.add(cyl, x + q[0], h + 0.2, z + q[1], 0.42, 0.4, 0.42, c('#a4532f'));
        D.add(ball, x + q[0], h + 0.75, z + q[1], 0.8, 0.85, 0.8, sp1(LEAF), 0.5);
      }
      if (o.ant) {
        D.add(cyl, x + o.ant[0], h + 2.4, z + o.ant[1], 0.05, 4.8, 0.05, c('#77777c'));
        for (let i = 0; i < 4; i++)
          D.box(x + o.ant[0], h + 4.7 - i * 0.3, z + o.ant[1], 1.5 - i * 0.25, 0.03, 0.03, c('#8a8a90'));
      }
      if (o.fly) {
        const [X, Z, Y = 0, s = 1] = o.fly;
        spots.push({ p: new V3(x + X, h + Y, z + Z), s });
      }
    };
    house(-1.5, 5.6, 15, 12, 9.2, '#7fc0b6', '#8fb3ae', {
      fly: [-2.6, 1.6],
      jali: 1,
      tank: [5.6, -3.8],
      line: [2.6, -1.2, 4.5],
      pots: [
        [-6.4, 4.6],
        [-5.6, 4.8],
      ],
    });
    house(14.6, 3.4, 13.5, 13.5, 10.4, '#5fb0c4', '#86b6c0', {
      room: [-1.5, -2.8, 6, 4.4],
      rc: '#4aa3bd',
      fly: [-2.6, -2.4, 2.9],
      pots: [[-5.6, 5.4]],
      bal: 1,
      ant: [4.6, -3],
    });
    house(-17.4, 4, 14, 13, 8.4, '#e4ead8', '#b8c4b0', {
      fly: [2, 1],
      jali: 1,
      room: [-3.5, -3.4, 5, 4],
      door: '#7d3a2a',
      line: [2.6, -3.6, 4.4],
      bal: 1,
    });
    house(3.2, -10.6, 13.5, 14, 10.6, '#c9a98c', '#a89a88', {
      fly: [-1.5, 3],
      tank: [4.6, -4, '#2c5f9e'],
      room: [4, 2.5, 3.6, 3.4],
    });
    house(-13, -11.4, 14.5, 14, 11.4, '#8f82c9', '#9a94ad', {
      fly: [3.4, 2],
      tank: [-5, -3.6],
      ant: [5, -5],
      line: [-1, 3.4, 5],
    });
    house(19.6, -13, 14.5, 14, 9.4, '#e0a08a', '#b59c8e', { fly: [-1, 2], room: [3.6, -3, 5, 4.4], tank: [-5, -4, '#e9e9e4'] });
    house(-29.6, -9, 14, 15, 12.4, '#e6c98c', '#b8a988', { fly: [3, 3], room: [-3, -3, 5, 5] });
    house(30.4, 1.5, 14, 15, 11.2, '#d9d0bd', '#aaa294', { fly: [-3, 2], tank: [3, -4] });
    house(-32, 6.5, 13, 13, 9.8, '#c97f66', '#a88a7c', { tank: [2, -3] });
    for (const [x, z, h, q] of [
      [-1, -27, 12.6, '#dfe0d2'],
      [14.4, -28.6, 11, '#7fb3a4'],
      [-16.6, -27, 9.6, '#e8b08a'],
      [-31.5, -26, 11.5, '#a9c4d0'],
      [30.6, -28, 13, '#c98f6a'],
      [34, -13, 10, '#efe0c4'],
    ])
      house(x, z, 14.4, 14, h, q, '#a89c8c', { tank: [sr(-4, 4), sr(-4, 3)], room: [sr(-3, 3), -3, 4.5, 4], ant: [5, 3] });
    // my own terrace
    const w = c('#8d8579');
    A.quad([-7.5, 0, 17.6], [7.5, 0, 17.6], [7.5, 12.5, 17.6], [-7.5, 12.5, 17.6], [0, 0, 1], [0, 0, 1.2, 0, 1.2, 1, 0, 1], w);
    B.quad(
      [-7.4, 12.5, 33],
      [7.4, 12.5, 33],
      [7.4, 12.5, 17.7],
      [-7.4, 12.5, 17.7],
      [0, 1, 0],
      [0, 2, 2, 2, 2, 0, 0, 0],
      c('#8f8a83'),
    );
    B.box(0, 0, 17.75, 15, 13.15, 0.32, w);
    B.box(0, 13.15, 17.75, 15.1, 0.09, 0.46, c('#b5aca0'));
    B.box(-7.3, 12.5, 25, 0.3, 0.65, 15, w);
    B.box(7.3, 12.5, 25, 0.3, 0.65, 15, w);
    B.box(1.7, 12.5, 20.6, 0.16, 0.34, 3.4, c('#9c948a'));
    B.box(3.6, 12.5, 18.95, 3.8, 0.34, 0.16, c('#9c948a'));
    B.quad(
      [1.8, 12.53, 22.3],
      [7.1, 12.53, 22.3],
      [7.1, 12.53, 19],
      [1.8, 12.53, 19],
      [0, 1, 0],
      [0, 0, 0.8, 0, 0.8, 0.5, 0, 0.5],
      c('#6f625a'),
    );
    for (const [g0, m] of [
      [A, wallM],
      [B, flatM],
      [D, flatM],
    ]) {
      const k = new THREE.Mesh(g0.geo(), m);
      k.castShadow = k.receiveShadow = true;
      into.add(k);
    }
    return spots;
  }
  let town = new THREE.Group();
  scene.add(town);
  FLY.push(...roofs({}, town));
  /* fliers: jointed so that they pull, let out, and hold their heads when cut */
  const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, ...o }),
    SKN = std('#9a6646'),
    HAIR = std('#17120f'),
    PANT = [std('#2b3350'), std('#4a4038'), std('#20242c')];
  for (const f of FLY) {
    const g0 = new THREE.Group(),
      sh = std(pick(['#e8b51e', '#1f8f5a', '#d8433a', '#f1ede2', '#2d6fc0', '#e2731f', '#8a3f9c'])),
      pt = pick(PANT),
      add = (p, geo, m, x, y, z, sx, sy, sz) => {
        const k = new THREE.Mesh(geo, m);
        k.position.set(x, y, z);
        k.scale.set(sx, sy, sz);
        k.castShadow = true;
        p.add(k);
        return k;
      };
    add(g0, cap, sh, 0, 1.02, 0, 0.38, 0.36, 0.26);
    for (const s of [-1, 1]) {
      add(g0, cyl, pt, s * 0.1, 0.42, 0, 0.17, 0.52, 0.17);
      add(g0, cyl, SKN, s * 0.1, 0.12, 0, 0.11, 0.26, 0.11);
    }
    add(g0, new THREE.SphereGeometry(0.5, 14, 12), SKN, 0, 1.5, 0, 0.25, 0.3, 0.26);
    add(g0, new THREE.SphereGeometry(0.5, 14, 12), HAIR, 0, 1.565, 0.03, 0.28, 0.25, 0.28);
    add(g0, cyl, SKN, 0, 1.33, 0, 0.1, 0.12, 0.1);
    f.arm = [-1, 1].map((s) => {
      const a = new THREE.Group();
      a.position.set(s * 0.21, 1.24, 0);
      add(a, cyl, sh, 0, -0.1, 0, 0.12, 0.22, 0.12);
      const e = new THREE.Group();
      e.position.y = -0.24;
      add(e, cyl, SKN, 0, -0.12, 0, 0.075, 0.27, 0.075);
      add(e, ball, SKN, 0, -0.28, 0, 0.1, 0.12, 0.1);
      a.add(e);
      a.e = e;
      g0.add(a);
      return a;
    });
    const ch = add(g0, cyl, std('#b5552d'), 0.5, 0.12, 0.1, 0.24, 0.24, 0.24);
    ch.rotation.z = 1.3;
    g0.scale.setScalar(1.12 * f.s);
    g0.position.copy(f.p);
    f.g = g0;
    f.hand = f.p.clone().add(new V3(0, 1.35, -0.35));
    scene.add(g0);
  }
  /* two fliers on roofs beside me: only their strings come into view */
  FLY.push({ hand: new V3(9.6, 13.1, 13.2) }, { hand: new V3(-10.4, 13.2, 12.6) });
  const far = [];
  const addFar = (n) => {
    for (let i = 0; i < n; i++)
      far.push({ az: rnd(-1.4, 1.4), el: rnd(0.1, 0.55), d: rnd(150, 330), l: pick(LOOK), t: rnd(0, 9) });
  };
  addFar(16);

  /* ---------- my hands, reaching in from both sides ---------- */
  const rig = new THREE.Group();
  eye.add(rig);
  fill.intensity = 1.1;
  fill.distance = 2.4;
  fill.position.set(-0.1, 0.35, -0.5);
  const HM = {};
  const skinM = new THREE.MeshPhysicalMaterial({
      color: '#c48a62',
      roughness: 0.6,
      sheen: 0.45,
      sheenColor: new THREE.Color('#d2644a'),
      sheenRoughness: 0.5,
      fog: false,
    }),
    sleeveM = new THREE.MeshStandardMaterial({ color: '#e6217a', roughness: 0.95, fog: false, side: 2 });
  const CURL = { index: [-0.75, -1.35, -0.8], middle: [-0.8, -1.4, -0.9], ring: [-0.85, -1.4, -0.9], pinky: [-0.9, -1.35, -0.9] };
  function hand3(side, url) {
    return new GLTFLoader().loadAsync(url).then((f) => {
      const s = f.scene,
        N = (n) => s.getObjectByName(n);
      s.updateMatrixWorld(true);
      const wr = N('wrist'),
        at = (n) => N(n).getWorldPosition(new V3()),
        W0 = at('wrist'),
        fw = at('middle-finger-phalanx-proximal').sub(W0).normalize(),
        up = at('index-finger-phalanx-proximal').sub(at('pinky-finger-phalanx-proximal'));
      up.addScaledVector(fw, -up.dot(fw)).normalize();
      const turn = new THREE.Matrix4().makeBasis(new V3().crossVectors(fw, up), up, fw.clone().negate()).transpose(),
        J = [];
      const chain = (a) => {
        let q = wr;
        for (const j of a) {
          const b = N(j);
          if (b) {
            q.attach(b);
            q = b;
          }
        }
      };
      for (const f in CURL)
        chain(['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'].map((j) => f + '-finger-' + j));
      chain(['thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip']);
      for (const f in CURL)
        ['proximal', 'intermediate', 'distal'].forEach((j, i) => {
          const b = N(f + '-finger-phalanx-' + j);
          J.push([b, b.quaternion.clone(), CURL[f][i], -0.12 - 0.1 * i]);
        });
      for (const [n, a, o] of [
        ['thumb-metacarpal', -0.25, 0.1],
        ['thumb-phalanx-proximal', -0.45, -0.05],
        ['thumb-phalanx-distal', -0.55, -0.05],
      ]) {
        const b = N(n);
        J.push([b, b.quaternion.clone(), a, o]);
      }
      s.traverse((o) => {
        if (o.isMesh) {
          o.material = skinM;
          o.frustumCulled = false;
        }
      });
      const i = new THREE.Group(),
        o = new THREE.Group(),
        root = new THREE.Group();
      i.add(s);
      s.position.sub(W0);
      i.quaternion.setFromRotationMatrix(turn);
      o.add(i);
      const tube = (r0, r1, l, z, m, wv) => {
        const G = new THREE.CylinderGeometry(r1, r0, l, 22, 8, true).rotateX(Math.PI / 2),
          Q = G.attributes.position;
        for (let k = 0; k < Q.count; k++) {
          const w = wv * Math.sin(Q.getZ(k) * 70 + Math.atan2(Q.getY(k), Q.getX(k)) * 2);
          Q.setX(k, Q.getX(k) * (1.12 + w));
          Q.setY(k, Q.getY(k) * (0.94 + w));
        }
        G.computeVertexNormals();
        const k = new THREE.Mesh(G, m);
        k.position.z = z;
        k.frustumCulled = false;
        o.add(k);
      };
      tube(0.0265, 0.036, 0.2, 0.1, skinM, 0);
      tube(0.036, 0.043, 0.16, 0.275, skinM, 0);
      tube(0.047, 0.066, 2, 1.3, sleeveM, 0.03);
      const q0 = new THREE.Quaternion(),
        ax = new V3(1, 0, 0);
      root.curl = (k) => {
        for (const [b, r, a, o] of J) b.quaternion.copy(r).multiply(q0.setFromAxisAngle(ax, lerp(o, a, k)));
      };
      root.curl(1);
      o.updateMatrixWorld(true);
      const c = new V3();
      for (const n of [
        'index-finger-phalanx-intermediate',
        'middle-finger-tip',
        'middle-finger-phalanx-intermediate',
        'index-finger-tip',
      ])
        c.add(at(n));
      o.position.copy(c.multiplyScalar(-0.25));
      root.add(o);
      root.rotation.set(0.32, side * 1.38, side * 0.1, 'YXZ');
      root.k = 1;
      HM[side] = root;
      rig.add(root);
    });
  }
  let TAV = Math.tan((55 * Math.PI) / 360);
  const camPt = (x, y, d, o = new V3()) => o.set(((x - W / 2) / H) * 2 * TAV * d, (-(y - H / 2) / H) * 2 * TAV * d, -d);
  const pv = new V3();
  function scr(p) {
    pv.copy(p).project(eye);
    return [((pv.x + 1) / 2) * W, ((1 - pv.y) / 2) * H, pv.z < 1];
  }
  const kSize = (R) => 1.02 * Math.pow(R / 20, 0.42);
  const matOf = (e) => (e.boss ? kiteM(5, '#1a1730', '#e01f1f', 'f') : kiteM(...e.look));

  /* ---------- put everything in its place ---------- */
  const HP = { '-1': [0, 0, 0], 1: [0, 0, 0] },
    grip = new V3(),
    low = new V3();
  function place(dt) {
    // look towards my kite
    const lock = me.alive || st !== 'play';
    if (lock) {
      cam.az = lerp(cam.az, clamp(me.az, -1, 1) * 0.93, ease(3.2, dt));
      cam.pitch = lerp(cam.pitch, clamp(Math.max(me.el * 0.7 - 0.255, me.el - 0.32), -0.3, 0.45), ease(3, dt));
    } else cam.pitch = lerp(cam.pitch, -0.08, ease(1.2, dt));
    const pen = E.some((e) => e.touch > 0);
    fov = lerp(fov, zoom ? 27 : slow > 0 ? 47 : pen ? 50 : 55, ease(6, dt));
    const pz = zoom ? (me.el - cam.pitch) * 0.55 : 0;
    eye.position.copy(EYE);
    const j = calm ? 0 : shake * 0.0012;
    eye.rotation.set(cam.pitch + pz + rnd(-j, j), -cam.az + rnd(-j, j), -me.va * 0.02, 'YXZ');
    eye.fov = fov;
    TAV = Math.tan((fov * Math.PI) / 360);
    eye.aspect = W / H;
    eye.updateProjectionMatrix();
    eye.updateMatrixWorld();
    // hand over hand
    const pull = ctl.work > 0 && st === 'play',
      out = ctl.out1 > 0 && !pull,
      D = (1.12 * 0.5206) / TAV,
      ph = ((ctl.hand % 2) + 2) % 2,
      X0 = W * 0.5 + W * 0.06,
      Y0 = H * 0.79,
      L = H * 0.062;
    for (const s of [1, -1]) {
      const o = HM[s],
        h = HP[s];
      let x = X0,
        y = Y0,
        k = 1;
      if (pull) {
        const q = s > 0 ? ph : (ph + 1) % 2;
        if (q < 1) {
          y = Y0 - L + q * 2 * L;
          k = 1;
        } else {
          const u = q - 1;
          y = Y0 + L - u * 2 * L;
          x += s * Math.sin(u * Math.PI) * W * 0.1;
          k = u < 0.16 ? 1 - u * 5 : u > 0.82 ? 0.2 + (u - 0.82) * 4.4 : 0.2;
        }
      } else if (s < 0) {
        x = -W * 0.62;
        y = Y0 + H * 0.05;
        k = 0.8;
      } else if (out) {
        k = 0.1;
        y = Y0 - H * 0.012 + Math.sin(T * 26) * 1.2;
        x += Math.sin(T * 19) * 0.8;
      }
      if (!me.alive && st === 'play') {
        k = 0.15;
        y += H * 0.02;
      }
      const r = pull ? 26 : 9;
      h[0] = lerp(h[0] || x, x, ease(r, dt));
      h[1] = lerp(h[1] || y, y, ease(r + 8, dt));
      h[2] = lerp(h[2], k, ease(20, dt));
      if (o) {
        camPt(h[0], h[1], D, o.position);
        o.scale.setScalar(((TAV / 0.5206) * D) / 1.12);
        o.curl(h[2]);
      }
    }
    const top = pull && HP[-1][1] < HP[1][1] ? HP[-1] : HP[1];
    camPt(X0, (pull ? Math.min(HP[1][1], HP[-1][1]) : top[1]) - 2, D, grip).applyMatrix4(eye.matrixWorld);
    camPt(X0 - W * 0.02 + Math.sin(T * 2) * 3, H + 40, D * 0.96, low).applyMatrix4(eye.matrixWorld);
    dirOf(me.az, me.el, me.pos).multiplyScalar(me.R).add(EYE);
    if (me.alive) thread(me, grip, v2.copy(me.pos).clone(), 18, dt, 1);
    for (const e of E) {
      dirOf(e.az, e.el, e.pos).multiplyScalar(e.d).add(EYE);
      thread(e, e.f.hand, e.pos.clone(), 18, dt, 0);
    }
  }
  function kite3(pos, R, nose, slk, t, mat, size) {
    const m = kiteP.get();
    m.material = mat;
    m.position.copy(pos);
    m.scale.setScalar(size || kSize(R));
    m.lookAt(EYE);
    m.rotateZ(-nose);
    m.rotateX(-0.3 - slk * 0.55 + Math.sin(t * 3.1) * 0.1 * (1 + slk * 2));
    m.rotateY(Math.sin(t * 2.3) * 0.18 * (1 + slk * 2.2));
    return m;
  }
  let size3 = '',
    lk = '';
  gl.shadowMap.autoUpdate = false;
  hills.position.set(EYE.x, 0, EYE.z);
  dm.position.copy(EYE);
  puffs.forEach((s, i) => {
    const a = -1.5 + (i / 19) * 3,
      d = sr(260, 520);
    s.scale.multiplyScalar(2.4);
    s.position.set(Math.sin(a) * d, sr(75, 240), EYE.z - Math.cos(a) * d);
    s.b = s.position.x;
  });
  /* ---------- sea, rivers and lakes ---------- */
  const waterU = { ...SU, deep: { value: new THREE.Color('#2b6878') } };
  const waterM = new THREE.ShaderMaterial({
    uniforms: waterU,
    vertexShader: `varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader: `varying vec3 w;uniform vec3 top,hor,sc,sd,cl,deep;uniform float nt,t;
float h(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){vec3 e=w-cameraPosition;float d=length(e);vec3 v=e/d;
float k=1./(1.+d*.006);vec2 p=w.xz*vec2(.28,.5);
vec2 g=vec2(n(p+vec2(t*.5,t*.3))-n(p+vec2(4.7-t*.4,t*.35)),n(p*1.7+vec2(-t*.6,t*.5)+9.)-n(p*1.7+vec2(t*.5,2.3+t*.4)));
vec3 m=normalize(vec3(g.x*.34*k,1.,g.y*.34*k));vec3 r=reflect(v,m);r.y=abs(r.y);
vec3 s=mix(hor,top,pow(1.-exp(-r.y*3.6),.85));
float f=.05+.95*pow(1.-max(dot(-v,m),0.),4.2);
vec3 c=mix(deep*(.28+.9*(1.-nt))*(.85+.3*n(w.xz*.02)),s*.92,clamp(f,0.,.9));
c+=sc*pow(max(dot(r,sd),0.),220.)*(1.6+nt*2.);
c=mix(c,hor,smoothstep(160.,1500.,d)*.85);
gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
  });
  const lampM = new THREE.PointsMaterial({
    map: glT,
    color: '#ffb45a',
    size: 2.6,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });

  /* ---------- one city, built when it is chosen ---------- */
  const puffDice = dice;
  function buildCity(id) {
    const cfg = cityById(id),
      fresh = new THREE.Group(),
      mesh = (m, mat, n = 0) => {
        if (!m.p.length) return;
        const k = new THREE.Mesh(m.geo(), mat);
        k.castShadow = n === 0;
        k.receiveShadow = true;
        fresh.add(k);
      };
    roofs(cfg, fresh).forEach((spot, i) => {
      const f = FLY[i];
      f.p.copy(spot.p);
      if (f.g) {
        f.g.position.copy(spot.p);
        f.hand.copy(spot.p).add(v1.set(0, 1.35, -0.35));
      }
    });
    dice = cityDice;
    if (!cfg.paint) {
      const kinds = [chunk(0), chunk(1), chunk(2)];
      for (let n = -1; n < 6; n++) fresh.add(placed(kinds[((n % 3) + 3) % 3](), n));
    } else {
      dice = 977 + id.length * 131 + id.charCodeAt(0) * 17;
      const open = (n) => cfg.open.some((a) => a[1] > 900 && a[2] <= -(n + 1) * CH && a[3] >= -n * CH);
      fresh.add(placed(chunk(2, cfg, -1)(), -1), placed(chunk(0, cfg, 0)(), 0));
      if (!open(1)) fresh.add(placed(chunk(1, cfg, 1)(), 1));
      if (!open(2)) {
        const back = chunk(1, cfg, 2);
        for (let n = 2; n < 6; n++) fresh.add(placed(back(), n));
      }
      const stone = new Mesh3(),
        gold = new Mesh3(),
        walls = new Mesh3(),
        lamps = [];
      buildSights(id, { stone, gold, walls, sr, sp1, lamp: (x, y, z) => lamps.push(x, y, z) });
      mesh(stone, stoneM);
      mesh(gold, goldM);
      mesh(walls, wallM);
      for (const a of cfg.water || []) {
        const k = new THREE.Mesh(new THREE.PlaneGeometry(a[1] - a[0], a[3] - a[2]).rotateX(-Math.PI / 2), waterM);
        k.position.set((a[0] + a[1]) / 2, 0.45, (a[2] + a[3]) / 2);
        fresh.add(k);
      }
      if (lamps.length) {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(lamps, 3));
        fresh.add(new THREE.Points(g, lampM));
      }
      waterU.deep.value.set(cfg.sea || '#2b6878');
    }
    dice = puffDice;
    town.removeFromParent();
    town.traverse((o) => o.geometry && o.geometry.dispose());
    town = fresh;
    scene.add(town);
    hills.visible = cfg.hills !== false;
    ground.material.color.set(cfg.ground || '#a08a70');
    far.length = 0;
    addFar(cfg.kites || 16);
    homeSky = cfg.sky ?? 2;
    lk = '';
  }
  function world() {
    const k = W + '|' + H + '|' + q;
    if (k !== size3) {
      size3 = k;
      gl.setPixelRatio(q);
      gl.setSize(Math.max(1, innerWidth), Math.max(1, innerHeight), false);
    }
    light(DAY[sky], DAY[want], skyM);
    const l2 = sky + '|' + want + '|' + Math.round(skyM * 12);
    sun.target.position.set(0, 6, -60);
    sun.position.copy(sun.target.position).addScaledVector(SU.sd.value, 340);
    if (sun.position.y < 85) sun.position.y = 85;
    if (l2 !== lk && gl.shadowMap.enabled) {
      lk = l2;
      gl.shadowMap.needsUpdate = true;
    }
    for (const s of puffs) {
      s.position.x = ((s.b + T * 1.6 + 500) % 1000) - 500;
      s.material.color.copy(SU.cl.value).lerp(SU.hor.value, 0.25);
    }
    for (const f of far) {
      f.t += 0.016;
      dirOf(f.az + Math.sin(f.t * 0.5) * 0.02, f.el + Math.sin(f.t * 0.7) * 0.012, v1)
        .multiplyScalar(f.d)
        .add(EYE);
      kite3(v1, 0, Math.sin(f.t) * 0.7, 0.2, f.t, kiteM(...f.l), 3.2);
    }
    const nt = SU.nt.value,
      sc = nt > 0.5 ? '#dfe8ff' : '#ffffff';
    for (const e of E) {
      kite3(e.pos, e.d, e.nose, e.slk, e.t, matOf(e), kSize(e.d) * (e.boss ? 1.45 : 1));
      rib(e.pts, e.boss ? '#ffb0a0' : sc, 1.15, 0.88);
      if (nt > 0.3) glowAt(e.pos, kSize(e.d) * 2.6, '#ffb050', 0.3 * nt);
    }
    if (me.alive) {
      if (!(me.inv > 0 && me.inv < 2.4 && Math.sin(T * 26) > 0.4 && st === 'play'))
        kite3(me.pos, me.R, me.nose, me.slk, me.t, kiteM(sv.kite, ...K().colors));
      const threadColor = THREADS[sv.thread || 0].color;
      rib(st === 'play' ? me.pts : me.pts, threadColor, 1.5, 1);
      if (st === 'play') rib([grip, low], threadColor, 1.5, 1);
      if (nt > 0.3) glowAt(me.pos, kSize(me.R) * 2.6, '#ffd080', 0.35 * nt);
    }
    for (const f of FL) {
      if (f.kite) kite3(f.kite.p, 0, f.kite.nose, 0.9, f.t * 2, f.kite.mat, f.kite.size);
      rib(
        f.r.map((o) => o.p),
        '#fff',
        f.mine ? 1.4 : 1.15,
        clamp((f.low ? 2.4 : 9) - f.t, 0, 1),
      );
    }
    for (const e of E)
      if (e.c) glowAt(e.c.p, e.c.p.distanceTo(EYE) * (0.035 + 0.03 * Math.random() + 0.03 * me.vs), '#ffd98a', 0.9);
    for (const f of FLY) {
      if (!f.g) continue;
      const e = f.e,
        sad = f.sad > T;
      f.g.rotation.y = lerp(f.g.rotation.y, e ? Math.atan2(-(e.pos.x - f.p.x), -(e.pos.z - f.p.z)) : 0, 0.08);
      const w = e ? (e.touch > 0 ? 13 : e.s > 0.1 ? 8 : 2.5) : 0,
        b = e ? T * w + f.p.x : 0;
      f.arm.forEach((a, i) => {
        const g = sad ? 2.75 : 1.25 + Math.sin(b + i * Math.PI) * (e && e.touch > 0 ? 0.5 : 0.28);
        a.rotation.x = lerp(a.rotation.x, g, 0.2);
        a.e.rotation.x = lerp(a.e.rotation.x, sad ? 1.7 : 0.55 + Math.sin(b + i * Math.PI + 1) * 0.25, 0.2);
        a.rotation.z = (i ? -1 : 1) * (sad ? -0.35 : 0.18);
      });
      f.g.position.y = f.p.y + (!e && !sad && cheer > T ? Math.abs(Math.sin(T * 9 + f.p.x)) * 0.18 : 0);
    }
    let n = 0;
    for (const o of P) {
      if (n >= 300) break;
      EU.set(o.a, o.a * 1.3, o.a * 0.7);
      S3.setScalar(o.r * Math.min(1, (o.d - o.t) * 4));
      conf.setMatrixAt(n, M4.compose(o.p, Q4.setFromEuler(EU), S3));
      conf.setColorAt(n++, col.set(o.c));
    }
    conf.count = n;
    conf.instanceMatrix.needsUpdate = true;
    if (conf.instanceColor) conf.instanceColor.needsUpdate = true;
    rig.visible = st === 'play';
    sleeveM.color.set(K().colors[0]);
    for (const o of pools) o.end();
    gl.render(scene, eye);
  }
  const glowAt = (p, s, c, o) => {
    const m = glowP.get();
    m.position.copy(p);
    m.scale.setScalar(s);
    m.material.color.set(c);
    m.material.opacity = o;
  };
  let ft = 0,
    fn = 0;
  function tune(ms) {
    ft += ms;
    if (++fn < 50) return;
    const a = ft / fn;
    ft = fn = 0;
    if (a > 25 && T > 2 && q > 0.75) q = Math.max(0.7, q - 0.3);
  }

  /* ---------- labels drawn over the world ---------- */
  function draw() {
    world();
    g.setTransform(S * dpr, 0, 0, S * dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    if (st === 'play') {
      let said = 0;
      for (const e of E) {
        const a = scr(e.pos);
        if (e.c) {
          const c = scr(e.c.p),
            r = 27,
            on = me.vs > 0.25;
          g.lineWidth = 7;
          g.lineCap = 'round';
          g.strokeStyle = 'rgba(20,16,30,.6)';
          g.beginPath();
          g.arc(c[0], c[1], r, 0, TAU);
          g.stroke();
          g.lineWidth = 5;
          g.strokeStyle = '#ff4b3a';
          g.beginPath();
          g.arc(c[0], c[1], r, -TAU / 4, -TAU / 4 + TAU * clamp(e.hp / e.mx, 0, 1));
          g.stroke();
          if (!on && !said) {
            said = 1;
            g.globalAlpha = 0.6 + 0.4 * Math.sin(T * 14);
            txt(L('खींचो या ढील दो!', 'Pull or let run!'), clamp(c[0], 110, W - 110), c[1] + 50, 22, '#fff');
            g.globalAlpha = 1;
          }
        } else if (e.mode === 'hunt' && me.alive) {
          if (a[2] && a[0] > 14 && a[0] < W - 14 && a[1] > 60) txt('!', a[0], a[1] - 26, 24, '#ff5a48');
          else {
            const l = e.az - me.az < 0;
            g.fillStyle = '#ff4b3a';
            g.strokeStyle = 'rgba(20,16,30,.7)';
            g.lineWidth = 3;
            const x = l ? 20 : W - 20,
              y = clamp(a[2] ? a[1] : H * 0.4, 150, H * 0.7);
            g.beginPath();
            g.moveTo(x + (l ? -10 : 10), y);
            g.lineTo(x + (l ? 8 : -8), y - 13);
            g.lineTo(x + (l ? 8 : -8), y + 13);
            g.closePath();
            g.stroke();
            g.fill();
          }
        }
      }
      if (tut < 3 && !bn) {
        const y = H * 0.6,
          k = (T * 0.9) % 1,
          sh = (x, y) => {
            g.fillStyle = 'rgba(255,255,255,.35)';
            g.beginPath();
            g.arc(x, y, 24, 0, TAU);
            g.fill();
            g.fillStyle = '#fff';
            g.beginPath();
            g.arc(x, y, 15, 0, TAU);
            g.fill();
          };
        if (tut === 0) sh(W * 0.5, y + 30 - 60 * Math.min(1, k * 2));
        else if (tut === 1) sh(W * 0.5, y - 50 + 110 * k);
        else sh(W * 0.5 + Math.sin(T * 2.6) * 70, y);
      }
    }
    for (const x of X) {
      const k = x.t < 0.12 ? (x.t / 0.12) * 1.2 : 1.2 - Math.min(0.2, (x.t - 0.12) * 2);
      g.font = F(800, x.s);
      const w = Math.min(g.measureText(x.m).width / 2 + x.s * 0.35, W / 2);
      g.globalAlpha = Math.min(1, (1.3 - x.t) * 3);
      txt(x.m, clamp(x.x, w, W - w), clamp(x.y - x.t * 34, 130, H - 60), x.s * k, x.c);
    }
    g.globalAlpha = 1;
    if (bn && st === 'play') {
      const k = bn.t < 0.25 ? 1 - Math.pow(1 - bn.t / 0.25, 3) : 1,
        o = bn.t > 1.9 ? (2.3 - bn.t) / 0.4 : 1;
      g.globalAlpha = Math.max(0, k * o);
      fit(bn.a, W / 2, H * 0.4 + (1 - k) * -40, 50, '#fff');
      if (bn.b) fit(bn.b, W / 2, H * 0.4 + 46, 23, '#ffe95c');
      g.globalAlpha = 1;
    }
    if (hintT > 0 && st === 'play' && !(bn && bn.b)) {
      g.globalAlpha = Math.min(1, hintT * 4);
      g.font = F(800, 18);
      const ls = [''],
        mw = Math.min(W - 64, 420);
      for (const w of hint.split(' ')) {
        const c = (ls[ls.length - 1] + ' ' + w).trim();
        if (g.measureText(c).width > mw) ls.push(w);
        else ls[ls.length - 1] = c;
      }
      const h = ls.length * 25 + 18,
        y = H * 0.49;
      g.fillStyle = 'rgba(22,17,32,.8)';
      rr(W / 2 - mw / 2 - 14, y, mw + 28, h, 16);
      g.fillStyle = '#fff';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      ls.forEach((l, i) => g.fillText(l, W / 2, y + 23 + i * 25));
      g.globalAlpha = 1;
    }
    if (flash > 0) {
      g.globalAlpha = flash * (calm ? 0.25 : 0.6);
      g.fillStyle = '#fff';
      g.fillRect(0, 0, W, H);
      g.globalAlpha = 1;
    }
  }

  /* ---------- input ---------- */
  on(cv, 'pointerdown', (e) => {
    audio();
    ptr.set(e.pointerId, { x: e.clientX, y: e.clientY, ax: e.clientX, ay: e.clientY });
    try {
      cv.setPointerCapture(e.pointerId);
    } catch (x) {}
  });
  let reel = 0;
  on(window, 'pointermove', (e) => {
    const o = ptr.get(e.pointerId);
    if (!o || paused) return;
    const dy = (e.clientY - o.y) / S;
    o.x = e.clientX;
    o.y = e.clientY;
    o.ax = clamp(o.ax, o.x - 75 * S, o.x + 75 * S);
    o.ay = Math.min(o.ay, o.y + 75 * S);
    if (o.y > o.ay) {
      ctl.pull += Math.max(0, Math.min(dy, (o.y - o.ay) / S));
      o.ay = o.y;
      if ((reel += dy) > 46) {
        reel = 0;
        snd('pull', ctl.hand % 2 < 1 ? 1 : -1);
        buzz(5);
      }
    }
  });
  for (const n of ['pointerup', 'pointercancel'])
    on(window, n, (e) => {
      ptr.delete(e.pointerId);
      if (ac && ac.state !== 'running' && !document.hidden) ac.resume();
    });
  on(window, 'keydown', (e) => {
    if ((e.key === 'Escape' || e.key === 'p') && st === 'play') setPaused(!paused);
    if (st === 'play' && !paused) {
      if (e.key.startsWith('Arrow') || e.key === ' ') e.preventDefault();
      if (e.key === 'z' && !e.repeat) {
        zoom = !zoom;
        emit();
      }
      keys[e.key] = true;
    }
  });
  on(window, 'keyup', (e) => {
    keys[e.key] = false;
  });
  for (const n of ['touchmove', 'gesturestart'])
    on(
      document,
      n,
      (e) => {
        if (!e.target.closest('.scr')) e.preventDefault();
      },
      { passive: false },
    );
  on(document, 'contextmenu', (e) => e.preventDefault());

  /* ---------- screens and what their buttons do ---------- */
  function setPaused(v) {
    if (st !== 'play' || paused === v) return;
    paused = v;
    ptr.clear();
    for (const k in keys) keys[k] = false;
    show(v ? 'paused' : 'play');
  }
  function menu() {
    st = 'menu';
    paused = false;
    me = newKite();
    E = [];
    FL = [];
    X = [];
    P = [];
    bn = null;
    hintT = 0;
    want = homeSky;
    zoom = false;
    show('menu');
  }
  const actions = {
    start,
    pause: () => setPaused(true),
    resume() {
      audio();
      setPaused(false);
    },
    quit() {
      sv.coins += got;
      sv.best4 = Math.max(sv.best4 || 0, score);
      save();
      menu();
    },
    openShop() {
      cameFrom = screen;
      show('shop');
    },
    closeShop() {
      show(cameFrom);
    },
    openCities() {
      show('cities');
    },
    closeCities() {
      show('menu');
    },
    /* fly somewhere else; the screen is drawn first because building a city takes a moment */
    pickCity(id) {
      audio();
      if (moving) return;
      if (id === sv.city) return menu();
      moving = id;
      emit();
      setTimeout(() => {
        if (dead) return;
        buildCity(id);
        sv.city = id;
        moving = '';
        save();
        snd('up');
        menu();
        sky = want;
        skyM = 0;
      }, 60);
    },
    /* choose or buy a kite; gives back how many coins are missing, if any */
    pickKite(i) {
      const k = KITES[i];
      audio();
      if (!sv.own.includes(i)) {
        if (sv.coins < k.price) return k.price - sv.coins;
        sv.coins -= k.price;
        sv.own.push(i);
        snd('up');
      } else snd('loot');
      sv.kite = i;
      save();
      emit();
      return 0;
    },
    pickThread(i) {
      const item = THREADS[i];
      if (!item) return 0;
      audio();
      sv.ownThreads ||= [0];
      if (!sv.ownThreads.includes(i)) {
        if (sv.coins < item.price) return item.price - sv.coins;
        sv.coins -= item.price;
        sv.ownThreads.push(i);
        snd('up');
      } else snd('loot');
      sv.thread = i;
      save();
      emit();
      return 0;
    },
    toggleMute() {
      sv.mute = !sv.mute;
      vol();
      save();
      emit();
    },
    toggleZoom() {
      zoom = !zoom;
      emit();
    },
    toggleLang() {
      lang = sv.lang = lang === 'hi' ? 'en' : 'hi';
      save();
      emit();
    },
  };
  on(document, 'visibilitychange', () => {
    if (document.hidden) {
      away = true;
      setPaused(true);
      away = false;
      if (ac) ac.suspend();
    } else if (ac) ac.resume();
  });

  /* ---------- run ---------- */
  let last = 0,
    raf = 0;
  function loop(n) {
    const ms = n - last,
      dt = clamp(ms / 1000, 0.001, 0.034);
    last = n;
    if (!paused && st !== 'over') update(dt);
    draw();
    if (!document.hidden) tune(ms);
    raf = requestAnimationFrame(loop);
  }
  const ready = Promise.all([
    joinPortal({
      onMute(v) {
        hush = v;
        vol();
      },
      onLanguage(l) {
        if (!sv.lang) lang = l;
      },
    }),
    hand3(-1, handLeft),
    hand3(1, handRight),
  ]).then(() => {
    if (dead) return;
    loaded();
    buildCity(sv.city);
    sky = homeSky;
    gl.compile(scene, eye);
    menu();
    last = performance.now();
    raf = requestAnimationFrame(loop);
  });

  function destroy() {
    dead = true;
    cancelAnimationFrame(raf);
    clearInterval(drum);
    listeners.abort();
    if (ac) ac.close();
    scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      for (const m of [o.material].flat())
        if (m) {
          if (m.map) m.map.dispose();
          m.dispose();
        }
    });
    gl.dispose();
    gl.forceContextLoss();
    world3d.remove();
    cv.remove();
  }
  return { ...actions, ready, destroy };
}
