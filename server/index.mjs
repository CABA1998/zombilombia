// API de Zombilombia: recibe los registros del juego y los guarda en MongoDB Atlas.
// Corre en AWS Lambda con una Function URL pública. Rutas:
//   POST /events   { deviceId, events: [{ type, at, ...datos }] }   guarda eventos (máx. 25 por envío)
//   PUT  /save     { deviceId, save }                               copia del progreso del dispositivo
//   GET  /save?deviceId=...                                         devuelve esa copia
//   GET  /stats                                                     resumen por jefe (victorias, derrotas, promedios)
//   GET  /health
import { MongoClient } from 'mongodb';

const DB_NAME = process.env.MONGODB_DB || 'zombilombia';
const ID = /^[A-Za-z0-9-]{8,64}$/;
const TYPES = new Set(['session', 'fight_start', 'fight_end', 'buy']);

let dbPromise = null;
function db() {
  if (!dbPromise) {
    dbPromise = new MongoClient(process.env.MONGODB_URI, { maxPoolSize: 3, serverSelectionTimeoutMS: 6000 })
      .connect()
      .then(async client => {
        const d = client.db(DB_NAME);
        await Promise.all([
          d.collection('events').createIndex({ deviceId: 1, at: -1 }),
          d.collection('events').createIndex({ type: 1, 'data.boss': 1 }),
        ]);
        return d;
      })
      .catch(err => { dbPromise = null; throw err; });
  }
  return dbPromise;
}

const json = (statusCode, body) => ({ statusCode, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

// Solo deja pasar datos simples y pequeños (números, textos cortos, objetos poco profundos)
function clean(v, depth = 0) {
  if (v === null || typeof v === 'boolean') return v;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v === 'string') return v.slice(0, 80);
  if (depth > 2) return null;
  if (Array.isArray(v)) return v.slice(0, 20).map(x => clean(x, depth + 1));
  if (typeof v === 'object') {
    const o = {};
    for (const [k, x] of Object.entries(v).slice(0, 30)) if (/^[A-Za-z0-9_]{1,32}$/.test(k)) o[k] = clean(x, depth + 1);
    return o;
  }
  return null;
}

export const handler = async event => {
  const method = event.requestContext?.http?.method || 'GET';
  const path = (event.rawPath || '/').replace(/\/+$/, '') || '/';
  if (method === 'OPTIONS') return { statusCode: 204 };

  let body = {};
  if (event.body) {
    const raw = event.isBase64Encoded ? Buffer.from(event.body, 'base64').toString('utf8') : event.body;
    if (raw.length > 32000) return json(413, { error: 'too large' });
    try { body = JSON.parse(raw); } catch { return json(400, { error: 'bad json' }); }
  }

  try {
    if (method === 'GET' && path === '/health') return json(200, { ok: true });
    const d = await db();
    const now = new Date();

    if (method === 'POST' && path === '/events') {
      const id = body.deviceId;
      if (!ID.test(id || '')) return json(400, { error: 'deviceId' });
      const events = (Array.isArray(body.events) ? body.events : []).slice(0, 25)
        .filter(e => e && TYPES.has(e.type))
        .map(({ type, at, ...rest }) => ({
          deviceId: id, type,
          at: new Date(Number.isFinite(at) ? Math.min(at, Date.now() + 60000) : Date.now()),
          receivedAt: now,
          data: clean(rest),
        }));
      if (events.length) await d.collection('events').insertMany(events, { ordered: false });
      await d.collection('players').updateOne(
        { _id: id },
        { $setOnInsert: { firstSeen: now }, $set: { lastSeen: now }, $inc: { events: events.length } },
        { upsert: true });
      return json(200, { ok: true, saved: events.length });
    }

    if (method === 'PUT' && path === '/save') {
      const id = body.deviceId;
      if (!ID.test(id || '')) return json(400, { error: 'deviceId' });
      await d.collection('players').updateOne(
        { _id: id },
        { $setOnInsert: { firstSeen: now }, $set: { lastSeen: now, save: clean(body.save) } },
        { upsert: true });
      return json(200, { ok: true });
    }

    if (method === 'GET' && path === '/save') {
      const id = event.queryStringParameters?.deviceId;
      if (!ID.test(id || '')) return json(400, { error: 'deviceId' });
      const p = await d.collection('players').findOne({ _id: id }, { projection: { save: 1 } });
      return json(200, { save: p?.save || null });
    }

    if (method === 'GET' && path === '/stats') {
      const rows = await d.collection('events').aggregate([
        { $match: { type: 'fight_end' } },
        { $group: { _id: { boss: '$data.boss', result: '$data.result' }, n: { $sum: 1 }, seconds: { $avg: '$data.seconds' }, hits: { $avg: '$data.hits' } } },
        { $sort: { '_id.boss': 1, '_id.result': 1 } },
      ]).toArray();
      return json(200, {
        players: await d.collection('players').estimatedDocumentCount(),
        fights: rows.map(r => ({ boss: r._id.boss, result: r._id.result, n: r.n, avgSeconds: Math.round(r.seconds || 0), avgHits: Math.round((r.hits || 0) * 10) / 10 })),
      });
    }

    return json(404, { error: 'not found' });
  } catch (err) {
    console.error(err);
    return json(500, { error: 'server' });
  }
};
