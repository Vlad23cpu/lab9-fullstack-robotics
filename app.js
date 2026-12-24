import express from 'express';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { hashPassword, verifyPassword, issueToken, auth } from './auth.js';

const VALID_AVAILABILITY = ['in_stock', 'reserved', 'out_of_stock'];

export function createApp(db, secret) {
  if (!secret || secret.length < 32) {
    throw new Error('JWT_SECRET required (min 32 chars)');
  }

  const app = express();
  app.use(helmet());
  app.use(express.json({ limit: '16kb' }));
  app.use(express.static('public'));
  app.use('/api/auth', rateLimit({ windowMs: 60_000, limit: 30 }));

  function parseCredentials(body) {
    const { email, password } = body || {};
    if (
      typeof email !== 'string' ||
      email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      typeof password !== 'string' ||
      password.length < 12 ||
      password.length > 128
    ) {
      return null;
    }
    return { email: email.trim().toLowerCase(), password };
  }

  function validateKit(name, platform, quantity, availability) {
    if (typeof name !== 'string' || name.trim().length < 3 || name.trim().length > 120) {
      return 'Назва набору має містити 3–120 символів';
    }
    if (typeof platform !== 'string' || platform.trim().length < 2 || platform.trim().length > 60) {
      return 'Платформа має містити 2–60 символів';
    }
    if (typeof quantity !== 'number' || !Number.isInteger(quantity) || quantity < 0 || quantity > 500) {
      return 'Кількість має бути цілим числом від 0 до 500';
    }
    if (!VALID_AVAILABILITY.includes(availability)) {
      return 'Некоректний статус наявності';
    }
    return null;
  }

  app.post('/api/auth/register', (req, res) => {
    const creds = parseCredentials(req.body);
    if (!creds) {
      return res.status(400).json({ error: 'Некоректний email або пароль (від 12 символів)' });
    }
    const { salt, hash } = hashPassword(creds.password);
    const result = db
      .prepare('INSERT OR IGNORE INTO users(email, salt, hash) VALUES (?, ?, ?)')
      .run(creds.email, salt, hash);

    if (!result.changes) {
      return res.status(409).json({ error: 'Email уже зайнято' });
    }
    res.status(201).json({ id: Number(result.lastInsertRowid) });
  });

  app.post('/api/auth/login', (req, res) => {
    const creds = parseCredentials(req.body);
    if (!creds) {
      return res.status(400).json({ error: 'Некоректні облікові дані' });
    }
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(creds.email);
    if (!user || !verifyPassword(creds.password, user)) {
      return res.status(401).json({ error: 'Невірний email або пароль' });
    }
    res.json({ token: issueToken(user.id, secret) });
  });

  app.use('/api/kits', auth(secret));

  const fields = 'id, name, platform, quantity, availability, created_at';
  const getKit = db.prepare(`SELECT ${fields} FROM kits WHERE id = ? AND owner_id = ?`);

  app.get('/api/kits', (req, res) => {
    const rows = db
      .prepare(`SELECT ${fields} FROM kits WHERE owner_id = ? ORDER BY id DESC`)
      .all(req.userId);
    res.json(rows);
  });

  app.get('/api/kits/:id', (req, res) => {
    const row = getKit.get(req.params.id, req.userId);
    if (!row) return res.sendStatus(404);
    res.json(row);
  });

  app.post('/api/kits', (req, res) => {
    const {
      name,
      platform,
      quantity = 1,
      availability = quantity > 0 ? 'in_stock' : 'out_of_stock'
    } = req.body || {};

    const error = validateKit(name, platform, Number(quantity), availability);
    if (error) return res.status(400).json({ error });

    const r = db
      .prepare(
        'INSERT INTO kits(owner_id, name, platform, quantity, availability) VALUES (?, ?, ?, ?, ?)'
      )
      .run(req.userId, name.trim(), platform.trim(), Number(quantity), availability);

    res.status(201).json(getKit.get(r.lastInsertRowid, req.userId));
  });

  app.patch('/api/kits/:id', (req, res) => {
    const current = getKit.get(req.params.id, req.userId);
    if (!current) return res.sendStatus(404);

    const nextName = req.body?.name ?? current.name;
    const nextPlatform = req.body?.platform ?? current.platform;
    const nextQty = req.body?.quantity !== undefined ? Number(req.body.quantity) : current.quantity;
    const nextAvail = req.body?.availability ?? current.availability;

    const error = validateKit(nextName, nextPlatform, nextQty, nextAvail);
    if (error) return res.status(400).json({ error });

    db.prepare(
      'UPDATE kits SET name = ?, platform = ?, quantity = ?, availability = ? WHERE id = ? AND owner_id = ?'
    ).run(nextName.trim(), nextPlatform.trim(), nextQty, nextAvail, current.id, req.userId);

    res.json(getKit.get(current.id, req.userId));
  });

  app.delete('/api/kits/:id', (req, res) => {
    const r = db
      .prepare('DELETE FROM kits WHERE id = ? AND owner_id = ?')
      .run(req.params.id, req.userId);
    res.sendStatus(r.changes ? 204 : 404);
  });

  app.use('/api', (req, res) => {
    res.status(404).json({ error: 'Маршрут не знайдено' });
  });

  app.use((err, req, res, next) => {
    if (err.status === 400 || err.status === 413) {
      return res.status(err.status).json({ error: 'Некоректний запит' });
    }
    console.error(err);
    res.status(500).json({ error: 'Внутрішня помилка сервера' });
  });

  return app;
}
