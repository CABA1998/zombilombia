// Registros en la base de datos: jugador anónimo por dispositivo, eventos de juego y copia del progreso.
// No guarda datos personales: solo un código al azar por dispositivo.
// Si no hay internet o la API no está configurada, el juego sigue igual y no muestra errores.
'use strict';
(() => {
  const API = (window.ZOMBILOMBIA_API || '').replace(/\/+$/, '');
  const ID_KEY = 'zombilombia-device';

  let deviceId;
  try {
    deviceId = localStorage.getItem(ID_KEY);
    if (!deviceId) {
      deviceId = (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12));
      localStorage.setItem(ID_KEY, deviceId);
    }
  } catch (e) {
    deviceId = 'tmp-' + Math.random().toString(36).slice(2, 12);
  }

  // text/plain evita la consulta previa de CORS; la Lambda lee el JSON igual
  const send = (path, method, body) => {
    if (!API) return;
    try {
      fetch(API + path, { method, headers: { 'content-type': 'text/plain' }, body: JSON.stringify(body), keepalive: true }).catch(() => {});
    } catch (e) { /* sin red */ }
  };

  const queue = [];
  let timer = null;
  // Si hay un niño elegido en la página de minijuegos, los registros y el progreso van a su perfil
  const hub = Z.hub;
  const who = hub ? { code: hub.code, profileId: hub.player.id, game: 'zombilombia' } : { game: 'zombilombia' };

  function flush() {
    clearTimeout(timer); timer = null;
    while (queue.length) send('/events', 'POST', { deviceId, ...who, events: queue.splice(0, 25) });
  }
  function track(type, data = {}) {
    if (!API) return;
    queue.push({ type, at: Date.now(), ...data });
    if (queue.length >= 20) flush();
    else if (!timer) timer = setTimeout(flush, 4000);
  }

  let saveTimer = null;
  function pushSave() {
    if (!API) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      if (hub) send('/saves', 'PUT', { ...who, save: Z.save });
      else send('/save', 'PUT', { deviceId, save: Z.save });
    }, 1500);
  }
  const persist = Z.persist;
  Z.persist = () => { persist(); pushSave(); };

  // Al abrir: traer el progreso del niño desde la nube (por si jugó en otro dispositivo); gana el más reciente
  if (API && hub) {
    fetch(API + '/saves/get', { method: 'POST', headers: { 'content-type': 'text/plain' }, body: JSON.stringify(who) })
      .then(r => (r.ok ? r.json() : null))
      .then(r => {
        const cloud = r && r.save;
        if (cloud && (cloud.t || 0) > (Z.save.t || 0)) Z.loadSave(cloud);
        else if (!cloud && Z.save.t) pushSave();   // primera vez en la nube: subir lo que hay aquí
      })
      .catch(() => {});
  }

  addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });

  Z.net = { deviceId, track, flush, enabled: !!API };
  track('session', { touch: Z.isTouch(), w: innerWidth, h: innerHeight, lang: navigator.language || '' });
})();
