import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import test from 'node:test';
import ts from 'typescript';

const root = path.resolve(import.meta.dirname, '..');

// Compile the four pure-lib TypeScript modules into CommonJS so tests exercise real runtime logic.
const compiledDir = fs.mkdtempSync(path.join(os.tmpdir(), 'studysphere-batch1-'));
for (const name of ['types', 'seed', 'utils', 'syllabus']) {
  const src = fs.readFileSync(path.join(root, 'src', 'lib', `${name}.ts`), 'utf8');
  const js = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  fs.writeFileSync(path.join(compiledDir, `${name}.js`), js);
}
const require = createRequire(path.join(compiledDir, 'index.js'));
const { DEFAULT_DATA, DEFAULT_USER } = require('./seed.js');
const utils = require('./utils.js');
const syllabus = require('./syllabus.js');

const catalogChapters = syllabus.buildFullSyllabusChapters(DEFAULT_DATA.chapters);
const allSubjects = syllabus.mergeAllSubjects(DEFAULT_DATA.subjects);
const appSrc = fs.readFileSync(path.join(root, 'src', 'components', 'StudySphereApp.tsx'), 'utf8');
const seedSrc = fs.readFileSync(path.join(root, 'src', 'lib', 'seed.ts'), 'utf8');
const searchSrc = fs.readFileSync(path.join(root, 'src', 'components', 'GlobalSearchModal.tsx'), 'utf8');

const makeUser = (patch = {}) => ({
  ...DEFAULT_USER,
  selectedClass: 'Class 12',
  selectedBoard: 'CBSE',
  selectedStream: 'PCM',
  selectedExam: 'Boards',
  ...patch,
});

const subjectsFor = (u) => {
  const active = utils.getActiveExams(u);
  return allSubjects.filter((s) =>
    utils.subjectMatchesTrack(s, u.selectedBoard, u.selectedClass, u.selectedStream, u.selectedExam, active),
  );
};

const chaptersFor = (u) => syllabus.getStudentChapters(catalogChapters, u);

test('#11 Regular Class 11-12: Board + JEE / NEET together, PCMB gets both competitive exams', () => {
  const opts12 = utils.getTrackOptionsForClass('Class 12');
  const opts11 = utils.getTrackOptionsForClass('Class 11');
  for (const opts of [opts12, opts11]) {
    for (const board of ['CBSE', 'UP Board']) {
      assert.ok(opts.some((o) => o.board === board && o.exams.includes('Boards') && o.exams.includes('JEE')));
      assert.ok(
        opts.some((o) => o.board === board && o.exams.includes('Boards') && o.exams.includes('NEET')),
      );
      assert.ok(
        opts.some(
          (o) =>
            o.board === board &&
            o.exams.includes('Boards') &&
            o.exams.includes('JEE') &&
            o.exams.includes('NEET'),
        ),
      );
    }
  }

  const pcm = makeUser({ selectedExams: ['Boards', 'JEE'] });
  const pcmSubjects = subjectsFor(pcm).map((s) => s.id);
  assert.ok(['phy', 'chem', 'math'].every((id) => pcmSubjects.includes(id)));
  assert.ok(!pcmSubjects.includes('bio'));
  const pcmChapters = chaptersFor(pcm);
  assert.ok(pcmChapters.some((c) => c.examFocus === 'Boards'));
  assert.ok(pcmChapters.some((c) => c.examFocus === 'JEE'));
  assert.ok(!pcmChapters.some((c) => c.examFocus === 'NEET'));
  assert.ok(!pcmChapters.some((c) => c.subjectId === 'bio'));

  const pcb = makeUser({ selectedStream: 'PCB', selectedExam: 'NEET', selectedExams: ['Boards', 'NEET'] });
  const pcbSubjects = subjectsFor(pcb).map((s) => s.id);
  assert.ok(['phy', 'chem', 'bio'].every((id) => pcbSubjects.includes(id)));
  assert.ok(!pcbSubjects.includes('math'));
  const pcbChapters = chaptersFor(pcb);
  assert.ok(pcbChapters.some((c) => c.examFocus === 'Boards'));
  assert.ok(pcbChapters.some((c) => c.examFocus === 'NEET'));
  assert.ok(!pcbChapters.some((c) => c.examFocus === 'JEE'));

  const pcmb = makeUser({
    selectedStream: 'PCMB',
    selectedExam: 'JEE',
    selectedExams: ['Boards', 'JEE', 'NEET'],
  });
  assert.deepEqual(utils.getActiveExams(pcmb).sort(), ['Boards', 'JEE', 'NEET']);
  const pcmbSubjects = subjectsFor(pcmb).map((s) => s.id);
  assert.ok(['phy', 'chem', 'math', 'bio'].every((id) => pcmbSubjects.includes(id)));
  const pcmbChapters = chaptersFor(pcmb);
  assert.ok(pcmbChapters.some((c) => c.examFocus === 'Boards'));
  assert.ok(pcmbChapters.some((c) => c.examFocus === 'JEE'));
  assert.ok(pcmbChapters.some((c) => c.examFocus === 'NEET'));
  assert.ok(pcmbChapters.some((c) => c.matchedExams && c.matchedExams.length > 1));
  // Deduplicated: no masterKey appears twice.
  const keys = pcmbChapters.map((c) => c.masterKey);
  assert.equal(new Set(keys).size, keys.length);
});

test('#12 Dropper: pure PCM, pure PCB, or PCMB (no Boards chapters)', () => {
  const opts = utils.getTrackOptionsForClass('Dropper');
  assert.equal(opts.length, 3);
  assert.deepEqual(
    opts.map((o) => o.lockedStream),
    ['PCM', 'PCB', 'PCMB'],
  );
  assert.deepEqual(
    opts.map((o) => o.exams),
    [['JEE'], ['NEET'], ['JEE', 'NEET']],
  );

  const pcm = makeUser({
    selectedClass: 'Dropper',
    selectedStream: 'PCM',
    selectedExam: 'JEE',
    selectedExams: ['JEE'],
  });
  assert.deepEqual(utils.getActiveExams(pcm), ['JEE']);
  assert.deepEqual(
    subjectsFor(pcm)
      .map((s) => s.id)
      .sort(),
    ['chem', 'math', 'phy'],
  );
  const pcmCh = chaptersFor(pcm);
  assert.ok(pcmCh.length > 0);
  assert.ok(pcmCh.every((c) => c.examFocus === 'JEE'));
  assert.ok(!pcmCh.some((c) => c.subjectId === 'bio'));

  const pcb = makeUser({
    selectedClass: 'Dropper',
    selectedStream: 'PCB',
    selectedExam: 'NEET',
    selectedExams: ['NEET'],
  });
  assert.deepEqual(utils.getActiveExams(pcb), ['NEET']);
  assert.deepEqual(
    subjectsFor(pcb)
      .map((s) => s.id)
      .sort(),
    ['bio', 'chem', 'phy'],
  );
  const pcbCh = chaptersFor(pcb);
  assert.ok(pcbCh.length > 0);
  assert.ok(pcbCh.every((c) => c.examFocus === 'NEET'));
  assert.ok(!pcbCh.some((c) => c.subjectId === 'math'));

  const pcmb = makeUser({
    selectedClass: 'Dropper',
    selectedStream: 'PCMB',
    selectedExam: 'JEE',
    selectedExams: ['JEE', 'NEET'],
  });
  assert.deepEqual(utils.getActiveExams(pcmb), ['JEE', 'NEET']);
  assert.deepEqual(
    subjectsFor(pcmb)
      .map((s) => s.id)
      .sort(),
    ['bio', 'chem', 'math', 'phy'],
  );
  const pcmbCh = chaptersFor(pcmb);
  assert.ok(pcmbCh.some((c) => c.examFocus === 'JEE'));
  assert.ok(pcmbCh.some((c) => c.examFocus === 'NEET'));
  assert.ok(!pcmbCh.some((c) => c.examFocus === 'Boards'));
});

test('Fake leaderboard, fake audio/read times, fake empty-chapter claims, default bookmark removed', () => {
  assert.equal(DEFAULT_USER.lastChapterId, '');
  assert.deepEqual(DEFAULT_USER.bookmarks, []);
  assert.doesNotMatch(appSrc, /Riya_12JEE|Kabir_NEET|Ananya_UP|Devansh_9/);
  assert.doesNotMatch(appSrc, /proBannerEnabled &&/);
  assert.doesNotMatch(seedSrc, /Just now|2h ago/);

  for (const ch of [...catalogChapters, ...DEFAULT_DATA.chapters]) {
    assert.notEqual(ch.duration, '15 min read');
    assert.notEqual(ch.audioLength, '04:00');
    assert.ok(!ch.audioLength || ch.audioUrl, `audioLength without audioUrl: ${ch.id}`);
    assert.ok(!ch.audioTitle || ch.audioUrl, `audioTitle without audioUrl: ${ch.id}`);
    assert.ok(!ch.videoTitle || ch.videoUrl, `videoTitle without videoUrl: ${ch.id}`);
    if (!utils.hasChapterContent(ch)) {
      assert.doesNotMatch(ch.summary, /Full NCERT notes|One-Shot Revision/);
      assert.equal(ch.duration, '');
    }
  }
  assert.ok(catalogChapters.some((c) => !utils.hasChapterContent(c)));
  assert.ok(DEFAULT_DATA.notifications.every((n) => n.time === ''));
});

test("Syllabus percent uses only this student's own subjects and deduped chapters", () => {
  const u = makeUser({ selectedStream: 'PCM', selectedExam: 'JEE', selectedExams: ['Boards', 'JEE'] });
  const own = new Set(subjectsFor(u).map((s) => s.id));
  const relevant = chaptersFor(u).filter((c) => own.has(c.subjectId));
  assert.ok(relevant.length > 0);
  assert.ok(relevant.every((c) => own.has(c.subjectId)));
  assert.equal(new Set(relevant.map((c) => c.masterKey)).size, relevant.length);
  // Mastering a shared Board/JEE chapter by any of its alias IDs counts once and can reach 100%.
  const first = relevant[0];
  const progressUser = {
    ...u,
    completedNotes: [...first.aliasIds.slice(0, 1)],
    completedVideos: [...first.aliasIds.slice(0, 1)],
  };
  assert.equal(utils.getChapterSyllabusStatus(first, progressUser), 'mastered');
  const allMastered = {
    ...u,
    completedNotes: relevant.flatMap((c) => c.aliasIds),
    completedVideos: relevant.flatMap((c) => c.aliasIds),
  };
  assert.equal(
    relevant.filter((c) => utils.getChapterSyllabusStatus(c, allMastered) === 'mastered').length,
    relevant.length,
  );
  assert.equal(Math.round((relevant.length / relevant.length) * 100), 100);
});

test("Search is scoped to student's own track chapters and MCQs", () => {
  assert.match(appSrc, /data=\{searchData\}/);
  assert.match(appSrc, /chapters: studentChapters/);
  assert.match(appSrc, /mcqs: trackMcqs/);
  const u = makeUser({ selectedStream: 'PCM', selectedExam: 'JEE', selectedExams: ['Boards', 'JEE'] });
  const chs = chaptersFor(u);
  const active = utils.getActiveExams(u);
  const mcqs = DEFAULT_DATA.mcqs.filter((m) =>
    utils.mcqMatchesTrack(m, u.selectedBoard, u.selectedClass, u.selectedStream, u.selectedExam, active),
  );
  assert.ok(!chs.some((c) => c.subjectId === 'bio'));
  assert.ok(!mcqs.some((m) => m.subjectId === 'bio'));
  assert.match(searchSrc, /isHindi \? c\.hiTitle : c\.title/);
});

test('#41 Medium toggle really changes chapter list titles & ordering', () => {
  const catalog = catalogChapters.find(
    (c) => c.hiTitle && /[\u0900-\u097F]/.test(c.hiTitle) && /[A-Za-z]/.test(c.title),
  );
  assert.ok(catalog);
  assert.notEqual(utils.getChapterDisplayTitle(catalog, 'hi'), utils.getChapterDisplayTitle(catalog, 'en'));
  assert.match(utils.getChapterDisplayTitle(catalog, 'hi'), /[\u0900-\u097F]/);
  assert.equal(utils.getChapterContentMedium(catalog), 'en');
  const hindiChapter = { ...catalog, title: 'हिंदी माध्यम अध्याय', summary: 'हिंदी में पाठ' };
  assert.equal(utils.getChapterContentMedium(hindiChapter), 'hi');
  assert.equal(utils.getMediumOrderedChapters([catalog, hindiChapter], 'hi')[0].id, hindiChapter.id);
  assert.equal(utils.getMediumOrderedChapters([catalog, hindiChapter], 'en')[0].id, catalog.id);
  assert.match(appSrc, /const isHindi = contentMedium === 'hi'/);
  assert.match(appSrc, /contentMedium: next, lang: next/);
  assert.match(appSrc, /getChapterDisplayTitle\(ch, contentMedium\)/);
});

test('#26 PYQ view is separate from mistakes and contains no fake PYQs', () => {
  assert.ok(DEFAULT_DATA.mcqs.every((m) => m.tag !== 'PYQ' && typeof m.pyqYear !== 'number'));
  const pyqMcqs = DEFAULT_DATA.mcqs.filter((m) => m.tag === 'PYQ' && typeof m.pyqYear === 'number');
  assert.equal(pyqMcqs.length, 0);
  assert.match(appSrc, /setModal\('pyq'\)/);
  assert.match(appSrc, /modal === 'pyq'/);
  assert.match(appSrc, /No verified Previous Year Questions/);
  assert.match(fs.readFileSync(path.join(root, 'src', 'lib', 'utils.ts'), 'utf8'), /pyqYear/);

  const parsed = utils.parseBulkMcqs('Q?,A,B,C,D,A,exp,medium,en,2023,JEE Main,Shift 1', {
    subjectId: 'phy',
    board: 'CBSE',
    classLevel: 'Class 12',
    stream: 'PCM',
    examFocus: 'JEE',
  });
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].tag, 'PYQ');
  assert.equal(parsed[0].pyqYear, 2023);
  assert.equal(parsed[0].pyqExam, 'JEE Main');
  assert.equal(parsed[0].pyqShift, 'Shift 1');
});

test('Combined-track countdowns include every active exam', () => {
  assert.deepEqual(utils.getMatchingCountdownIds('Class 10', 'UP Board'), ['up-10']);
  assert.deepEqual(utils.getMatchingCountdownIds('Class 12', 'CBSE', 'Boards', ['Boards', 'JEE']), [
    'cbse-12',
    'jee',
  ]);
  assert.deepEqual(utils.getMatchingCountdownIds('Class 12', 'CBSE', 'JEE', ['Boards', 'JEE', 'NEET']), [
    'cbse-12',
    'jee',
    'neet',
  ]);
  assert.deepEqual(utils.getMatchingCountdownIds('Dropper', 'CBSE', 'JEE', ['JEE', 'NEET']), ['jee', 'neet']);
  assert.deepEqual(utils.getMatchingCountdownIds('Dropper', 'CBSE', 'NEET', ['NEET']), ['neet']);
});
