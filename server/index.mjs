// API de los minijuegos de carlosb.dev (empezó con Zombilombia). Corre en AWS Lambda con una
// Function URL pública y guarda en MongoDB Atlas.
//
// Familias y perfiles (sin correos ni contraseñas: un código de familia y un PIN de papá/mamá):
//   POST /families              { pin }                                  crea familia → { code, profiles: [] }
//   POST /families/open         { code }                                 perfiles de la familia
//   POST /families/pin          { code, pin }                            comprueba el PIN
//   POST /profiles              { code, pin, nickname, avatar }          crea un perfil
//   POST /profiles/update       { code, pin, profileId, nickname, avatar }
//   POST /profiles/delete       { code, pin, profileId }
// Progreso por niño y por juego:
//   POST /saves/get             { code, profileId, game }                → { save }
//   PUT  /saves                 { code, profileId, game, save }
// Registros:
//   POST /events                { deviceId, code?, profileId?, game?, events: [...] }
//   PUT  /save, GET /save       copia del progreso de un dispositivo anónimo (sin familia)
//   GET  /stats                 resumen por jefe (sin apodos)
//   GET  /health
//
// El código de familia se guarda como hash (sha256) y el PIN con scrypt + sal. Hay límites de
// intentos por IP (códigos) y por familia (PIN) para que no se puedan adivinar.
import { MongoClient } from 'mongodb';
import { createHash, randomBytes, randomInt, scryptSync, timingSafeEqual } from 'node:crypto';

const DB_NAME = process.env.MONGODB_DB || 'zombilombia';
const ID = /^[A-Za-z0-9-]{8,64}$/;
const GAME = /^[a-z0-9-]{2,32}$/;
const TYPES = new Set(['session', 'fight_start', 'fight_end', 'buy']);
const AVATARS = new Set(['zombie', 'robot', 'dino', 'cat', 'astronaut', 'monster', 'ghost', 'pumpkin']);
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // sin 0/O, 1/I/L
const MAX_PROFILES = 10;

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
          d.collection('events').createIndex({ profileId: 1, at: -1 }),
          d.collection('families').createIndex({ codeHash: 1 }, { unique: true }),
          d.collection('profiles').createIndex({ familyId: 1 }),
          d.collection('limits').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
        ]);
        return d;
      })
      .catch(err => { dbPromise = null; throw err; });
  }
  return dbPromise;
}

const json = (statusCode, body) => ({ statusCode, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
const fail = (statusCode, error) => json(statusCode, { error });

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

// ---------------------------------------------------------------- Familias, códigos y PIN
const normCode = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const hashCode = c => createHash('sha256').update('carlosb-games:' + normCode(c)).digest('hex');
function newCode() {
  let s = '';
  for (let i = 0; i < 8; i++) s += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return s.slice(0, 4) + '-' + s.slice(4);
}
const validPin = p => /^\d{4}$/.test(String(p || ''));
function hashPin(pin, salt) { return scryptSync(String(pin), salt, 32).toString('hex'); }
function pinMatches(fam, pin) {
  if (!validPin(pin)) return false;
  const a = Buffer.from(hashPin(pin, fam.pinSalt), 'hex'), b = Buffer.from(fam.pinHash, 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}
function cleanNickname(n) {
  return String(n || '').replace(/[\u0000-\u001f<>{}$\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, 14).trim();
}
const publicProfile = p => ({ id: p._id, nickname: p.nickname, avatar: p.avatar });

// Límite de intentos: cuenta fallos por clave en una ventana de tiempo
async function limited(d, key, max) {
  const doc = await d.collection('limits').findOne({ _id: key });
  return doc && doc.n >= max;
}
async function bump(d, key, windowMs) {
  await d.collection('limits').updateOne(
    { _id: key },
    { $inc: { n: 1 }, $setOnInsert: { expiresAt: new Date(Date.now() + windowMs) } },
    { upsert: true });
}

async function familyByCode(d, code, ip) {
  if (await limited(d, 'code:' + ip, 30)) return { error: fail(429, 'too many attempts') };
  const fam = normCode(code).length === 8 ? await d.collection('families').findOne({ codeHash: hashCode(code) }) : null;
  if (!fam) { await bump(d, 'code:' + ip, 3600e3); return { error: fail(404, 'family not found') }; }
  return { fam };
}
async function checkPin(d, fam, pin) {
  const key = 'pin:' + fam._id;
  if (await limited(d, key, 8)) return fail(429, 'pin locked');
  if (!pinMatches(fam, pin)) { await bump(d, key, 15 * 60e3); return fail(403, 'wrong pin'); }
  return null;
}
async function listProfiles(d, familyId) {
  const rows = await d.collection('profiles').find({ familyId }).sort({ createdAt: 1 }).toArray();
  return rows.map(publicProfile);
}

// ---------------------------------------------------------------- Rutas
export const handler = async event => {
  const method = event.requestContext?.http?.method || 'GET';
  const path = (event.rawPath || '/').replace(/\/+$/, '') || '/';
  const ip = event.requestContext?.http?.sourceIp || 'unknown';
  if (method === 'OPTIONS') return { statusCode: 204 };

  let body = {};
  if (event.body) {
    const raw = event.isBase64Encoded ? Buffer.from(event.body, 'base64').toString('utf8') : event.body;
    if (raw.length > 32000) return fail(413, 'too large');
    try { body = JSON.parse(raw); } catch { return fail(400, 'bad json'); }
    if (!body || typeof body !== 'object') return fail(400, 'bad json');
  }

  try {
    if (method === 'GET' && path === '/health') return json(200, { ok: true });
    const d = await db();
    const now = new Date();

    // ---- familias
    if (method === 'POST' && path === '/families') {
      if (!validPin(body.pin)) return fail(400, 'pin must be 4 digits');
      if (await limited(d, 'newfam:' + ip, 10)) return fail(429, 'too many families');
      await bump(d, 'newfam:' + ip, 3600e3);
      const salt = randomBytes(16).toString('hex');
      for (let tries = 0; tries < 5; tries++) {
        const code = newCode();
        try {
          await d.collection('families').insertOne({
            _id: randomBytes(12).toString('hex'), codeHash: hashCode(code),
            pinSalt: salt, pinHash: hashPin(body.pin, salt), createdAt: now,
          });
          return json(200, { code, profiles: [] });
        } catch (e) { if (e.code !== 11000) throw e; } // código repetido: probar otro
      }
      return fail(500, 'could not create family');
    }

    if (method === 'POST' && path === '/families/open') {
      const { fam, error } = await familyByCode(d, body.code, ip);
      if (error) return error;
      return json(200, { code: body.code, profiles: await listProfiles(d, fam._id) });
    }

    if (method === 'POST' && path === '/families/pin') {
      const { fam, error } = await familyByCode(d, body.code, ip);
      if (error) return error;
      return (await checkPin(d, fam, body.pin)) || json(200, { ok: true });
    }

    // ---- perfiles (todo requiere PIN)
    if (method === 'POST' && (path === '/profiles' || path === '/profiles/update' || path === '/profiles/delete')) {
      const { fam, error } = await familyByCode(d, body.code, ip);
      if (error) return error;
      const pinErr = await checkPin(d, fam, body.pin);
      if (pinErr) return pinErr;
      const profiles = d.collection('profiles');

      if (path === '/profiles/delete') {
        if (!ID.test(body.profileId || '')) return fail(400, 'profileId');
        await profiles.deleteOne({ _id: body.profileId, familyId: fam._id });
        await d.collection('saves').deleteMany({ profileId: body.profileId, familyId: fam._id });
        return json(200, { profiles: await listProfiles(d, fam._id) });
      }

      const nickname = cleanNickname(body.nickname);
      if (!nickname) return fail(400, 'nickname');
      if (!AVATARS.has(body.avatar)) return fail(400, 'avatar');

      if (path === '/profiles') {
        if (await profiles.countDocuments({ familyId: fam._id }) >= MAX_PROFILES) return fail(400, 'too many profiles');
        await profiles.insertOne({ _id: randomBytes(10).toString('hex'), familyId: fam._id, nickname, avatar: body.avatar, createdAt: now });
      } else {
        if (!ID.test(body.profileId || '')) return fail(400, 'profileId');
        const r = await profiles.updateOne({ _id: body.profileId, familyId: fam._id }, { $set: { nickname, avatar: body.avatar } });
        if (!r.matchedCount) return fail(404, 'profile not found');
      }
      return json(200, { profiles: await listProfiles(d, fam._id) });
    }

    // ---- progreso por niño y juego
    if ((method === 'POST' && path === '/saves/get') || (method === 'PUT' && path === '/saves')) {
      if (!GAME.test(body.game || '') || !ID.test(body.profileId || '')) return fail(400, 'game/profileId');
      const { fam, error } = await familyByCode(d, body.code, ip);
      if (error) return error;
      const profile = await d.collection('profiles').findOne({ _id: body.profileId, familyId: fam._id });
      if (!profile) return fail(404, 'profile not found');
      const _id = body.profileId + ':' + body.game;
      if (method === 'PUT') {
        await d.collection('saves').updateOne(
          { _id },
          { $set: { familyId: fam._id, profileId: body.profileId, game: body.game, save: clean(body.save), updatedAt: now } },
          { upsert: true });
        return json(200, { ok: true });
      }
      const s = await d.collection('saves').findOne({ _id });
      return json(200, { save: s?.save || null });
    }

    // ---- registros
    if (method === 'POST' && path === '/events') {
      const id = body.deviceId;
      if (!ID.test(id || '')) return fail(400, 'deviceId');
      const game = GAME.test(body.game || '') ? body.game : 'zombilombia';
      let familyId = null, profileId = null;
      if (body.code && ID.test(body.profileId || '')) {
        const fam = normCode(body.code).length === 8 ? await d.collection('families').findOne({ codeHash: hashCode(body.code) }) : null;
        if (fam && await d.collection('profiles').findOne({ _id: body.profileId, familyId: fam._id }, { projection: { _id: 1 } })) {
          familyId = fam._id; profileId = body.profileId;
        }
      }
      const events = (Array.isArray(body.events) ? body.events : []).slice(0, 25)
        .filter(e => e && TYPES.has(e.type))
        .map(({ type, at, ...rest }) => ({
          deviceId: id, familyId, profileId, game, type,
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
      if (!ID.test(id || '')) return fail(400, 'deviceId');
      await d.collection('players').updateOne(
        { _id: id },
        { $setOnInsert: { firstSeen: now }, $set: { lastSeen: now, save: clean(body.save) } },
        { upsert: true });
      return json(200, { ok: true });
    }

    if (method === 'GET' && path === '/save') {
      const id = event.queryStringParameters?.deviceId;
      if (!ID.test(id || '')) return fail(400, 'deviceId');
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
        families: await d.collection('families').estimatedDocumentCount(),
        profiles: await d.collection('profiles').estimatedDocumentCount(),
        fights: rows.map(r => ({ boss: r._id.boss, result: r._id.result, n: r.n, avgSeconds: Math.round(r.seconds || 0), avgHits: Math.round((r.hits || 0) * 10) / 10 })),
      });
    }

    return fail(404, 'not found');
  } catch (err) {
    console.error(err);
    return fail(500, 'server');
  }
};
