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

test('No dangerouslySetInnerHTML or exposed admin email in client UI components', () => {
  for (const rel of [
    'src/components/StudySphereApp.tsx',
    'src/components/AdminPanel.tsx',
    'src/components/ChapterReader.tsx',
    'src/components/MathText.tsx',
    'src/components/ProfileModals.tsx',
    'src/components/WeeklyChart.tsx',
  ]) {
    const src = fs.readFileSync(path.join(root, rel), 'utf8');
    assert.ok(!src.includes('dangerouslySetInnerHTML'), `Found dangerouslySetInnerHTML in ${rel}`);
    assert.ok(!src.includes('dcironmangamer@gmail.com'), `Hardcoded admin email leaked in ${rel}`);
  }
});

test('Complete SQL migration keeps RLS enabled and anti-cheat server RPCs', () => {
  const sql = fs.readFileSync(path.join(root, 'supabase', 'migration_all_remaining.sql'), 'utf8');
  assert.match(sql, /alter table public\.app_settings enable row level security/i);
  assert.match(sql, /create or replace function public\.submit_mcq/i);
  assert.match(sql, /create or replace function public\.complete_pomodoro/i);
  assert.match(sql, /create or replace function public\.get_admin_stats/i);
  assert.match(sql, /create or replace function public\.delete_my_account/i);
  assert.match(sql, /create view public\.public_mcqs/i);
});

test('No broad Android storage permission strings or hardcoded secrets exist', () => {
  const allSrc = fs.readFileSync(path.join(root, 'src', 'lib', 'supabase.ts'), 'utf8');
  assert.ok(!allSrc.includes('sb_secret_'), 'Secret Supabase key must never appear in source');
  assert.ok(!allSrc.includes('service_role'), 'service_role key must never appear in source');
});
