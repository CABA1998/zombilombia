// Jefe 3 del Mundo 1: La Cebolla Llorona (idea de Andrés Felipe).
// Fase 1: llora gotas de ácido por los ojos (en chorro y apuntadas al zombi).
// Fase 2 (se enoja): sale de la tierra y salta encima del zombi. Con cada golpe se le caen
// capas, se hace más chiquita y más rápida, hasta que se queda sin capas.
'use strict';
(() => {
  const { W, GROUND, INK, ctx } = Z;
  const { rand, pick, clamp, circleRect } = Z;
  const BW = 120, BH = 290;                 // tamaño de la cebolla completa
  const LAYERS = 4;
  const COLORS = ['#f3e3ee', '#e6bcd8', '#d48fc0', '#bd63a5', '#a3428b']; // de adentro hacia afuera

  function bulb(w, h) {
    ctx.beginPath();
    ctx.moveTo(0, -h);
    ctx.bezierCurveTo(w * 0.25, -h * 0.8, w, -h * 0.62, w, -h * 0.32);
    ctx.bezierCurveTo(w, -h * 0.05, w * 0.55, 0, 0, 0);
    ctx.bezierCurveTo(-w * 0.55, 0, -w, -h * 0.05, -w, -h * 0.32);
    ctx.bezierCurveTo(-w, -h * 0.62, -w * 0.25, -h * 0.8, 0, -h);
    ctx.closePath();
  }

  // Dibuja la cebolla con la base en (x, y)
  function drawOnion(x, y, s, o = {}) {
    const { layer = LAYERS, angry = false, flash = false, dead = false, legs = false, step = 0, cry = 1, squash = 1, look = 0 } = o;
    ctx.save(); ctx.translate(x, y); ctx.scale(s / squash, s * squash);
    Z.ink(4);
    if (legs) {
      ctx.lineWidth = 9; ctx.strokeStyle = INK;
      [-40, 40].forEach((lx, i) => { const k = Math.sin(step + i * Math.PI) * 8; ctx.beginPath(); ctx.moveTo(lx, -20); ctx.quadraticCurveTo(lx + k, 0, lx * 1.2 + k, 14); ctx.stroke(); });
      ctx.lineWidth = 4; ctx.strokeStyle = '#e8d8a8';
      [-40, 40].forEach((lx, i) => { const k = Math.sin(step + i * Math.PI) * 8; ctx.beginPath(); ctx.moveTo(lx, -20); ctx.quadraticCurveTo(lx + k, 0, lx * 1.2 + k, 14); ctx.stroke(); });
      Z.ink(4);
    }
    // hojitas de arriba
    ctx.fillStyle = '#5fae4e';
    [-0.35, 0, 0.35].forEach(a => { ctx.save(); ctx.translate(0, -BH + 6); ctx.rotate(a + Math.sin(Z.time * 3 + a) * 0.08); ctx.beginPath(); ctx.ellipse(0, -30, 9, 32, 0, 0, 7); ctx.fill(); ctx.stroke(); ctx.restore(); });
    // cuerpo
    bulb(BW, BH); ctx.fillStyle = COLORS[clamp(flash ? layer - 1 : layer, 0, LAYERS)]; ctx.fill(); ctx.stroke();
    ctx.save(); bulb(BW, BH); ctx.clip();
    ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(60,10,50,0.35)';
    [0.45, 0.75].forEach(k => { ctx.save(); ctx.scale(k, 1); bulb(BW, BH); ctx.stroke(); ctx.restore(); });
    ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.beginPath(); ctx.ellipse(-50, -170, 14, 40, 0.3, 0, 7); ctx.fill();
    ctx.restore();
    Z.ink(4);
    // cara
    const ey = -150;
    Z.ellipse(-36, ey, 20, 24, '#fff'); Z.ellipse(36, ey, 20, 24, '#fff');
    ctx.fillStyle = INK;
    if (dead) {
      ctx.lineWidth = 4;
      [-36, 36].forEach(ex => { ctx.beginPath(); ctx.moveTo(ex - 9, ey - 9); ctx.lineTo(ex + 9, ey + 9); ctx.moveTo(ex + 9, ey - 9); ctx.lineTo(ex - 9, ey + 9); ctx.stroke(); });
    } else { ctx.beginPath(); ctx.arc(-36 + look, ey + 6, 8, 0, 7); ctx.arc(36 + look, ey + 6, 8, 0, 7); ctx.fill(); }
    Z.ink(5);
    ctx.beginPath();
    if (angry) { ctx.moveTo(-60, ey - 40); ctx.lineTo(-18, ey - 26); ctx.moveTo(18, ey - 26); ctx.lineTo(60, ey - 40); }
    else { ctx.moveTo(-58, ey - 26); ctx.lineTo(-18, ey - 40); ctx.moveTo(18, ey - 40); ctx.lineTo(58, ey - 26); }
    ctx.stroke();
    Z.ink(4);
    // boca llorando
    Z.ellipse(0, -82, 26, 14 + Math.sin(Z.time * 9) * 4, '#4a1030');
    ctx.fillStyle = '#ff8fb1'; ctx.beginPath(); ctx.ellipse(0, -74, 13, 5, 0, 0, 7); ctx.fill();
    // ríos de lágrimas
    if (cry > 0 && !dead) {
      ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(140,230,60,0.85)';
      [-36, 36].forEach(ex => { ctx.beginPath(); ctx.moveTo(ex, ey + 22); ctx.quadraticCurveTo(ex * 1.3, ey + 60, ex * 1.5, ey + 90 + Math.sin(Z.time * 10 + ex) * 6); ctx.stroke(); });
    }
    ctx.restore();
  }

  Z.bosses.cebolla = {
    name: 'La Cebolla Llorona',

    icon(x, y, s) { drawOnion(x, y + 90 * s * 1.1, s * 0.62, { cry: 1 }); },

    create(F) {
      const boss = {
        hp: 160, maxHp: 160, phase: 1, flash: 0,
        x: 790, base: GROUND + 34, lift: 0, layer: LAYERS, size: 1, squash: 1, step: 0,
        next: 2, acts: [], at: 0, lastType: '', dead: 0,
        mode: 'planted', t: 0, jx0: 0, jx1: 0, rise: 0,
        drops: [], puddles: [], waves: [], shells: [],
        title() { return this.phase === 2 ? 'CEBOLLA SALTARINA' : 'LA CEBOLLA LLORONA'; },
        barColor() { return this.phase === 2 ? '#bd63a5' : '#d48fc0'; },
        playerMaxX: 690,
      };
      const scale = () => boss.size * (boss.phase === 2 ? 0.55 + boss.layer * 0.11 : 1);
      const eyes = () => { const s = scale(), y = boss.base - boss.lift - 150 * s; return [[boss.x - 36 * s, y], [boss.x + 36 * s, y]]; };

      function drop(x, y, vx, vy, big = false) {
        boss.drops.push({ x, y, vx, vy, r: big ? 13 : 9, big });
      }
      function cry() {
        const e = eyes()[Math.random() < 0.5 ? 0 : 1];
        drop(e[0], e[1], rand(-470, -120), rand(-430, -260));
        Z.audio.tone(700, 300, 0.1, 'sine', 0.05);
      }
      function aimed(dx) {
        const [ex, ey] = eyes()[0], T = 1.1, tx = clamp(F.player.x + dx, 40, 680);
        drop(ex, ey, (tx - ex) / T, (GROUND - 13 - ey - 0.5 * 900 * T * T) / T, true);
        Z.audio.tone(500, 200, 0.15, 'sine', 0.06);
      }

      function jet() {
        // chorro de lágrimas derecho a la altura de la cabeza: ¡agáchate!
        boss.drops.push({ x: boss.x - 105, y: GROUND - 82, vx: -340, vy: 0, r: 11, flat: true });
        Z.audio.tone(600, 250, 0.12, "sine", 0.06);
      }

      function startAttack() {
        let type = pick(["cry", "aim", "jet", "cry", "sprout", "jet"]);
        if (type === boss.lastType) type = pick(["cry", "aim", "jet"]);
        if (type === 'sprout' && F.monsters.length >= 1) type = 'aim';
        boss.lastType = type;
        const acts = [];
        if (type === 'cry') { for (let i = 0; i < 7; i++) acts.push([0.3 + i * 0.24, cry]); acts.push([2.4, null]); }
        else if (type === "jet") { for (let i = 0; i < 4; i++) acts.push([0.6 + i * 0.85, jet]); acts.push([4.2, null]); }
        else if (type === 'aim') { [-70, 0, 70].sort(() => Math.random() - 0.5).forEach((d, i) => acts.push([0.4 + i * 0.5, () => aimed(d)])); acts.push([2.6, null]); }
        else { acts.push([0.5, () => F.spawnMonster({ speed: 60 })]); acts.push([1.3, null]); }
        boss.acts = acts; boss.at = 0;
      }

      boss.onDamage = () => {
        if (boss.phase === 1 && boss.hp <= boss.maxHp / 2 && boss.hp > 0) {
          boss.phase = 2; boss.acts = [];
          boss.mode = 'popout'; boss.t = 0;
          F.banner = { text: '¡LA CEBOLLA SALTA!', t: 2, color: '#d48fc0' };
          F.shake = 14;
          Z.audio.fire();
          F.burst(boss.x, GROUND, '#7a5434', 30, 400);
        }
        if (boss.phase === 2 && boss.hp > 0) {
          const per = boss.maxHp / 2 / LAYERS;
          const want = Math.ceil(boss.hp / per);
          while (boss.layer > want) peel();
        }
      };
      function peel() {
        boss.layer--;
        const s = scale(), y = boss.base - boss.lift - 140 * s;
        boss.shells.push({ x: boss.x, y, vx: rand(-260, 260), vy: -420, rot: 0, vr: rand(-6, 6), t: 1.4, col: COLORS[boss.layer + 1], s });
        Z.audio.tone(400, 150, 0.25, 'square', 0.07);
        F.burst(boss.x, y, COLORS[boss.layer + 1], 14, 280);
        if (boss.layer > 0) F.banner = { text: boss.layer === 1 ? '¡ÚLTIMA CAPA!' : '¡SE LE CAYÓ UNA CAPA!', t: 1.2, color: '#ffd54f' };
      }
      boss.onDefeat = () => { boss.drops = []; boss.acts = []; boss.waves = []; peel(); boss.layer = 0; };

      boss.hitTest = (x, y, r) => {
        const s = scale(), cy = boss.base - boss.lift - BH * s * 0.4;
        const nx = (x - boss.x) / (BW * s + r), ny = (y - cy) / (BH * s * 0.45 + r);
        return nx * nx + ny * ny < 1;
      };

      function updateJumps(dt) {
        const p = F.player, spd = 1 + (LAYERS - boss.layer) * 0.18;
        boss.t += dt * (boss.mode === 'air' ? 1 : spd);
        boss.step += dt * 10;
        if (boss.mode === 'popout') {
          boss.base = GROUND + 34 - Math.min(1, boss.t / 0.8) * 34;
          if (boss.t > 1.2) { boss.mode = 'wait'; boss.t = 0; boss.playerMaxX = 930; }
        } else if (boss.mode === 'wait') {
          boss.squash = 1 + Math.sin(Z.time * 8) * 0.03;
          if (boss.t > 0.25 && boss.t - dt * spd <= 0.25) { cry(); cry(); }
          if (boss.t > 1.1) { boss.mode = 'squat'; boss.t = 0; }
        } else if (boss.mode === 'squat') {
          boss.squash = 1 - Math.min(1, boss.t / 0.3) * 0.18;
          if (boss.t > 0.35) {
            boss.mode = 'air'; boss.t = 0; boss.squash = 1.1;
            boss.jx0 = boss.x; boss.jx1 = clamp(p.x, 90, 870);
            Z.audio.jump();
          }
        } else if (boss.mode === 'air') {
          const T = 1.05, u = Math.min(1, boss.t / T);
          boss.x = boss.jx0 + (boss.jx1 - boss.jx0) * u;
          boss.lift = 4 * 330 * u * (1 - u);
          if (u >= 1) {
            boss.lift = 0; boss.mode = 'land'; boss.t = 0; boss.squash = 0.8;
            F.shake = 12; Z.audio.tone(120, 60, 0.3, 'square', 0.1);
            F.burst(boss.x, GROUND, '#8d6e4a', 16, 300);
            const off = BW * scale();
            boss.waves.push({ x: boss.x - off, dir: -1 }, { x: boss.x + off, dir: 1 });
          }
        } else if (boss.mode === 'land') {
          boss.squash += (1 - boss.squash) * Math.min(1, dt * 10);
          if (boss.t > 0.4) { boss.mode = 'wait'; boss.t = 0; }
        }
      }

      boss.update = dt => {
        const p = F.player;
        boss.flash = Math.max(0, boss.flash - dt);
        if (F.state === 'win') { boss.dead += dt; boss.lift = Math.max(0, boss.lift - dt * 600); }

        if (F.state === 'play') {
          if (boss.phase === 1) {
            if (boss.acts.length) {
              boss.at += dt;
              while (boss.acts.length && boss.acts[0][0] <= boss.at) {
                const a = boss.acts.shift();
                if (a[1]) a[1]();
                if (!boss.acts.length) boss.next = 1.2;
              }
            } else { boss.next -= dt; if (boss.next <= 0) startAttack(); }
          } else updateJumps(dt);

          // tocar a la cebolla duele (cuando está cerca del piso)
          if (boss.phase === 2 && boss.mode !== 'popout' && boss.lift < 80) {
            const s = scale();
            if (Math.abs(p.x - boss.x) < BW * s * 0.85 && p.y > boss.base - boss.lift - BH * s * 0.8) F.hurtPlayer();
          }
        }

        const pb = F.playerBox();
        for (const d of boss.drops) {
          if (!d.flat) d.vy += 900 * dt;
          d.x += d.vx * dt; d.y += d.vy * dt;
          if (d.y + d.r >= GROUND) {
            d.dead = true;
            boss.puddles.push({ x: d.x, t: d.big ? 1.3 : 1.0, w: d.big ? 60 : 44 });
            F.burst(d.x, GROUND - 4, '#9be22b', 6, 150);
          }
          if (circleRect(d.x, d.y, d.r, ...pb)) { F.hurtPlayer(); d.dead = true; }
          if (d.x < -20 || d.x > W + 20) d.dead = true;
        }
        boss.drops = boss.drops.filter(d => !d.dead);
        for (const u of boss.puddles) {
          u.t -= dt;
          if (u.t > 0.15 && Math.abs(p.x - u.x) < u.w / 2 && p.y > GROUND - 12) F.hurtPlayer();
        }
        boss.puddles = boss.puddles.filter(u => u.t > 0);
        for (const w of boss.waves) {
          w.x += w.dir * 330 * dt;
          if (Math.abs(p.x - w.x) < 20 && p.y > GROUND - 30) F.hurtPlayer();
          if (w.x < -40 || w.x > W + 40) w.dead = true;
        }
        boss.waves = boss.waves.filter(w => !w.dead);
        for (const sh of boss.shells) { sh.vy += 1100 * dt; sh.x += sh.vx * dt; sh.y += sh.vy * dt; sh.rot += sh.vr * dt; sh.t -= dt; }
        boss.shells = boss.shells.filter(sh => sh.t > 0);
      };

      boss.drawBack = () => {
        for (const u of boss.puddles) {
          ctx.globalAlpha = clamp(u.t / 0.3, 0, 1);
          Z.ink(3); Z.ellipse(u.x, GROUND - 2, u.w / 2, 7, '#9be22b');
          ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.beginPath(); ctx.arc(u.x - u.w / 6, GROUND - 4, 3 + Math.sin(Z.time * 10 + u.x) * 1.5, 0, 7); ctx.fill();
          ctx.globalAlpha = 1;
        }
        for (const d of boss.drops) {
          if (!d.big) continue;
          const k = clamp(1 - (GROUND - d.y) / 300, 0.2, 1);
          ctx.fillStyle = `rgba(80,140,0,${0.15 + k * 0.35})`; ctx.beginPath(); ctx.ellipse(d.x + d.vx * 0.05, GROUND + 2, 10 + k * 18, 4 + k * 4, 0, 0, 7); ctx.fill();
        }
        if (boss.phase === 2 && boss.lift > 0) {
          const k = clamp(1 - boss.lift / 330, 0.3, 1), s = scale();
          ctx.fillStyle = `rgba(0,0,0,${0.15 + k * 0.25})`; ctx.beginPath(); ctx.ellipse(boss.x, GROUND + 2, BW * s * k, 9 * k + 3, 0, 0, 7); ctx.fill();
        }
      };

      boss.draw = () => {
        const dead = F.state === 'win' ? Math.min(1, boss.dead / 1.2) : 0;
        const s = scale() * (1 - dead * 0.5);
        const y = boss.base - boss.lift;
        ctx.save();
        if (dead > 0) ctx.globalAlpha = 1 - dead * 0.6;
        drawOnion(boss.x, y, s, {
          layer: boss.layer, angry: boss.phase === 2, flash: boss.flash > 0, dead: dead > 0,
          legs: boss.phase === 2 && boss.mode !== 'popout', step: boss.step, squash: boss.squash,
          look: clamp((F.player.x - boss.x) / 400, -1, 1) * 8,
        });
        ctx.restore();
        if (boss.phase === 1 || boss.mode === 'popout') {
          Z.ink(4); ctx.fillStyle = '#7a5434';
          ctx.beginPath(); ctx.ellipse(boss.x, GROUND + 4, 150, 26, 0, Math.PI, 0); ctx.fill(); ctx.stroke();
        }
      };

      boss.drawFront = () => {
        for (const d of boss.drops) {
          Z.ink(3); ctx.fillStyle = '#9be22b';
          ctx.beginPath(); ctx.moveTo(d.x, d.y - d.r * 1.8); ctx.quadraticCurveTo(d.x + d.r, d.y - d.r * 0.3, d.x + d.r, d.y); ctx.arc(d.x, d.y, d.r, 0, Math.PI); ctx.quadraticCurveTo(d.x - d.r, d.y - d.r * 0.3, d.x, d.y - d.r * 1.8); ctx.fill(); ctx.stroke();
        }
        for (const w of boss.waves) {
          Z.ink(3); ctx.fillStyle = '#8d6e4a';
          ctx.beginPath(); ctx.moveTo(w.x - 22, GROUND); ctx.quadraticCurveTo(w.x - 6, GROUND - 34, w.x, GROUND - 30); ctx.quadraticCurveTo(w.x + 8, GROUND - 32, w.x + 22, GROUND); ctx.closePath(); ctx.fill(); ctx.stroke();
        }
        for (const sh of boss.shells) {
          ctx.save(); ctx.translate(sh.x, sh.y); ctx.rotate(sh.rot); ctx.scale(sh.s, sh.s);
          Z.ink(4); ctx.fillStyle = sh.col;
          ctx.globalAlpha = clamp(sh.t / 0.4, 0, 1);
          ctx.beginPath(); ctx.moveTo(0, -70); ctx.quadraticCurveTo(46, -10, 0, 70); ctx.quadraticCurveTo(18, -10, 0, -70); ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(4, -40); ctx.quadraticCurveTo(22, 0, 4, 40); ctx.stroke();
          ctx.globalAlpha = 1;
          ctx.restore();
        }
      };

      return boss;
    },
  };
})();
