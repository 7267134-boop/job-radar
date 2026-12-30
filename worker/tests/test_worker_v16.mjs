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
import {
  normalizePrimarySource,
  normalizeCanonicalCompanyName,
  detectNonCsEngineeringDomain,
  classifyOfficialDomain,
  normalizeCanonicalDomain,
  parseDrushimHebrewJob,
  isCompleteHebrewJob,
  detectDisqualifyingSeniorityOrYoe,
  normalizeGeminiInboxStatus,
  extractLinkedInJobId,
  extractAmazonJobId,
  evaluateTwoStrikeTransition,
  handlePollerStageInbox,
  handlePollerLivenessReport,
  handlePollerExportForGemini,
  handlePollerMarkSynced,
  handlePollerGeminiAck,
  enrichLogosWithDualOriginAliases,
} from '../worker.js';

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

test('normalizePrimarySource canonicalizes fragmented source names', () => {
  assert.equal(normalizePrimarySource('Drushim'), 'Drushim IL');
  assert.equal(normalizePrimarySource('Drushim IL'), 'Drushim IL');
  assert.equal(normalizePrimarySource('Comeet ATS (Direct)'), 'Comeet');
  assert.equal(normalizePrimarySource('SolarEdge Careers (Comeet)'), 'Comeet');
  assert.equal(normalizePrimarySource('SQLink Careers'), 'SQLink');
  assert.equal(normalizePrimarySource('Ashby (Semperis)'), 'Ashby');
  assert.equal(normalizePrimarySource('Ashby Direct (Candex)'), 'Ashby');
  assert.equal(normalizePrimarySource('Canonical Careers (Greenhouse)'), 'Greenhouse');
  assert.equal(normalizePrimarySource('Amazon Jobs (Direct)'), 'Amazon Jobs');
  assert.equal(normalizePrimarySource('LinkedIn (Muse)'), 'LinkedIn');
  assert.equal(normalizePrimarySource('Gmail Alert (LinkedIn)'), 'LinkedIn');
  assert.equal(normalizePrimarySource('Apple Careers (Tel Aviv)'), 'Apple Careers');
  assert.equal(normalizePrimarySource('Got Friends'), 'GotFriends');
});

test('parseDrushimHebrewJob satisfies isCompleteHebrewJob when requirements or description is empty', () => {
  const noReq = parseDrushimHebrewJob({
    title: 'תומך Help Desk',
    companyName: 'חילן',
    city: 'תל אביב',
    experience: 'ללא ניסיון',
    scope: 'משרה מלאה',
    description: 'מתן תמיכה טכנית למשתמשי הארגון. נדרש ידע ב-Windows ו-Active Directory. נדרשת אנגלית טובה.',
    requirements: '',
  });
  assert.equal(isCompleteHebrewJob(noReq), true, `Expected complete Hebrew job (noReq): ${JSON.stringify(noReq)}`);

  const noDesc = parseDrushimHebrewJob({
    title: 'אנליסט אבטחת מידע',
    companyName: 'שלמה ביטוח',
    city: 'פתח תקווה',
    experience: 'עד שנה',
    scope: 'משרה מלאה',
    description: '',
    requirements: 'תואר במדעי המחשב או קורס סייבר. היכרות עם SIEM ו-SOC. אנגלית ברמה טובה.',
  });
  assert.equal(isCompleteHebrewJob(noDesc), true, `Expected complete Hebrew job (noDesc): ${JSON.stringify(noDesc)}`);
});

test('detectDisqualifyingSeniorityOrYoe rejects mid-level II, procurement, and non-tech Hebrew roles', () => {
  assert.ok(detectDisqualifyingSeniorityOrYoe({ title: 'Software Engineer II', company: 'Akamai' }));
  assert.ok(detectDisqualifyingSeniorityOrYoe({ title: 'IT Procurement and Budget Coordinator', company: 'Mobileye' }));
  assert.ok(detectDisqualifyingSeniorityOrYoe({ title: 'Supplier Quality Engineer', company: 'DRIVENETS' }));
  assert.ok(detectDisqualifyingSeniorityOrYoe({ title: 'מהנדס מכונות', company: 'חברה' }));
  assert.ok(detectDisqualifyingSeniorityOrYoe({ title: 'מהנדס.ת מערכות אלקטרומכניקה', company: 'אשטרום' }));
  assert.equal(detectDisqualifyingSeniorityOrYoe({ title: 'Junior Software Engineer', company: 'Wiz' }), '');
  assert.equal(detectDisqualifyingSeniorityOrYoe({ title: 'SOC Analyst Tier 1', company: 'Cato' }), '');
  assert.equal(detectDisqualifyingSeniorityOrYoe({ title: 'Android Student Developer', company: 'Moon Active' }), '');
});

test('normalizeCanonicalCompanyName enforces Dual-Origin Canonical Standard (Israeli Hebrew brands & global English brands)', () => {
  // Global & international-brand tech -> clean canonical English
  assert.equal(normalizeCanonicalCompanyName('אמזון'), 'Amazon');
  assert.equal(normalizeCanonicalCompanyName('מיקרוסופט'), 'Microsoft');
  assert.equal(normalizeCanonicalCompanyName('PCB'), 'PCB Technologies');
  assert.equal(normalizeCanonicalCompanyName('one systems'), 'ONE Technologies');
  assert.equal(normalizeCanonicalCompanyName('קבוצת AMANET'), 'AMANET');
  assert.equal(normalizeCanonicalCompanyName('NiCE'), 'NICE');
  // Israeli domestic brands -> single clean canonical Hebrew (zero prefixes/בע"מ/!/English duplicates)
  assert.equal(normalizeCanonicalCompanyName('Bezeq'), 'בזק');
  assert.equal(normalizeCanonicalCompanyName('Bezeq International'), 'בזק');
  assert.equal(normalizeCanonicalCompanyName('בזק בינלאומי'), 'בזק');
  assert.equal(normalizeCanonicalCompanyName('קבוצת HOT!'), 'הוט');
  assert.equal(normalizeCanonicalCompanyName('HOT'), 'הוט');
  assert.equal(normalizeCanonicalCompanyName('HOT mobile'), 'הוט');
  assert.equal(normalizeCanonicalCompanyName('Rafael'), 'רפאל');
  assert.equal(normalizeCanonicalCompanyName('רפאל'), 'רפאל');
  assert.equal(normalizeCanonicalCompanyName('Elbit Systems'), 'אלביט');
  assert.equal(normalizeCanonicalCompanyName('אלביט מערכות'), 'אלביט');
  assert.equal(normalizeCanonicalCompanyName('IAI'), 'התעשייה האווירית');
  assert.equal(normalizeCanonicalCompanyName('נס טכנולוגיות'), 'נס');
  assert.equal(normalizeCanonicalCompanyName('Ness'), 'נס');
  assert.equal(normalizeCanonicalCompanyName('G-NESS'), 'נס');
  assert.equal(normalizeCanonicalCompanyName('Matrix'), 'מטריקס');
  assert.equal(normalizeCanonicalCompanyName('צפון matrix'), 'מטריקס');
  assert.equal(normalizeCanonicalCompanyName('matrix (מרכז PS)'), 'מטריקס');
  assert.equal(normalizeCanonicalCompanyName('matrix (פינטק)'), 'מטריקס');
  assert.equal(normalizeCanonicalCompanyName('MalamTeam'), 'מלם תים');
  assert.equal(normalizeCanonicalCompanyName('abra R&D'), 'אברא');
  assert.equal(normalizeCanonicalCompanyName('Bynet Semech'), 'בינת');
  assert.equal(normalizeCanonicalCompanyName('Bynet Software Systems'), 'בינת');
  assert.equal(normalizeCanonicalCompanyName('Elad Software'), 'אלעד מערכות');
  assert.equal(normalizeCanonicalCompanyName('אמרל בע"מ'), 'אמרל');
  assert.equal(normalizeCanonicalCompanyName('Iscar'), 'ישקר');
  assert.equal(normalizeCanonicalCompanyName('הראל ביטוח ופיננסים'), 'הראל');
  assert.equal(normalizeCanonicalCompanyName('Harel Insurance'), 'הראל');
  assert.equal(normalizeCanonicalCompanyName('ZIM'), 'צים');
  assert.equal(normalizeCanonicalCompanyName('Cellcom'), 'סלקום');
  assert.equal(normalizeCanonicalCompanyName('מנורה מבטחים בע"מ'), 'מנורה מבטחים');
  assert.equal(normalizeCanonicalCompanyName('Ituran'), 'איתוראן');
  assert.equal(normalizeCanonicalCompanyName('Mimun Yashir'), 'מימון ישיר');
  assert.equal(normalizeCanonicalCompanyName('וובס בעמ'), 'וובס');
  assert.equal(normalizeCanonicalCompanyName('אלקטרה קמעונאות חשמל'), 'אלקטרה');
  assert.equal(normalizeCanonicalCompanyName('Hilan'), 'חילן');
  assert.equal(normalizeCanonicalCompanyName('שלמה חברה לביטוח'), 'שלמה ביטוח');
});

test('Non-CS Engineering roles are strictly isolated from CS/Software while pure CS devs at MedTech/HW stay in CS', () => {
  // Biomedical & MedTech Engineering
  assert.equal(
    normalizeCanonicalDomain('QA Manual', 'מתמחה בדיקות אימות וולידציה (V&V)', 'מכשור רפואי', 'GE HealthCare'),
    'Biomedical & MedTech Engineering'
  );
  assert.equal(
    normalizeCanonicalDomain('Data & BI', 'סטודנט/ית להדמיה רפואית ועיבוד נתונים', '', 'Edwards Lifesciences'),
    'Biomedical & MedTech Engineering'
  );
  assert.equal(
    normalizeCanonicalDomain('Data & BI', 'Clinical Data Operations Specialist', '', 'Immunai'),
    'Biomedical & MedTech Engineering'
  );
  assert.equal(
    classifyOfficialDomain('סטודנט/ית להנדסה רפואית', '', 'Medtronic'),
    'Biomedical & MedTech Engineering'
  );

  // Hardware, Electrical & Chips
  assert.equal(
    normalizeCanonicalDomain('Defense / Gov Tech', 'סטודנט/ית להנדסת חשמל / אלקטרוניקה (חומרה, FPGA ו-RF)', '', 'Rafael'),
    'Hardware, Electrical & Chips'
  );
  assert.equal(
    normalizeCanonicalDomain('Software Student / General SWE', 'Junior SI/PI and Packaging Engineer', '', 'Amazon'),
    'Hardware, Electrical & Chips'
  );
  assert.equal(
    normalizeCanonicalDomain('Software Student / General SWE', 'טכנאי/הנדסאי אלקטרוניקה', '', 'Panda tech'),
    'Hardware, Electrical & Chips'
  );
  assert.equal(
    normalizeCanonicalDomain('Embedded / C / C++ / Low-Level', 'Analog Chip Designer - Student Position', '', 'SolarEdge'),
    'Hardware, Electrical & Chips'
  );
  assert.equal(
    normalizeCanonicalDomain('Embedded / C / C++ / Low-Level', 'Hardware Engineering Student', '', 'Apple'),
    'Hardware, Electrical & Chips'
  );

  // Mechanical, Industrial & Optics Engineering
  assert.equal(
    normalizeCanonicalDomain('Product / Tech Ops', 'Industrial Engineer - Student', '', 'Applied Materials'),
    'Mechanical, Industrial & Optics Engineering'
  );
  assert.equal(
    normalizeCanonicalDomain('Defense / Gov Tech', 'Avionics Systems Engineering Student', '', 'Elbit Systems'),
    'Mechanical, Industrial & Optics Engineering'
  );
  assert.equal(
    normalizeCanonicalDomain('Software Student / General SWE', 'הנדסאי.ת אינטגרציה לייצור', '', 'Rafael'),
    'Mechanical, Industrial & Optics Engineering'
  );

  // Pure CS/Software developers at MedTech / Semiconductor companies MUST stay in CS!
  assert.equal(
    normalizeCanonicalDomain('Mobile (Android/iOS)', 'מהנדס/ת פיתוח Android ג\'וניור', '', 'Alma Lasers'),
    'Mobile (Android/iOS)'
  );
  assert.equal(
    normalizeCanonicalDomain('Backend', 'Junior C# Software Developer', '', 'SolarEdge'),
    'Backend'
  );
  assert.equal(
    normalizeCanonicalDomain('Software Student / General SWE', 'Junior Software Engineer - Student / Recent Graduate', '', 'Admetec'),
    'Software Student / General SWE'
  );
  assert.equal(
    normalizeCanonicalDomain('Embedded / C / C++ / Low-Level', 'Linux Kernel Developer', '', 'VAST Data'),
    'Embedded / C / C++ / Low-Level'
  );

  // Rescue obvious non-SWE jobs stuck in SWE catch-all
  assert.equal(normalizeCanonicalDomain('Software Student / General SWE', 'בודק/ת תוכנה', '', 'Ness'), 'QA Manual');
  assert.equal(normalizeCanonicalDomain('Software Student / General SWE', 'תומכ/ת IT לארגון גדול ויציב', '', 'ONE Technologies'), 'IT & Helpdesk / NOC');
  assert.equal(normalizeCanonicalDomain('Software Student / General SWE', 'מפתח/ת BI', '', 'Iscar'), 'Data & BI');
  assert.equal(normalizeCanonicalDomain('Software Student / General SWE', 'Dynamics 365 CRM Deployment Specialist', '', 'abra'), 'Product / Tech Ops');
});

test('v16.5.2 Two-Strike rejects same run_id or <6h cooldown and preserves both evidence quotes', () => {
  const existing = {
    strike_count: 1,
    first_dead_at: '2026-12-30T01:00:00.000Z',
    strike_1_run_id: 'run-100',
    strike_1_evidence_quote: 'המשרה אינה זמינה עוד',
    evidence_quote: '[S1] המשרה אינה זמינה עוד',
    archive_status: 'STRIKE_1',
  };

  // 1. Same run_id MUST NOT promote to Strike 2 (even if >= 6h)
  const sameRun = evaluateTwoStrikeTransition(
    existing,
    'run-100',
    '404 Not Found',
    Date.parse('2026-12-30T09:00:00.000Z')
  );
  assert.equal(sameRun.promoted_to_strike2, false);
  assert.equal(sameRun.strike_count, 1);
  assert.equal(sameRun.archive_status, 'STRIKE_1');
  assert.equal(sameRun.blocked_reason, 'SAME_RUN_ID');

  // 2. Different run_id but < 6h gap MUST NOT promote to Strike 2
  const tooSoon = evaluateTwoStrikeTransition(
    existing,
    'run-101',
    'Position closed',
    Date.parse('2026-12-30T05:30:00.000Z')
  );
  assert.equal(tooSoon.promoted_to_strike2, false);
  assert.equal(tooSoon.strike_count, 1);
  assert.equal(tooSoon.archive_status, 'STRIKE_1');
  assert.equal(tooSoon.blocked_reason, 'UNDER_6H_COOLDOWN');

  // 3. Different run_id AND >= 6h gap promotes to Strike 2 and preserves BOTH quotes
  const promoted = evaluateTwoStrikeTransition(
    existing,
    'run-102',
    'No longer accepting applications',
    Date.parse('2026-12-30T07:15:00.000Z')
  );
  assert.equal(promoted.promoted_to_strike2, true);
  assert.equal(promoted.strike_count, 2);
  assert.equal(promoted.archive_status, 'READY_FOR_ARCHIVE');
  assert.equal(promoted.strike_1_evidence_quote, 'המשרה אינה זמינה עוד');
  assert.equal(promoted.strike_2_evidence_quote, 'No longer accepting applications');
  assert.match(promoted.evidence_quote, /\[S1\] המשרה אינה זמינה עוד \|\| \[S2\] No longer accepting applications/);
});

test('v16.5.2 LinkedIn & Amazon numeric ID extraction catches cross-locale duplicates', () => {
  assert.equal(
    extractLinkedInJobId('https://il.linkedin.com/jobs/view/junior-swe-at-wiz-4505865468?trk=public'),
    '4505865468'
  );
  assert.equal(
    extractLinkedInJobId('https://www.linkedin.com/jobs/view/4505865468/'),
    '4505865468'
  );
  assert.equal(
    extractAmazonJobId('https://www.amazon.jobs/en/jobs/10594018/software-dev-intern'),
    '10594018'
  );
  assert.equal(
    extractAmazonJobId('https://www.amazon.jobs/en-gb/jobs/10594018'),
    '10594018'
  );
});

test('v16.5.2 Status enum normalization and v16.5 source prefix mapping', () => {
  assert.equal(normalizeGeminiInboxStatus('PROMOTED'), 'APPROVED_PROMOTED');
  assert.equal(normalizeGeminiInboxStatus('APPROVED_PROMOTED'), 'APPROVED_PROMOTED');
  assert.equal(normalizeGeminiInboxStatus('ALREADY_LIVE'), 'DUPLICATE_LIVE');
  assert.equal(normalizeGeminiInboxStatus('DUPLICATE_LIVE'), 'DUPLICATE_LIVE');
  assert.equal(normalizeGeminiInboxStatus('REJECTED_EXISTING'), 'REJECTED');
  assert.equal(normalizeGeminiInboxStatus('REJECTED'), 'REJECTED');
  assert.equal(normalizeGeminiInboxStatus('PENDING'), 'PENDING');

  assert.equal(normalizePrimarySource('LinkedInGuest:IL_Junior'), 'LinkedIn');
  assert.equal(normalizePrimarySource('LI_S0:IL_Junior_SWE'), 'LinkedIn');
  assert.equal(normalizePrimarySource('WorkdayPW:NVIDIA'), 'Workday');
  assert.equal(normalizePrimarySource('PW:SQLink_Cyber'), 'SQLink');
  assert.equal(normalizePrimarySource('PW:Drushim_Software'), 'Drushim IL');
  assert.equal(normalizePrimarySource('DrushimHTTP:cat6'), 'Drushim IL');
  assert.equal(normalizePrimarySource('VC:TLV Partners'), 'VC Getro');
  assert.equal(normalizePrimarySource('Amazon_IL_API'), 'Amazon Jobs');
  assert.equal(normalizePrimarySource('Microsoft_IL_API'), 'Microsoft Careers');
  assert.equal(normalizePrimarySource('lever'), 'Lever');
  assert.equal(normalizePrimarySource('telegram_public'), 'Telegram');
  assert.equal(normalizePrimarySource('Gemini – Ness Careers'), 'Ness');
  assert.equal(normalizePrimarySource('LinkedIn Guest Mode'), 'LinkedIn');
});

test('v16.5.3 SoC Silicon vs Cyber SOC, Copilot AI Agents, QA typo, and call-center grant guard', () => {
  assert.equal(
    classifyOfficialDomain('SoC Power Engineer, Graviton Team', '', 'Amazon'),
    'Hardware, Electrical & Chips'
  );
  assert.equal(
    normalizeCanonicalDomain('Cyber SOC / Blue Team', 'SoC Power Engineer, Graviton Team', '', 'Amazon'),
    'Hardware, Electrical & Chips'
  );
  assert.equal(
    classifyOfficialDomain('דרוש/ה מומחה/ית Copilot & AI Agents', '', 'אלקטרה'),
    'Algorithms & AI/ML'
  );
  assert.equal(
    classifyOfficialDomain('אנשי QA ידני ואוטמציות', '', 'וובס'),
    'QA Automation & SDET'
  );
  assert.ok(
    detectDisqualifyingSeniorityOrYoe({
      title: 'נציגי/ות תמיכה טכנית -מענק עד 6,000 ₪ (ברוטו)*',
      company: 'סלקום',
    })
  );
});

test('v16.5.3 Dual-Origin /api/company-logos enrichment includes all 70 Hebrew brands & aliases', () => {
  const enriched = enrichLogosWithDualOriginAliases({
    isracard: { name: 'Isracard', domain: 'isracard.co.il', logo_url: 'https://example.com/isracard.png' },
    wiz: { name: 'Wiz', domain: 'wiz.io', logo_url: 'https://example.com/wiz.png' },
  });
  assert.ok(enriched.hebrew_aliases['ישראכרט'], 'ישראכרט must resolve in hebrew_aliases');
  assert.ok(enriched.hebrew_aliases['איסתא'], 'איסתא must resolve in hebrew_aliases');
  assert.ok(enriched.hebrew_aliases['אל על'], 'אל על must resolve in hebrew_aliases');
  assert.ok(enriched.hebrew_aliases['שלמה ביטוח'], 'שלמה ביטוח must resolve in hebrew_aliases');
  assert.ok(enriched.hebrew_aliases['שיבא'], 'שיבא must resolve in hebrew_aliases');
  assert.ok(enriched.hebrew_aliases['סלע'], 'סלע must resolve in hebrew_aliases');
  assert.ok(enriched.hebrew_aliases['שביט תוכנה'], 'שביט תוכנה must resolve in hebrew_aliases');
  assert.ok(enriched.logos.isracard.aliases.includes('ישראכרט'));
});

test('v16.5.3 Integration test for all 5 /api/poller/* handlers (stage-inbox, liveness, export, ack, mark-synced)', async () => {
  const db = makeMockDB({ jobs: [], activeCount: 100 });
  const env = { DB: db };

  // 1. stage-inbox
  const stRes = await handlePollerStageInbox(env, {
    workflow_name: 'wf_test',
    run_id: 'run-1',
    runner_os: 'Linux',
    browser_engine: 'aiohttp',
    candidates: [
      { source: 'Greenhouse:wizinc', company: 'Wiz', title: 'Junior Software Engineer', location: 'Tel Aviv', url: 'https://boards.greenhouse.io/wiz/jobs/999', snippet: '0-2 years' },
    ],
    telemetry: [
      { source: 'Greenhouse:wizinc', status: 'OK', http_status: 200, raw_found: 10, passed_v16_filter: 1, elapsed_sec: 0.5 },
    ],
  });
  assert.equal(stRes.ok, true);
  assert.equal(stRes.telemetry_logged, 1);

  // 2. liveness-report
  const lvRes = await handlePollerLivenessReport(env, null, {
    workflow_name: 'wf_liveness',
    run_id: 'run-lv-1',
    runner_os: 'Linux',
    browser_engine: 'chromium',
    results: [
      { id: 'j1', canonical_key: 'wiz__jr_swe__1', company: 'Wiz', title: 'Junior SWE', url: 'https://boards.greenhouse.io/wiz/jobs/1', host: 'boards.greenhouse.io', in_gemini_sheet: true, verdict: 'DEAD_404', confidence: 'HIGH', evidence_quote: '404 Not Found' },
    ],
    telemetry: [{ host: 'boards.greenhouse.io', status: 'OK', total: 1, live: 0, dead: 1, suspect: 0, blocked_or_err: 0 }],
  });
  assert.equal(lvRes.ok, true);
  assert.equal(lvRes.strikes_recorded, 1);

  // 3. gemini-ack (including archive gemini_action_notes)
  const ackRes = await handlePollerGeminiAck(env, {
    inbox_updates: [{ canonical_key: 'abc123', gemini_status: 'APPROVED_PROMOTED', gemini_notes: 'Promoted row 565' }],
    archive_updates: [{ canonical_key: 'wiz__jr_swe__1', archive_status: 'ARCHIVED_BY_GEMINI', gemini_action_notes: 'Confirmed 404' }],
  });
  assert.equal(ackRes.ok, true);
  assert.equal(ackRes.ack_inbox, 1);
  assert.equal(ackRes.ack_archive, 1);

  // 4. export-for-gemini
  const expRes = await handlePollerExportForGemini(env);
  assert.equal(expRes.ok, true);
  assert.ok(Array.isArray(expRes.pending_inbox));
  assert.ok(expRes.attribution_summary);

  // 5. mark-synced
  const msRes = await handlePollerMarkSynced(env, { inbox_ids: ['i1'], archive_keys: ['wiz__jr_swe__1'], telemetry_ids: [1] });
  assert.equal(msRes.ok, true);
  assert.equal(msRes.marked_inbox, 1);
  assert.equal(msRes.marked_archive, 1);
  assert.equal(msRes.marked_telemetry, 1);
});
