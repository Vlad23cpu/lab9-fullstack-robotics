import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { openDb } from '../db.js';
import { createApp } from '../app.js';

test('Full-Stack API: auth, validation, CRUD and ownership isolation', async (t) => {
  const db = openDb(':memory:');
  t.after(() => db.close());
  const api = request(createApp(db, 'test-secret-key-'.repeat(3)));

  async function registerAndLogin(email) {
    const body = { email, password: 'DemoPassword2026!' };
    await api.post('/api/auth/register').send(body).expect(201);
    const res = await api.post('/api/auth/login').send(body).expect(200);
    return `Bearer ${res.body.token}`;
  }

  const tokenA = await registerAndLogin('a@chdtu.test');
  const tokenB = await registerAndLogin('b@chdtu.test');

  await t.test('rejects duplicate email with 409', async () => {
    await api
      .post('/api/auth/register')
      .send({ email: 'a@chdtu.test', password: 'DemoPassword2026!' })
      .expect(409);
  });

  await t.test('rejects unauthorized access with 401', async () => {
    await api.get('/api/kits').expect(401);
  });

  await t.test('rejects invalid kit payload with 400', async () => {
    await api
      .post('/api/kits')
      .set('Authorization', tokenA)
      .send({ name: 'ab', platform: 'ESP32', quantity: -5, availability: 'in_stock' })
      .expect(400);
  });

  let createdId;
  await t.test('creates a robotics kit with 201', async () => {
    const res = await api
      .post('/api/kits')
      .set('Authorization', tokenA)
      .send({ name: 'ESP32 Rover', platform: 'ESP32', quantity: 4, availability: 'in_stock' })
      .expect(201);
    createdId = res.body.id;
    assert.equal(res.body.name, 'ESP32 Rover');
    assert.equal(res.body.availability, 'in_stock');
  });

  await t.test('isolates records by owner_id (returns 404 for another user)', async () => {
    await api.get(`/api/kits/${createdId}`).set('Authorization', tokenB).expect(404);
    const listB = await api.get('/api/kits').set('Authorization', tokenB).expect(200);
    assert.deepEqual(listB.body, []);
  });

  await t.test('updates availability and deletes kit', async () => {
    const updated = await api
      .patch(`/api/kits/${createdId}`)
      .set('Authorization', tokenA)
      .send({ quantity: 0, availability: 'out_of_stock' })
      .expect(200);
    assert.equal(updated.body.availability, 'out_of_stock');

    await api.delete(`/api/kits/${createdId}`).set('Authorization', tokenA).expect(204);
    await api.get(`/api/kits/${createdId}`).set('Authorization', tokenA).expect(404);
  });
});
