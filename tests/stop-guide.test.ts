import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { POST } from '../app/api/stop-guide/route';

describe('POST /api/stop-guide', () => {
  const originalKey = process.env.GEMINI_API_KEY;

  beforeEach(() => {
    delete process.env.GEMINI_API_KEY;
  });

  afterEach(() => {
    if (originalKey !== undefined) {
      process.env.GEMINI_API_KEY = originalKey;
    } else {
      delete process.env.GEMINI_API_KEY;
    }
    vi.restoreAllMocks();
  });

  it('rejects empty or oversized city names with 400', async () => {
    const emptyReq = new Request('http://localhost/api/stop-guide', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.0.0.1' },
      body: JSON.stringify({ city: '   ' }),
    });
    const emptyRes = await POST(emptyReq);
    expect(emptyRes.status).toBe(400);

    const longReq = new Request('http://localhost/api/stop-guide', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.0.0.2' },
      body: JSON.stringify({ city: 'a'.repeat(81) }),
    });
    const longRes = await POST(longReq);
    expect(longRes.status).toBe(400);
  });

  it('falls back to curated guide when GEMINI_API_KEY is unset (T-5)', async () => {
    const req = new Request('http://localhost/api/stop-guide', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.0.0.3' },
      body: JSON.stringify({ city: 'Jaipur', duration: '2 nights', travelMode: 'train' }),
    });
    const res = await POST(req);
    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      source: string;
      places: string[];
      foods: string[];
      travelTip: string;
    };
    expect(json.source).toBe('curated');
    expect(json.places.length).toBeGreaterThan(0);
    expect(json.foods.length).toBeGreaterThan(0);
    expect(json.travelTip.length).toBeGreaterThan(0);
  });

  it('falls back gracefully to curated guide when Gemini fetch rejects', async () => {
    process.env.GEMINI_API_KEY = 'dummy-test-key';
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Network down'));

    const req = new Request('http://localhost/api/stop-guide', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.0.0.4' },
      body: JSON.stringify({ city: 'Udaipur' }),
    });
    const res = await POST(req);
    expect(res.status).toBe(200);
    const json = (await res.json()) as { source: string; places: string[] };
    expect(json.source).toBe('curated');
    expect(json.places.some((p) => p.includes('Lake Pichola'))).toBe(true);
  });
});
