// Tienda de poderes: se compran con las monedas que se ganan en las peleas.
// Los poderes son provisionales: Andrés Felipe puede inventar otros.
'use strict';
(() => {
  const { W, H, INK, ctx } = Z;

  Z.shopItems = [
    { id: 'heart', name: 'Corazón extra', desc: '+1 corazón', max: 3, price: [3, 5, 8] },
    { id: 'rapid', name: 'Cerebros rápidos', desc: 'Dispara más rápido', max: 1, price: [5] },
    { id: 'double', name: 'Cerebro doble', desc: 'Dispara 2 cerebros', max: 1, price: [8] },
    { id: 'big', name: 'Cerebro gigante', desc: 'Más grande y fuerte', max: 1, price: [10] },
  ];

  function icon(id, x, y) {
    if (id === 'heart') { Z.drawHeart(x, y, 64); Z.text('+1', x + 38, y - 26, 26, '#fff6dc'); }
    else if (id === 'rapid') {
      Z.ink(4); ctx.beginPath();
      for (let k = 0; k < 3; k++) { ctx.moveTo(x - 60 + k * 6, y - 14 + k * 14); ctx.lineTo(x - 26 + k * 6, y - 14 + k * 14); }
      ctx.stroke();
      Z.drawBrain(x + 10, y, Z.time * 6, 2.3);
    } else if (id === 'double') { Z.drawBrain(x - 4, y - 18, Z.time * 5, 1.8); Z.drawBrain(x + 6, y + 20, Z.time * 5 + 1, 1.8); }
    else if (id === 'big') Z.drawBrain(x, y, Z.time * 3, 3.6);
  }

  let sel = 0, msg = null, bump = {};
  const owned = it => Z.save.owned[it.id] || 0;
  const maxed = it => owned(it) >= it.max;
  const price = it => it.price[Math.min(owned(it), it.price.length - 1)];

  function buy(i) {
    const it = Z.shopItems[i];
    if (maxed(it)) { Z.audio.nope(); msg = { text: '¡Ya lo tienes!', t: 1.4 }; return; }
    if (Z.save.coins < price(it)) { Z.audio.nope(); bump[i] = 0.4; msg = { text: '¡Te faltan monedas! Gana más en los jardines', t: 2 }; return; }
    Z.net.track('buy', { item: it.id, price: price(it), level: owned(it) + 1 });
    Z.save.coins -= price(it);
    Z.save.owned[it.id] = owned(it) + 1;
    Z.persist();
    Z.audio.buy();
    msg = { text: '¡Compraste ' + it.name + '!', t: 1.8, good: true };
  }

  function exit() { Z.audio.click(); Z.go('map', { fromShop: true }); }

  function update(dt) {
    if (msg) { msg.t -= dt; if (msg.t <= 0) msg = null; }
    for (const k in bump) bump[k] = Math.max(0, bump[k] - dt);
    const n = Z.shopItems.length;
    if (Z.just.has('left')) sel = Math.max(0, sel - 1);
    if (Z.just.has('right')) sel = Math.min(n, sel + 1);
    if (Z.just.has('down')) sel = n;
    if (Z.just.has('up') && sel === n) sel = 0;
    let act = Z.tappedButton();
    if (!act && Z.just.has('ok')) act = sel === n ? 'exit' : 'item' + sel;
    if (!act && Z.just.has('back')) act = 'exit';
    if (act === 'exit') exit();
    else if (act && act.startsWith('item')) { sel = +act.slice(4); buy(sel); }
  }

  function draw() {
    const touch = Z.isTouch();
    // pared de madera
    ctx.fillStyle = '#c98f5a'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(0,0,0,0.15)'; ctx.lineWidth = 3;
    for (let y = 30; y < H; y += 44) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    // toldo
    for (let k = 0; k < 13; k++) {
      Z.ink(4); ctx.fillStyle = k % 2 ? '#fff6dc' : '#e2524f';
      ctx.beginPath(); ctx.moveTo(k * 80 - 10, -5); ctx.lineTo(k * 80 + 70, -5); ctx.lineTo(k * 80 + 70, 40); ctx.arc(k * 80 + 30, 40, 40, 0, Math.PI); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    Z.text('TIENDA DE PODERES', W / 2, 105, 40, '#ffd54f');
    Z.ink(4); Z.rrect(12, 12, 130, 40, 12, 'rgba(27,27,27,0.55)');
    Z.coinCounter(18, 32);

    // mostrador
    Z.ink(5); ctx.fillStyle = '#8a5a3c'; ctx.fillRect(-10, 400, W + 20, 30); ctx.strokeRect(-10, 400, W + 20, 30);

    const n = Z.shopItems.length, cw = 196, gap = 22, x0 = (W - (n * cw + (n - 1) * gap)) / 2;
    Z.shopItems.forEach((it, i) => {
      const x = x0 + i * (cw + gap), y = 140, h = 250;
      const shake = bump[i] ? Math.sin(Z.time * 60) * 6 : 0;
      const isSel = !touch && sel === i, have = maxed(it), can = Z.save.coins >= price(it);
      ctx.save(); ctx.translate(shake, isSel ? -6 : 0);
      if (isSel) { ctx.lineWidth = 10; ctx.strokeStyle = '#fff6dc'; Z.rrectPath(x - 5, y - 5, cw + 10, h + 10, 22); ctx.stroke(); }
      Z.ink(4); Z.rrect(x, y, cw, h, 18, have ? '#d8eec8' : '#fff1cf');
      icon(it.id, x + cw / 2, y + 72);
      Z.text(it.name, x + cw / 2, y + 140, 19, '#fff6dc');
      ctx.font = 'bold 15px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = INK;
      ctx.fillText(it.desc, x + cw / 2, y + 168);
      if (it.max > 1) ctx.fillText(`Tienes ${owned(it)} de ${it.max}`, x + cw / 2, y + 188);
      if (have) Z.text('¡LO TIENES!', x + cw / 2, y + 222, 22, '#7cc35c');
      else {
        Z.drawCoin(x + cw / 2 - 30, y + 222, 14, 1);
        Z.text(String(price(it)), x + cw / 2 + 6, y + 223, 30, can ? '#ffcf3f' : '#d98a80', 'left');
      }
      ctx.restore();
      Z.buttons.push({ id: 'item' + i, x, y, w: cw, h });
    });

    Z.button('exit', W / 2 - 110, 448, 220, 62, 'Salir', { color: '#a99f86', selected: !touch && sel === n });
    if (msg) Z.text(msg.text, W / 2, 425, 22, msg.good ? '#9ccc65' : '#fff6dc');
  }

  Z.scenes.shop = {
    enter() { sel = 0; msg = null; bump = {}; Z.onHome = exit; },
    update,
    draw,
  };
})();
