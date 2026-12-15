// Jefe 5 del Mundo 1: Las Cerezas Kabum (idea de mi hijo).
// Dos hermanas cereza colgadas del mismo tallo, que es una mecha encendida. Una es traviesa y se ríe;
// la otra es gruñona.
// Fase 1: bombas que caen en un círculo rojo (¡sal del círculo!), bombas que ruedan (¡salta!)
//   y huesitos que rebotan (se pueden reventar con cerebros).
// Fase 2 (se enfurecen): se hinchan, cuentan 3… 2… 1… y ¡KABUM! explotan y mandan una ola de fuego
//   por el piso (¡salta!). Después de cada explosión quedan más chiquitas. Al final explotan del todo
//   y se abre el camino al Mundo 2.
'use strict';
(() => {
  const { W, H, GROUND, INK, ctx } = Z;
  const { rand, pick, clamp, circleRect } = Z;
  const C1 = 770, C2 = 878, R = 66, JX = 828; // cerezas y la unión del tallo
  const BLAST = 72;

  function drawCherry(x, cy, r, o = {}) {
    const { grumpy = false, angry = false, flash = false, look = 0, dead = false, laugh = 0 } = o;
    Z.ink(4);
    Z.circle(x, cy, r, flash ? '#ec5866' : angry ? '#b3121f' : '#d8283a');
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.ellipse(x - r * 0.42, cy - r * 0.42, r * 0.22, r * 0.13, -0.7, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(90,0,20,0.35)'; ctx.beginPath(); ctx.ellipse(x, cy - r * 0.9, r * 0.18, r * 0.07, 0, 0, 7); ctx.fill();
    const ey = cy - r * 0.12, dx = r * 0.32;
    if (dead) {
      ctx.lineWidth = 3; ctx.strokeStyle = INK;
      [x - dx, x + dx].forEach(e => { ctx.beginPath(); ctx.moveTo(e - 6, ey - 6); ctx.lineTo(e + 6, ey + 6); ctx.moveTo(e + 6, ey - 6); ctx.lineTo(e - 6, ey + 6); ctx.stroke(); });
      ctx.beginPath(); ctx.arc(x, cy + r * 0.45, r * 0.14, 0, 7); ctx.stroke();
      return;
    }
    if (!grumpy && !angry) {
      // traviesa: ojitos cerrados de risa y boca abierta
      Z.ink(4);
      [x - dx, x + dx].forEach(e => { ctx.beginPath(); ctx.arc(e, ey + 4, r * 0.13, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); });
      const open = 0.6 + Math.abs(Math.sin(Z.time * (laugh > 0 ? 18 : 6))) * 0.4;
      ctx.fillStyle = '#4a0a18';
      ctx.beginPath(); ctx.moveTo(x - r * 0.36, cy + r * 0.2); ctx.quadraticCurveTo(x, cy + r * (0.2 + 0.55 * open), x + r * 0.36, cy + r * 0.2); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ff8fb1'; ctx.beginPath(); ctx.ellipse(x, cy + r * (0.25 + 0.3 * open), r * 0.14, r * 0.07, 0, 0, 7); ctx.fill();
    } else {
      // gruñona (o las dos cuando se enfurecen)
      Z.ellipse(x - dx, ey, r * 0.17, r * 0.2, '#fff'); Z.ellipse(x + dx, ey, r * 0.17, r * 0.2, '#fff');
      ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(x - dx + look, ey + 3, r * 0.08, 0, 7); ctx.arc(x + dx + look, ey + 3, r * 0.08, 0, 7); ctx.fill();
      Z.ink(6);
      ctx.beginPath(); ctx.moveTo(x - dx - r * 0.25, ey - r * 0.32); ctx.lineTo(x - dx + r * 0.18, ey - r * 0.18); ctx.moveTo(x + dx - r * 0.18, ey - r * 0.18); ctx.lineTo(x + dx + r * 0.25, ey - r * 0.32); ctx.stroke();
      Z.ink(4);
      ctx.beginPath();
      if (angry) { ctx.fillStyle = '#4a0a18'; ctx.ellipse(x, cy + r * 0.42, r * 0.28, r * 0.12, 0, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.fillRect(x - r * 0.2, cy + r * 0.34, r * 0.4, r * 0.07); }
      else { ctx.moveTo(x - r * 0.25, cy + r * 0.45); ctx.quadraticCurveTo(x, cy + r * 0.3, x + r * 0.25, cy + r * 0.45); ctx.stroke(); }
    }
  }

  function drawBomb(x, y, r, spark, rot = 0) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
    Z.ink(3.5);
    Z.circle(0, 0, r, '#2e2a33');
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.arc(-r * 0.35, -r * 0.35, r * 0.25, 0, 7); ctx.fill();
    ctx.fillStyle = '#d8283a'; ctx.fillRect(-r * 0.75, -r * 0.12, r * 1.5, r * 0.24);
    Z.ink(3); ctx.fillStyle = '#6b6470'; ctx.fillRect(-r * 0.28, -r - 6, r * 0.56, 8); ctx.strokeRect(-r * 0.28, -r - 6, r * 0.56, 8);
    ctx.beginPath(); ctx.moveTo(0, -r - 6); ctx.quadraticCurveTo(r * 0.4, -r - 16, r * 0.2, -r - 22); ctx.stroke();
    ctx.restore();
    if (spark) { const fx = r * 0.2, fy = -r - 22; drawSpark(x + fx * Math.cos(rot) - fy * Math.sin(rot), y + fx * Math.sin(rot) + fy * Math.cos(rot), 7); }
  }
  function drawSpark(x, y, s) {
    ctx.fillStyle = Math.floor(Z.time * 20) % 2 ? '#ffd54f' : '#ff9a3c';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + Z.time * 9, rr = i % 2 ? s * 0.45 : s * (1 + Math.random() * 0.5); ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    ctx.closePath(); ctx.fill();
  }

  Z.bosses.cerezas = {
    name: 'Las Cerezas Kabum',

    icon(x, y, s) {
      ctx.save(); ctx.translate(x, y); ctx.scale(s * 0.8, s * 0.8); ctx.translate(-JX + 4, -330);
      drawStems(C1, C2, GROUND - R, GROUND - R, 1, 0);
      drawCherry(C1, GROUND - R, R, {});
      drawCherry(C2, GROUND - R - 6, R, { grumpy: true });
      ctx.restore();
    },

    create(F) {
      const boss = {
        hp: 160, maxHp: 160, phase: 1, flash: 0,
        next: 2, acts: [], at: 0, lastType: '', dead: 0,
        size: 1, swell: 0, laugh: 0, hop: 0,
        mode: 'normal', count: 0, ct: 0, attacksLeft: 0, kabums: 0, white: 0,
        bombs: [], rollers: [], pits: [], booms: [], waves: [], seeds: [],
        title() { return this.phase === 2 ? '¡CEREZAS FURIOSAS!' : 'LAS CEREZAS KABUM'; },
        barColor() { return this.phase === 2 ? '#b3121f' : '#d8283a'; },
        playerMaxX: 620,
      };
      const rad = () => R * boss.size * (1 + boss.swell);
      const cy = (i) => GROUND - rad() - (i === 1 ? 4 : 0) - Math.abs(Math.sin(boss.hop * Math.PI)) * 30 * (i === 0 ? 1 : 0.6);

      function explode(x, y, r = BLAST, hurt = true) {
        boss.booms.push({ x, y, r, t: 0.4 });
        F.burst(x, y, '#ff9a3c', 14, 300); F.burst(x, y, '#ffd54f', 8, 220);
        Z.audio.noise(0.25, 0.09); Z.audio.tone(150, 50, 0.3, 'square', 0.07);
        F.shake = Math.max(F.shake, 6);
        const p = F.player;
        if (hurt && Math.abs(p.x - x) < r && p.y > GROUND - 110) F.hurtPlayer();
      }

      function lobBomb() {
        const x0 = C1 - 40, y0 = cy(0) - rad() * 0.6, T = 1.3;
        const tx = clamp(F.player.x + rand(-25, 25), 60, 620);
        boss.bombs.push({ x: x0, y: y0, vx: (tx - x0) / T, vy: (GROUND - 16 - y0 - 0.5 * 900 * T * T) / T, tx, r: 16, fuse: -1, rot: 0 });
        boss.laugh = 0.5; boss.hop = 0.01;
        Z.audio.tone(300, 600, 0.15, 'triangle', 0.06);
      }
      function rollBomb() {
        boss.rollers.push({ x: C1 - rad() - 10, r: 18, vx: boss.phase === 2 ? -300 : -250, rot: 0 });
        boss.laugh = 0.5;
        Z.audio.tone(220, 160, 0.2, 'square', 0.05);
      }
      function pit() {
        boss.pits.push({ x: C1 - 40, y: GROUND - 60, vx: -210, vy: -300, r: 11, rot: 0 });
        Z.audio.tone(800, 500, 0.08, 'square', 0.04);
      }

      function startAttack() {
        const p2 = boss.phase === 2;
        let type = pick(['bombs', 'roll', 'pits', 'bombs', 'roll', 'sprout']);
        if (type === boss.lastType) type = pick(['bombs', 'roll', 'pits']);
        if (type === 'sprout' && F.monsters.length >= 1) type = 'bombs';
        boss.lastType = type;
        const acts = [];
        if (type === 'bombs') { const n = p2 ? 3 : 2; for (let i = 0; i < n; i++) acts.push([0.4 + i * 1.0, lobBomb]); acts.push([0.4 + n * 1.0 + 1.4, null]); }
        else if (type === 'roll') { const n = p2 ? 3 : 2; for (let i = 0; i < n; i++) acts.push([0.5 + i * 1.3, rollBomb]); acts.push([0.5 + n * 1.3 + 0.6, null]); }
        else if (type === 'pits') { for (let i = 0; i < 3; i++) acts.push([0.4 + i * 0.55, pit]); acts.push([3, null]); }
        else { acts.push([0.5, () => F.spawnMonster({ speed: 55 })]); acts.push([1.3, null]); }
        boss.acts = acts; boss.at = 0;
      }

      function startCount() { boss.mode = 'count'; boss.count = 3; boss.ct = 0; boss.acts = []; beep(); }
      function beep() { Z.audio.tone(500 + (3 - boss.count) * 200, 500 + (3 - boss.count) * 200, 0.18, 'square', 0.07); }
      function kabum() {
        boss.mode = 'normal'; boss.swell = 0; boss.white = 0.25; boss.kabums++;
        boss.size = Math.max(0.68, 1 - boss.kabums * 0.1);
        F.shake = 22;
        F.banner = { text: '¡KABUM!', t: 1.2, color: '#ff9a3c' };
        Z.audio.noise(0.6, 0.12); Z.audio.tone(120, 40, 0.6, 'sawtooth', 0.08);
        [C1, C2].forEach(x => { F.burst(x, GROUND - 70, '#ff9a3c', 26, 420); F.burst(x, GROUND - 70, '#ffd54f', 16, 300); });
        boss.waves.push({ x: 700, age: 0 }); // arranca despacio y acelera
        boss.attacksLeft = 2; boss.next = 1.6;
      }

      boss.onDamage = () => {
        if (boss.phase === 1 && boss.hp <= boss.maxHp / 2 && boss.hp > 0) {
          boss.phase = 2;
          F.banner = { text: '¡SE ENFURECIERON!', t: 1.8, color: '#ff5a6e' };
          F.shake = 12; Z.audio.fire();
          startCount();
        }
      };
      boss.onDefeat = () => {
        // la gran explosión final: confeti y huesitos de cereza
        boss.acts = []; boss.mode = 'done';
        [...boss.bombs, ...boss.rollers].forEach(b => F.burst(b.x, b.y || GROUND - 18, '#ffd54f', 6, 160));
        boss.bombs = []; boss.rollers = []; boss.pits = []; boss.waves = [];
        boss.white = 0.35; F.shake = 26;
        Z.audio.noise(0.8, 0.14); Z.audio.tone(140, 30, 0.8, 'sawtooth', 0.09);
        [C1, C2].forEach((x, i) => {
          F.burst(x, GROUND - 70, '#d8283a', 30, 480); F.burst(x, GROUND - 70, '#ffd54f', 20, 380);
          boss.seeds.push({ x, y: GROUND - 70, vx: i ? -rand(20, 70) : -rand(100, 160), vy: -520, rot: 0, landed: false });
        });
      };

      boss.hitTest = (x, y, r) => {
        if (boss.mode === 'done') return false;
        const rr = rad() + r;
        return [C1, C2].some((cx, i) => (x - cx) ** 2 + (y - cy(i)) ** 2 < rr * rr);
      };

      // los cerebros revientan las bombas que ruedan y los huesitos
      boss.hitExtra = br => {
        for (const b of boss.rollers) if (!b.dead && Math.hypot(br.x - b.x, br.y - (GROUND - b.r)) < b.r + br.r) { b.dead = true; F.burst(b.x, GROUND - b.r, '#ffd54f', 10, 200); Z.audio.pop(); return true; }
        for (const q of boss.pits) if (!q.dead && Math.hypot(br.x - q.x, br.y - q.y) < q.r + br.r + 4) { q.dead = true; F.burst(q.x, q.y, '#e8d3a8', 8, 180); Z.audio.pop(); return true; }
        return false;
      };

      boss.update = dt => {
        const p = F.player;
        boss.flash = Math.max(0, boss.flash - dt);
        boss.laugh = Math.max(0, boss.laugh - dt);
        boss.white = Math.max(0, boss.white - dt);
        if (boss.hop > 0) { boss.hop += dt * 2.5; if (boss.hop >= 1) boss.hop = 0; }
        if (F.state === 'win') boss.dead += dt;

        if (F.state === 'play') {
          if (boss.mode === 'count') {
            boss.ct += dt;
            boss.swell = Math.min(0.3, boss.swell + dt * 0.12) + Math.sin(Z.time * 25) * 0.015;
            if (boss.ct >= 0.9) {
              boss.ct = 0; boss.count--;
              if (boss.count <= 0) kabum(); else beep();
            }
          } else if (boss.acts.length) {
            boss.at += dt;
            while (boss.acts.length && boss.acts[0][0] <= boss.at) {
              const a = boss.acts.shift();
              if (a[1]) a[1]();
            }
          } else {
            boss.next -= dt;
            if (boss.next <= 0) {
              if (boss.phase === 2 && boss.attacksLeft <= 0) startCount();
              else { startAttack(); boss.attacksLeft--; boss.next = boss.phase === 2 ? 1.0 : 1.3; }
            }
          }
        }

        const pb = F.playerBox();
        for (const b of boss.bombs) {
          b.rot += dt * 6;
          if (b.fuse < 0) {
            b.vy += 900 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
            if (b.y >= GROUND - b.r) { b.y = GROUND - b.r; b.fuse = 0.7; Z.audio.tone(200, 160, 0.1, 'triangle', 0.06); }
            else if (circleRect(b.x, b.y, b.r, ...pb)) { b.dead = true; explode(b.x, b.y); }
          } else {
            b.fuse -= dt;
            if (b.fuse <= 0) { b.dead = true; explode(b.x, GROUND - 30); }
          }
        }
        boss.bombs = boss.bombs.filter(b => !b.dead);
        for (const b of boss.rollers) {
          b.x += b.vx * dt; b.rot += b.vx * dt / b.r;
          if (circleRect(b.x, GROUND - b.r, b.r * 0.85, ...pb)) { b.dead = true; explode(b.x, GROUND - b.r, 40, false); F.hurtPlayer(); }
          if (b.x < 20) { b.dead = true; explode(b.x, GROUND - b.r, 40, false); }
        }
        boss.rollers = boss.rollers.filter(b => !b.dead);
        for (const q of boss.pits) {
          q.vy += 900 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.rot += dt * 10;
          if (q.y + q.r >= GROUND) { q.y = GROUND - q.r; q.vy = -380; }
          if (circleRect(q.x, q.y, q.r, ...pb)) { q.dead = true; F.hurtPlayer(); F.burst(q.x, q.y, '#e8d3a8', 6); }
          if (q.x < -20) q.dead = true;
        }
        boss.pits = boss.pits.filter(q => !q.dead);
        for (const w of boss.waves) {
          w.age += dt; w.x -= Math.min(420, 140 + 700 * w.age) * dt;
          if (Math.abs(p.x - w.x) < 26 && p.y > GROUND - 46) F.hurtPlayer();
          if (Math.random() < 0.8) F.particles.push({ x: w.x + rand(-15, 15), y: GROUND - rand(10, 40), vx: rand(-30, 30), vy: rand(-90, -40), life: 0.35, max: 0.35, color: pick(['#ff9a3c', '#ffd54f']), r: rand(3, 6), grav: -80 });
          if (w.x < -40) w.dead = true;
        }
        boss.waves = boss.waves.filter(w => !w.dead);
        for (const e of boss.booms) e.t -= dt;
        boss.booms = boss.booms.filter(e => e.t > 0);
        for (const s of boss.seeds) {
          if (s.landed) continue;
          s.vy += 1200 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.rot += dt * 9;
          if (s.y >= GROUND - 14) { s.y = GROUND - 14; s.landed = true; s.rot = 0; F.burst(s.x, GROUND, '#8d6e4a', 6, 120); }
        }
      };

      boss.drawBack = () => {
        // círculos rojos donde van a caer las bombas
        for (const b of boss.bombs) {
          const blink = b.fuse >= 0 ? Math.floor(b.fuse * 14) % 2 : Math.floor(Z.time * 6) % 2;
          ctx.save();
          ctx.fillStyle = `rgba(226,40,58,${blink ? 0.32 : 0.18})`;
          ctx.beginPath(); ctx.ellipse(b.tx, GROUND + 4, BLAST, 14, 0, 0, Math.PI * 2); ctx.fill();
          ctx.setLineDash([10, 8]); ctx.lineWidth = 3; ctx.strokeStyle = '#e2283a'; ctx.stroke();
          ctx.restore();
        }
      };

      boss.draw = () => {
        const p2 = boss.phase === 2;
        const dead = F.state === 'win' ? boss.dead : 0;
        if (boss.mode === 'done' || dead > 0) {
          // solo quedan los huesitos mareados
          for (const s of boss.seeds) {
            ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.rot);
            Z.ink(3); Z.ellipse(0, 0, 12, 15, '#e8d3a8');
            ctx.lineWidth = 2; [-4, 4].forEach(e => { ctx.beginPath(); ctx.moveTo(e - 3, -6); ctx.lineTo(e + 3, 0); ctx.moveTo(e + 3, -6); ctx.lineTo(e - 3, 0); ctx.stroke(); });
            ctx.restore();
            if (s.landed) for (let i = 0; i < 3; i++) { const a = Z.time * 4 + i * 2.1; drawSpark(s.x + Math.cos(a) * 18, s.y - 22 + Math.sin(a) * 5, 4); }
          }
          return;
        }
        const r = rad(), look = clamp((F.player.x - C1) / 500, -1, 0) * 5;
        const y1 = cy(0), y2 = cy(1);
        ctx.save();
        if (boss.mode === 'count') ctx.translate(Math.sin(Z.time * 50) * 3, 0);
        drawStems(C1, C2, y1, y2, r / R, boss.mode === 'count' ? 1 : p2 ? 0.6 : 0.3);
        drawCherry(C2, y2, r, { grumpy: true, angry: p2, flash: boss.flash > 0, look });
        drawCherry(C1, y1, r, { angry: p2, flash: boss.flash > 0, look, laugh: boss.laugh });
        ctx.restore();
      };

      boss.drawFront = () => {
        for (const b of boss.bombs) drawBomb(b.x, b.y, b.r, true, b.fuse >= 0 ? Math.sin(Z.time * 40) * 0.15 : b.rot * 0.2);
        for (const b of boss.rollers) drawBomb(b.x, GROUND - b.r, b.r, true, b.rot);
        for (const q of boss.pits) { ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.rot); Z.ink(3); Z.ellipse(0, 0, q.r, q.r * 1.25, '#e8d3a8'); ctx.restore(); }
        for (const w of boss.waves) {
          Z.ink(3);
          for (let i = 0; i < 4; i++) {
            const x = w.x - 24 + i * 16, h = 38 + Math.sin(Z.time * 20 + i * 2) * 8;
            ctx.fillStyle = i % 2 ? '#ffd54f' : '#ff7a2f';
            ctx.beginPath(); ctx.moveTo(x - 11, GROUND); ctx.quadraticCurveTo(x - 4, GROUND - h * 0.6, x, GROUND - h); ctx.quadraticCurveTo(x + 6, GROUND - h * 0.5, x + 11, GROUND); ctx.closePath(); ctx.fill(); ctx.stroke();
          }
        }
        for (const e of boss.booms) {
          const k = 1 - e.t / 0.4;
          ctx.globalAlpha = 1 - k * 0.8;
          Z.ink(4); Z.circle(e.x, e.y, e.r * (0.4 + k * 0.7), '#ffd54f');
          ctx.fillStyle = '#ff7a2f'; ctx.beginPath(); ctx.arc(e.x, e.y, e.r * (0.25 + k * 0.4), 0, 7); ctx.fill();
          ctx.globalAlpha = 1;
        }
        if (boss.mode === 'count' && F.state === 'play') {
          const k = boss.ct / 0.9, s = 1.6 - Math.min(1, k * 3) * 0.6;
          ctx.save(); ctx.translate(JX - 10, 88); ctx.scale(s, s);
          Z.text(String(boss.count), 0, 0, 80, boss.count === 1 ? '#ff5a6e' : '#ffd54f');
          ctx.restore();
        }
        if (boss.white > 0) { ctx.fillStyle = `rgba(255,250,230,${boss.white * 2.4})`; ctx.fillRect(-30, -30, W + 60, H + 60); }
      };

      return boss;
    },
  };

  // Tallos que se juntan arriba; la unión es una mecha encendida
  function drawStems(x1, x2, y1, y2, s, fire) {
    const r = R * s, jy = Math.min(y1, y2) - r - 80 * s;
    const stem = (x, y) => { ctx.beginPath(); ctx.moveTo(x, y - r * 0.9); ctx.quadraticCurveTo(x + (JX - x) * 0.2, jy + 30, JX, jy); };
    [[x1, y1], [x2, y2]].forEach(([x, y]) => {
      ctx.lineWidth = 12; ctx.strokeStyle = INK; stem(x, y); ctx.stroke();
      ctx.lineWidth = 6; ctx.strokeStyle = '#5fae4e'; stem(x, y); ctx.stroke();
    });
    Z.ink(4); ctx.fillStyle = '#5fae4e';
    ctx.beginPath(); ctx.moveTo(JX, jy); ctx.quadraticCurveTo(JX + 30, jy - 30, JX + 60, jy - 14); ctx.quadraticCurveTo(JX + 30, jy + 4, JX, jy); ctx.fill(); ctx.stroke();
    // mecha
    ctx.lineWidth = 5; ctx.strokeStyle = '#8a5a3c';
    ctx.beginPath(); ctx.moveTo(JX, jy); ctx.quadraticCurveTo(JX - 14, jy - 18, JX - 6, jy - 34); ctx.stroke();
    drawSpark(JX - 6, jy - 36, 9 + fire * 10);
    if (fire > 0.5 && Math.random() < 0.5) {
      ctx.fillStyle = '#ffd54f'; ctx.beginPath(); ctx.arc(JX - 6 + rand(-20, 20), jy - 36 + rand(-20, 10), 2.5, 0, 7); ctx.fill();
    }
  }
})();
