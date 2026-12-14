// Jefe 1 del Mundo 1: El Gran Lanzaguisantes (idea de Andrés Felipe).
// Fase 1: guisantes que ruedan (¡salta!) y guisantes que caen del cielo (¡muévete!).
// Fase 2 (mitad de vida): todo se vuelve de fuego y deja llamas en el piso.
'use strict';
(() => {
  const { GROUND, INK, ctx } = Z;
  const { rand, pick, clamp, circleRect } = Z;
  const HX = 800; // centro de la cabeza

  function drawHead(x, hy, body, dark, phase2, dead, lookX, puff) {
    // trompa
    Z.ink(4);
    Z.rrect(x - 118, hy - 24 * puff, 74, 48 * puff, 14, body);
    Z.ellipse(x - 120, hy, 15 * puff, 31 * puff, body);
    Z.ellipse(x - 120, hy, 8 * puff, 19 * puff, '#2a1a10', false);
    // cabeza
    Z.circle(x, hy, 72, body);
    ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.beginPath(); ctx.ellipse(x - 22, hy - 34, 20, 12, -0.5, 0, 7); ctx.fill();
    Z.ellipse(x - 18, hy - 22, 15, 19, '#fff'); Z.ellipse(x + 22, hy - 20, 13, 17, '#fff');
    ctx.fillStyle = INK;
    if (dead) {
      ctx.lineWidth = 3;
      [[x - 18, hy - 22], [x + 22, hy - 20]].forEach(([ex, ey]) => { ctx.beginPath(); ctx.moveTo(ex - 6, ey - 6); ctx.lineTo(ex + 6, ey + 6); ctx.moveTo(ex + 6, ey - 6); ctx.lineTo(ex - 6, ey + 6); ctx.stroke(); });
    } else {
      ctx.beginPath(); ctx.arc(x - 20 + lookX, hy - 19, 6, 0, 7); ctx.arc(x + 20 + lookX, hy - 17, 5.5, 0, 7); ctx.fill();
    }
    Z.ink(6);
    ctx.beginPath(); ctx.moveTo(x - 36, hy - 50); ctx.lineTo(x - 6, hy - 40); ctx.moveTo(x + 8, hy - 40); ctx.lineTo(x + 36, hy - 48); ctx.stroke();
    Z.ink(4);
    if (phase2 && !dead) {
      for (let i = 0; i < 5; i++) {
        const fx = x - 40 + i * 20, h = 34 + Math.sin(Z.time * 14 + i * 1.7) * 9;
        ctx.fillStyle = i % 2 ? '#ffd54f' : '#ff9a3c';
        ctx.beginPath(); ctx.moveTo(fx - 12, hy - 62); ctx.quadraticCurveTo(fx - 6, hy - 62 - h * 0.6, fx, hy - 62 - h); ctx.quadraticCurveTo(fx + 8, hy - 62 - h * 0.5, fx + 12, hy - 62); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    } else {
      ctx.fillStyle = dark;
      ctx.beginPath(); ctx.moveTo(x + 4, hy - 70); ctx.quadraticCurveTo(x + 40, hy - 110, x + 60, hy - 86); ctx.quadraticCurveTo(x + 30, hy - 70, x + 4, hy - 70); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x, hy - 70); ctx.quadraticCurveTo(x - 20, hy - 112, x - 46, hy - 96); ctx.quadraticCurveTo(x - 20, hy - 76, x, hy - 70); ctx.fill(); ctx.stroke();
    }
  }

  Z.bosses.lanzaguisantes = {
    name: 'El Gran Lanzaguisantes',

    // dibujito para el mapa
    icon(x, y, s) {
      ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.translate(-HX + 25, 0);
      drawHead(HX, 0, '#5fae4e', '#3f8a35', false, false, -4, 1);
      ctx.restore();
    },

    create(F) {
      const boss = {
        hp: 120, maxHp: 120, phase: 1, flash: 0,
        headY: 260, targetY: 260, next: 2.2, acts: [], at: 0, mouth: 0, shakeT: 0, lastType: '', dead: 0,
        peas: [], flames: [],
        title() { return this.phase === 2 ? 'LANZAGUISANTES DE FUEGO' : 'EL GRAN LANZAGUISANTES'; },
        barColor() { return this.phase === 2 ? '#ff7a2f' : '#7cc35c'; },
      };

      function mouth() { return { x: HX - 122, y: boss.headY + 2 }; }

      function firePea(kind, targetX) {
        const fire = boss.phase === 2, m = mouth();
        boss.mouth = 0.18;
        if (kind === 'roll') {
          boss.peas.push({ kind, fire, x: m.x, y: m.y, vx: fire ? -400 : -330, vy: 0, r: fire ? 19 : 16, bounced: false, spin: 0 });
        } else if (kind === "straight") {
          // guisante directo a la altura de la cabeza: ¡agáchate!
          boss.peas.push({ kind, fire, x: m.x, y: GROUND - 82, vx: fire ? -420 : -360, vy: 0, r: fire ? 16 : 14, spin: 0 });
        } else {
          const T = fire ? 1.2 : 1.4, r = fire ? 18 : 15, tx = clamp(targetX, 40, 680);
          boss.peas.push({ kind, fire, x: m.x, y: m.y, vx: (tx - m.x) / T, vy: (GROUND - r - m.y - 0.5 * 1200 * T * T) / T, r, tx, spin: 0 });
        }
        fire ? Z.audio.fire() : Z.audio.pea();
        F.burst(m.x - 10, m.y, fire ? '#ff9a3c' : '#9be26b', 5, 150, 200);
      }

      function startAttack() {
        const p2 = boss.phase === 2;
        let type = pick(p2 ? ["roll", "lob", "straight", "lob", "sprout", "straight"] : ["roll", "lob", "straight", "roll", "sprout", "straight"]);
        if (type === boss.lastType) type = pick(["roll", "lob", "straight", "sprout"]);
        if (type === 'sprout' && F.monsters.length >= (p2 ? 2 : 1)) type = 'lob';
        boss.lastType = type;
        const acts = [];
        if (type === 'roll') {
          boss.targetY = 330;
          const n = p2 ? 4 : 3, gap = p2 ? 0.7 : 1.0;
          for (let i = 0; i < n; i++) acts.push([0.7 + i * gap, () => firePea('roll')]);
          acts.push([0.7 + n * gap, null]);
        } else if (type === "straight") {
          boss.targetY = GROUND - 84; // baja la cabeza hasta el piso
          const n = p2 ? 4 : 3, gap = p2 ? 0.75 : 1.0;
          for (let i = 0; i < n; i++) acts.push([0.9 + i * gap, () => firePea("straight")]);
          acts.push([0.9 + n * gap, null]);
        } else if (type === 'lob') {
          boss.targetY = 195;
          [-110, 0, 110].sort(() => Math.random() - 0.5)
            .forEach((o, i) => acts.push([0.8 + i * (p2 ? 0.35 : 0.5), () => firePea('lob', F.player.x + o)]));
          acts.push([2.6, null]);
        } else {
          boss.targetY = 260;
          boss.shakeT = 0.9;
          const speed = p2 ? 75 : 55;
          acts.push([0.6, () => { F.spawnMonster({ speed }); if (p2 && Math.random() < 0.5) F.spawnMonster({ speed }); }]);
          acts.push([1.4, null]);
        }
        boss.acts = acts; boss.at = 0;
      }

      boss.onDamage = () => {
        if (boss.phase === 1 && boss.hp <= boss.maxHp / 2 && boss.hp > 0) {
          boss.phase = 2;
          boss.acts = []; boss.next = 1.8; boss.targetY = 240;
          F.banner = { text: '¡GUISANTES DE FUEGO!', t: 2, color: '#ff9a3c' };
          F.shake = 14;
          Z.audio.fire();
          F.burst(HX, boss.headY, '#ff9a3c', 30, 400);
        }
      };
      boss.onDefeat = () => { boss.peas = []; boss.flames = []; boss.acts = []; };

      boss.hitTest = (x, y, r) => {
        const dx = x - HX, dy = y - boss.headY;
        if (dx * dx + dy * dy < (74 + r) ** 2) return true;
        if (circleRect(x, y, r, HX - 125, boss.headY - 28, HX, boss.headY + 28)) return true;
        return circleRect(x, y, r, 815, boss.headY, 885, GROUND);
      };

      boss.update = dt => {
        const p = F.player;
        boss.headY += (boss.targetY - boss.headY) * Math.min(1, dt * 5);
        boss.flash = Math.max(0, boss.flash - dt);
        boss.mouth = Math.max(0, boss.mouth - dt);
        boss.shakeT = Math.max(0, boss.shakeT - dt);
        if (F.state === 'win') boss.dead += dt;

        if (F.state === 'play') {
          if (boss.acts.length) {
            boss.at += dt;
            while (boss.acts.length && boss.acts[0][0] <= boss.at) {
              const a = boss.acts.shift();
              if (a[1]) a[1]();
              if (!boss.acts.length) { boss.targetY = 260; boss.next = boss.phase === 2 ? 0.9 : 1.4; }
            }
          } else {
            boss.next -= dt;
            if (boss.next <= 0) startAttack();
          }
        }

        const pb = F.playerBox();
        for (const q of boss.peas) {
          if (q.kind !== "straight") q.vy += 1200 * dt;
          q.x += q.vx * dt; q.y += q.vy * dt; q.spin += q.vx * dt * 0.05;
          if (q.y + q.r >= GROUND) {
            if (q.kind === 'roll') {
              q.y = GROUND - q.r;
              q.vy = q.bounced ? 0 : -q.vy * 0.35;
              if (!q.bounced) F.burst(q.x, GROUND, '#8d6e4a', 4, 100, 400);
              q.bounced = true;
            } else {
              q.dead = true;
              F.burst(q.x, GROUND - 8, q.fire ? '#ff9a3c' : '#9be26b', 12, 240);
              if (q.fire) { boss.flames.push({ x: q.x, t: 1.6 }); Z.audio.fire(); } else Z.audio.pea();
            }
          }
          if (q.fire && Math.random() < 0.6) F.particles.push({ x: q.x, y: q.y, vx: rand(-20, 20), vy: rand(-60, -20), life: 0.3, max: 0.3, color: pick(['#ff9a3c', '#ffd54f']), r: rand(3, 6), grav: -100 });
          if (circleRect(q.x, q.y, q.r * 0.85, ...pb)) { F.hurtPlayer(); q.dead = true; F.burst(q.x, q.y, q.fire ? '#ff9a3c' : '#9be26b', 10); }
          if (q.x < -40) q.dead = true;
        }
        boss.peas = boss.peas.filter(q => !q.dead);

        for (const f of boss.flames) {
          f.t -= dt;
          if (f.t > 0.2 && Math.abs(p.x - f.x) < 34 && p.y > GROUND - 30) F.hurtPlayer();
        }
        boss.flames = boss.flames.filter(f => f.t > 0);
      };

      boss.drawBack = () => {
        for (const f of boss.flames) {
          ctx.globalAlpha = clamp(f.t / 0.3, 0, 1);
          Z.ink(3);
          for (let i = 0; i < 4; i++) {
            const x = f.x - 27 + i * 18, h = 26 + Math.sin(Z.time * 16 + i * 2 + f.x) * 8;
            ctx.fillStyle = i % 2 ? '#ffd54f' : '#ff7a2f';
            ctx.beginPath(); ctx.moveTo(x - 10, GROUND); ctx.quadraticCurveTo(x - 4, GROUND - h * 0.6, x, GROUND - h); ctx.quadraticCurveTo(x + 6, GROUND - h * 0.5, x + 10, GROUND); ctx.closePath(); ctx.fill(); ctx.stroke();
          }
          ctx.globalAlpha = 1;
        }
        for (const q of boss.peas) {
          if (q.kind !== 'lob') continue;
          const k = clamp(1 - (GROUND - q.y) / 300, 0.2, 1);
          ctx.fillStyle = q.fire ? `rgba(220,70,0,${0.25 + k * 0.35})` : `rgba(0,0,0,${0.15 + k * 0.3})`;
          ctx.beginPath(); ctx.ellipse(q.tx, GROUND + 2, 12 + k * 22, 4 + k * 5, 0, 0, Math.PI * 2); ctx.fill();
        }
      };

      boss.draw = () => {
        const p2 = boss.phase === 2;
        const dead = F.state === 'win' ? Math.min(1, boss.dead / 1.5) : 0;
        const hy = boss.headY + Math.sin(Z.time * 3) * 4 + dead * 120;
        let sx = boss.shakeT > 0 ? Math.sin(Z.time * 60) * 4 : 0;
        if (dead > 0) sx += Math.sin(Z.time * 40) * 3 * (1 - dead);
        const body = boss.flash > 0 ? (p2 ? '#ffb07f' : '#a6df90') : p2 ? '#e0763a' : '#5fae4e';
        const dark = p2 ? '#a94b1f' : '#3f8a35';
        ctx.save();
        ctx.translate(sx, 0);
        Z.ink(4);
        const leaf = (x, dir) => {
          ctx.fillStyle = dark;
          ctx.beginPath(); ctx.moveTo(x, GROUND); ctx.quadraticCurveTo(x + dir * 40, GROUND - 60, x + dir * 95, GROUND - 22); ctx.quadraticCurveTo(x + dir * 50, GROUND + 2, x, GROUND); ctx.fill(); ctx.stroke();
        };
        leaf(850, -1); leaf(850, 1);
        const stalk = () => { ctx.beginPath(); ctx.moveTo(850, GROUND); ctx.bezierCurveTo(870, GROUND - 70, 830, hy + 110, HX + 20, hy + 40); };
        ctx.lineWidth = 42; ctx.strokeStyle = INK; stalk(); ctx.stroke();
        ctx.lineWidth = 34; ctx.strokeStyle = body; stalk(); ctx.stroke();
        const look = clamp((F.player.x - HX) / 600, -1, 0) * 5;
        drawHead(HX, hy, body, dark, p2, dead > 0, look, boss.mouth > 0 ? 1.18 : 1);
        ctx.restore();
      };

      boss.drawFront = () => {
        for (const q of boss.peas) {
          ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.spin);
          Z.ink(3.5);
          if (q.fire) {
            ctx.fillStyle = '#ffd54f';
            ctx.beginPath();
            for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2 + Z.time * 8; const rr = q.r + 8 + Math.sin(Z.time * 20 + i) * 3; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); ctx.lineTo(Math.cos(a + 0.45) * q.r, Math.sin(a + 0.45) * q.r); }
            ctx.closePath(); ctx.fill(); ctx.stroke();
            Z.circle(0, 0, q.r, '#ff7a2f');
          } else Z.circle(0, 0, q.r, '#8fd16a');
          ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.beginPath(); ctx.arc(-q.r * 0.35, -q.r * 0.35, q.r * 0.3, 0, 7); ctx.fill();
          ctx.restore();
        }
      };

      return boss;
    },
  };
})();
