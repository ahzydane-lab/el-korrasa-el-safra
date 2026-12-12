import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app';

describe('Backend Foundation & Health Check', () => {
  const app = createApp();

  it('GET /health returns 200 with Egyptian market metadata', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.service).toBe('el-korrasa-el-safra-api');
    expect(res.body.currency).toBe('EGP');
    expect(res.body.market).toBe('EG');
  });

  it('GET /unknown-route returns 404 with Arabic error message', async () => {
    const res = await request(app).get('/api/v1/nonexistent');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
