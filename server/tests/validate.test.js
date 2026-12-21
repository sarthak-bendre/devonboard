// Phase 2A: the validate middleware, tested on a tiny throwaway Express app.
const express = require('express');
const request = require('supertest');
const { z } = require('zod');
const validate = require('../src/middleware/validate');
const { errorHandler } = require('../src/middleware/errorHandler');

const schema = z.object({
  email: z.email(),
  name: z.string().trim().min(2),
});

const app = express();
app.use(express.json());
app.post('/test', validate({ body: schema }), (req, res) => res.json({ body: req.body }));
app.use(errorHandler);

describe('validate middleware', () => {
  it('returns 400 with field-level errors when the body is invalid', async () => {
    const res = await request(app).post('/test').send({ email: 'not-an-email', name: 'A' });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toBe('Validation failed');
    expect(res.body.errors.map((e) => e.field).sort()).toEqual(['email', 'name']);
  });

  it('replaces req.body with parsed data: trims values and drops unknown fields', async () => {
    const res = await request(app)
      .post('/test')
      .send({ email: 'a@b.com', name: '  Ravi  ', role: 'lead' });

    expect(res.status).toBe(200);
    expect(res.body.body).toEqual({ email: 'a@b.com', name: 'Ravi' });
  });
});
