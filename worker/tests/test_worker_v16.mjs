import { webcrypto } from 'node:crypto';
globalThis.crypto ??= webcrypto;
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  handlePublicJobsCached,
  handlePollerDiff,
  runScheduledD1Prune,
  purgePublicJobsCache,
  timingSafeEqualAsync,
  isValidIngestAuth,
  normalizeVanishedIdentifiers,
  MAX_VANISHED_PER_CALL,
} from '../worker_v16_d1_optimization_patch.mjs';

function makeMockCache() {
  const store = new Map();
  return {
    store,
    async match(req) {
      const key = typeof req === 'string' ? req : req.url;
      const val = store.get(key);
      return val ? val.clone() : undefined;
    },
    async put(req, res) {
      const key = typeof req === 'string' ? req : req.url;
      store.set(key, res.clone());
    },
    async delete(req) {
      const key = typeof req === 'string' ? req : req.url;
      return store.delete(key);
    },
  };
}

function makeMockDB({ jobs = [], activeCount = 100 } = {}) {
  const queries = [];
  const batches = [];
  return {
    queries,
    batches,
    prepare(sql) {
      return {
        sql,
        args: [],
        bind(...args) {
          this.args = args;
          return this;
        },
        async all() {
          queries.push({ sql, args: this.args });
          return { results: jobs };
        },
        async first() {
          queries.push({ sql, args: this.args });
          return { cnt: activeCount };
        },
      };
    },
    async batch(stmts) {
      batches.push(stmts.map((s) => ({ sql: s.sql, args: s.args })));
      return stmts.map(() => ({ success: true, meta: { changes: 1 } }));
    },
  };
}

test('timingSafeEqualAsync handles equal, unequal, and different-length strings', async () => {
  assert.equal(await timingSafeEqualAsync('secret-token-123', 'secret-token-123'), true);
  assert.equal(await timingSafeEqualAsync('secret-token-123', 'secret-token-124'), false);
  assert.equal(await timingSafeEqualAsync('short', 'much-longer-token'), false);
  assert.equal(await timingSafeEqualAsync('', ''), false);
});

test('isValidIngestAuth accepts either INGEST_KEY or INGEST_TOKEN in dual-secret mode', async () => {
  const env = { INGEST_KEY: 'live-key-abc', INGEST_TOKEN: 'rotated-tok-xyz' };
  const rOldKey = new Request('https://radar.example.dev/api/poller/diff', {
    headers: { 'X-Ingest-Key': 'live-key-abc' },
  });
  const rNewTok = new Request('https://radar.example.dev/api/poller/diff', {
    headers: { Authorization: 'Bearer rotated-tok-xyz' },
  });
  const rBad = new Request('https://radar.example.dev/api/poller/diff', {
    headers: { Authorization: 'Bearer wrong-token' },
  });
  assert.equal(await isValidIngestAuth(rOldKey, env), true);
  assert.equal(await isValidIngestAuth(rNewTok, env), true);
  assert.equal(await isValidIngestAuth(rBad, env), false);
});

test('handlePublicJobsCached uses live publish_status schema, isolates CORS, and gates ?nocache=1', async () => {
  const cache = makeMockCache();
  const db = makeMockDB({
    jobs: [{ id: 'j1', title: 'Junior SWE', publish_status: 'published', freshness: 'חדש: 24 שעות' }],
  });
  const env = { DB: db, INGEST_KEY: 'super-secret' };

  const reqA = new Request('https://radar.example.dev/api/jobs/public?rand=999');
  const resA = await handlePublicJobsCached(
    reqA,
    env,
    null,
    {
      'Access-Control-Allow-Origin': 'https://origin-a.example',
      'Cache-Control': 'no-store',
    },
    cache
  );

  assert.equal(resA.headers.get('X-Cache-Status'), 'MISS');
  assert.equal(resA.headers.get('Access-Control-Allow-Origin'), 'https://origin-a.example');
  assert.equal(resA.headers.get('Cache-Control'), 'public, max-age=300');
  assert.equal(db.queries.length, 1);
  assert.match(db.queries[0].sql, /publish_status = 'published'/);
  assert.doesNotMatch(db.queries[0].sql, /NOT LIKE/i);
  assert.doesNotMatch(db.queries[0].sql, /COALESCE\(NULLIF/i);

  const stored = cache.store.get('https://radar.example.dev/api/jobs/public');
  assert.ok(stored, 'Canonical cache key must be stored');
  assert.equal(stored.headers.get('Access-Control-Allow-Origin'), null);

  const reqB = new Request('https://radar.example.dev/api/jobs/public?nocache=1');
  const resB = await handlePublicJobsCached(
    reqB,
    env,
    null,
    { 'Access-Control-Allow-Origin': 'https://origin-b.example' },
    cache
  );
  assert.equal(resB.headers.get('X-Cache-Status'), 'HIT');
  assert.equal(resB.headers.get('Access-Control-Allow-Origin'), 'https://origin-b.example');
  assert.equal(db.queries.length, 1);

  const reqAuth = new Request('https://radar.example.dev/api/jobs/public?nocache=1', {
    headers: { Authorization: 'Bearer super-secret' },
  });
  const resAuth = await handlePublicJobsCached(reqAuth, env, null, {}, cache);
  assert.equal(resAuth.headers.get('X-Cache-Status'), 'BYPASS');
  assert.equal(db.queries.length, 2);
});

test('handlePollerDiff accepts string & object vanished_jobs, enforces circuit breaker, batch write, and cache purge', async () => {
  const cache = makeMockCache();
  await cache.put(
    new Request('https://radar.example.dev/api/jobs/public'),
    new Response('{}', { status: 200 })
  );

  const db = makeMockDB({ activeCount: 100 });
  const env = { DB: db, INGEST_KEY: 'super-secret' };

  const r401 = await handlePollerDiff(
    new Request('https://radar.example.dev/api/poller/diff', {
      method: 'POST',
      body: JSON.stringify({ vanished_jobs: ['j1'] }),
    }),
    env,
    {},
    cache
  );
  assert.equal(r401.status, 401);

  const r400 = await handlePollerDiff(
    new Request('https://radar.example.dev/api/poller/diff', {
      method: 'POST',
      headers: { Authorization: 'Bearer super-secret' },
      body: JSON.stringify({ vanished_jobs: 'not-an-array' }),
    }),
    env,
    {},
    cache
  );
  assert.equal(r400.status, 400);

  const many = Array.from({ length: 60 }, (_, i) => `job_${i}`);
  const r409 = await handlePollerDiff(
    new Request('https://radar.example.dev/api/poller/diff', {
      method: 'POST',
      headers: { Authorization: 'Bearer super-secret' },
      body: JSON.stringify({ vanished_jobs: many }),
    }),
    env,
    {},
    cache
  );
  assert.equal(r409.status, 409);

  const r200 = await handlePollerDiff(
    new Request('https://radar.example.dev/api/poller/diff', {
      method: 'POST',
      headers: { 'X-Ingest-Key': 'super-secret' },
      body: JSON.stringify({
        vanished_jobs: ['j1', 'j1', { id: 'j2', url: 'https://example.com/j2' }, ''],
      }),
    }),
    env,
    {},
    cache
  );
  assert.equal(r200.status, 200);
  const body = await r200.json();
  assert.equal(body.closed, 2);
  assert.equal(db.batches.length, 1);
  assert.equal(db.batches[0].length, 2);
  assert.match(db.batches[0][0].sql, /publish_status = 'archived'/);
  assert.equal(cache.store.size, 0);
});

test('normalizeVanishedIdentifiers deduplicates and caps at MAX_VANISHED_PER_CALL', () => {
  const input = Array.from({ length: MAX_VANISHED_PER_CALL + 50 }, (_, i) => ({ id: `id_${i}` }));
  const out = normalizeVanishedIdentifiers(input);
  assert.equal(out.length, MAX_VANISHED_PER_CALL);
});

test('runScheduledD1Prune batches live-schema updates and purges cache', async () => {
  const cache = makeMockCache();
  await cache.put(
    new Request('https://radar.example.dev/api/jobs/public'),
    new Response('{}', { status: 200 })
  );
  const db = makeMockDB();
  const res = await runScheduledD1Prune(
    { DB: db },
    'https://radar.example.dev',
    cache
  );
  assert.equal(res.ok, true);
  assert.equal(db.batches.length, 1);
  assert.equal(db.batches[0].length, 2);
  assert.match(db.batches[0][0].sql, /is_direct_ats = 1/);
  assert.match(db.batches[0][1].sql, /is_direct_ats = 0/);
  assert.equal(cache.store.size, 0);
});

test('purgePublicJobsCache handles missing cache gracefully', async () => {
  assert.equal(await purgePublicJobsCache('https://radar.example.dev', null), false);
  assert.equal(MAX_VANISHED_PER_CALL, 500);
});
