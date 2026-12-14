// Mapa del vecindario: el zombi camina por las calles hasta los jardines, la tienda y la salida al Mundo 2.
'use strict';
(() => {
  const { W, H, INK, ctx } = Z;
  const { clamp } = Z;

  // ---------------------------------------------------------------- Calles (grafo)
  const N = { A0: [30, 480], A1: [480, 480], A2: [912, 480], B0: [150, 290], B1: [480, 290], B2: [912, 290] };
  const SEG = [['A0', 'A1'], ['A1', 'A2'], ['A1', 'B1'], ['A2', 'B2'], ['B0', 'B1'], ['B1', 'B2']];

  // Lugares (x, y = puerta en la calle)
  const LOC = [
    { type: 'home', x: 75, y: 480 },
    { type: 'garden', i: 0, x: 225, y: 480 },
    { type: 'shop', x: 370, y: 480 },
    { type: 'garden', i: 1, x: 610, y: 480 },
    { type: 'garden', i: 2, x: 790, y: 480 },
    { type: 'garden', i: 3, x: 780, y: 290 },
    { type: 'garden', i: 4, x: 600, y: 290 },
    { type: 'gate', x: 150, y: 290 },
  ];
  const WORLD = 1;

  function nearestOnSeg(px, py, a, b) {
    const [ax, ay] = N[a], [bx, by] = N[b];
    const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
    const t = clamp(((px - ax) * dx + (py - ay) * dy) / L, 0, 1);
    const x = ax + dx * t, y = ay + dy * t;
    return { x, y, d: Math.hypot(px - x, py - y) };
  }
  function project(px, py) {
    let best = null;
    SEG.forEach((s, i) => { const r = nearestOnSeg(px, py, s[0], s[1]); if (!best || r.d < best.d) best = { ...r, seg: i }; });
    return best;
  }
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

  // Camino más corto por las calles (Dijkstra pequeñito)
  function route(from, to) {
    const pf = project(from.x, from.y), pt = project(to.x, to.y);
    if (pf.seg === pt.seg) return [[pt.x, pt.y]];
    const cost = {}, prev = {}, todo = new Set(Object.keys(N));
    for (const k in N) cost[k] = Infinity;
    for (const k of SEG[pf.seg]) cost[k] = dist([pf.x, pf.y], N[k]);
    while (todo.size) {
      let u = null;
      for (const k of todo) if (u === null || cost[k] < cost[u]) u = k;
      todo.delete(u);
      for (const [a, b] of SEG) {
        const v = a === u ? b : b === u ? a : null;
        if (v && cost[u] + dist(N[u], N[v]) < cost[v]) { cost[v] = cost[u] + dist(N[u], N[v]); prev[v] = u; }
      }
    }
    const [e1, e2] = SEG[pt.seg];
    const end = cost[e1] + dist(N[e1], [pt.x, pt.y]) < cost[e2] + dist(N[e2], [pt.x, pt.y]) ? e1 : e2;
    const path = [];
    for (let k = end; k; k = prev[k]) path.unshift(N[k].slice());
    path.push([pt.x, pt.y]);
    return path;
  }

  // ---------------------------------------------------------------- Fondo (se pinta una vez)
  const bg = document.createElement('canvas');
  bg.width = W; bg.height = H;
  function house(c, x, y, wall, roof) {
    c.lineWidth = 4; c.strokeStyle = INK; c.lineJoin = 'round';
    c.fillStyle = wall; c.fillRect(x - 38, y - 52, 76, 52); c.strokeRect(x - 38, y - 52, 76, 52);
    c.fillStyle = roof; c.beginPath(); c.moveTo(x - 48, y - 50); c.lineTo(x, y - 88); c.lineTo(x + 48, y - 50); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#8a5a3c'; c.fillRect(x - 10, y - 30, 20, 30); c.strokeRect(x - 10, y - 30, 20, 30);
    c.fillStyle = '#bfe6f5'; c.fillRect(x + 16, y - 42, 14, 14); c.strokeRect(x + 16, y - 42, 14, 14);
    c.fillRect(x - 30, y - 42, 14, 14); c.strokeRect(x - 30, y - 42, 14, 14);
  }
  function tree(c, x, y, s = 1) {
    c.lineWidth = 4; c.strokeStyle = INK;
    c.fillStyle = '#8a5a3c'; c.fillRect(x - 5 * s, y - 18 * s, 10 * s, 18 * s); c.strokeRect(x - 5 * s, y - 18 * s, 10 * s, 18 * s);
    c.fillStyle = '#4f9a45';
    c.beginPath(); c.arc(x - 12 * s, y - 26 * s, 15 * s, 0, 7); c.arc(x + 12 * s, y - 26 * s, 15 * s, 0, 7); c.arc(x, y - 40 * s, 17 * s, 0, 7);
    c.fill(); c.stroke();
    c.beginPath(); c.arc(x - 12 * s, y - 26 * s, 13 * s, 0, 7); c.arc(x + 12 * s, y - 26 * s, 13 * s, 0, 7); c.arc(x, y - 40 * s, 15 * s, 0, 7); c.fill();
  }
  (() => {
    const c = bg.getContext('2d');
    c.fillStyle = '#93c98a'; c.fillRect(0, 0, W, H);
    c.fillStyle = '#86bf7d';
    for (let i = 0; i < 60; i++) { c.beginPath(); c.ellipse((i * 137) % W, (i * 89) % H, 22, 7, 0, 0, 7); c.fill(); }
    // calles
    const road = (w, col) => { c.lineWidth = w; c.strokeStyle = col; c.lineCap = 'round'; c.lineJoin = 'round'; for (const [a, b] of SEG) { c.beginPath(); c.moveTo(...N[a]); c.lineTo(...N[b]); c.stroke(); } };
    road(48, INK); road(40, '#d9c9a0');
    c.setLineDash([12, 14]); road(3, '#fff6dc'); c.setLineDash([]);
    // casitas y árboles de adorno
    house(c, 300, 175, '#f6d7a7', '#d9534f'); house(c, 430, 172, '#cfe3f7', '#5c7fb8');
    house(c, 700, 170, '#f7e3a1', '#7c5bb0'); house(c, 330, 268, '#e6f2c9', '#e0763a');
    [[60, 120], [150, 160], [560, 150], [610, 120], [840, 150], [910, 120], [40, 380], [130, 370], [300, 380], [560, 375], [690, 380], [860, 380], [430, 380], [240, 260]]
      .forEach(([x, y], i) => tree(c, x, y, i % 3 === 0 ? 1 : 0.8));
  })();

  // ---------------------------------------------------------------- Lugares
  const gardenOf = l => Z.worlds[0].gardens[l.i];
  const bossOf = l => { const g = gardenOf(l); return g.boss && Z.bosses[g.boss]; };
  function locName(l) {
    if (l.type === 'home') return 'Casa del Zombi';
    if (l.type === 'shop') return 'Tienda de Poderes';
    if (l.type === 'gate') return 'Camino al Mundo 2';
    const b = bossOf(l);
    return `Jardín ${l.i + 1}` + (b && Z.isUnlocked(WORLD, l.i) ? ': ' + b.name : '');
  }
  function locBox(l) { // zona que se puede tocar
    if (l.type === 'garden') return [l.x - 70, l.y - 100, 140, 120];
    if (l.type === 'shop') return [l.x - 60, l.y - 110, 120, 130];
    if (l.type === 'gate') return [l.x - 50, l.y - 115, 100, 135];
    return [l.x - 40, l.y - 80, 80, 100];
  }

  function drawGarden(l) {
    const i = l.i, x = l.x, top = l.y - 96, base = l.y - 22;
    const open = Z.isUnlocked(WORLD, i), beaten = Z.isBeaten(WORLD, i), b = bossOf(l);
    Z.ink(4);
    Z.rrect(x - 65, top, 130, base - top, 10, open ? '#79c267' : '#a3b39a');
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    for (let k = 0; k < 6; k++) { ctx.beginPath(); ctx.arc(x - 48 + k * 19, top + 12 + (k % 2) * 50, 3, 0, 7); ctx.fill(); }
    // cerca
    ctx.lineWidth = 3;
    for (let k = 0; k <= 6; k++) {
      const fx = x - 65 + k * (130 / 6);
      if (Math.abs(fx - x) < 15) continue;
      ctx.fillStyle = '#f3ead2';
      ctx.beginPath(); ctx.moveTo(fx - 5, base + 4); ctx.lineTo(fx - 5, base - 14); ctx.lineTo(fx, base - 20); ctx.lineTo(fx + 5, base - 14); ctx.lineTo(fx + 5, base + 4); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    // contenido
    const cy = top + 36 + Math.sin(Z.time * 2 + i) * 3;
    if (!open) Z.drawLock(x, cy + 4, 1);
    else if (b) {
      if (beaten) ctx.globalAlpha = 0.85;
      b.icon(x, cy + 6, 0.32);
      ctx.globalAlpha = 1;
    } else Z.text('?', x, cy + 2, 54, '#ffd54f');
    // letrero con el número
    Z.ink(3);
    ctx.fillStyle = '#8a5a3c'; ctx.fillRect(x - 76, top - 6, 6, 40); ctx.strokeRect(x - 76, top - 6, 6, 40);
    Z.rrect(x - 92, top - 18, 38, 28, 6, '#f3d39a');
    Z.text(String(i + 1), x - 73, top - 3, 20, '#fff6dc');
    if (beaten) drawStar(x + 52, top + 2, 15);
  }

  function drawStar(x, y, r) {
    Z.ink(3);
    ctx.fillStyle = '#ffd54f';
    ctx.beginPath();
    for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }

  function drawShop(l) {
    const x = l.x, base = l.y - 22;
    Z.ink(4);
    ctx.fillStyle = '#f3c178'; ctx.fillRect(x - 52, base - 66, 104, 66); ctx.strokeRect(x - 52, base - 66, 104, 66);
    for (let k = 0; k < 6; k++) {
      ctx.fillStyle = k % 2 ? '#fff6dc' : '#e2524f';
      ctx.beginPath(); ctx.moveTo(x - 60 + k * 20, base - 70); ctx.lineTo(x - 40 + k * 20, base - 70); ctx.lineTo(x - 40 + k * 20, base - 56); ctx.arc(x - 50 + k * 20, base - 56, 10, 0, Math.PI); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    ctx.fillStyle = '#8a5a3c'; ctx.fillRect(x - 13, base - 36, 26, 36); ctx.strokeRect(x - 13, base - 36, 26, 36);
    ctx.fillStyle = '#bfe6f5'; ctx.fillRect(x - 44, base - 40, 24, 20); ctx.strokeRect(x - 44, base - 40, 24, 20); ctx.fillRect(x + 20, base - 40, 24, 20); ctx.strokeRect(x + 20, base - 40, 24, 20);
    Z.rrect(x - 46, base - 98, 92, 26, 6, '#7c5bb0');
    Z.text('TIENDA', x, base - 85, 18, '#ffd54f');
    Z.drawCoin(x + 56, base - 98, 11, Math.cos(Z.time * 3));
  }

  function drawHome(l) {
    const x = l.x, base = l.y - 22;
    Z.ink(4);
    ctx.fillStyle = '#7a5434'; ctx.beginPath(); ctx.ellipse(x, base, 36, 10, 0, Math.PI, 0); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#b9b2a0';
    ctx.beginPath(); ctx.moveTo(x - 22, base - 4); ctx.lineTo(x - 22, base - 44); ctx.arc(x, base - 44, 22, Math.PI, 0); ctx.lineTo(x + 22, base - 4); ctx.closePath(); ctx.fill(); ctx.stroke();
    Z.text('ZZZ', x, base - 40, 14, '#9ccc65');
    ctx.fillStyle = '#ff8fb1'; ctx.beginPath(); ctx.arc(x - 30, base - 4, 5, 0, 7); ctx.arc(x + 30, base - 6, 5, 0, 7); ctx.fill(); ctx.stroke();
  }

  function drawGate(l) {
    const x = l.x, base = l.y - 22, open = Z.worldDone(WORLD);
    Z.ink(4);
    ctx.fillStyle = '#b9b2a0';
    ctx.beginPath(); ctx.moveTo(x - 42, base); ctx.lineTo(x - 42, base - 60); ctx.arc(x, base - 60, 42, Math.PI, 0); ctx.lineTo(x + 42, base); ctx.lineTo(x + 24, base); ctx.lineTo(x + 24, base - 56); ctx.arc(x, base - 56, 24, 0, Math.PI, true); ctx.lineTo(x - 24, base); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = open ? '#ffe08a' : '#3b3340';
    ctx.beginPath(); ctx.moveTo(x - 24, base); ctx.lineTo(x - 24, base - 56); ctx.arc(x, base - 56, 24, Math.PI, 0); ctx.lineTo(x + 24, base); ctx.closePath(); ctx.fill(); ctx.stroke();
    Z.text('MUNDO 2', x, base - 112, 16, '#fff6dc');
    if (!open) Z.drawLock(x, base - 30, 0.8);
  }

  // ---------------------------------------------------------------- Estado del mapa
  const z = { x: 75, y: 480, face: 1, walkT: 0, moving: false, inv: 0, recoil: 0 };
  let path = null, pending = null, modal = null, toast = null;

  function open(l) {
    Z.audio.click();
    path = null; pending = null;
    if (l.type === 'shop') { Z.go('shop'); return; }
    modal = { l, sel: 0, t: 0 };
  }

  function modalButtons() {
    const l = modal.l;
    if (l.type === 'garden' && Z.isUnlocked(WORLD, l.i) && bossOf(l)) return ['fight', 'close'];
    return ['close'];
  }

  function updateModal() {
    const ids = modalButtons();
    if (Z.just.has('left')) modal.sel = Math.max(0, modal.sel - 1);
    if (Z.just.has('right')) modal.sel = Math.min(ids.length - 1, modal.sel + 1);
    let act = Z.tappedButton();
    if (!act && Z.just.has('ok')) act = ids[modal.sel];
    if (!act && Z.just.has('back')) act = 'close';
    if (act === 'fight') { Z.audio.click(); const i = modal.l.i; modal = null; Z.go('fight', { world: WORLD, index: i }); }
    else if (act === 'close') { Z.audio.click(); modal = null; }
  }

  function update(dt) {
    if (toast) { toast.t -= dt; if (toast.t <= 0) toast = null; }
    if (modal) { updateModal(); return; }
    const inp = Z.input;
    const dx = (inp.right ? 1 : 0) - (inp.left ? 1 : 0), dy = (inp.down ? 1 : 0) - (inp.up ? 1 : 0);
    const speed = 230, step = speed * dt;
    const before = [z.x, z.y];

    if (dx || dy) {
      path = null; pending = null;
      const len = Math.hypot(dx, dy);
      let p = project(z.x + dx / len * step, z.y + dy / len * step);
      if (Math.hypot(p.x - z.x, p.y - z.y) < step * 0.3) {
        // ayuda en las esquinas: deslízate hacia el cruce más cercano
        let near = null;
        for (const k in N) { const d = dist(N[k], [z.x, z.y]); if (d < 44 && d > 0.5 && (!near || d < near.d)) near = { k, d }; }
        if (near) { const [nx, ny] = N[near.k]; const m = Math.min(step, near.d); p = { x: z.x + (nx - z.x) / near.d * m, y: z.y + (ny - z.y) / near.d * m }; }
      }
      z.x = p.x; z.y = p.y;
    } else if (path && path.length) {
      const [tx, ty] = path[0], d = Math.hypot(tx - z.x, ty - z.y);
      if (d <= step) { z.x = tx; z.y = ty; path.shift(); }
      else { z.x += (tx - z.x) / d * step; z.y += (ty - z.y) / d * step; }
      if (!path.length) { path = null; if (pending) { const l = pending; pending = null; open(l); return; } }
    }

    const mvx = z.x - before[0];
    z.moving = Math.hypot(mvx, z.y - before[1]) > 0.1;
    if (Math.abs(mvx) > 0.1) z.face = Math.sign(mvx);
    if (z.moving) z.walkT += dt;

    for (const t of Z.taps) {
      const l = LOC.find(l => { const [bx, by, bw, bh] = locBox(l); return t.x >= bx && t.x <= bx + bw && t.y >= by && t.y <= by + bh; });
      if (l) {
        if (Math.hypot(l.x - z.x, l.y - z.y) < 8) { open(l); return; }
        path = route(z, l); pending = l;
      } else { path = route(z, t); pending = null; }
    }

    const near = nearLoc();
    if (near && Z.just.has('ok')) open(near);
  }

  function nearLoc() { return LOC.find(l => Math.hypot(l.x - z.x, l.y - z.y) < 26); }

  // ---------------------------------------------------------------- Dibujo
  function drawModal() {
    const l = modal.l, touch = Z.isTouch(), ids = modalButtons();
    Z.panel(W / 2 - 300, 95, 600, 350);
    const sel = id => !touch && ids[modal.sel] === id;
    if (l.type === 'garden') {
      const g = gardenOf(l), b = bossOf(l), i = l.i;
      Z.text(`Jardín ${i + 1}`, W / 2, 135, 34, '#9ccc65');
      if (!Z.isUnlocked(WORLD, i)) {
        Z.drawLock(W / 2, 225, 1.8);
        Z.text(`Primero vence el Jardín ${i}`, W / 2, 310, 28, '#fff6dc');
      } else if (!b) {
        Z.text('?', W / 2, 220, 90, '#ffd54f');
        Z.text('Aquí vive un jefe secreto...', W / 2, 295, 26, '#fff6dc');
        Z.text('¡Andrés Felipe lo está inventando!', W / 2, 335, 24, '#ffb43f');
      } else {
        b.icon(W / 2, 222, 0.62);
        Z.text(b.name, W / 2, 300, 32, '#fff6dc');
        if (Z.isBeaten(WORLD, i)) { drawStar(W / 2 - 110, 343, 14); Z.text('¡Ya lo venciste!', W / 2 + 10, 344, 22, '#ffd54f'); }
        else { Z.drawCoin(W / 2 - 60, 344, 13); Z.text('Premio: ' + g.reward, W / 2 + 10, 345, 22, '#ffcf3f'); }
      }
      if (ids[0] === 'fight') {
        Z.button('fight', W / 2 - 250, 370, 270, 62, '¡PELEAR!', { color: '#e2524f', size: 30, selected: sel('fight') });
        Z.button('close', W / 2 + 40, 370, 210, 62, 'Salir', { color: '#a99f86', selected: sel('close') });
        return;
      }
    } else if (l.type === 'gate') {
      Z.text('Camino al Mundo 2', W / 2, 140, 34, '#9ccc65');
      if (Z.worldDone(WORLD)) {
        Z.text('¡Lo abriste!', W / 2, 230, 44, '#ffd54f');
        Z.text('El Mundo 2 llega muy pronto...', W / 2, 300, 26, '#fff6dc');
      } else {
        Z.drawLock(W / 2, 225, 1.8);
        Z.text('Vence a los 5 jefes para abrirlo', W / 2, 310, 26, '#fff6dc');
      }
    } else if (l.type === 'home') {
      Z.text('Casa del Zombi', W / 2, 140, 34, '#9ccc65');
      Z.drawZombie({ x: W / 2, y: 300, face: 1, walkT: 0, moving: false, inv: 0, recoil: 0 }, 1.1);
      Z.text('Aquí duerme el zombi. ¡Zzz!', W / 2, 335, 24, '#fff6dc');
    }
    Z.button('close', W / 2 - 100, 370, 200, 62, 'OK', { selected: sel('close') });
  }

  function draw() {
    ctx.drawImage(bg, 0, 0, W, H);
    // los lugares de arriba primero, el zombi entre medio según su altura
    const items = LOC.map(l => ({ y: l.y - 20, draw: () => ({ garden: drawGarden, shop: drawShop, home: drawHome, gate: drawGate })[l.type](l) }));
    items.push({ y: z.y, draw: () => Z.drawZombie({ ...z, x: z.x, y: z.y + 8 }, 0.5) });
    items.sort((a, b) => a.y - b.y).forEach(it => it.draw());

    // destino marcado
    if (path && path.length) { const [tx, ty] = path[path.length - 1]; Z.ink(3); ctx.fillStyle = 'rgba(255,213,79,0.7)'; ctx.beginPath(); ctx.ellipse(tx, ty + 6, 14, 5, 0, 0, 7); ctx.fill(); ctx.stroke(); }

    // carteles
    Z.coinCounter(16, 30);
    Z.ink(4); Z.rrect(W - 330, 12, 316, 40, 12, '#7c5bb0');
    Z.text(Z.worlds[0].name, W - 172, 33, 20, '#fff6dc');

    const near = nearLoc();
    if (near && !modal && !path) {
      const label = locName(near);
      ctx.font = 'bold 20px "Trebuchet MS", sans-serif';
      const w = Math.max(ctx.measureText(label).width, 200) + 40;
      const bx = clamp(near.x - w / 2, 10, W - w - 10), by = near.y - (near.y > 400 ? 175 : 165);
      Z.ink(4); Z.rrect(bx, by, w, 58, 14, '#fff1cf');
      Z.text(label, bx + w / 2, by + 19, 20, '#fff6dc');
      Z.text(Z.isTouch() ? '¡Toca para entrar!' : 'ESPACIO para entrar', bx + w / 2, by + 42, 16, '#ffb43f');
    }
    if (toast) {
      const s = 1 + Math.max(0, toast.t - 2.2) * 2;
      ctx.save(); ctx.translate(W / 2, 90); ctx.scale(s, s); Z.text(toast.text, 0, 0, 34, '#ffd54f'); ctx.restore();
    }
    if (modal) drawModal();
  }

  Z.scenes.map = {
    enter(arg = {}) {
      modal = null; path = null; pending = null;
      if (arg.from !== undefined) {
        const l = LOC.find(l => l.type === 'garden' && l.i === arg.from) || LOC[0];
        z.x = l.x; z.y = l.y;
      } else if (arg.fromShop) { const l = LOC.find(l => l.type === 'shop'); z.x = l.x; z.y = l.y; }
      if (arg.justBeat !== null && arg.justBeat !== undefined) {
        toast = { text: arg.justBeat < 4 ? `¡Se abrió el Jardín ${arg.justBeat + 2}!` : '¡Abriste el camino al Mundo 2!', t: 3 };
      }
    },
    update,
    draw,
  };
})();
