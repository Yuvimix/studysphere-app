import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const root = path.resolve(import.meta.dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

const app = read('src/components/StudySphereApp.tsx');
const profile = read('src/components/ProfileModals.tsx');
const chart = read('src/components/WeeklyChart.tsx');
const search = read('src/components/GlobalSearchModal.tsx');
const readme = read('README.md');

const homeStart = app.indexOf("{activeTab === 'home' &&");
const homeEnd = app.indexOf('{/* ================= STUDY', homeStart);
const home = app.slice(homeStart, homeEnd);

test('Batch 1 leftover: CHANGES-BATCH-1.txt in root, README updated, live link present', () => {
  assert.ok(fs.existsSync(path.join(root, 'CHANGES-BATCH-1.txt')));
  assert.match(readme, /https:\/\/studysphere-app-five\.vercel\.app/);
  assert.doesNotMatch(readme, /Strict `Class → Track` Isolation/);
  assert.doesNotMatch(readme, /\*\*1\*\* matching exam countdown/);
  assert.match(readme, /all matching exam countdowns/);
  assert.match(readme, /Regular Class 11–12 get Board \+ JEE or Board \+ NEET together/);
  assert.match(readme, /Dropper is pure PCM \(JEE\), PCB \(NEET\), or PCMB \(JEE \+ NEET\)/);
});

test('#18 One single track selector shared by onboarding, Edit Profile & Quick Switch', () => {
  assert.equal((profile.match(/export function TrackSelector\(/g) || []).length, 1);
  assert.equal((profile.match(/<TrackSelector\b/g) || []).length, 2);
  assert.equal((profile.match(/CLASSES\.map\(/g) || []).length, 1);
  assert.equal((profile.match(/STREAMS\.map\(/g) || []).length, 1);
  assert.match(profile, /The ONE track selector used by onboarding, Edit Profile and Quick Switch Track/);
});

test('#20 Study card shows student subject names', () => {
  assert.match(home, /visibleSubjects\.map\(\(s\) => \(isHindi \? s\.hiName : s\.name\)\)\.join\(', '\)/);
});

test('#24 Edit Profile & Account merged into one clear entry (linked inside)', () => {
  assert.match(app, /Edit Profile & Account/);
  assert.match(app, /Account \/ Sign In/);
  assert.doesNotMatch(app, />\{sessionEmail \? 'Account' : 'Sign In'\}</);
  assert.match(profile, /onOpenAccount/);
  assert.match(profile, /Account \(Email \/ Sign Out\)/);
  assert.match(app, /Edit Profile, Avatar &amp; Track/);
});

test('#25 Top arrows and dots removed', () => {
  assert.doesNotMatch(app, /Swipe indicator/);
  assert.doesNotMatch(app, /aria-label="Previous tab"/);
  assert.doesNotMatch(app, /aria-label="Next tab"/);
  assert.doesNotMatch(app, /h-1\.5 rounded-full transition-all duration-300/);
  // Swipe navigation itself still works.
  assert.match(app, /Math\.abs\(dx\) > 65/);
});

test('#32 Compact Home with subjects up top; #48 single Study + Saved shortcut pair', () => {
  assert.ok(home.indexOf('Your Subjects') < home.indexOf('Compact Hero Card'));
  assert.ok(home.indexOf('Your Subjects') < home.indexOf('All matching exam countdowns'));
  assert.match(home, /The ONLY Study \+ Saved & Downloads shortcut pair/);
  assert.equal(
    (home.match(/setMenuChapterId\(null\);\s*\n\s*setActiveSubjectId\(null\);\s*\n\s*goTab\(1\);/g) || [])
      .length,
    1,
  );
  assert.equal((home.match(/setSavedFilter\('all'\);\s*\n\s*goTab\(2\);/g) || []).length, 1);
  assert.equal((home.match(/पढ़ाई \(Study\)/g) || []).length, 1);
  assert.equal((home.match(/सेव्ड और डाउनलोड/g) || []).length, 1);
  assert.doesNotMatch(home, /Quick Formula Flashcards Shortcut/);
  assert.match(home, /space-y-2\.5/);
});

test('#35 Full chapter name wraps to two lines (no single-line ellipsis)', () => {
  for (const m of app.matchAll(/getChapterDisplayTitle\([^)]+\)/g)) {
    const before = app.slice(Math.max(0, m.index - 160), m.index);
    assert.doesNotMatch(before, /truncate/, `chapter title still truncated near ${m.index}`);
  }
  assert.match(app, /line-clamp-2/);
  assert.match(search, /leading-snug line-clamp-2/);
  assert.doesNotMatch(search, /font-bold text-\[14\.5px\] truncate/);
});

test('#37 Email only inside Account modal, not on Profile card', () => {
  assert.doesNotMatch(app, /maskEmail\(sessionEmail\)/);
  assert.doesNotMatch(app, /showFullEmail/);
  assert.doesNotMatch(app, /Signed in:|Tap Sign In to sync across devices|Local Mode · Demo Data/);
  assert.match(app, /Signed in as[\s\S]{0,120}\{sessionEmail\}/);
});

test('#33 Level/XP card empty tiles replaced with compact inline row', () => {
  assert.doesNotMatch(home, /min-w-\[84px\]|min-w-\[96px\]/);
  assert.match(home, /\{isHindi \? 'लेवल' : 'Lv'\} \{levelInfo\.level\}/);
  assert.match(home, /\{user\.xp\} XP/);
  assert.match(home, /levelInfo\.into\}\/100 XP/);
});

test('#34 Weekly Activity compact, no duplicate tall empty chart', () => {
  assert.doesNotMatch(chart, /viewBox="0 0 280 72"/);
  assert.doesNotMatch(chart, /h-\[72px\]/);
  assert.match(chart, /One compact 7-day strip/);
  assert.match(chart, /h-\[32px\]/);
  assert.match(chart, /v > 0 \? `\$\{v\}m` : '0m'/);
});
