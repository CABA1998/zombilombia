// Jefe 4 del Mundo 1: Doña Bumerania (idea de mi hijo).
// Fase 1: tira bumeranes de hoja que van y vuelven a su mano. El brazo avisa la altura:
//   brazo abajo = va bajito (¡salta!), brazo al medio = va alto (¡agáchate!), brazo arriba = vuelta grande.
//   Los cerebros tumban los bumeranes.
// Fase 2 (se enoja): gira como un remolino, tira tres seguidos (bajo, alto, bajo) y un bumerán gigante
//   que cruza toda la pantalla y regresa (hay que saltarlo de ida y de vuelta).
'use strict';
(() => {
  const { GROUND, INK, ctx } = Z;
  const { rand, pick, clamp, circleRect } = Z;
  const BX = 815, HAND_X = BX - 105, POT_TOP = GROUND - 92;
  const LOW = GROUND - 24, HIGH = GROUND - 80, SKY = 130;
  const smooth = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };

  // Bumerán de hoja: dos hojas en forma de "^"
  function drawBoomer(x, y, r, rot, col = '#7cc35c', vein = '#f3e58a') {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
    Z.ink(r > 25 ? 5 : 3.5);
    ctx.fillStyle = col;
    [-1, 1].forEach(d => {
      ctx.save(); ctx.translate(d * r * 0.42, r * 0.18); ctx.rotate(d * 0.62);
      ctx.beginPath(); ctx.ellipse(0, 0, r * 0.62, r * 0.24, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.restore();
    });
    ctx.lineWidth = r > 25 ? 3 : 2; ctx.strokeStyle = vein;
    ctx.beginPath(); ctx.moveTo(-r * 0.85, r * 0.62); ctx.quadraticCurveTo(0, -r * 0.35, r * 0.85, r * 0.62); ctx.stroke();
    ctx.restore();
  }

  // Maceta rota
  function drawPot(x) {
    Z.ink(4);
    ctx.fillStyle = '#c8693c';
    ctx.beginPath();
    ctx.moveTo(x - 62, POT_TOP + 16); ctx.lineTo(x - 50, GROUND); ctx.lineTo(x + 50, GROUND); ctx.lineTo(x + 62, POT_TOP + 16);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // borde con un pedazo roto
    ctx.fillStyle = '#d97a4a';
    ctx.beginPath();
    ctx.moveTo(x - 72, POT_TOP); ctx.lineTo(x - 30, POT_TOP); ctx.lineTo(x - 22, POT_TOP + 10); ctx.lineTo(x - 12, POT_TOP + 2);
    ctx.lineTo(x + 72, POT_TOP); ctx.lineTo(x + 72, POT_TOP + 20); ctx.lineTo(x - 72, POT_TOP + 20); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x + 18, POT_TOP + 22); ctx.lineTo(x + 26, POT_TOP + 40); ctx.lineTo(x + 18, POT_TOP + 52); ctx.lineTo(x + 30, POT_TOP + 70); ctx.stroke();
    // pedacito caído
    ctx.fillStyle = '#c8693c';
    ctx.beginPath(); ctx.moveTo(x - 98, GROUND); ctx.lineTo(x - 88, GROUND - 14); ctx.lineTo(x - 74, GROUND - 8); ctx.lineTo(x - 78, GROUND); ctx.closePath(); ctx.fill(); ctx.stroke();
  }

  function drawPlant(x, headY, o = {}) {
    const { angry = false, flash = false, dead = 0, spin = 0, aimY = null, glow = 0, look = 0, laugh = 0, holding = true } = o;
    const skin = flash ? (angry ? '#f7bb82' : '#bde58a') : angry ? '#f2a35a' : '#a8d86b';
    const stem = angry ? '#c9813c' : '#5fae4e';
    const hy = headY + dead * 110;
    drawPot(x);
    // cuello
    const neck = () => { ctx.beginPath(); ctx.moveTo(x, POT_TOP + 6); ctx.bezierCurveTo(x + 30, POT_TOP - 40, x - 30, hy + 90, x, hy + 40); };
    ctx.lineWidth = 30; ctx.strokeStyle = INK; neck(); ctx.stroke();
    ctx.lineWidth = 22; ctx.strokeStyle = stem; neck(); ctx.stroke();
    // brazo (avisa la altura del próximo bumerán)
    const sx = x - 8, sy = hy + 95;
    const tx = aimY === null ? x - 70 : HAND_X, ty = aimY === null ? sy + 55 : aimY;
    const arm = () => { ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo((sx + tx) / 2 + 10, Math.min(sy, ty) - 18, tx, ty); };
    ctx.lineWidth = 16; ctx.strokeStyle = INK; arm(); ctx.stroke();
    ctx.lineWidth = 9; ctx.strokeStyle = stem; arm(); ctx.stroke();
    Z.ink(4); Z.circle(tx, ty, 11, stem);
    if (holding && aimY !== null && !dead) {
      if (glow > 0 && Math.floor(glow * 12) % 2) { ctx.fillStyle = 'rgba(255,225,77,0.55)'; ctx.beginPath(); ctx.arc(tx, ty, 30, 0, 7); ctx.fill(); }
      drawBoomer(tx - 6, ty, 18, -0.5 + Math.sin(Z.time * 10) * 0.15);
    }
    // corona: cuatro hojas-bumerán arriba de la cabeza; cuando se enoja giran como hélice
    for (let i = 0; i < 4; i++) {
      const a = angry ? spin + i * Math.PI / 2 : -2.45 + i * 0.55 + Math.sin(Z.time * 2 + i) * 0.06;
      drawBoomer(x + Math.cos(a) * 70, hy + Math.sin(a) * 78, 34, a + Math.PI / 2, angry ? '#e8762f' : '#4f9a45', angry ? '#ffd54f' : '#c9e88a');
    }
    if (angry && !dead) { // líneas de remolino
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      for (let i = 0; i < 3; i++) { const a = -spin * 1.5 + i * 2.1; ctx.beginPath(); ctx.arc(x, hy, 100, a, a + 0.9); ctx.stroke(); }
    }
    // cabeza
    Z.ink(4); Z.ellipse(x, hy, 54, 62, skin);
    ctx.fillStyle = 'rgba(255,255,255,0.28)'; ctx.beginPath(); ctx.ellipse(x - 22, hy - 30, 16, 10, -0.5, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,120,120,0.35)'; ctx.beginPath(); ctx.arc(x - 38, hy + 14, 9, 0, 7); ctx.arc(x + 34, hy + 14, 9, 0, 7); ctx.fill();
    // ojos
    const ex = [x - 20, x + 20], ey = hy - 10;
    Z.ellipse(ex[0], ey, 12, 15, '#fff'); Z.ellipse(ex[1], ey, 12, 15, '#fff');
    ctx.fillStyle = INK;
    if (dead) {
      ctx.lineWidth = 3;
      ex.forEach(e => { ctx.beginPath(); ctx.moveTo(e - 6, ey - 6); ctx.lineTo(e + 6, ey + 6); ctx.moveTo(e + 6, ey - 6); ctx.lineTo(e - 6, ey + 6); ctx.stroke(); });
    } else { ctx.beginPath(); ctx.arc(ex[0] + look, ey + 3, 5.5, 0, 7); ctx.arc(ex[1] + look, ey + 3, 5.5, 0, 7); ctx.fill(); }
    // cejas grandes (una levantada: burlona)
    Z.ink(7);
    ctx.beginPath();
    if (angry) { ctx.moveTo(x - 38, ey - 30); ctx.lineTo(x - 8, ey - 20); ctx.moveTo(x + 8, ey - 20); ctx.lineTo(x + 38, ey - 30); }
    else { ctx.moveTo(x - 38, ey - 24); ctx.quadraticCurveTo(x - 22, ey - 32, x - 8, ey - 24); ctx.moveTo(x + 8, ey - 34); ctx.quadraticCurveTo(x + 24, ey - 42, x + 38, ey - 30); }
    ctx.stroke();
    // boca: sonrisa burlona o carcajada
    Z.ink(4);
    if (laugh > 0 && !dead) {
      ctx.fillStyle = '#5a1e2a';
      ctx.beginPath(); ctx.moveTo(x - 24, hy + 18); ctx.quadraticCurveTo(x, hy + 50, x + 24, hy + 18); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ff8fb1'; ctx.beginPath(); ctx.ellipse(x, hy + 32, 9, 5, 0, 0, 7); ctx.fill();
    } else {
      ctx.beginPath();
      if (dead) { ctx.moveTo(x - 16, hy + 30); ctx.quadraticCurveTo(x, hy + 20, x + 16, hy + 30); }
      else { ctx.moveTo(x - 22, hy + 22); ctx.quadraticCurveTo(x + 2, hy + 36, x + 24, hy + 16); }
      ctx.stroke();
    }
  }

  Z.bosses.bumerania = {
    name: 'Doña Bumerania',

    icon(x, y, s) {
      ctx.save(); ctx.translate(x, y); ctx.scale(s * 0.95, s * 0.95); ctx.translate(-BX, -250);
      drawPlant(BX, 210, { spin: Z.time * 0.6, aimY: null });
      ctx.restore();
    },

    create(F) {
      const boss = {
        hp: 150, maxHp: 150, phase: 1, flash: 0,
        headY: 262, next: 2, acts: [], at: 0, lastType: '', dead: 0,
        aimY: null, glow: 0, laugh: 0, spin: 0,
        booms: [],
        title() { return this.phase === 2 ? 'BUMERANIA REMOLINO' : 'DOÑA BUMERANIA'; },
        barColor() { return this.phase === 2 ? '#e8762f' : '#7cc35c'; },
      };

      // Prepara un bumerán: el brazo apunta y brilla, y luego lo suelta
      function throwAt(acts, t, spec) {
        acts.push([t, () => { boss.aimY = spec.yOut; boss.glow = 0.75; Z.audio.tone(500, 900, 0.18, 'triangle', 0.05); }]);
        acts.push([t + 0.75, () => launch(spec)]);
      }
      function launch({ yOut, yBack, tT = 2.8, big = false }) {
        const dist = HAND_X - (big ? -60 : 50); // el gigante da la vuelta fuera de la pantalla (así pasa más rápido y se salta fácil)
        const v0 = 2 * dist / tT;
        boss.booms.push({ x0: HAND_X, x: HAND_X, y: yOut, t: 0, tT, v0, a: v0 / tT, yOut, yBack, r: big ? 38 : 17, big, hp: 1.5, rot: 0 });
        boss.aimY = null; boss.glow = 0; boss.laugh = 0.6;
        Z.audio.tone(big ? 200 : 380, big ? 120 : 240, 0.25, 'sawtooth', 0.05);
        F.burst(HAND_X, yOut, '#9be26b', 6, 150, 200);
      }

      function startAttack() {
        const p2 = boss.phase === 2;
        let type = pick(p2 ? ['triple', 'giant', 'lowhigh', 'highlow', 'triple', 'giant', 'sprout']
          : ['low', 'high', 'lowhigh', 'highlow', 'loop', 'low', 'sprout']);
        if (type === boss.lastType) type = pick(p2 ? ['lowhigh', 'highlow', 'triple'] : ['low', 'high', 'loop']);
        if (type === 'sprout' && F.monsters.length >= 1) type = p2 ? 'giant' : 'low';
        boss.lastType = type;
        const acts = [], q = p2 ? 2.4 : 2.8;
        if (type === 'low') { throwAt(acts, 0.3, { yOut: LOW, yBack: LOW, tT: q }); throwAt(acts, 2.1, { yOut: LOW, yBack: LOW, tT: q }); }
        else if (type === 'high') { throwAt(acts, 0.3, { yOut: HIGH, yBack: HIGH, tT: q }); throwAt(acts, 2.1, { yOut: HIGH, yBack: HIGH, tT: q }); }
        else if (type === 'lowhigh') throwAt(acts, 0.3, { yOut: LOW, yBack: HIGH, tT: q });
        else if (type === 'highlow') throwAt(acts, 0.3, { yOut: HIGH, yBack: LOW, tT: q });
        else if (type === 'loop') throwAt(acts, 0.3, { yOut: SKY, yBack: LOW, tT: 3.0 });
        else if (type === 'triple') {
          // tres seguidos que regresan por el cielo (así nunca se cruzan a la altura del zombi)
          [LOW, HIGH, LOW].forEach((y, i) => throwAt(acts, 0.3 + i * 1.25, { yOut: y, yBack: SKY, tT: 2.6 }));
        } else if (type === 'giant') {
          acts.push([0.1, () => { F.banner = { text: '¡BUMERÁN GIGANTE!', t: 1.3, color: '#ffd54f' }; }]);
          throwAt(acts, 0.4, { yOut: GROUND - 30, yBack: GROUND - 30, tT: 3.2, big: true });
        } else acts.push([0.5, () => { F.spawnMonster({ speed: 55 }); boss.laugh = 0.8; }]);
        acts.push([acts[acts.length - 1][0] + 0.1, null]);
        boss.acts = acts; boss.at = 0;
      }

      boss.onDamage = () => {
        if (boss.phase === 1 && boss.hp <= boss.maxHp / 2 && boss.hp > 0) {
          boss.phase = 2; boss.acts = []; boss.aimY = null; boss.next = 1.8;
          F.banner = { text: '¡BUMERANIA SE ENOJÓ!', t: 2, color: '#ff9a3c' };
          F.shake = 14; Z.audio.fire();
          F.burst(BX, boss.headY, '#e8762f', 30, 400);
        }
      };
      boss.onDefeat = () => {
        boss.acts = []; boss.aimY = null;
        boss.booms.forEach(b => F.burst(b.x, b.y, '#7cc35c', 8, 200));
        boss.booms = [];
      };

      boss.hitTest = (x, y, r) => {
        const dx = x - BX, dy = y - boss.headY;
        if (dx * dx + dy * dy < (62 + r) ** 2) return true;
        if (circleRect(x, y, r, BX - 24, boss.headY + 40, BX + 24, POT_TOP)) return true;
        return circleRect(x, y, r, BX - 70, POT_TOP, BX + 70, GROUND);
      };

      // los cerebros tumban los bumeranes chicos (el gigante no se deja)
      boss.hitExtra = br => {
        for (const b of boss.booms) {
          if (b.big || b.fall) continue;
          if (Math.hypot(br.x - b.x, br.y - b.y) < b.r + br.r) {
            b.hp -= br.dmg;
            if (b.hp <= 0) { b.fall = true; b.vx = 120; b.vy = -260; Z.audio.pop(); F.burst(b.x, b.y, '#9be26b', 8, 180); }
            return true;
          }
        }
        return false;
      };

      boss.update = dt => {
        boss.flash = Math.max(0, boss.flash - dt);
        boss.glow = Math.max(0, boss.glow - dt);
        boss.laugh = Math.max(0, boss.laugh - dt);
        boss.spin += dt * (boss.phase === 2 ? 4.5 : 0.5);
        if (F.state === 'win') boss.dead += dt;

        if (F.state === 'play') {
          if (boss.acts.length) {
            boss.at += dt;
            while (boss.acts.length && boss.acts[0][0] <= boss.at) {
              const a = boss.acts.shift();
              if (a[1]) a[1]();
            }
          } else if (!boss.booms.some(b => !b.fall)) { // espera a que vuelvan todos
            boss.next -= dt;
            if (boss.next <= 0) { startAttack(); boss.next = boss.phase === 2 ? 0.9 : 1.3; }
          }
        }

        const pb = F.playerBox();
        for (const b of boss.booms) {
          if (b.fall) {
            b.vy += 1100 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.rot += dt * 8;
            if (b.y > GROUND) { b.dead = true; F.burst(b.x, GROUND - 6, '#8d6e4a', 5, 120); }
            continue;
          }
          b.t += dt;
          b.x = b.x0 - b.v0 * b.t + 0.5 * b.a * b.t * b.t;
          b.y = b.yOut + (b.yBack - b.yOut) * smooth((b.t - b.tT + 0.45) / 0.9);
          b.rot += dt * (b.big ? 9 : 15);
          if (Math.floor(b.t * 6) !== Math.floor((b.t - dt) * 6)) Z.audio.tone(b.big ? 160 : 260, b.big ? 140 : 230, 0.05, 'triangle', 0.025);
          if (circleRect(b.x, b.y, b.r * (b.big ? 0.55 : 0.75), ...pb)) F.hurtPlayer();
          if (b.t > b.tT && b.x >= b.x0) { b.dead = true; boss.laugh = 0.4; } // la atrapa
        }
        boss.booms = boss.booms.filter(b => !b.dead);
      };

      boss.drawBack = () => {
        for (const b of boss.booms) { // sombra en el piso: ayuda a ver dónde va
          const k = clamp(1 - (GROUND - b.y) / 340, 0.25, 1);
          ctx.fillStyle = `rgba(0,0,0,${0.12 + k * 0.2})`;
          ctx.beginPath(); ctx.ellipse(b.x, GROUND + 2, b.r * (0.5 + k * 0.6), 4 + k * 4, 0, 0, Math.PI * 2); ctx.fill();
        }
      };

      boss.draw = () => {
        const dead = F.state === 'win' ? Math.min(1, boss.dead / 1.4) : 0;
        ctx.save();
        if (dead > 0) ctx.translate(Math.sin(Z.time * 40) * 3 * (1 - dead), 0);
        drawPlant(BX, boss.headY + Math.sin(Z.time * 2.5) * 5, {
          angry: boss.phase === 2, flash: boss.flash > 0, dead, spin: boss.spin,
          aimY: boss.aimY, glow: boss.glow, laugh: boss.laugh,
          look: clamp((F.player.x - BX) / 600, -1, 0) * 5,
        });
        ctx.restore();
      };

      boss.drawFront = () => {
        for (const b of boss.booms) {
          if (b.big) drawBoomer(b.x, b.y, b.r * 1.25, b.rot, '#e8762f', '#ffd54f');
          else drawBoomer(b.x, b.y, b.r * 1.45, b.rot, '#9be26b');
        }
      };

      return boss;
    },
  };
})();
