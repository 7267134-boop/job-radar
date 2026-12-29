/**
 * Job Radar v16.1 — Cloudflare Worker D1 Quota Optimization & Lifecycle Patch (ESM)
 * ---------------------------------------------------------------------------------
 * Adapted strictly to the LIVE `job-radar-db` schema verified via `PRAGMA table_info(jobs);`:
 *   - Status column: `publish_status` ('published' | 'pending_enrich' | 'archived' | 'rejected')
 *   - Timestamp columns: `first_seen_at`, `updated_at`
 *   - URL columns: `url`, `canonical_url`
 *   - Source columns: `is_direct_ats`, `primary_source`, `sources_json`
 *   - Secret binding: `env.INGEST_KEY || env.INGEST_TOKEN` (accepts `X-Ingest-Key` or `Authorization: Bearer`)
 *
 * Verified v16.1 Guarantees:
 *   1. Canonical cache key `${origin}/api/jobs/public` (strips arbitrary query params to block DoS).
 *   2. `?nocache=1` honored ONLY with verified ingest secret (constant-time SHA-256 comparison).
 *   3. CORS-free storage in `caches.default` + per-request `corsHeaders` overlay preserving
 *      `Cache-Control: public, max-age=300` (never overwritten by `no-store`).
 *   4. `purgePublicJobsCache(origin)` deletes canonical edge cache entries after writes/deletes.
 *   5. Explicit column projection (no `SELECT *`) and indexed `publish_status = 'published'` query
 *      (no leading-wildcard `NOT LIKE`, no `COALESCE(NULLIF(...))` TEMP B-TREE sort).
 *   6. `env.DB.batch()` atomic writes + relative >=50% circuit breaker + `MAX_VANISHED_PER_CALL = 500`.
 */

export const PUBLIC_JOBS_TTL_SECONDS = 300;
export const MAX_VANISHED_PER_CALL = 500;
export const MAX_PUBLIC_JOBS_LIMIT = 200;

export const JOB_COLUMNS = [
  'id',
  'canonical_key',
  'title',
  'company',
  'url',
  'location',
  'work_mode',
  'level',
  'scope',
  'domain',
  'freshness',
  'published_date',
  'first_seen_at',
  'repost_count',
  'is_direct_ats',
  'agency_flag',
  'required_skills',
  'nice_to_have_skills',
  'min_years_exp',
  'summary_he',
  'role_overview',
  'requirements_must',
  'requirements_nice',
  'summary_en',
  'role_overview_en',
  'requirements_must_en',
  'requirements_nice_en',
  'original_date_source',
  'sources_json',
  'source_urls_json',
  'primary_source',
  'access_tier',
  'priority',
  'updated_at',
].join(', ');

export const D1_INDEX_SQL = `
CREATE INDEX IF NOT EXISTS idx_jobs_publish_first_seen
  ON jobs (publish_status, first_seen_at DESC, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_jobs_source_publish_updated
  ON jobs (is_direct_ats, publish_status, updated_at);
`;

export async function timingSafeEqualAsync(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length === 0 || b.length === 0) {
    return false;
  }
  const enc = new TextEncoder();
  const [hashA, hashB] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(a)),
    crypto.subtle.digest('SHA-256', enc.encode(b)),
  ]);
  const bytesA = new Uint8Array(hashA);
  const bytesB = new Uint8Array(hashB);
  let diff = 0;
  for (let i = 0; i < bytesA.length; i += 1) {
    diff |= bytesA[i] ^ bytesB[i];
  }
  return diff === 0;
}

export function extractBearerToken(request) {
  const auth = request.headers.get('Authorization') || '';
  const match = auth.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : '';
}

export async function isValidIngestAuth(request, env) {
  const candidates = [env?.INGEST_KEY, env?.INGEST_TOKEN].filter(
    (s) => typeof s === 'string' && s.length > 0
  );
  if (candidates.length === 0) return false;
  const xKey = (request.headers.get('X-Ingest-Key') || '').trim();
  const bearer = extractBearerToken(request);
  for (const expected of candidates) {
    if (xKey && (await timingSafeEqualAsync(xKey, expected))) return true;
    if (bearer && (await timingSafeEqualAsync(bearer, expected))) return true;
  }
  return false;
}

export function getPublicJobsCacheKey(origin) {
  return new Request(`${origin}/api/jobs/public`, { method: 'GET' });
}

export async function purgePublicJobsCache(origin, cacheOverride) {
  const cache = cacheOverride || (typeof caches !== 'undefined' ? caches.default : null);
  if (!cache || !origin) return false;
  try {
    return await cache.delete(getPublicJobsCacheKey(origin));
  } catch (_err) {
    return false;
  }
}

function overlayCorsHeaders(baseResponse, corsHeaders, cacheStatus) {
  const headers = new Headers(baseResponse.headers);
  if (corsHeaders && typeof corsHeaders === 'object') {
    for (const [k, v] of Object.entries(corsHeaders)) {
      if (k.toLowerCase() === 'cache-control') continue;
      headers.set(k, v);
    }
  }
  headers.set('X-Cache', cacheStatus);
  headers.set('X-Cache-Status', cacheStatus);
  return new Response(baseResponse.body, {
    status: baseResponse.status,
    statusText: baseResponse.statusText,
    headers,
  });
}

export async function handlePublicJobsCached(
  request,
  env,
  ctx,
  corsHeaders = {},
  cacheOverride = undefined
) {
  const url = new URL(request.url);
  const cache = cacheOverride || (typeof caches !== 'undefined' ? caches.default : null);
  const cacheKey = getPublicJobsCacheKey(url.origin);

  let bypassCache = false;
  if (url.searchParams.get('nocache') === '1') {
    bypassCache = await isValidIngestAuth(request, env);
  }

  if (cache && !bypassCache) {
    const cached = await cache.match(cacheKey);
    if (cached) {
      return overlayCorsHeaders(cached, corsHeaders, 'HIT');
    }
  }

  const { results } = await env.DB.prepare(
    `SELECT ${JOB_COLUMNS}
     FROM jobs
     WHERE publish_status = 'published'
       AND length(trim(requirements_must)) >= 25
       AND length(trim(role_overview)) >= 15
     ORDER BY first_seen_at DESC, updated_at DESC
     LIMIT ?`
  )
    .bind(MAX_PUBLIC_JOBS_LIMIT)
    .all();

  const jobs = (results || []).filter(
    (j) => !/נסגרה|הוסרה|\bclosed\b|\bexpired\b/i.test(String(j?.freshness || ''))
  );

  const payload = JSON.stringify({
    ok: true,
    total: jobs.length,
    count: jobs.length,
    has_more: false,
    cached_ttl_seconds: PUBLIC_JOBS_TTL_SECONDS,
    jobs,
  });

  const cacheableResponse = new Response(payload, {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': `public, max-age=${PUBLIC_JOBS_TTL_SECONDS}`,
    },
  });

  if (cache) {
    const putPromise = cache.put(cacheKey, cacheableResponse.clone());
    if (ctx && typeof ctx.waitUntil === 'function') {
      ctx.waitUntil(putPromise);
    } else {
      await putPromise;
    }
  }

  return overlayCorsHeaders(
    cacheableResponse,
    corsHeaders,
    bypassCache ? 'BYPASS' : 'MISS'
  );
}

export function normalizeVanishedIdentifiers(rawVanished) {
  const seen = new Set();
  const out = [];
  for (const item of rawVanished) {
    let val = '';
    if (typeof item === 'string') {
      val = item.trim();
    } else if (item && typeof item === 'object') {
      val = String(item.id || item.url || '').trim();
    }
    if (!val || seen.has(val)) continue;
    seen.add(val);
    out.push(val);
    if (out.length >= MAX_VANISHED_PER_CALL) break;
  }
  return out;
}

export async function handlePollerDiff(
  request,
  env,
  corsHeaders = {},
  cacheOverride = undefined
) {
  const authorized = await isValidIngestAuth(request, env);
  if (!authorized) {
    return overlayCorsHeaders(
      new Response(JSON.stringify({ ok: false, error: 'Unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      }),
      corsHeaders,
      'NONE'
    );
  }

  let body;
  try {
    body = await request.json();
  } catch (_err) {
    return overlayCorsHeaders(
      new Response(JSON.stringify({ ok: false, error: 'Invalid JSON body' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      }),
      corsHeaders,
      'NONE'
    );
  }

  const rawVanished = body?.vanished_jobs;
  if (!Array.isArray(rawVanished)) {
    return overlayCorsHeaders(
      new Response(
        JSON.stringify({ ok: false, error: 'vanished_jobs must be an array' }),
        {
          status: 400,
          headers: { 'Content-Type': 'application/json; charset=utf-8' },
        }
      ),
      corsHeaders,
      'NONE'
    );
  }

  const uniqueIds = normalizeVanishedIdentifiers(rawVanished);
  if (uniqueIds.length === 0) {
    return overlayCorsHeaders(
      new Response(
        JSON.stringify({ ok: true, closed: 0, circuit_breaker: false }),
        {
          status: 200,
          headers: { 'Content-Type': 'application/json; charset=utf-8' },
        }
      ),
      corsHeaders,
      'NONE'
    );
  }

  const activeCountRow = await env.DB.prepare(
    `SELECT COUNT(*) AS cnt FROM jobs WHERE publish_status = 'published'`
  ).first();
  const activeCount = Number(activeCountRow?.cnt || 0);
  if (activeCount >= 20 && uniqueIds.length / activeCount >= 0.5) {
    return overlayCorsHeaders(
      new Response(
        JSON.stringify({
          ok: false,
          circuit_breaker: true,
          error: `Refusing to archive ${uniqueIds.length} of ${activeCount} published jobs (>=50%)`,
        }),
        {
          status: 409,
          headers: { 'Content-Type': 'application/json; charset=utf-8' },
        }
      ),
      corsHeaders,
      'NONE'
    );
  }

  const nowIso = new Date().toISOString();
  const stmts = uniqueIds.map((ident) =>
    env.DB.prepare(
      `UPDATE jobs
       SET publish_status = 'archived', freshness = 'נסגרה/הוסרה', updated_at = ?
       WHERE (id = ? OR canonical_key = ? OR canonical_url = ? OR url = ?)
         AND publish_status IN ('published', 'pending_enrich')`
    ).bind(nowIso, ident, ident.toLowerCase(), ident.toLowerCase(), ident)
  );

  await env.DB.batch(stmts);

  const url = new URL(request.url);
  await purgePublicJobsCache(url.origin, cacheOverride);

  return overlayCorsHeaders(
    new Response(
      JSON.stringify({
        ok: true,
        closed: uniqueIds.length,
        truncated: rawVanished.length > MAX_VANISHED_PER_CALL,
        circuit_breaker: false,
      }),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      }
    ),
    corsHeaders,
    'PURGED'
  );
}

export async function runScheduledD1Prune(env, publicOrigin, cacheOverride) {
  const now = Date.now();
  const atsCutoff = new Date(now - 14 * 86400 * 1000).toISOString();
  const emailCutoff = new Date(now - 30 * 86400 * 1000).toISOString();

  await env.DB.batch([
    env.DB.prepare(
      `UPDATE jobs
       SET publish_status = 'archived', freshness = 'נסגרה/הוסרה'
       WHERE publish_status IN ('published', 'pending_enrich')
         AND is_direct_ats = 1
         AND sources_json NOT LIKE '%Gemini Sheet%'
         AND updated_at < ?`
    ).bind(atsCutoff),
    env.DB.prepare(
      `UPDATE jobs
       SET publish_status = 'archived', freshness = 'נסגרה/הוסרה'
       WHERE publish_status IN ('published', 'pending_enrich')
         AND is_direct_ats = 0
         AND (primary_source LIKE '%Gmail%' OR primary_source LIKE '%Alert%')
         AND updated_at < ?`
    ).bind(emailCutoff),
  ]);

  if (publicOrigin) {
    await purgePublicJobsCache(publicOrigin, cacheOverride);
  }

  return { ok: true, ats_cutoff: atsCutoff, email_cutoff: emailCutoff };
}
