// Tienda de poderes: se compran con las monedas que se ganan en las peleas.
// Los poderes son provisionales: mi hijo puede inventar otros.
'use strict';
(() => {
  const { W, H, INK, ctx } = Z;

  Z.shopItems = [
    { id: 'heart', name: 'Corazón extra', desc: '+1 corazón', max: 3, price: [3, 5, 8] },
    { id: 'rapid', name: 'Cerebros rápidos', desc: 'Dispara más rápido', max: 1, price: [5] },
    { id: 'double', name: 'Cerebro doble', desc: 'Dispara 2 cerebros', max: 1, price: [8] },
    { id: 'big', name: 'Cerebro gigante', desc: 'Más grande y fuerte', max: 1, price: [10] },
    { id: 'lid', name: 'Tapa de basura', desc: 'Para un golpe; vuelve en 12 s', max: 1, price: [8] },
    { id: 'sneakers', name: 'Tenis saltarines', desc: 'Doble salto en el aire', max: 1, price: [9] },
    { id: 'bandage', name: 'Vendas de momia', desc: 'Con 1 corazón: +2 (1 vez)', max: 1, price: [10] },
  ];
  const PER_ROW = 4;

  function icon(id, x, y) {
    if (id === 'heart') { Z.drawHeart(x, y, 64); Z.text('+1', x + 38, y - 26, 26, '#fff6dc'); }
    else if (id === 'rapid') {
      Z.ink(4); ctx.beginPath();
      for (let k = 0; k < 3; k++) { ctx.moveTo(x - 60 + k * 6, y - 14 + k * 14); ctx.lineTo(x - 26 + k * 6, y - 14 + k * 14); }
      ctx.stroke();
      Z.drawBrain(x + 10, y, Z.time * 6, 2.3);
    } else if (id === 'double') { Z.drawBrain(x - 4, y - 18, Z.time * 5, 1.8); Z.drawBrain(x + 6, y + 20, Z.time * 5 + 1, 1.8); }
    else if (id === 'big') Z.drawBrain(x, y, Z.time * 3, 3.6);
    else if (id === 'lid') Z.drawLid(x, y, 1.9, Math.sin(Z.time * 2) * 0.15);
    else if (id === 'sneakers') {
      const b = Math.abs(Math.sin(Z.time * 4)) * 10;
      Z.drawSneaker(x - 4, y + 18 - b, 2.6);
      Z.ink(3); ctx.beginPath(); ctx.moveTo(x - 44, y + 34); ctx.lineTo(x - 56, y + 40); ctx.moveTo(x + 34, y + 34); ctx.lineTo(x + 46, y + 40); ctx.stroke();
    } else if (id === 'bandage') Z.drawBandage(x, y, 1.6);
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
    if (Z.just.has('down')) sel = sel === n ? n : sel < PER_ROW ? Math.min(n - 1, sel + PER_ROW) : n;
    if (Z.just.has('up')) sel = sel === n ? PER_ROW : sel >= PER_ROW ? sel - PER_ROW : sel;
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
    if (msg) Z.text(msg.text, W / 2, 100, 28, msg.good ? '#9ccc65' : '#fff6dc'); // el aviso ocupa el lugar del título
    else Z.text('TIENDA DE PODERES', W / 2, 100, 36, '#ffd54f');
    Z.ink(4); Z.rrect(12, 12, 130, 40, 12, 'rgba(27,27,27,0.55)');
    Z.coinCounter(18, 32);

    // mostrador
    Z.ink(5); ctx.fillStyle = '#8a5a3c'; ctx.fillRect(-10, 440, W + 20, 30); ctx.strokeRect(-10, 440, W + 20, 30);

    // dos filas de tarjetas
    const n = Z.shopItems.length, cw = 200, h = 150, gap = 18;
    Z.shopItems.forEach((it, i) => {
      const row = i < PER_ROW ? 0 : 1, inRow = row ? n - PER_ROW : Math.min(n, PER_ROW), col = i - row * PER_ROW;
      const x = (W - (inRow * cw + (inRow - 1) * gap)) / 2 + col * (cw + gap), y = 128 + row * (h + 12);
      const shake = bump[i] ? Math.sin(Z.time * 60) * 6 : 0;
      const isSel = !touch && sel === i, have = maxed(it), can = Z.save.coins >= price(it);
      ctx.save(); ctx.translate(shake, isSel ? -6 : 0);
      if (isSel) { ctx.lineWidth = 10; ctx.strokeStyle = '#fff6dc'; Z.rrectPath(x - 5, y - 5, cw + 10, h + 10, 22); ctx.stroke(); }
      Z.ink(4); Z.rrect(x, y, cw, h, 18, have ? '#d8eec8' : '#fff1cf');
      ctx.save(); ctx.translate(x + cw / 2, y + 44); ctx.scale(0.6, 0.6); icon(it.id, 0, 0); ctx.restore();
      Z.text(it.name, x + cw / 2, y + 90, 18, '#fff6dc');
      ctx.font = 'bold 13px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = INK;
      ctx.fillText(it.max > 1 ? `${it.desc} · tienes ${owned(it)} de ${it.max}` : it.desc, x + cw / 2, y + 111);
      if (have) Z.text('¡LO TIENES!', x + cw / 2, y + 133, 20, '#7cc35c');
      else {
        Z.drawCoin(x + cw / 2 - 26, y + 133, 12, 1);
        Z.text(String(price(it)), x + cw / 2 + 6, y + 134, 26, can ? '#ffcf3f' : '#d98a80', 'left');
      }
      ctx.restore();
      Z.buttons.push({ id: 'item' + i, x, y, w: cw, h });
    });

    Z.button('exit', W / 2 - 110, 476, 220, 54, 'Salir', { color: '#a99f86', selected: !touch && sel === n });  }

  Z.scenes.shop = {
    enter() { sel = 0; msg = null; bump = {}; Z.onHome = exit; },
    update,
    draw,
  };
})();
