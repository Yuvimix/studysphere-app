import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const root = process.cwd();

test('PWA manifest includes 192, 512, and maskable PNG icons that exist', () => {
  const manifestPath = path.join(root, 'public', 'manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  assert.equal(manifest.short_name, 'StudySphere');
  assert.ok(Array.isArray(manifest.icons) && manifest.icons.length >= 3);
  for (const ic of manifest.icons) {
    const filePath = path.join(root, 'public', ic.src.replace(/^\//, ''));
    assert.ok(fs.existsSync(filePath), `Missing icon file: ${ic.src}`);
    assert.ok(fs.statSync(filePath).size > 200, `Icon file looks empty: ${ic.src}`);
  }
});

test('Self-hosted Plus Jakarta Sans and Noto Sans Devanagari fonts are bundled locally', () => {
  const layout = fs.readFileSync(path.join(root, 'src', 'app', 'layout.tsx'), 'utf8');
  assert.match(layout, /next\/font\/local/);
  assert.match(layout, /plus-jakarta-sans-latin\.woff2/);
  assert.match(layout, /noto-sans-devanagari\.woff2/);
  for (const fontFile of ['plus-jakarta-sans-latin.woff2', 'noto-sans-devanagari.woff2']) {
    const fp = path.join(root, 'src', 'app', 'fonts', fontFile);
    assert.ok(fs.existsSync(fp), `Missing font file: ${fontFile}`);
    assert.ok(fs.statSync(fp).size > 10000, `Font file looks empty: ${fontFile}`);
  }
});

test('Public legal and error pages exist for Play Store readiness', () => {
  for (const rel of [
    'src/app/privacy/page.tsx',
    'src/app/terms/page.tsx',
    'src/app/error.tsx',
    'src/app/not-found.tsx',
  ]) {
    assert.ok(fs.existsSync(path.join(root, rel)), `Missing required page: ${rel}`);
  }
});

test('Service worker supports SKIP_WAITING and offline HTTPS caching', () => {
  const sw = fs.readFileSync(path.join(root, 'public', 'sw.js'), 'utf8');
  assert.match(sw, /SKIP_WAITING/);
  assert.match(sw, /CACHE_ASSET/);
  assert.match(sw, /studysphere-shell-v2/);
});

test('No raw HTML injection, personal gmail leak, or dev clutter copy in repo', () => {
  const banned = [
    'dangerouslySetInnerHTML',
    'Live Cloud · v2',
    'Demo Ready · v2',
    'Zero Storage Perm',
    'Optional Support',
    '₹0 storage cost',
    'No daily cap · Verified server XP',
  ];
  for (const rel of [
    'src/components/StudySphereApp.tsx',
    'src/components/AdminPanel.tsx',
    'src/components/ChapterReader.tsx',
    'src/components/MathText.tsx',
    'src/components/ProfileModals.tsx',
    'src/components/SplashAndAuth.tsx',
    'src/components/GlobalSearchModal.tsx',
    'src/components/WeeklyChart.tsx',
    'src/components/SubjectIcon.tsx',
    'src/components/PomodoroCard.tsx',
  ]) {
    const src = fs.readFileSync(path.join(root, rel), 'utf8');
    for (const term of banned) {
      assert.ok(!src.includes(term), `Found forbidden text "${term}" in ${rel}`);
    }
  }
  const emailScanPaths = [
    'README.md',
    '.env.example',
    'src/lib/utils.ts',
    'src/app/privacy/page.tsx',
    'src/app/terms/page.tsx',
    ...fs
      .readdirSync(path.join(root, 'supabase'))
      .filter((f) => f.endsWith('.sql'))
      .map((f) => `supabase/${f}`),
  ];
  for (const rel of emailScanPaths) {
    const content = fs.readFileSync(path.join(root, rel), 'utf8');
    assert.ok(!/@gmail\.com/i.test(content), `Personal @gmail.com address leaked in ${rel}`);
  }
});

test('All split SQL migration files exist and have balanced dollar quotes', () => {
  for (const file of [
    'supabase/part1_tables.sql',
    'supabase/part2_core_rpcs.sql',
    'supabase/part3_activity_admin_rpcs.sql',
    'supabase/part4_seed_subjects.sql',
    'supabase/part5_optional_extras.sql',
    'supabase/migration_all_remaining.sql',
  ]) {
    const sql = fs.readFileSync(path.join(root, file), 'utf8');
    const count = (sql.match(/\$\$/g) || []).length;
    assert.equal(count % 2, 0, `Unbalanced $$ dollar quotes in ${file} (${count})`);
  }
});

test('No hardcoded Supabase secret keys exist', () => {
  const allSrc = fs.readFileSync(path.join(root, 'src', 'lib', 'supabase.ts'), 'utf8');
  assert.ok(!allSrc.includes('sb_secret_'), 'Secret Supabase key must never appear in source');
  assert.ok(!allSrc.includes('service_role'), 'service_role key must never appear in source');
});

test('Seed defines all 6 separate exam countdown dates and components keep >=12px font floor', () => {
  const seed = fs.readFileSync(path.join(root, 'src', 'lib', 'seed.ts'), 'utf8');
  for (const id of ['cbse-10', 'cbse-12', 'up-10', 'up-12', 'jee', 'neet']) {
    assert.ok(seed.includes(`id: '${id}'`), `Missing countdown id "${id}" in seed.ts`);
  }
  const compDir = path.join(root, 'src', 'components');
  for (const file of fs.readdirSync(compDir).filter((f) => f.endsWith('.tsx'))) {
    const content = fs.readFileSync(path.join(compDir, file), 'utf8');
    const tiny = content.match(/text-\[(9(\.\d+)?|10(\.\d+)?|11(\.\d+)?)px\]/g);
    assert.ok(!tiny, `Tiny sub-12px font found in ${file}: ${tiny?.join(', ')}`);
  }
});

test('Private IndexedDB offline store, watermark, and MediaSession audio controls are wired', () => {
  const store = fs.readFileSync(path.join(root, 'src', 'lib', 'offlineStore.ts'), 'utf8');
  assert.match(store, /studysphere_offline_v1/);
  assert.match(store, /clearAllOfflineAssets/);
  const reader = fs.readFileSync(path.join(root, 'src', 'components', 'ChapterReader.tsx'), 'utf8');
  assert.match(reader, /mediaSession/);
  assert.match(reader, /StudySphere ·/);
  assert.ok(!reader.includes('Downloads folder'), 'Must not claim public Downloads folder export');
});

test('PDF audit bug fixes: Ray Optics Ch 9, default streak 0, formatted exam dates, masked email', () => {
  const seed = fs.readFileSync(path.join(root, 'src', 'lib', 'seed.ts'), 'utf8');
  assert.match(seed, /streak:\s*0,/);
  assert.match(seed, /num:\s*'Ch 9',\s*\n\s*title:\s*'Ray Optics/);
  const utils = fs.readFileSync(path.join(root, 'src', 'lib', 'utils.ts'), 'utf8');
  assert.match(utils, /export function formatExamDate/);
  assert.match(utils, /export function maskEmail/);
  const app = fs.readFileSync(path.join(root, 'src', 'components', 'StudySphereApp.tsx'), 'utf8');
  assert.match(app, /buildFullSyllabusChapters/);
  assert.match(app, /mergeAllSubjects/);
  assert.match(app, /formatExamDate\(cd\.targetDate\)/);
  assert.doesNotMatch(app, /maskEmail\(sessionEmail\)/);
  assert.match(app, /Signed in as[\s\S]{0,120}\{sessionEmail\}/);
  assert.match(app, /Start Studying · First Step/);
  assert.match(app, /Freeze: saves your streak automatically/);
  assert.match(app, /u\.xp <= 0/);
  const cloud = fs.readFileSync(path.join(root, 'src', 'lib', 'cloud.ts'), 'utf8');
  assert.match(cloud, /selected_exam === 'JEE' \|\| r\.selected_exam === 'NEET'/);
  const syllabus = fs.readFileSync(path.join(root, 'src', 'lib', 'syllabus.ts'), 'utf8');
  assert.match(syllabus, /export function buildFullSyllabusChapters/);
  assert.match(syllabus, /export function mergeAllSubjects/);
  assert.match(syllabus, /export function isCatalogChapterId/);
  assert.match(syllabus, /The Fun They Had/);
  assert.match(syllabus, /A Letter to God/);
  assert.match(syllabus, /The Portrait of a Lady/);
  assert.match(syllabus, /The Last Lesson/);
});

test('Next batch upgrades: XP Guide, Today Target, Study Medium, Leaderboard opt-out, Focus subject tag', () => {
  const types = fs.readFileSync(path.join(root, 'src', 'lib', 'types.ts'), 'utf8');
  assert.match(types, /contentMedium\?:/);
  assert.match(types, /hideOnLeaderboard\?:/);
  assert.match(types, /focusSubjectId\?:/);
  const pomo = fs.readFileSync(path.join(root, 'src', 'components', 'PomodoroCard.tsx'), 'utf8');
  assert.match(pomo, /Select focus subject/);
  assert.match(pomo, /Break 5m/);
  const app = fs.readFileSync(path.join(root, 'src', 'components', 'StudySphereApp.tsx'), 'utf8');
  assert.match(app, /modal === 'xpGuide'/);
  assert.match(app, /Today's Target:/);
  assert.match(app, /hideOnLeaderboard/);
  assert.match(app, /contentMedium/);
  assert.match(app, /fcSubj/);
  assert.doesNotMatch(app, /Riya_12JEE|Kabir_NEET|Ananya_UP|Devansh_9/);
  assert.match(app, /remoteBoard \|\| \[\]/);
});
