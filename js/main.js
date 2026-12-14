// Pantalla de inicio y arranque del juego.
'use strict';
(() => {
  const { W, ctx } = Z;
  let confirmReset = 0;

  Z.scenes.title = {
    enter() { confirmReset = 0; },
    update(dt) {
      confirmReset = Math.max(0, confirmReset - dt);
      const b = Z.tappedButton();
      if (b === 'reset') {
        if (confirmReset > 0) { Z.resetSave(); confirmReset = 0; Z.audio.pop(); }
        else { confirmReset = 3; Z.audio.click(); }
        return;
      }
      const tapped = Z.taps.some(t => !t.used);
      if (Z.sceneTime > 0.3 && (tapped || Z.just.has('ok') || Z.just.has('jump'))) { Z.audio.click(); Z.go('map'); }
    },
    draw() {
      Z.scenes.map.draw();
      Z.panel(W / 2 - 340, 80, 680, 380);
      Z.text('ZOMBILOMBIA', W / 2, 148, 72, '#9ccc65');
      Z.text('y el jardín furioso', W / 2, 208, 34, '#ff9a3c');
      Z.drawZombie({ x: W / 2 - 230, y: 420, face: 1, walkT: 0, moving: false, inv: 0, recoil: 0 }, 1);
      Z.bosses.lanzaguisantes.icon(W / 2 + 230, 345, 0.55);
      const touch = Z.isTouch();
      Z.text(touch ? 'Joystick: caminar, saltar ▲ y agacharse ▼   ·   🧠 disparar' : '← → caminar  ↑ saltar  ↓ agacharse  ESPACIO disparar', W / 2, 262, 19, '#fff6dc');
      if (Math.floor(Z.time * 2.5) % 2 === 0) Z.text(touch ? '¡Toca para empezar!' : '¡Presiona ESPACIO!', W / 2, 330, 32, '#ffd54f');
      if (Z.hub) {
        // quién está jugando (elegido en la página de minijuegos)
        const name = '¡Hola, ' + Z.hub.player.nickname + '!';
        ctx.font = 'bold 26px "Trebuchet MS", sans-serif';
        const w = ctx.measureText(name).width + (Z.playerAvatar ? 64 : 0);
        const x0 = W / 2 - w / 2;
        if (Z.playerAvatar) ctx.drawImage(Z.playerAvatar, x0, 388, 52, 52);
        Z.text(name, x0 + (Z.playerAvatar ? 64 : 0), 415, 26, '#9ccc65', 'left');
        return;
      }
      const hasSave = Z.save.coins > 0 || Object.keys(Z.save.beaten).length > 0;
      if (hasSave) Z.button('reset', W / 2 - 95, 392, 190, 44, confirmReset > 0 ? '¿Seguro? Toca' : 'Borrar partida', { color: confirmReset > 0 ? '#e2524f' : '#a99f86', size: 18 });
    },
  };

  Z.start('title');
})();
