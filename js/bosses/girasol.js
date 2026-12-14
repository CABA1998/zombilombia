// Jefe 2 del Mundo 1: El Girasol (idea de Andrés Felipe).
// Fase 1: rayos de luz solar como láseres amarillos (apuntados, por el piso) y rayitos de sol.
// Fase 2 (se enoja): manda un girasol gigante que rebota y hace daño hasta que se encoge del todo.
'use strict';
(() => {
  const { W, GROUND, INK, ctx } = Z;
  const { rand, pick, clamp, circleRect } = Z;
  const CX = 800;

  // Dibujo de la flor (también se usa para el girasol gigante que rebota y para el mapa)
  function drawFlower(x, y, s, o = {}) {
    const { angry = false, look = 0, mouth = 0, spin = 0, flash = false, dead = false } = o;
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    Z.ink(4);
    const n = 14;
    for (let i = 0; i < n; i++) {
      ctx.save(); ctx.rotate(i / n * Math.PI * 2 + spin);
      ctx.fillStyle = flash ? '#fff4b0' : angry ? (i % 2 ? '#ff7a2f' : '#ff9a3c') : (i % 2 ? '#ffd54f' : '#ffc23a');
      ctx.beginPath(); ctx.ellipse(0, -88, 18, 36, 0, 0, 7); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    Z.circle(0, 0, 64, angry ? '#7a3b1f' : '#8a5a2c');
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    for (let i = 0; i < 18; i++) { const a = i * 2.4, r = 14 + (i * 7) % 44; ctx.beginPath(); ctx.arc(Math.cos(a) * r, Math.sin(a) * r * 0.9 + 14, 3, 0, 7); ctx.fill(); }
    // ojos
    Z.ellipse(-22, -14, 13, 16, '#fff'); Z.ellipse(22, -14, 13, 16, '#fff');
    ctx.fillStyle = INK;
    if (dead) {
      ctx.lineWidth = 3;
      [-22, 22].forEach(ex => { ctx.beginPath(); ctx.moveTo(ex - 6, -20); ctx.lineTo(ex + 6, -8); ctx.moveTo(ex + 6, -20); ctx.lineTo(ex - 6, -8); ctx.stroke(); });
    } else { ctx.beginPath(); ctx.arc(-22 + look, -12, 5.5, 0, 7); ctx.arc(22 + look, -12, 5.5, 0, 7); ctx.fill(); }
    Z.ink(5);
    if (angry) { ctx.beginPath(); ctx.moveTo(-38, -38); ctx.lineTo(-10, -28); ctx.moveTo(10, -28); ctx.lineTo(38, -38); ctx.stroke(); }
    Z.ink(4);
    // boca
    if (mouth > 0) Z.ellipse(0, 28, 15, 6 + mouth * 12, '#3a1a0a');
    else { ctx.beginPath(); if (angry) ctx.arc(0, 40, 16, Math.PI * 1.15, Math.PI * 1.85); else ctx.arc(0, 18, 18, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke(); }
    ctx.fillStyle = 'rgba(255,120,140,0.5)'; ctx.beginPath(); ctx.arc(-40, 14, 8, 0, 7); ctx.arc(40, 14, 8, 0, 7); ctx.fill();
    ctx.restore();
  }

  // distancia de un punto a un rayo que sale de (x0,y0) con ángulo a
  function distToRay(px, py, x0, y0, a) {
    const dx = Math.cos(a), dy = Math.sin(a);
    const t = Math.max(0, (px - x0) * dx + (py - y0) * dy);
    return Math.hypot(px - (x0 + dx * t), py - (y0 + dy * t));
  }

  Z.bosses.girasol = {
    name: 'El Girasol',

    icon(x, y, s) { drawFlower(x, y, s * 0.62, { spin: Z.time * 0.3 }); },

    create(F) {
      const boss = {
        hp: 140, maxHp: 140, phase: 1, flash: 0,
        faceY: 225, next: 2, acts: [], at: 0, mouth: 0, glow: 0, dead: 0, lastType: '',
        beams: [], bolts: [], ball: null, ballWait: 0,
        title() { return this.phase === 2 ? 'EL GIRASOL FURIOSO' : 'EL GIRASOL'; },
        barColor() { return this.phase === 2 ? '#ff7a2f' : '#ffc23a'; },
      };
      const face = () => ({ x: CX, y: boss.faceY + Math.sin(Z.time * 2.5) * 6 });

      function aimBeam() {
        const f = face(), p = F.player;
        boss.beams.push({ x0: f.x - 30, y0: f.y + 20, a: Math.atan2(p.y - 50 - f.y - 20, p.x - f.x + 30), warn: 0.95, on: 0.5, w: 26 });
        boss.mouth = 1.4;
      }
      function lowBeam() {
        boss.beams.push({ x0: CX - 70, y0: GROUND - 18, a: Math.PI, warn: 1.1, on: 0.45, w: 20, tol: 6, leaf: true });
        boss.glow = 1.0;
      }
      function highBeam() {
        // rayo a la altura del pecho: ¡agáchate!
        boss.beams.push({ x0: CX - 60, y0: GROUND - 80, a: Math.PI, warn: 1.1, on: 0.45, w: 20, tol: 6, leaf: true });
        boss.glow = 1.0;
      }
      function rays() {
        const f = face(), p = F.player;
        const base = Math.atan2(p.y - 50 - f.y, p.x - f.x);
        [-0.32, -0.16, 0, 0.16, 0.32].forEach(d => boss.bolts.push({ x: f.x - 40, y: f.y, vx: Math.cos(base + d) * 300, vy: Math.sin(base + d) * 300, rot: 0 }));
        Z.audio.tone(900, 1400, 0.15, 'square', 0.04);
        boss.mouth = 0.6;
      }

      function startAttack() {
        const p2 = boss.phase === 2;
        let type = pick(p2 ? ["aim", "rays", "mix", "high", "low"] : ["aim", "low", "rays", "high", "aim", "sprout", "high"]);
        if (type === boss.lastType) type = pick(["aim", "low", "rays", "high"]);
        if (type === 'sprout' && F.monsters.length >= 1) type = 'rays';
        boss.lastType = type;
        const acts = [];
        if (type === 'aim') { const n = p2 ? 1 : 2; for (let i = 0; i < n; i++) acts.push([0.3 + i * 1.3, aimBeam]); acts.push([0.3 + n * 1.3 + 0.2, null]); }
        else if (type === 'low') { acts.push([0.3, lowBeam]); acts.push([1.9, lowBeam]); acts.push([3.4, null]); }
        else if (type === "high") { acts.push([0.3, highBeam]); acts.push([1.9, highBeam]); acts.push([3.4, null]); }
        else if (type === "mix") { acts.push([0.3, lowBeam]); acts.push([1.9, highBeam]); acts.push([3.5, lowBeam]); acts.push([5.0, null]); }
        else if (type === 'rays') { acts.push([0.4, rays]); if (!p2) acts.push([1.4, rays]); acts.push([p2 ? 1.6 : 2.4, null]); }
        else { acts.push([0.5, () => F.spawnMonster({ speed: 60 })]); acts.push([1.3, null]); }
        boss.acts = acts; boss.at = 0;
      }

      function spawnBall() {
        boss.ball = { x: CX - 170, y: 140, vx: -170, vy: 0, r: 74, spin: 0 };
        Z.audio.tone(200, 500, 0.4, 'triangle', 0.08);
      }

      boss.onDamage = () => {
        if (boss.phase === 1 && boss.hp <= boss.maxHp / 2 && boss.hp > 0) {
          boss.phase = 2;
          boss.acts = []; boss.beams = []; boss.next = 2.5;
          F.banner = { text: '¡EL GIRASOL SE ENOJÓ!', t: 2, color: '#ff9a3c' };
          F.shake = 14;
          Z.audio.fire();
          F.burst(CX, boss.faceY, '#ffd54f', 30, 400);
          boss.ballWait = 1.2;
        }
      };
      boss.onDefeat = () => { boss.beams = []; boss.bolts = []; boss.acts = []; if (boss.ball) F.burst(boss.ball.x, boss.ball.y, '#ffd54f', 20, 300); boss.ball = null; };

      boss.hitTest = (x, y, r) => {
        const f = face();
        return Math.hypot(x - f.x, y - f.y) < 105 + r || circleRect(x, y, r, CX - 20, f.y, CX + 45, GROUND); // cara o tallo
      };
      boss.hitExtra = br => {
        const b = boss.ball;
        if (!b || Math.hypot(br.x - b.x, br.y - b.y) > b.r + br.r) return false;
        b.r -= 2.5 * br.dmg;
        return true;
      };

      boss.update = dt => {
        const p = F.player;
        boss.flash = Math.max(0, boss.flash - dt);
        boss.mouth = Math.max(0, boss.mouth - dt * 2);
        boss.glow = Math.max(0, boss.glow - dt);
        if (F.state === 'win') boss.dead += dt;

        if (F.state === 'play') {
          if (boss.acts.length) {
            boss.at += dt;
            while (boss.acts.length && boss.acts[0][0] <= boss.at) {
              const a = boss.acts.shift();
              if (a[1]) a[1]();
              if (!boss.acts.length) boss.next = boss.phase === 2 ? 1.8 : 1.2;
            }
          } else {
            boss.next -= dt;
            if (boss.next <= 0) startAttack();
          }
          if (boss.phase === 2 && !boss.ball) { boss.ballWait -= dt; if (boss.ballWait <= 0) spawnBall(); }
        }

        const pb = F.playerBox(), top = pb[1], pts = [[p.x, p.y - 15], [p.x, (p.y + top) / 2], [p.x, top + 2]];
        for (const bm of boss.beams) {
          if (bm.warn > 0) { bm.warn -= dt; if (bm.warn <= 0) Z.audio.tone(1200, 600, 0.35, 'sawtooth', 0.05); continue; }
          bm.on -= dt;
          if (pts.some(([x, y]) => distToRay(x, y, bm.x0, bm.y0, bm.a) < bm.w / 2 + (bm.tol || 12))) F.hurtPlayer();
        }
        boss.beams = boss.beams.filter(bm => bm.warn > 0 || bm.on > 0);

        for (const b of boss.bolts) {
          b.x += b.vx * dt; b.y += b.vy * dt; b.rot += dt * 10;
          if (circleRect(b.x, b.y, 9, ...pb)) { F.hurtPlayer(); b.dead = true; }
          if (b.x < -20 || b.y > GROUND || b.y < -20) b.dead = true;
        }
        boss.bolts = boss.bolts.filter(b => !b.dead);

        const b = boss.ball;
        if (b) {
          b.vy += 900 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.spin += b.vx * dt * 0.01;
          if (b.y + b.r >= GROUND) {
            b.y = GROUND - b.r; b.vy = -Math.sqrt(2 * 900 * 300);
            b.r *= 0.86;
            F.shake = 5; Z.audio.tone(160, 90, 0.18, 'triangle', 0.1);
            F.burst(b.x, GROUND, '#ffd54f', 8, 200);
          }
          if (b.x - b.r < 0) { b.x = b.r; b.vx = Math.abs(b.vx); }
          if (b.x + b.r > 700) { b.x = 700 - b.r; b.vx = -Math.abs(b.vx); }
          if (circleRect(b.x, b.y, b.r * 0.8, ...pb)) F.hurtPlayer();
          if (b.r < 18) { F.burst(b.x, b.y, '#ffd54f', 16, 260); Z.audio.pop(); boss.ball = null; boss.ballWait = 2.2; }
        }
      };

      boss.drawBack = () => {
        for (const bm of boss.beams) {
          if (bm.warn <= 0) continue;
          ctx.save();
          ctx.globalAlpha = Math.floor(bm.warn * 12) % 2 ? 0.9 : 0.4;
          ctx.setLineDash([14, 10]); ctx.lineWidth = 4; ctx.strokeStyle = '#ffe14d';
          ctx.beginPath(); ctx.moveTo(bm.x0, bm.y0); ctx.lineTo(bm.x0 + Math.cos(bm.a) * 1400, bm.y0 + Math.sin(bm.a) * 1400); ctx.stroke();
          ctx.restore();
        }
      };

      boss.draw = () => {
        const p2 = boss.phase === 2;
        const dead = F.state === 'win' ? Math.min(1, boss.dead / 1.5) : 0;
        const f = face();
        const fy = f.y + dead * 140;
        ctx.save();
        if (dead > 0) ctx.translate(Math.sin(Z.time * 40) * 3 * (1 - dead), 0);
        // tallo y hojas
        const stalk = () => { ctx.beginPath(); ctx.moveTo(CX + 20, GROUND); ctx.bezierCurveTo(CX + 40, GROUND - 80, CX - 10, fy + 120, CX, fy + 60); };
        ctx.lineWidth = 30; ctx.strokeStyle = INK; stalk(); ctx.stroke();
        ctx.lineWidth = 22; ctx.strokeStyle = '#4f9a45'; stalk(); ctx.stroke();
        Z.ink(4);
        const leafCol = boss.glow > 0 && Math.floor(boss.glow * 14) % 2 ? '#ffe14d' : '#5fae4e';
        const leaf = (dir, y, len) => {
          ctx.fillStyle = leafCol;
          ctx.beginPath(); ctx.moveTo(CX + 25, y); ctx.quadraticCurveTo(CX + 25 + dir * len * 0.5, y - 50, CX + 25 + dir * len, y - 10); ctx.quadraticCurveTo(CX + 25 + dir * len * 0.5, y + 14, CX + 25, y); ctx.fill(); ctx.stroke();
        };
        leaf(-1, GROUND - 20, 95); leaf(1, GROUND - 30, 80);
        drawFlower(CX, fy, 1, { angry: p2, look: clamp((F.player.x - CX) / 600, -1, 0) * 5, mouth: boss.mouth > 0 ? Math.min(1, boss.mouth) : 0, spin: Z.time * (p2 ? 0.9 : 0.3), flash: boss.flash > 0, dead: dead > 0 });
        ctx.restore();
      };

      boss.drawFront = () => {
        for (const bm of boss.beams) {
          if (bm.warn > 0) continue;
          const x1 = bm.x0 + Math.cos(bm.a) * 1400, y1 = bm.y0 + Math.sin(bm.a) * 1400;
          const k = Math.min(1, bm.on * 6), w = bm.w * (0.8 + Math.sin(Z.time * 50) * 0.2) * k;
          ctx.lineCap = 'round';
          [[w + 8, INK], [w, '#ffd23f'], [w * 0.45, '#fffbe0']].forEach(([lw, col]) => { ctx.lineWidth = lw; ctx.strokeStyle = col; ctx.beginPath(); ctx.moveTo(bm.x0, bm.y0); ctx.lineTo(x1, y1); ctx.stroke(); });
          Z.ink(3); Z.circle(bm.x0, bm.y0, bm.w * 0.8 * k + 4, '#fffbe0');
        }
        for (const b of boss.bolts) {
          ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.rot);
          Z.ink(3); ctx.fillStyle = '#ffe14d';
          ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? 5 : 13; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.restore();
        }
        const b = boss.ball;
        if (b) {
          ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.beginPath(); ctx.ellipse(b.x, GROUND + 2, b.r * 0.8, 7, 0, 0, 7); ctx.fill();
          drawFlower(b.x, b.y, b.r / 124, { angry: true, spin: b.spin, mouth: 0.5 });
        }
      };

      return boss;
    },
  };
})();
