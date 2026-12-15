// Escena de pelea: el zombi contra un jefe. Sirve para cualquier jefe de js/bosses/.
'use strict';
(() => {
  const { W, H, GROUND, INK, ctx } = Z;
  const { rand, pick, clamp, circleRect } = Z;

  // Fondo del jardín (se pinta una vez)
  const bg = document.createElement('canvas');
  bg.width = W; bg.height = H;
  (() => {
    const c = bg.getContext('2d');
    const sky = c.createLinearGradient(0, 0, 0, GROUND);
    sky.addColorStop(0, '#f7e6b8'); sky.addColorStop(1, '#a9dccb');
    c.fillStyle = sky; c.fillRect(0, 0, W, H);
    c.fillStyle = '#ffe08a'; c.strokeStyle = INK; c.lineWidth = 4;
    c.beginPath(); c.arc(120, 95, 46, 0, Math.PI * 2); c.fill(); c.stroke();
    const hill = (y, amp, col, seed) => {
      c.beginPath(); c.moveTo(0, GROUND);
      for (let x = 0; x <= W; x += 10) c.lineTo(x, y - Math.sin(x / 140 + seed) * amp - Math.sin(x / 57 + seed * 2) * amp * 0.3);
      c.lineTo(W, GROUND); c.closePath();
      c.fillStyle = col; c.fill(); c.lineWidth = 4; c.stroke();
    };
    hill(330, 30, '#8cc58a', 1);
    hill(380, 22, '#6fb26b', 4);
    c.lineWidth = 3;
    for (let x = 10; x < W; x += 46) { c.fillStyle = '#f3ead2'; c.beginPath(); c.moveTo(x, GROUND - 6); c.lineTo(x, 398); c.lineTo(x + 10, 390); c.lineTo(x + 20, 398); c.lineTo(x + 20, GROUND - 6); c.closePath(); c.fill(); c.stroke(); }
    c.fillStyle = '#f3ead2'; c.fillRect(0, 410, W, 8); c.strokeRect(-5, 410, W + 10, 8);
    c.fillStyle = '#7a5434'; c.fillRect(0, GROUND, W, H - GROUND);
    c.fillStyle = '#6a4629';
    for (let x = -20; x < W; x += 70) { c.beginPath(); c.ellipse(x + 35, GROUND + 50, 26, 8, 0, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = '#5c9f45'; c.fillRect(0, GROUND - 4, W, 14);
    c.beginPath(); c.moveTo(0, GROUND - 4); c.lineTo(W, GROUND - 4); c.lineWidth = 4; c.stroke();
    c.beginPath(); c.moveTo(0, GROUND + 10); c.lineTo(W, GROUND + 10); c.stroke();
  })();

  function drawClouds() {
    Z.ink(4);
    for (let i = 0; i < 3; i++) {
      const x = ((Z.time * (12 + i * 6) + i * 360) % (W + 240)) - 120, y = 70 + i * 45;
      ctx.fillStyle = '#fffaf0';
      ctx.beginPath();
      ctx.arc(x, y, 26, Math.PI * 0.5, Math.PI * 1.5);
      ctx.arc(x + 32, y - 18, 30, Math.PI, Math.PI * 2);
      ctx.arc(x + 70, y, 26, Math.PI * 1.5, Math.PI * 0.5);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  }

  // Dificultad pensada para un niño de 5 años (ajustada con las estadísticas de partidas reales):
  // el zombi aguanta más. La vida y la velocidad de cada jefe están en js/worlds.js (hp, pace);
  // EASY.bossHp y EASY.bossPace solo se usan si un jardín no las tiene.
  const EASY = { bossPace: 0.85, bossHp: 0.8, hearts: 6, invincible: 2.2 };
  const LID_RECHARGE = 12; // segundos para que vuelva la tapa de basura

  // F = todo lo de la pelea actual; el jefe lo recibe para usar sus ayudas
  let F = null;

  function newFight(world, index) {
    const garden = Z.worlds.find(w => w.id === world).gardens[index];
    const own = Z.save.owned;
    F = {
      world, index, garden,
      state: 'play', stateTime: 0,
      player: { x: 170, y: GROUND, vx: 0, vy: 0, onGround: true, face: 1, maxHp: EASY.hearts + (own.heart || 0), hp: 0, inv: 0, cool: 0, walkT: 0, recoil: 0, crouch: false, crouchK: 0, landT: 0, prepT: 0 },
      brains: [], monsters: [], pickups: [], particles: [],
      shake: 0, banner: { text: '¡A JUGAR!', t: 1.6 },
      jumpBuffer: 0, coinsEarned: 0, reward: 0, sel: 0,
      burst, hurtPlayer, spawnMonster, damageBoss,
      // caja del zombi para los choques (más bajita si está agachado)
      playerBox() { const p = F.player; return [p.x - 20, p.y - (p.crouch ? 50 : 86), p.x + 20, p.y]; },
    };
    F.player.hp = F.player.maxHp;
    // poderes de la tienda
    Object.assign(F.player, {
      lidReady: !!own.lid, lidCool: 0, bandage: !!own.bandage, mummyT: 0,
      sneakers: !!own.sneakers, airJumps: own.sneakers ? 1 : 0,
    });
    F.lidBlocks = 0; F.bandageUsed = false; F.lidFly = null;
    F.boss = Z.bosses[garden.boss].create(F);
    F.boss.maxHp = F.boss.hp = Math.round(F.boss.maxHp * (garden.hp || EASY.bossHp));
    F.t0 = Z.time; F.hits = 0;
    Z.net.track('fight_start', { garden: Z.gardenKey(world, index), boss: garden.boss, powers: Object.keys(own) });
  }

  // registro de cómo terminó la pelea (para ver qué jefe es muy difícil o muy fácil)
  function trackEnd(result) {
    const b = F.boss;
    Z.net.track('fight_end', {
      garden: Z.gardenKey(F.world, F.index), boss: F.garden.boss, result,
      seconds: Math.round(Z.time - F.t0), hits: F.hits, hpLeft: F.player.hp,
      bossLeftPct: Math.round(100 * b.hp / b.maxHp), phase: b.phase || 1, coins: F.coinsEarned + F.reward,
      lidBlocks: F.lidBlocks, bandageUsed: F.bandageUsed,
    });
  }

  function burst(x, y, color, n = 10, speed = 260, grav = 600) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2), v = rand(speed * 0.3, speed);
      F.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, life: rand(0.35, 0.7), max: 0.7, color, r: rand(3, 7), grav });
    }
  }

  function setState(s) { F.state = s; F.stateTime = 0; F.sel = 0; }

  function hurtPlayer() {
    const p = F.player;
    if (p.inv > 0 || F.state !== 'play') return;
    if (p.lidReady) {
      // la tapa de basura para el golpe y sale volando; vuelve después de un rato
      p.lidReady = false; p.lidCool = LID_RECHARGE; p.inv = 1; F.lidBlocks++;
      F.lidFly = { x: p.x + p.face * 30, y: p.y - 66, vx: -p.face * 160, vy: -520, rot: 0 };
      F.shake = 6;
      Z.audio.tone(1400, 900, 0.18, 'square', 0.06); Z.audio.noise(0.08, 0.06);
      burst(p.x + p.face * 30, p.y - 66, '#d4dbe2', 12, 260);
      F.banner = { text: '¡TAPA!', t: 0.9, color: '#d4dbe2' };
      return;
    }
    p.hp--;
    F.hits++;
    p.inv = EASY.invincible;
    p.vy = -420; p.onGround = false;
    F.shake = 10;
    Z.audio.hurt();
    burst(p.x, p.y - 60, '#9ccc65', 12);
    if (p.hp === 1 && p.bandage) {
      // vendas de momia: con un solo corazón se envuelve y recupera dos (una vez por pelea)
      p.bandage = false; F.bandageUsed = true;
      p.hp = Math.min(p.maxHp, p.hp + 2); p.mummyT = 1.6;
      F.banner = { text: '¡VENDAS DE MOMIA!', t: 1.6, color: '#f4efe2' };
      Z.audio.heart();
      burst(p.x, p.y - 60, '#f4efe2', 18, 260);
    }
    if (p.hp <= 0) {
      setState('lose');
      trackEnd('lose');
      Z.persist();
      Z.audio.lose();
    }
  }

  // Plantas monstruosas: salen de la tierra y persiguen al zombi
  function spawnMonster(opts = {}) {
    let x = 0;
    for (let i = 0; i < 12; i++) { x = rand(90, 640); if (Math.abs(x - F.player.x) > 170) break; }
    F.monsters.push({ x, state: 'warn', t: 0, hp: opts.hp || 3, speed: opts.speed || 55, flash: 0, chomp: rand(0, 6), face: -1 });
  }

  function damageBoss(n) {
    const b = F.boss;
    if (F.state !== 'play') return;
    b.hp -= n;
    b.flash = 0.08;
    if (b.onDamage) b.onDamage();
    if (b.hp <= 0) {
      b.hp = 0;
      setState('win');
      F.monsters.forEach(m => burst(m.x, GROUND - 40, '#b05bd6', 12));
      F.monsters = [];
      if (b.onDefeat) b.onDefeat();
      F.shake = 18;
      const key = Z.gardenKey(F.world, F.index);
      F.firstWin = !Z.save.beaten[key];
      F.reward = F.firstWin ? F.garden.reward : 2;
      Z.save.beaten[key] = true;
      Z.save.coins += F.reward;
      trackEnd('win');
      Z.persist();
      Z.audio.win();
    }
  }

  function leave() {
    if (F.state === 'play') trackEnd('quit');
    Z.persist();
    Z.go('map', { from: F.index, justBeat: F.state === 'win' && F.firstWin ? F.index : null });
  }

  // ---------------------------------------------------------------- Actualización
  function updatePlayer(dt) {
    const p = F.player, own = Z.save.owned, inp = Z.input;
    const canAct = F.state === 'play';
    const dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
    p.crouch = canAct && p.onGround && inp.down; // agachado: no camina, pero puede girar y disparar
    p.vx = canAct && !p.crouch ? dir * 280 : 0;
    if (dir && canAct) p.face = dir;
    p.crouchK += ((p.crouch ? 1 : 0) - p.crouchK) * Math.min(1, dt * 22);
    p.landT = Math.max(0, (p.landT || 0) - dt);
    if (Z.just.has('jump')) {
      if (canAct && !p.onGround && p.airJumps > 0 && GROUND - p.y > 40) {
        // tenis saltarines: segundo salto en el aire
        p.airJumps--; p.vy = -720;
        Z.audio.tone(500, 1000, 0.14, 'triangle', 0.07);
        burst(p.x, p.y, '#ff5a6e', 8, 160, 300);
      } else F.jumpBuffer = 0.15;
    }
    if (canAct && F.jumpBuffer > 0 && p.onGround && !p.prepT) { p.prepT = 0.06; F.jumpBuffer = 0; } // se impulsa un instante
    if (p.prepT) {
      p.prepT -= dt;
      if (p.prepT <= 0) {
        p.prepT = 0;
        if (canAct && p.onGround) { p.vy = -790; p.onGround = false; Z.audio.jump(); burst(p.x, GROUND, '#8d6e4a', 3, 80, 300); }
      }
    }
    F.jumpBuffer = Math.max(0, F.jumpBuffer - dt);
    if (!inp.jump && p.vy < -380) p.vy = -380; // soltar = salto cortito
    p.vy += 1900 * dt;
    p.x = clamp(p.x + p.vx * dt, 30, F.boss.playerMaxX || 690);
    p.y += p.vy * dt;
    if (p.y >= GROUND) {
      if (!p.onGround) { burst(p.x, GROUND, '#8d6e4a', 6, 110, 300); p.landT = 0.15; }
      p.y = GROUND; p.vy = 0; p.onGround = true;
      p.airJumps = p.sneakers ? 1 : 0;
    }
    p.walkT += Math.abs(p.vx) > 0 ? dt : 0;
    p.inv = Math.max(0, p.inv - dt);
    p.mummyT = Math.max(0, p.mummyT - dt);
    if (p.lidCool > 0) {
      p.lidCool -= dt;
      if (p.lidCool <= 0 && own.lid) { p.lidReady = true; Z.audio.tone(900, 1400, 0.12, 'square', 0.05); burst(p.x + p.face * 30, p.y - 66, '#d4dbe2', 8, 140); }
    }
    if (F.lidFly) { // la tapa que sale volando después de parar un golpe
      const l = F.lidFly; l.vy += 1400 * dt; l.x += l.vx * dt; l.y += l.vy * dt; l.rot += dt * 14;
      if (l.y > H + 40) F.lidFly = null;
    }
    p.cool -= dt;
    p.recoil = Math.max(0, p.recoil - dt);
    if (canAct && inp.shoot && p.cool <= 0) {
      const big = !!own.big, r = big ? 17 : 11, dmg = big ? 1.6 : 1;
      const mk = vy => F.brains.push({ x: p.x + p.face * 58, y: p.y - (p.crouch ? 28 : 60), vx: p.face * 640, vy, r, s: big ? 1.5 : 1, dmg: own.double ? dmg * 0.7 : dmg, rot: 0 });
      if (own.double) { mk(-70); mk(70); } else mk(0);
      p.cool = own.rapid ? 0.14 : 0.19; p.recoil = 0.08;
      Z.audio.shoot();
    }
  }

  function dropLoot(x) {
    const p = F.player, r = Math.random();
    if (p.hp < p.maxHp && r < 0.35) F.pickups.push({ type: 'heart', x, y: GROUND - 60, vy: -300, t: 0 });
    else if (r < 0.8) F.pickups.push({ type: 'coin', x, y: GROUND - 60, vy: -320, t: 0 });
  }

  function update(dt) {
    F.stateTime += dt;
    const p = F.player, b = F.boss;
    updatePlayer(dt);
    b.update(dt * (F.garden.pace || EASY.bossPace));
    if (F.banner) { F.banner.t -= dt; if (F.banner.t <= 0) F.banner = null; }
    F.shake = Math.max(0, F.shake - dt * 30);

    // cerebros
    for (const br of F.brains) {
      br.x += br.vx * dt; br.y += br.vy * dt; br.rot += dt * 12;
      for (const m of F.monsters) {
        if ((m.state === 'walk' || m.state === 'up') && circleRect(br.x, br.y, br.r, m.x - 28, GROUND - 78, m.x + 28, GROUND)) {
          br.dead = true; m.hp -= br.dmg; m.flash = 0.1; Z.audio.hit();
          burst(br.x, br.y, '#ff8fb1', 6, 180);
          if (m.hp <= 0) {
            m.dead = true; Z.audio.pop();
            burst(m.x, GROUND - 40, '#b05bd6', 18, 300);
            dropLoot(m.x);
          }
          break;
        }
      }
      if (!br.dead && b.hitExtra && b.hitExtra(br)) { br.dead = true; Z.audio.hit(); burst(br.x, br.y, '#ff8fb1', 5, 160); }
      if (!br.dead && F.state === 'play' && b.hitTest(br.x, br.y, br.r)) {
        br.dead = true; Z.audio.hit();
        burst(br.x, br.y, '#ff8fb1', 5, 160);
        damageBoss(br.dmg);
      }
      if (br.x < -30 || br.x > W + 30 || br.y < -30 || br.y > H) br.dead = true;
    }
    F.brains = F.brains.filter(x => !x.dead);

    // plantas monstruosas
    for (const m of F.monsters) {
      m.t += dt; m.flash = Math.max(0, m.flash - dt); m.chomp += dt;
      if (m.state === 'warn' && m.t > 1.1) { m.state = 'up'; m.t = 0; Z.audio.pop(); burst(m.x, GROUND, '#8d6e4a', 10, 220); }
      else if (m.state === 'up' && m.t > 0.35) { m.state = 'walk'; m.t = 0; }
      else if (m.state === 'walk') {
        const d = Math.sign(p.x - m.x);
        m.x += d * m.speed * dt;
        if (d) m.face = d;
        if (m.t > 9) { m.state = 'down'; m.t = 0; }
      } else if (m.state === 'down' && m.t > 0.4) m.dead = true;
      if ((m.state === 'walk' || m.state === 'up') && Math.abs(p.x - m.x) < 40 && p.y > GROUND - 70) hurtPlayer();
    }
    F.monsters = F.monsters.filter(m => !m.dead);

    // corazones y monedas
    for (const k of F.pickups) {
      k.t += dt;
      if (k.y < GROUND - 26) { k.vy += 900 * dt; k.y = Math.min(GROUND - 26, k.y + k.vy * dt); }
      if (F.state !== 'lose' && Math.abs(k.x - p.x) < 36 && Math.abs(k.y - (p.y - 40)) < 60) {
        k.dead = true;
        if (k.type === 'heart') { p.hp = Math.min(p.maxHp, p.hp + 1); Z.audio.heart(); burst(k.x, k.y, '#ff5a6e', 12, 200); }
        else { Z.save.coins++; F.coinsEarned++; Z.audio.coin(); burst(k.x, k.y, '#ffcf3f', 10, 200); }
      }
      if (k.t > 9) k.dead = true;
    }
    F.pickups = F.pickups.filter(k => !k.dead);

    // partículas y confeti
    if (F.state === 'win' && Math.random() < 0.7) {
      F.particles.push({ x: rand(0, W), y: -10, vx: rand(-40, 40), vy: rand(60, 160), life: 3, max: 3, color: pick(['#ff5a6e', '#ffd54f', '#6ad1ff', '#9be26b', '#ff8fb1']), r: rand(4, 7), grav: 40, confetti: true });
    }
    for (const q of F.particles) { q.vy += q.grav * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.life -= dt; }
    F.particles = F.particles.filter(q => q.life > 0);

    // botones del final
    const ready = (F.state === 'win' && F.stateTime > 2) || (F.state === 'lose' && F.stateTime > 1.2);
    if (ready) {
      const ids = F.state === 'win' ? ['map'] : ['retry', 'map'];
      if (Z.just.has('left')) F.sel = Math.max(0, F.sel - 1);
      if (Z.just.has('right')) F.sel = Math.min(ids.length - 1, F.sel + 1);
      let act = Z.tappedButton();
      if (!act && (Z.just.has('ok') || Z.just.has('jump'))) act = ids[F.sel];
      if (act === 'retry') { Z.audio.click(); Z.persist(); newFight(F.world, F.index); Z.releaseAll(); }
      else if (act === 'map') { Z.audio.click(); leave(); }
    }
  }

  // ---------------------------------------------------------------- Dibujo
  function drawMonster(m) {
    const x = m.x;
    Z.ink(4);
    if (m.state === 'warn') {
      const s = Math.sin(m.t * 40) * 3 * (m.t / 1.1);
      ctx.fillStyle = '#6a4629';
      ctx.beginPath(); ctx.ellipse(x + s, GROUND, 34, 12 + m.t * 10, 0, Math.PI, 0); ctx.fill(); ctx.stroke();
      if (Math.floor(m.t * 6) % 2 === 0) Z.text('!', x, GROUND - 44, 32, '#ffd54f');
      return;
    }
    let grow = 1;
    if (m.state === 'up') grow = clamp(m.t / 0.35, 0, 1);
    if (m.state === 'down') grow = 1 - clamp(m.t / 0.4, 0, 1);
    const top = GROUND - 70 * grow, face = m.face;
    ctx.lineWidth = 14; ctx.strokeStyle = INK;
    ctx.beginPath(); ctx.moveTo(x, GROUND); ctx.quadraticCurveTo(x - face * 14, (GROUND + top) / 2, x, top + 14); ctx.stroke();
    ctx.lineWidth = 8; ctx.strokeStyle = '#3f8a35'; ctx.stroke();
    Z.ink(4);
    const step = Math.sin(m.chomp * 10) * 6;
    Z.ellipse(x - 18 + step, GROUND - 4, 16, 6, '#5fae4e'); Z.ellipse(x + 18 - step, GROUND - 4, 16, 6, '#5fae4e');
    if (grow < 0.3) return;
    ctx.save();
    ctx.translate(x, top + 4); ctx.scale(face * grow, grow);
    const open = (Math.sin(m.chomp * 8) * 0.5 + 0.5) * 0.6;
    const col = m.flash > 0 ? '#fff' : '#b05bd6';
    ctx.save(); ctx.rotate(-open);
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(-26, 0); ctx.arc(0, 0, 28, Math.PI, Math.PI * 2); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); for (let i = 0; i < 4; i++) { const tx = 22 - i * 11; ctx.moveTo(tx, 0); ctx.lineTo(tx - 5, 8); ctx.lineTo(tx - 10, 0); } ctx.fill(); ctx.lineWidth = 2; ctx.stroke(); Z.ink(4);
    ctx.fillStyle = '#ffd54f'; ctx.beginPath(); ctx.arc(-8, -16, 4, 0, 7); ctx.arc(8, -20, 3, 0, 7); ctx.fill();
    Z.circle(4, -10, 6, '#fff'); ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(6, -9, 3, 0, 7); ctx.fill();
    ctx.restore();
    ctx.save(); ctx.rotate(open * 0.6);
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(-26, 0); ctx.arc(0, 0, 28, Math.PI, 0, true); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); for (let i = 0; i < 4; i++) { const tx = 22 - i * 11; ctx.moveTo(tx, 0); ctx.lineTo(tx - 5, -8); ctx.lineTo(tx - 10, 0); } ctx.fill(); ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();
    ctx.restore();
  }

  function drawPickup(k) {
    if (k.t > 7 && Math.floor(k.t * 8) % 2 === 0) return;
    const y = k.y + Math.sin(k.t * 5) * 4;
    if (k.type === 'heart') Z.drawHeart(k.x, y, 28);
    else Z.drawCoin(k.x, y, 13, Math.cos(k.t * 5));
  }

  function drawHUD() {
    const p = F.player, b = F.boss;
    for (let i = 0; i < p.maxHp; i++) {
      Z.ink(3.5); Z.heartPath(30 + i * 38, 16, 30);
      ctx.fillStyle = i < p.hp ? '#ff5a6e' : 'rgba(255,255,255,0.35)';
      ctx.fill(); ctx.stroke();
    }
    Z.coinCounter(14, 72);
    // poderes que protegen: la tapa (con su tiempo de recarga) y las vendas
    let px = 30;
    if (Z.save.owned.lid) {
      ctx.globalAlpha = p.lidReady ? 1 : 0.45;
      Z.drawLid(px, 116, 0.8);
      ctx.globalAlpha = 1;
      if (!p.lidReady) {
        const k = 1 - Math.max(0, p.lidCool) / LID_RECHARGE;
        ctx.lineWidth = 5; ctx.strokeStyle = '#ffd54f';
        ctx.beginPath(); ctx.arc(px, 116, 21, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); ctx.stroke();
      }
      px += 50;
    }
    if (Z.save.owned.bandage) {
      ctx.globalAlpha = p.bandage ? 1 : 0.3;
      Z.drawBandage(px - 3, 112, 0.7);
      ctx.globalAlpha = 1;
    }
    const bw = 280, bx = W - bw - 24, by = 24;
    Z.text(b.title(), bx + bw, by - 2, 16, '#fff6dc', 'right');
    Z.ink(4); Z.rrect(bx, by + 12, bw, 20, 8, 'rgba(0,0,0,0.25)');
    const k = b.hp / b.maxHp;
    if (k > 0) { ctx.save(); ctx.beginPath(); ctx.rect(bx, by + 12, bw * k, 20); ctx.clip(); Z.rrect(bx, by + 12, bw, 20, 8, b.barColor()); ctx.restore(); }
    Z.ink(4); Z.rrect(bx, by + 12, bw, 20, 8, null);
  }

  function drawEnd() {
    const touch = Z.isTouch();
    if (F.state === 'win' && F.stateTime > 1.5) {
      Z.panel(W / 2 - 320, 90, 640, 360);
      Z.text('¡GANASTE!', W / 2, 150, 70, '#ffd54f');
      Z.text('Venciste a ' + Z.bosses[F.garden.boss].name, W / 2, 215, 26, '#fff6dc');
      Z.drawCoin(W / 2 - 60, 275, 20, Math.cos(Z.time * 4));
      Z.text('+' + (F.reward + F.coinsEarned), W / 2 - 25, 277, 40, '#ffcf3f', 'left');
      if (F.firstWin) Z.text(F.index < 4 ? '¡Se abrió un jardín nuevo!' : '¡Se abrió el camino al Mundo 2!', W / 2, 330, 24, '#9ccc65');
      if (F.stateTime > 2) Z.button('map', W / 2 - 130, 365, 260, 64, 'Volver al mapa', { selected: !touch });
    } else if (F.state === 'lose') {
      Z.panel(W / 2 - 320, 90, 640, 360);
      Z.text('¡UY!', W / 2, 150, 70, '#ff5a6e');
      Z.text('¡Casi lo logras!', W / 2, 210, 30, '#fff6dc');
      const done = 1 - F.boss.hp / F.boss.maxHp;
      Z.ink(4); Z.rrect(W / 2 - 200, 262, 400, 26, 10, '#e9dcb8');
      if (done > 0) { ctx.save(); ctx.beginPath(); ctx.rect(W / 2 - 200, 262, 400 * done, 26); ctx.clip(); Z.rrect(W / 2 - 200, 262, 400, 26, 10, '#9ccc65'); ctx.restore(); Z.ink(4); Z.rrect(W / 2 - 200, 262, 400, 26, 10, null); }
      const mx = W / 2 - 200 + 400 * done;
      Z.ink(3); Z.circle(mx, 275, 13, '#9ccc65');
      ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(mx + 4, 273, 2.5, 0, 7); ctx.arc(mx - 4, 274, 2, 0, 7); ctx.fill();
      if (F.stateTime > 1.2) {
        Z.button('retry', W / 2 - 270, 345, 250, 70, '¡Otra vez!', { color: '#7cc35c', size: 30, selected: !touch && F.sel === 0 });
        Z.button('map', W / 2 + 20, 345, 250, 70, 'Mapa', { selected: !touch && F.sel === 1 });
      }
    }
  }

  function draw() {
    const b = F.boss;
    ctx.save();
    if (F.shake > 0) ctx.translate(rand(-F.shake, F.shake), rand(-F.shake, F.shake));
    ctx.drawImage(bg, 0, 0, W, H);
    drawClouds();
    if (b.drawBack) b.drawBack();
    b.draw();
    F.monsters.forEach(drawMonster);
    F.pickups.forEach(drawPickup);
    if (!F.player.onGround) { // sombra en el piso mientras salta
      const h = clamp((GROUND - F.player.y) / 170, 0, 1);
      ctx.fillStyle = `rgba(0,0,0,${0.2 - h * 0.1})`; ctx.beginPath(); ctx.ellipse(F.player.x, GROUND + 2, 24 - h * 10, 6 - h * 2, 0, 0, Math.PI * 2); ctx.fill();
    }
    Z.drawZombie(F.player);
    if (F.lidFly) Z.drawLid(F.lidFly.x, F.lidFly.y, 1, F.lidFly.rot);
    F.brains.forEach(br => Z.drawBrain(br.x, br.y, br.rot, br.s));
    if (b.drawFront) b.drawFront();
    for (const q of F.particles) {
      ctx.globalAlpha = q.confetti ? 1 : clamp(q.life / q.max, 0, 1);
      ctx.fillStyle = q.color;
      if (q.confetti) ctx.fillRect(q.x, q.y, q.r, q.r * 1.6);
      else { ctx.beginPath(); ctx.arc(q.x, q.y, q.r, 0, 7); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
    ctx.restore();
    drawHUD();
    if (F.banner && F.state === 'play') {
      const s = 1 + Math.max(0, F.banner.t - 1.3) * 1.5;
      ctx.save(); ctx.translate(W / 2, 200); ctx.scale(s, s);
      Z.text(F.banner.text, 0, 0, 54, F.banner.color || '#ffd54f');
      ctx.restore();
    }
    drawEnd();
  }

  Z.currentFight = () => F; // para pruebas y depuración

  Z.scenes.fight = {
    enter({ world, index }) {
      newFight(world, index);
      Z.onHome = leave;
    },
    update,
    draw,
  };
})();
