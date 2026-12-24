import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import jwt from 'jsonwebtoken';

export function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  return { salt, hash: scryptSync(password, salt, 64).toString('hex') };
}

export function verifyPassword(password, user) {
  const actual = scryptSync(password, user.salt, 64);
  const expected = Buffer.from(user.hash, 'hex');
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export function issueToken(id, secret) {
  return jwt.sign({ sub: String(id) }, secret, {
    algorithm: 'HS256',
    expiresIn: '30m'
  });
}

export function auth(secret) {
  return (req, res, next) => {
    const header = req.get('authorization') || '';
    if (!header.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Потрібен вхід' });
    }
    try {
      const claims = jwt.verify(header.slice(7), secret, {
        algorithms: ['HS256']
      });
      req.userId = Number(claims.sub);
      if (!Number.isSafeInteger(req.userId) || req.userId < 1) {
        throw new Error('Invalid subject');
      }
      next();
    } catch {
      res.status(401).json({ error: 'Недійсний токен' });
    }
  };
}
