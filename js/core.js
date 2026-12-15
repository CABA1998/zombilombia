// Núcleo: pantalla, controles, sonido, dibujos compartidos, guardado y escenas.
'use strict';
window.Z = {};
(() => {
  const W = Z.W = 960, H = Z.H = 540;
  Z.GROUND = 452;
  const INK = Z.INK = '#1b1b1b';
  Z.time = 0;

  const cv = Z.cv = document.getElementById('game');
  const ctx = Z.ctx = cv.getContext('2d');

  function resize() {
    const s = Math.min(innerWidth / W, innerHeight / H);
    cv.style.width = W * s + 'px';
    cv.style.height = H * s + 'px';
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(W * s * dpr);
    cv.height = Math.round(H * s * dpr);
    ctx.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
  }
  addEventListener('resize', resize);
  resize();

  // ---------------------------------------------------------------- Sonido
  Z.audio = (() => {
    let ac = null, muted = false;
    function unlock() {
      if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { /* sin sonido */ } }
      if (ac && ac.state === 'suspended') ac.resume();
    }
    function tone(f1, f2, dur, type = 'square', vol = 0.08) {
      if (!ac || muted) return;
      const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f1, t);
      o.frequency.exponentialRampToValueAtTime(f2, t + dur);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(ac.destination);
      o.start(t); o.stop(t + dur + 0.02);
    }
    function noise(dur, vol = 0.1) {
      if (!ac || muted) return;
      const n = Math.floor(ac.sampleRate * dur), buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
      const s = ac.createBufferSource(), g = ac.createGain();
      s.buffer = buf; g.gain.value = vol;
      s.connect(g).connect(ac.destination); s.start();
    }
    const seq = (notes, gap, type, vol) => notes.forEach((f, i) => setTimeout(() => tone(f, f * 0.99, gap * 1.6, type, vol), i * gap * 1000));
    return {
      unlock, tone, noise,
      toggle() { muted = !muted; return muted; },
      shoot() { tone(620, 300, 0.07, 'square', 0.03); },
      hit() { noise(0.05, 0.05); },
      pea() { tone(200, 110, 0.12, 'triangle', 0.09); },
      fire() { noise(0.3, 0.08); tone(240, 70, 0.3, 'sawtooth', 0.05); },
      jump() { tone(300, 640, 0.12, 'triangle', 0.06); },
      hurt() { tone(420, 90, 0.4, 'sawtooth', 0.08); },
      pop() { tone(700, 1300, 0.1, 'sine', 0.08); },
      click() { tone(500, 700, 0.06, 'square', 0.04); },
      nope() { tone(220, 160, 0.2, 'square', 0.05); },
      coin() { seq([988, 1319], 0.06, 'square', 0.04); },
      buy() { seq([523, 784, 1047, 1319], 0.08, 'square', 0.05); },
      heart() { seq([660, 880, 1320], 0.08, 'sine', 0.08); },
      win() { seq([523, 659, 784, 1047, 784, 1047], 0.14, 'square', 0.05); },
      lose() { seq([392, 330, 262], 0.22, 'triangle', 0.08); },
    };
  })();

  // ---------------------------------------------------------------- Controles
  // input: teclas sostenidas · just: teclas recién presionadas en este cuadro · taps: toques en el canvas
  Z.input = { left: false, right: false, up: false, down: false, jump: false, shoot: false, ok: false, back: false };
  Z.just = new Set();
  Z.taps = [];
  const KEYS = {
    ArrowLeft: ['left'], KeyA: ['left'], ArrowRight: ['right'], KeyD: ['right'],
    ArrowUp: ['up', 'jump'], KeyW: ['up', 'jump'], ArrowDown: ['down'], KeyS: ['down'], KeyK: ['jump'],
    Space: ['shoot', 'ok'], KeyJ: ['shoot'], KeyX: ['shoot'], Enter: ['ok', 'shoot'],
    Escape: ['back'], Backspace: ['back'],
  };
  function press(acts, down) {
    for (const a of acts) {
      if (down && !Z.input[a]) Z.just.add(a);
      Z.input[a] = down;
    }
    if (down) Z.audio.unlock();
  }
  Z.releaseAll = () => {
    if (Z.stickReset) Z.stickReset();
    for (const k in Z.input) Z.input[k] = false;
    document.querySelectorAll('#touch .on').forEach(b => b.classList.remove('on'));
  };
  addEventListener('keydown', e => {
    const a = KEYS[e.code];
    if (a) { e.preventDefault(); if (!e.repeat) press(a, true); }
    else if (e.code === 'KeyM') toggleMute();
  });
  addEventListener('keyup', e => { const a = KEYS[e.code]; if (a) press(a, false); });
  addEventListener('blur', Z.releaseAll);

  document.querySelectorAll('#touch [data-k]').forEach(b => {
    const k = b.dataset.k;
    const on = e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (_) {} b.classList.add('on'); press([k], true); };
    const off = e => { e.preventDefault(); b.classList.remove('on'); press([k], false); };
    b.addEventListener('pointerdown', on);
    b.addEventListener('pointerup', off);
    b.addEventListener('pointercancel', off);
    b.addEventListener('lostpointercapture', off);
    b.addEventListener('contextmenu', e => e.preventDefault());
  });
  // Joystick táctil: aparece donde cae el dedo (mitad izquierda). Los lados caminan; arriba salta y
  // abajo agacha solo si se empuja claramente (más de la mitad), para no saltar sin querer al caminar.
  (() => {
    const zone = document.getElementById('stick-zone');
    const base = document.getElementById('stick-base');
    const knob = document.getElementById('stick-knob');
    if (!zone) return;
    let id = null, ox = 0, oy = 0, R = 60;
    const held = { left: false, right: false, jump: false, down: false };
    function set(k, v) { if (held[k] !== v) { held[k] = v; press(k === 'jump' ? ['jump', 'up'] : [k], v); } }
    function move(x, y) {
      let dx = x - ox, dy = y - oy;
      const d = Math.hypot(dx, dy);
      if (d > R) { dx *= R / d; dy *= R / d; }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      const nx = dx / R, ny = dy / R;
      set('left', nx < -0.35);
      set('right', nx > 0.35);
      set('jump', ny < -0.55);
      set('down', ny > 0.55);
    }
    function end() {
      id = null;
      Object.keys(held).forEach(k => set(k, false));
      knob.style.transform = '';
      base.classList.remove('active');
      base.style.left = base.style.top = base.style.bottom = '';
    }
    zone.addEventListener('pointerdown', e => {
      if (id !== null) return;
      e.preventDefault();
      id = e.pointerId;
      try { zone.setPointerCapture(id); } catch (_) {}
      Z.audio.unlock();
      // mover la base al dedo (sin salirse de la zona)
      const zr = zone.getBoundingClientRect(), size = base.offsetWidth;
      R = size * 0.38;
      const cx = Z.clamp(e.clientX - zr.left, size / 2, zr.width - size / 2);
      const cy = Z.clamp(e.clientY - zr.top, size / 2, zr.height - size / 2);
      base.style.left = (cx - size / 2) + 'px';
      base.style.top = (cy - size / 2) + 'px';
      base.style.bottom = 'auto';
      base.classList.add('active');
      ox = zr.left + cx; oy = zr.top + cy;
      move(e.clientX, e.clientY);
    });
    zone.addEventListener('pointermove', e => { if (e.pointerId === id) { e.preventDefault(); move(e.clientX, e.clientY); } });
    zone.addEventListener('pointerup', e => { if (e.pointerId === id) end(); });
    zone.addEventListener('pointercancel', e => { if (e.pointerId === id) end(); });
    zone.addEventListener('lostpointercapture', e => { if (e.pointerId === id) end(); });
    Z.stickReset = end;
  })();

  cv.addEventListener('pointerdown', e => {
    const r = cv.getBoundingClientRect();
    Z.taps.push({ x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height });
    Z.audio.unlock();
  });

  const markTouch = () => document.body.classList.add('touch');
  if (matchMedia('(pointer: coarse)').matches) markTouch();
  addEventListener('touchstart', markTouch, { once: true, passive: true });
  Z.isTouch = () => document.body.classList.contains('touch');

  const muteBtn = document.getElementById('mute');
  function toggleMute() { muteBtn.innerHTML = Z.audio.toggle() ? '&#128263;' : '&#128266;'; }
  muteBtn.addEventListener('click', () => { Z.audio.unlock(); toggleMute(); });
  document.getElementById('fs').addEventListener('click', () => {
    const d = document.documentElement;
    if (document.fullscreenElement) { document.exitFullscreen(); return; }
    const req = d.requestFullscreen || d.webkitRequestFullscreen;
    if (!req) return;
    Promise.resolve(req.call(d)).then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape')).catch(() => {});
  });
  document.getElementById('home').addEventListener('click', () => { Z.audio.click(); if (Z.onHome) Z.onHome(); });

  // ---------------------------------------------------------------- Guardado (solo en este navegador)
  // Si el juego se abrió desde la página de minijuegos de carlosb.dev, ahí se eligió quién juega:
  // localStorage 'carlosb-games' = { code, player: { id, nickname, avatar } }. Cada niño tiene su progreso.
  Z.hub = (() => {
    try { const h = JSON.parse(localStorage.getItem('carlosb-games')); return h && h.code && h.player && h.player.id ? h : null; }
    catch (e) { return null; }
  })();
  Z.inHubSite = /\/games\/[^/]+\/(index\.html)?$/.test(location.pathname) && location.protocol.startsWith('http');
  if (Z.inHubSite) {
    document.body.classList.add('hub-site');
    document.getElementById('games').addEventListener('click', () => { Z.audio.click(); if (Z.net) Z.net.flush(); location.href = '../index.html'; });
  }
  // dibujito del jugador elegido (vive en la página de minijuegos)
  Z.playerAvatar = null;
  if (Z.hub && Z.inHubSite) {
    const img = new Image();
    img.onload = () => { Z.playerAvatar = img; };
    img.src = '../shared/avatars/' + encodeURIComponent(Z.hub.player.avatar) + '.svg';
  }
  const SAVE_KEY = Z.hub ? 'zombilombia-v1:' + Z.hub.player.id : 'zombilombia-v1';
  Z.save = { coins: 0, beaten: {}, owned: {}, t: 0 };
  try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); if (s) Object.assign(Z.save, s); } catch (e) { /* sin guardado */ }
  Z.persist = () => { Z.save.t = Date.now(); try { localStorage.setItem(SAVE_KEY, JSON.stringify(Z.save)); } catch (e) { /* sin guardado */ } };
  Z.resetSave = () => { Z.save = { coins: 0, beaten: {}, owned: {}, t: 0 }; Z.persist(); };
  // Reemplaza el progreso (por ejemplo con el que viene de la nube) sin borrar el objeto que usan las escenas
  Z.loadSave = s => { Z.save.coins = s.coins || 0; Z.save.beaten = s.beaten || {}; Z.save.owned = s.owned || {}; Z.save.t = s.t || 0; try { localStorage.setItem(SAVE_KEY, JSON.stringify(Z.save)); } catch (e) { /* */ } };

  // ---------------------------------------------------------------- Utilidades
  Z.rand = (a, b) => a + Math.random() * (b - a);
  Z.pick = arr => arr[Math.floor(Math.random() * arr.length)];
  Z.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  Z.circleRect = (cx, cy, r, x1, y1, x2, y2) => {
    const nx = Z.clamp(cx, x1, x2), ny = Z.clamp(cy, y1, y2);
    return (cx - nx) ** 2 + (cy - ny) ** 2 < r * r;
  };

  // ---------------------------------------------------------------- Dibujo compartido
  Z.ink = (w = 4) => { ctx.lineWidth = w; ctx.strokeStyle = INK; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; };
  Z.circle = (x, y, r, fill) => {
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    ctx.stroke();
  };
  Z.ellipse = (x, y, rx, ry, fill, stroke = true) => {
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) ctx.stroke();
  };
  Z.rrect = (x, y, w, h, r, fill) => {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    ctx.stroke();
  };
  Z.heartPath = (x, y, s) => {
    ctx.beginPath();
    ctx.moveTo(x, y + s * 0.35);
    ctx.bezierCurveTo(x, y - s * 0.1, x - s * 0.6, y - s * 0.1, x - s * 0.6, y + s * 0.3);
    ctx.bezierCurveTo(x - s * 0.6, y + s * 0.65, x - s * 0.1, y + s * 0.8, x, y + s);
    ctx.bezierCurveTo(x + s * 0.1, y + s * 0.8, x + s * 0.6, y + s * 0.65, x + s * 0.6, y + s * 0.3);
    ctx.bezierCurveTo(x + s * 0.6, y - s * 0.1, x, y - s * 0.1, x, y + s * 0.35);
    ctx.closePath();
  };
  Z.drawHeart = (x, y, s, fill = '#ff5a6e') => { Z.ink(3.5); Z.heartPath(x, y - s / 2, s); ctx.fillStyle = fill; ctx.fill(); ctx.stroke(); };
  Z.drawCoin = (x, y, r = 12, spin = 1) => {
    Z.ink(3);
    Z.ellipse(x, y, r * Math.max(0.15, Math.abs(spin)), r, '#ffcf3f');
    if (Math.abs(spin) > 0.5) {
      ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(x, y - r * 0.5); ctx.lineTo(x, y + r * 0.5); ctx.stroke();
    }
  };
  Z.drawLock = (x, y, s = 1) => {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    Z.ink(4);
    ctx.beginPath(); ctx.arc(0, -10, 11, Math.PI, 0); ctx.lineWidth = 9; ctx.stroke();
    ctx.lineWidth = 5; ctx.strokeStyle = '#b9b2a0'; ctx.stroke();
    Z.ink(4); Z.rrect(-17, -10, 34, 26, 6, '#ffcf3f');
    ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(0, 1, 4, 0, 7); ctx.fill(); ctx.fillRect(-2, 1, 4, 8);
    ctx.restore();
  };
  Z.text = (text, x, y, size, fill = '#fff6dc', align = 'center') => {
    ctx.font = `bold ${size}px "Trebuchet MS", "Comic Sans MS", sans-serif`;
    ctx.textAlign = align; ctx.textBaseline = 'middle';
    ctx.lineWidth = Math.max(4, size / 6); ctx.strokeStyle = INK; ctx.lineJoin = 'round';
    ctx.strokeText(text, x, y);
    ctx.fillStyle = fill; ctx.fillText(text, x, y);
  };
  Z.coinCounter = (x = 20, y = 30) => {
    Z.drawCoin(x + 14, y, 15, 1);
    Z.text(String(Z.save.coins), x + 38, y + 1, 30, '#ffcf3f', 'left');
  };

  // Botones dibujados en el canvas (sirven con toque o con el teclado)
  Z.buttons = []; let prevButtons = [];
  Z.button = (id, x, y, w, h, label, o = {}) => {
    const { color = '#ffb43f', size = 26, selected = false, disabled = false } = o;
    const pulse = selected ? 1 + Math.sin(Z.time * 8) * 0.03 : 1;
    ctx.save(); ctx.translate(x + w / 2, y + h / 2); ctx.scale(pulse, pulse);
    if (selected) { ctx.lineWidth = 10; ctx.strokeStyle = '#fff6dc'; ctx.lineJoin = 'round'; Z.rrectPath(-w / 2 - 5, -h / 2 - 5, w + 10, h + 10, 18); ctx.stroke(); }
    Z.ink(4);
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; Z.rrectPath(-w / 2, -h / 2 + 5, w, h, 14); ctx.fill();
    Z.rrect(-w / 2, -h / 2, w, h, 14, disabled ? '#cfc6ae' : color);
    Z.text(label, 0, 1, size, '#fff6dc');
    ctx.restore();
    Z.buttons.push({ id, x, y, w, h, disabled });
  };
  Z.rrectPath = (x, y, w, h, r) => {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  };
  // id del botón tocado en este cuadro (o null)
  Z.tappedButton = () => {
    for (const t of Z.taps) for (const b of prevButtons) {
      if (t.x >= b.x && t.x <= b.x + b.w && t.y >= b.y && t.y <= b.y + b.h) { t.used = true; return b.id; }
    }
    return null;
  };
  Z.panel = (x, y, w, h) => {
    ctx.fillStyle = 'rgba(27,27,27,0.45)'; ctx.fillRect(0, 0, W, H);
    Z.ink(5); Z.rrect(x, y, w, h, 26, '#fff1cf');
  };

  // El zombi (se usa en el mapa y en las peleas)
  Z.drawZombie = (p, s = 1) => {
    if (p.inv > 0 && Math.floor(p.inv * 14) % 2 === 0) return;
    const air = p.onGround === false;
    const moving = p.moving !== undefined ? p.moving : Math.abs(p.vx) > 1 && !air;
    const k = p.crouchK || 0;                                     // 0 = de pie, 1 = agachado
    const vyN = air ? Z.clamp((p.vy || 0) / 700, -1, 1) : 0;     // -1 subiendo rápido, +1 cayendo rápido
    const land = p.landT > 0 ? p.landT / 0.15 : 0;               // aplastón al caer
    const prep = p.prepT > 0 ? p.prepT / 0.07 : 0;               // impulso antes de saltar
    const ph = (p.walkT || 0) * 13;
    // poderes de la tienda que se ven en el zombi
    const sneakers = p.sneakers !== undefined ? p.sneakers : !!Z.save.owned.sneakers;
    const lid = p.lidReady !== undefined ? p.lidReady : !!Z.save.owned.lid;
    // estirar y aplastar todo el cuerpo
    let sx = 1, sy = 1;
    if (air) { const st = 0.1 * Math.abs(vyN); sy += st; sx -= st * 0.6; }
    const squash = Math.max(land, prep);
    sy -= 0.2 * squash; sx += 0.14 * squash;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(p.face * s * sx, s * sy);
    Z.ink(4);
    if (!air) { ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.beginPath(); ctx.ellipse(0, 2, 26 + k * 6, 6, 0, 0, Math.PI * 2); ctx.fill(); }

    // piernas con rodilla (muslo + canilla)
    const hipY = -36 + k * 26 + squash * 6;
    const leg = (hx, fx, fy) => {
      const L = 20, ax = fx, ay = fy - 6;                       // tobillo
      const dx = ax - hx, dy = ay - hipY, d = Math.min(Math.hypot(dx, dy), L * 2 - 0.01);
      const a = Math.atan2(dy, dx), b = Math.acos(d / (2 * L));
      const kx = hx + Math.cos(a - b) * L, ky = hipY + Math.sin(a - b) * L;   // rodilla hacia adelante
      const tx = hx + Math.cos(a) * d, ty = hipY + Math.sin(a) * d;
      const path = () => { ctx.beginPath(); ctx.moveTo(hx, hipY); ctx.lineTo(kx, ky); ctx.lineTo(tx, ty); };
      ctx.lineWidth = 11; ctx.strokeStyle = INK; path(); ctx.stroke();
      ctx.lineWidth = 6; ctx.strokeStyle = '#5b4a7a'; path(); ctx.stroke();
      Z.ink(4);
      if (sneakers) { Z.rrect(tx - 8, ty - 6, 22, 12, 6, '#ff5a6e'); ctx.fillStyle = '#fff6dc'; ctx.fillRect(tx - 7, ty + 2, 20, 3); }
      else Z.rrect(tx - 7, ty - 4, 20, 10, 5, '#3b2f2f');
    };
    [-7, 7].forEach((hx, i) => {
      let fx, fy;
      if (air) {
        const tuck = Z.clamp(-vyN, 0, 1), fall = Z.clamp(vyN, 0, 1);
        fx = hx + (i ? 9 : -3) * (0.5 + tuck) + fall * (i ? -2 : 2);
        fy = -6 - tuck * 20 + fall * 4 + (i ? -3 : 0) * tuck;
      } else {
        const sw = moving ? Math.sin(ph + i * Math.PI) : 0;
        const lift = moving ? Math.max(0, Math.cos(ph + i * Math.PI)) * 8 : 0;
        fx = hx * (1 + k * 1.7) + sw * 15;
        fy = -lift;
      }
      leg(hx, fx, fy);
    });

    // cuerpo: se dobla sobre la cadera al agacharse
    const bob = moving ? Math.abs(Math.sin(ph)) * 3 : Math.sin(Z.time * 3) * 1.5 * (1 - k);
    ctx.translate(0, hipY - bob);
    const lean = k * 0.45 + (air ? vyN * 0.05 : 0);
    ctx.rotate(lean);
    ctx.scale(1 + k * 0.05, 1 - k * 0.3);
    ctx.translate(0, 36);
    // brazo de atrás: estirado (zombi), arriba agitándose en el aire, más bajo agachado
    let hx2 = 24, hy2 = -66 + Math.sin(Z.time * 4) * 2;
    if (air) { hx2 = 10 + vyN * 8; hy2 = -92 + Math.sin(Z.time * 22) * 5 + vyN * 6; }
    ctx.lineWidth = 10; ctx.strokeStyle = INK; ctx.beginPath(); ctx.moveTo(-6, -64); ctx.lineTo(hx2, hy2); ctx.stroke();
    ctx.lineWidth = 5; ctx.strokeStyle = '#9ccc65'; ctx.stroke();
    if (lid) { ctx.save(); ctx.translate(hx2 + 8, hy2 + 4); ctx.scale(0.6, 1); Z.drawLid(0, 0, 1.15, 0); ctx.restore(); } // tapa en el brazo
    Z.ink(4);
    Z.rrect(-18, -44, 36, 12, 4, '#5b4a7a');
    ctx.fillStyle = '#7a9cc6';
    ctx.beginPath();
    ctx.moveTo(-20, -60); ctx.quadraticCurveTo(-20, -74, -6, -74); ctx.lineTo(8, -74); ctx.quadraticCurveTo(20, -74, 20, -60);
    ctx.lineTo(20, -40); ctx.lineTo(13, -46); ctx.lineTo(6, -38); ctx.lineTo(-2, -46); ctx.lineTo(-10, -39); ctx.lineTo(-20, -44); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-10, -62); ctx.lineTo(-4, -56); ctx.moveTo(-4, -62); ctx.lineTo(-10, -56); ctx.stroke();
    Z.ink(4);
    Z.circle(2, -94, 23, '#9ccc65');
    ctx.fillStyle = '#4a3b2a';
    ctx.beginPath(); ctx.moveTo(-20, -100); ctx.lineTo(-14, -122); ctx.lineTo(-5, -110); ctx.lineTo(2, -126); ctx.lineTo(9, -111); ctx.lineTo(18, -121); ctx.lineTo(22, -102);
    ctx.quadraticCurveTo(2, -112, -20, -100); ctx.closePath(); ctx.fill(); ctx.stroke();
    Z.circle(12, -96, 8, '#fff'); Z.circle(-4, -94, 5.5, '#fff');
    ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(14, -96, 3.5, 0, 7); ctx.arc(-2.5, -94, 2.5, 0, 7); ctx.fill();
    ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-4, -82); ctx.quadraticCurveTo(8, -78, 19, -84); ctx.stroke();
    ctx.lineWidth = 2; ctx.beginPath();
    for (let i = 0; i < 3; i++) { const x = 1 + i * 6; ctx.moveTo(x, -85); ctx.lineTo(x + 1, -78); }
    ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-14, -108); ctx.lineTo(-6, -104); ctx.moveTo(-12, -110); ctx.lineTo(-11, -103); ctx.moveTo(-8, -108); ctx.lineTo(-8, -102); ctx.stroke();
    if (p.mummyT > 0) { // vendas de momia
      ctx.globalAlpha = Math.min(1, p.mummyT * 2);
      [[-21, -70, 21, -62], [-21, -56, 21, -48], [-22, -104, 25, -96], [-24, -90, 25, -82]].forEach(([a, b, c, d]) => {
        ctx.lineCap = 'butt'; ctx.lineWidth = 9; ctx.strokeStyle = INK; ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.stroke();
        ctx.lineWidth = 6; ctx.strokeStyle = '#f4efe2'; ctx.stroke();
      });
      ctx.globalAlpha = 1;
    }
    Z.ink(4);
    const rk = p.recoil > 0 ? -5 : 0;
    ctx.save(); ctx.translate(8, -64); ctx.rotate(-k * 0.45); ctx.translate(-8, 64); // la pistola sigue derecha
    ctx.lineWidth = 10; ctx.strokeStyle = INK; ctx.beginPath(); ctx.moveTo(8, -64); ctx.lineTo(30 + rk, -60); ctx.stroke();
    ctx.lineWidth = 5; ctx.strokeStyle = '#9ccc65'; ctx.stroke();
    Z.ink(3.5);
    Z.rrect(26 + rk, -58, 9, 14, 3, '#8a7f9e');
    Z.rrect(24 + rk, -70, 30, 13, 5, '#c9c3d9');
    Z.rrect(52 + rk, -67, 9, 8, 2, '#8a7f9e');
    Z.ellipse(37 + rk, -74, 11, 7, '#ff9bbd');
    ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(30 + rk, -75); ctx.quadraticCurveTo(34 + rk, -79, 37 + rk, -74); ctx.quadraticCurveTo(40 + rk, -70, 44 + rk, -75); ctx.stroke();
    if (p.recoil > 0) { ctx.fillStyle = '#ffd54f'; Z.ink(3); ctx.beginPath(); ctx.moveTo(62, -63); ctx.lineTo(74, -70); ctx.lineTo(70, -63); ctx.lineTo(76, -56); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    ctx.restore();
    ctx.restore();
  };

  // Dibujos de los poderes de la tienda
  Z.drawLid = (x, y, s = 1, rot = 0) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s);
    Z.ink(3.5);
    Z.circle(0, 0, 20, '#b9c1c9');
    ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, 0, 14, 0, 7); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.beginPath(); ctx.ellipse(-7, -8, 6, 3, -0.6, 0, 7); ctx.fill();
    ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(6, 6); ctx.lineTo(10, 9); ctx.moveTo(-10, 6); ctx.lineTo(-7, 10); ctx.stroke();
    Z.ink(3.5); Z.rrect(-7, -4, 14, 8, 4, '#8f979f');
    ctx.restore();
  };
  Z.drawSneaker = (x, y, s = 1) => {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    Z.ink(3 / s * 1.6);
    ctx.fillStyle = '#ff5a6e';
    ctx.beginPath(); ctx.moveTo(-14, 4); ctx.lineTo(-14, -8); ctx.quadraticCurveTo(-12, -12, -6, -12); ctx.lineTo(0, -4); ctx.quadraticCurveTo(14, -4, 16, 2); ctx.lineTo(16, 4); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff6dc'; ctx.fillRect(-14, 4, 30, 4); ctx.strokeRect(-14, 4, 30, 4);
    ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-4, -8); ctx.lineTo(2, -7); ctx.moveTo(-1, -5); ctx.lineTo(5, -4); ctx.stroke();
    ctx.restore();
  };
  Z.drawBandage = (x, y, s = 1) => {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    Z.ink(3);
    ctx.fillStyle = '#f4efe2';
    ctx.beginPath(); ctx.moveTo(4, 8); ctx.quadraticCurveTo(26, 16, 30, 30); ctx.lineTo(18, 32); ctx.quadraticCurveTo(14, 22, 0, 18); ctx.closePath(); ctx.fill(); ctx.stroke();
    Z.circle(0, 0, 20, '#f4efe2');
    ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 12, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, 5, 0, 7); ctx.stroke();
    ctx.restore();
  };

  Z.drawBrain = (x, y, rot = 0, s = 1) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(rot) * 0.4); ctx.scale(s, s);
    Z.ink(3);
    Z.ellipse(0, 0, 13, 10, '#ff9bbd');
    ctx.lineWidth = 2; ctx.beginPath();
    ctx.moveTo(0, -9); ctx.lineTo(0, 9);
    ctx.moveTo(-9, -3); ctx.quadraticCurveTo(-5, -7, -3, -2); ctx.moveTo(4, 2); ctx.quadraticCurveTo(7, 7, 10, 2);
    ctx.stroke();
    ctx.restore();
  };

  // ---------------------------------------------------------------- Filtro de caricatura vieja
  const grain = document.createElement('canvas');
  grain.width = grain.height = 180;
  (() => {
    const g = grain.getContext('2d'), img = g.createImageData(180, 180);
    for (let i = 0; i < img.data.length; i += 4) { const v = Math.random() * 255; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; }
    g.putImageData(img, 0, 0);
  })();
  const grainPattern = ctx.createPattern(grain, 'repeat');
  const vignette = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.95);
  vignette.addColorStop(0, 'rgba(60,35,10,0)'); vignette.addColorStop(1, 'rgba(60,35,10,0.3)');
  function oldFilm() {
    ctx.save();
    ctx.globalAlpha = 0.07;
    ctx.translate(Z.rand(0, 180), Z.rand(0, 180));
    ctx.fillStyle = grainPattern; ctx.fillRect(-180, -180, W + 360, H + 360);
    ctx.restore();
    ctx.fillStyle = vignette; ctx.fillRect(0, 0, W, H);
  }

  // ---------------------------------------------------------------- Escenas y ciclo principal
  Z.scenes = {};
  let scene = null;
  Z.sceneTime = 0;
  Z.go = (name, arg) => {
    if (scene && scene.exit) scene.exit();
    scene = Z.scenes[name];
    Z.sceneName = name;
    Z.sceneTime = 0;
    Z.onHome = null;
    document.body.dataset.scene = name;
    Z.releaseAll();
    Z.just.clear();
    if (scene.enter) scene.enter(arg);
  };

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.033, (now - last) / 1000);
    last = now;
    Z.time += dt; Z.sceneTime += dt;
    scene.update(dt);
    Z.buttons = [];
    scene.draw();
    oldFilm();
    prevButtons = Z.buttons;
    Z.just.clear();
    Z.taps.length = 0;
    requestAnimationFrame(frame);
  }
  Z.start = name => { Z.go(name); requestAnimationFrame(frame); };
})();
