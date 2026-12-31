import type {
  AppData,
  Chapter,
  ContentTag,
  ExamCountdown,
  Flashcard,
  LangMode,
  McqItem,
  Subject,
  SyllabusStatus,
  UserState,
} from './types';

export const ADMIN_EMAIL = (process.env.NEXT_PUBLIC_ADMIN_EMAIL || '').toLowerCase();
export const SUPPORT_EMAIL = (process.env.NEXT_PUBLIC_SUPPORT_EMAIL || '').trim();

export const BOARDS = ['UP Board', 'CBSE'] as const;
export const CLASSES = ['Class 9', 'Class 10', 'Class 11', 'Class 12', 'Dropper'] as const;
export const STREAMS = ['PCM', 'PCB', 'PCMB', 'Commerce', 'Arts'] as const;
export const EXAMS = ['Boards', 'JEE', 'NEET', 'CUET'] as const;
export const CONTENT_TAGS: ContentTag[] = ['Standard', 'PYQ', 'Board', 'Important'];
export const AVATARS = ['🎓', '🚀', '⚡', '📚', '🧠', '🔬', '🌟', '🦉', '🔥', '🎯'] as const;

const BLOCKED_NICK_TERMS = ['admin', 'moderator', 'official', 'fuck', 'shit', 'bitch', 'asshole', 'sex'];

export function isSeniorClass(cls: string): boolean {
  return cls === 'Class 11' || cls === 'Class 12' || cls === 'Dropper';
}

export function getStreamsForClass(cls: string): readonly string[] {
  if (!isSeniorClass(cls)) return [];
  if (cls === 'Dropper') return ['PCM', 'PCB', 'PCMB'];
  return STREAMS;
}

export function getExamsForTrack(cls: string, stream?: string): readonly string[] {
  if (cls && cls !== 'All' && !isSeniorClass(cls)) return ['Boards'];
  if (cls === 'Dropper') {
    if (stream === 'PCM') return ['JEE', 'CUET', 'Boards'];
    if (stream === 'PCB') return ['NEET', 'CUET', 'Boards'];
    return ['JEE', 'NEET', 'CUET', 'Boards'];
  }
  if (stream === 'PCM') return ['Boards', 'JEE', 'CUET'];
  if (stream === 'PCB') return ['Boards', 'NEET', 'CUET'];
  if (stream === 'PCMB') return ['Boards', 'JEE', 'NEET', 'CUET'];
  if (stream === 'Commerce' || stream === 'Arts') return ['Boards', 'CUET'];
  return EXAMS;
}

export const DEFAULT_EXAM_COUNTDOWNS: ExamCountdown[] = [
  { id: 'cbse-10', label: 'CBSE Class 10 Boards', targetDate: '2027-02-15' },
  { id: 'cbse-12', label: 'CBSE Class 12 Boards', targetDate: '2027-02-18' },
  { id: 'up-10', label: 'UP Board Class 10', targetDate: '2027-02-22' },
  { id: 'up-12', label: 'UP Board Class 12', targetDate: '2027-02-24' },
  { id: 'jee', label: 'JEE Main', targetDate: '2027-01-24' },
  { id: 'neet', label: 'NEET UG', targetDate: '2027-05-02' },
];

export interface StudentTrackOption {
  id: 'cbse-board' | 'up-board' | 'jee' | 'neet';
  label: string;
  hiLabel: string;
  board: string;
  exam: string;
  lockedStream?: string;
}

export function getTrackOptionsForClass(cls: string): StudentTrackOption[] {
  if (cls === 'Class 9' || cls === 'Class 10') {
    return [
      { id: 'cbse-board', label: 'CBSE Board', hiLabel: 'CBSE बोर्ड', board: 'CBSE', exam: 'Boards' },
      { id: 'up-board', label: 'UP Board', hiLabel: 'UP बोर्ड', board: 'UP Board', exam: 'Boards' },
    ];
  }
  if (cls === 'Dropper') {
    return [
      {
        id: 'jee',
        label: 'JEE (PCM)',
        hiLabel: 'JEE (PCM)',
        board: 'CBSE',
        exam: 'JEE',
        lockedStream: 'PCM',
      },
      {
        id: 'neet',
        label: 'NEET (PCB)',
        hiLabel: 'NEET (PCB)',
        board: 'CBSE',
        exam: 'NEET',
        lockedStream: 'PCB',
      },
    ];
  }
  return [
    { id: 'cbse-board', label: 'CBSE Board', hiLabel: 'CBSE बोर्ड', board: 'CBSE', exam: 'Boards' },
    { id: 'up-board', label: 'UP Board', hiLabel: 'UP बोर्ड', board: 'UP Board', exam: 'Boards' },
    { id: 'jee', label: 'JEE (PCM)', hiLabel: 'JEE (PCM)', board: 'CBSE', exam: 'JEE', lockedStream: 'PCM' },
    {
      id: 'neet',
      label: 'NEET (PCB)',
      hiLabel: 'NEET (PCB)',
      board: 'CBSE',
      exam: 'NEET',
      lockedStream: 'PCB',
    },
  ];
}

export function resolveActiveTrackId(cls: string, board: string, exam: string): StudentTrackOption['id'] {
  if (exam === 'JEE') return 'jee';
  if (exam === 'NEET') return 'neet';
  if (cls === 'Dropper') return board === 'UP Board' ? 'jee' : 'jee';
  return board === 'UP Board' ? 'up-board' : 'cbse-board';
}

export function mergeDefaultCountdowns(existing: ExamCountdown[]): ExamCountdown[] {
  const byId = new Map<string, ExamCountdown>();
  for (const cd of existing) byId.set(cd.id, cd);
  const legacyBoards = byId.get('boards');
  return DEFAULT_EXAM_COUNTDOWNS.map((def) => {
    const found = byId.get(def.id);
    if (found) return { ...def, ...found };
    if (legacyBoards && def.id.startsWith('cbse-')) {
      return { ...def, targetDate: legacyBoards.targetDate };
    }
    return def;
  });
}

export function formatShortTrack(cls: string, board: string, stream?: string, exam?: string): string {
  const shortCls =
    cls === 'Dropper' ? 'Dropper' : cls.replace('Class ', '') + (cls.startsWith('Class ') ? 'th' : '');
  if (exam === 'JEE') return `${shortCls} · JEE`;
  if (exam === 'NEET') return `${shortCls} · NEET`;
  const shortBoard = board === 'UP Board' ? 'UP' : board;
  const parts = [shortCls, shortBoard];
  if (isSeniorClass(cls) && stream) parts.push(stream);
  return parts.join(' · ');
}

export function formatStudentTrack(cls: string, board: string, stream?: string, exam?: string): string {
  if (exam === 'JEE') return `${cls} · JEE (PCM)`;
  if (exam === 'NEET') return `${cls} · NEET (PCB)`;
  const parts = [cls, board];
  if (isSeniorClass(cls) && stream) parts.push(stream);
  return parts.join(' · ');
}

export function getSubjectsForAdminTarget(
  subjects: Subject[],
  board: string,
  cls: string,
  stream?: string,
): Subject[] {
  return subjects.filter((s) => {
    if (board && board !== 'All' && s.boards && s.boards.length > 0 && !s.boards.includes(board)) {
      return false;
    }
    if (cls && cls !== 'All' && s.classes && s.classes.length > 0 && !s.classes.includes(cls)) {
      return false;
    }
    if (
      cls &&
      cls !== 'All' &&
      isSeniorClass(cls) &&
      stream &&
      stream !== 'All' &&
      s.streams &&
      s.streams.length > 0 &&
      !s.streams.includes(stream)
    ) {
      return false;
    }
    return true;
  });
}

export function validateNickname(raw: string): { valid: boolean; value: string; error?: string } {
  const cleaned = raw.trim().replace(/\s+/g, ' ');
  if (cleaned.length < 2) {
    return { valid: false, value: cleaned, error: 'Nickname must be at least 2 characters.' };
  }
  if (cleaned.length > 24) {
    return { valid: false, value: cleaned.slice(0, 24), error: 'Max 24 characters allowed.' };
  }
  if (/@/.test(cleaned)) {
    return { valid: false, value: cleaned, error: 'Do not put email addresses in public nicknames.' };
  }
  if (/\d{7,}/.test(cleaned.replace(/\D/g, ''))) {
    return { valid: false, value: cleaned, error: 'Do not put phone numbers in public nicknames.' };
  }
  const low = cleaned.toLowerCase();
  if (BLOCKED_NICK_TERMS.some((term) => low.includes(term))) {
    return { valid: false, value: cleaned, error: 'Please choose a friendly student nickname.' };
  }
  return { valid: true, value: cleaned };
}

export function subjectMatchesTrack(
  s: Subject,
  board: string,
  cls: string,
  stream?: string,
  exam?: string,
): boolean {
  if (isSeniorClass(cls)) {
    if (exam === 'JEE') return ['phy', 'chem', 'math'].includes(s.id);
    if (exam === 'NEET') return ['phy', 'chem', 'bio'].includes(s.id);
  }
  if (s.boards && s.boards.length > 0 && !s.boards.includes(board)) return false;
  if (s.classes && s.classes.length > 0 && !s.classes.includes(cls)) return false;
  if (isSeniorClass(cls) && stream && s.streams && s.streams.length > 0 && !s.streams.includes(stream)) {
    return false;
  }
  return true;
}

export function chapterMatchesTrack(
  ch: Chapter,
  board: string,
  cls: string,
  stream?: string,
  exam?: string,
): boolean {
  if (ch.published === false) return false;
  const isCompetitive = isSeniorClass(cls) && (exam === 'JEE' || exam === 'NEET');

  // Strict exam isolation: Board students never get JEE/NEET; JEE never gets Boards/NEET; NEET never gets Boards/JEE
  const chExam = ch.examFocus || 'Boards';
  if (exam === 'JEE') {
    if (chExam !== 'JEE' && chExam !== 'All') return false;
  } else if (exam === 'NEET') {
    if (chExam !== 'NEET' && chExam !== 'All') return false;
  } else if (chExam === 'JEE' || chExam === 'NEET') {
    return false;
  }

  // Class match (Droppers cover Class 11 + Class 12 syllabus)
  const classOk =
    cls === 'Dropper'
      ? !ch.classLevel ||
        ch.classLevel === 'All' ||
        ch.classLevel === 'Dropper' ||
        ch.classLevel === 'Class 11' ||
        ch.classLevel === 'Class 12'
      : !ch.classLevel || ch.classLevel === 'All' || ch.classLevel === cls;
  if (!classOk) return false;

  // Board match (strict for Board tracks; national competitive exams allow CBSE/All)
  if (!isCompetitive) {
    const boardOk = !ch.board || ch.board === 'All' || ch.board === board;
    if (!boardOk) return false;
  } else if (ch.board && ch.board !== 'All' && ch.board !== 'CBSE' && ch.board !== board) {
    return false;
  }

  // Stream match for Class 11/12/Dropper
  if (
    isSeniorClass(cls) &&
    !isCompetitive &&
    stream &&
    ch.stream &&
    ch.stream !== stream &&
    ch.stream !== 'All'
  ) {
    if (ch.stream === 'PCMB' && (stream === 'PCM' || stream === 'PCB')) return true;
    if (stream === 'PCMB' && (ch.stream === 'PCM' || ch.stream === 'PCB')) return true;
    return false;
  }
  return true;
}

export function getMatchingCountdownId(cls: string, board: string, exam?: string): string {
  if (exam === 'JEE') return 'jee';
  if (exam === 'NEET') return 'neet';
  if (cls === 'Class 9' || cls === 'Class 10') {
    return board === 'UP Board' ? 'up-10' : 'cbse-10';
  }
  return board === 'UP Board' ? 'up-12' : 'cbse-12';
}

export function countdownMatchesTrack(
  cd: ExamCountdown,
  cls: string,
  boardOrStream?: string,
  exam?: string,
): boolean {
  const board = boardOrStream === 'UP Board' || boardOrStream === 'CBSE' ? boardOrStream : 'CBSE';
  return cd.id === getMatchingCountdownId(cls, board, exam);
}

export function getLevelInfo(xp: number) {
  const safeXp = Math.max(0, Math.floor(xp));
  const level = Math.floor(safeXp / 100) + 1;
  const into = safeXp % 100;
  let title = 'Beginner';
  if (level >= 20) title = 'JEE / NEET Warrior';
  else if (level >= 10) title = 'Board Master';
  else if (level >= 5) title = 'Dedicated Scholar';
  else if (level >= 2) title = 'Scholar in Training';
  return { level, into, pct: into, title };
}

export function getTodayKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getLast7DayKeys(ref = new Date()): string[] {
  const keys: string[] = [];
  for (let i = 6; i >= 0; i--) {
    const dt = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate() - i);
    keys.push(getTodayKey(dt));
  }
  return keys;
}

export function getWeekDayLabel(isoDate: string): string {
  const dt = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(dt.getTime())) return '';
  return ['S', 'M', 'T', 'W', 'T', 'F', 'S'][dt.getDay()];
}

export function computeLocalStreakUpdate(
  prevStreak: number,
  prevFreezes: number,
  lastDate?: string,
  prevDays: string[] = [],
  todayStr = getTodayKey(),
): { streak: number; freezes: number; lastStudyDate: string; studyDays: string[] } {
  const studyDays = prevDays.includes(todayStr) ? prevDays : [todayStr, ...prevDays].slice(0, 21);
  if (!lastDate)
    return { streak: Math.max(1, prevStreak || 1), freezes: prevFreezes, lastStudyDate: todayStr, studyDays };
  if (lastDate === todayStr)
    return { streak: prevStreak, freezes: prevFreezes, lastStudyDate: todayStr, studyDays };

  const last = new Date(`${lastDate}T00:00:00`);
  const today = new Date(`${todayStr}T00:00:00`);
  const diffDays = Math.round((today.getTime() - last.getTime()) / (1000 * 60 * 60 * 24));

  if (diffDays === 1) {
    return { streak: prevStreak + 1, freezes: prevFreezes, lastStudyDate: todayStr, studyDays };
  }
  if (diffDays === 2 && prevFreezes > 0) {
    return { streak: prevStreak + 1, freezes: prevFreezes - 1, lastStudyDate: todayStr, studyDays };
  }
  return { streak: 1, freezes: prevFreezes, lastStudyDate: todayStr, studyDays };
}

export function getSyllabusStatus(chapterId: string, user: UserState): SyllabusStatus {
  const note = user.completedNotes.includes(chapterId);
  const video = user.completedVideos.includes(chapterId);
  const audio = user.completedAudios.includes(chapterId);
  const doneCount = Number(note) + Number(video) + Number(audio);
  if (doneCount >= 2 || (note && audio)) return 'mastered';
  if (doneCount === 1 || user.lastChapterId === chapterId) return 'reading';
  return 'not_started';
}

export function sanitizeHttpsUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' ? parsed.toString() : '';
  } catch {
    return '';
  }
}

export function toYouTubeEmbedUrl(raw: string): string {
  const safe = sanitizeHttpsUrl(raw);
  if (!safe) return '';
  try {
    const u = new URL(safe);
    if (u.hostname === 'youtu.be') {
      const id = u.pathname.replace('/', '').split('/')[0];
      return /^[a-zA-Z0-9_-]{6,15}$/.test(id) ? `https://www.youtube-nocookie.com/embed/${id}` : '';
    }
    if (u.hostname.includes('youtube.com')) {
      if (u.pathname.startsWith('/embed/')) {
        return safe.replace('www.youtube.com', 'www.youtube-nocookie.com');
      }
      const v = u.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{6,15}$/.test(v)) {
        return `https://www.youtube-nocookie.com/embed/${v}`;
      }
    }
    return '';
  } catch {
    return '';
  }
}

export function extractGoogleDriveFileId(raw: string): string {
  const safe = sanitizeHttpsUrl(raw);
  if (!safe) return '';
  try {
    const u = new URL(safe);
    if (!u.hostname.includes('drive.google.com')) return '';
    const pathMatch = u.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]{10,})/);
    if (pathMatch?.[1]) return pathMatch[1];
    const idParam = u.searchParams.get('id');
    if (idParam && /^[a-zA-Z0-9_-]{10,}$/.test(idParam)) return idParam;
    return '';
  } catch {
    return '';
  }
}

export function toPdfPreviewUrl(raw: string): string {
  const safe = sanitizeHttpsUrl(raw);
  if (!safe) return '';
  const driveId = extractGoogleDriveFileId(safe);
  if (driveId) return `https://drive.google.com/file/d/${driveId}/preview`;
  if (/\.pdf(\?.*)?$/i.test(safe)) {
    return `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(safe)}`;
  }
  return safe;
}

export function toPdfDownloadUrl(raw: string): string {
  const safe = sanitizeHttpsUrl(raw);
  if (!safe) return '';
  const driveId = extractGoogleDriveFileId(safe);
  if (driveId) return `https://drive.google.com/uc?export=download&id=${driveId}`;
  return safe;
}

export function daysUntil(dateStr: string): number {
  const target = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(target.getTime())) return 0;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diff = Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  return Math.max(0, diff);
}

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatExamDate(dateStr: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return dateStr;
  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  if (monthIdx < 0 || monthIdx > 11 || day < 1 || day > 31) return dateStr;
  return `${day} ${MONTH_SHORT[monthIdx]} ${year}`;
}

export function maskEmail(email: string): string {
  const trimmed = email.trim();
  const at = trimmed.indexOf('@');
  if (at <= 0) return trimmed;
  const local = trimmed.slice(0, at);
  const domain = trimmed.slice(at);
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}***${domain}`;
}

/**
 * Parse a CSV line supporting double-quoted values containing commas.
 */
function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

export interface BulkMcqDefaults {
  subjectId: string;
  chapterId?: string;
  board: string;
  classLevel: string;
  stream?: string;
  examFocus: string;
  tag?: ContentTag;
}

/**
 * Parses CSV or pasted rows into validated MCQ objects.
 * Expected columns: question, option_a, option_b, option_c, option_d, correct(A/B/C/D or 0-3), explanation, difficulty, language
 */
export function parseBulkMcqs(rawText: string, defaults: BulkMcqDefaults): McqItem[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];

  const result: McqItem[] = [];
  for (let i = 0; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    if (cols.length < 6) continue;
    if (i === 0 && cols[0].toLowerCase() === 'question') continue;

    const [q, a, b, c, d, rawCorrect, exp = '', rawDiff = 'medium', rawLang = 'en'] = cols;
    if (!q || !a || !b || !c || !d) continue;

    let correctIndex = 0;
    const cUp = rawCorrect.toUpperCase();
    if (cUp === 'A' || cUp === '0') correctIndex = 0;
    else if (cUp === 'B' || cUp === '1') correctIndex = 1;
    else if (cUp === 'C' || cUp === '2') correctIndex = 2;
    else if (cUp === 'D' || cUp === '3') correctIndex = 3;

    const dLow = rawDiff.toLowerCase();
    const difficulty: 'easy' | 'medium' | 'hard' = dLow === 'easy' || dLow === 'hard' ? dLow : 'medium';
    const language: LangMode = rawLang.toLowerCase().startsWith('hi') ? 'hi' : 'en';

    result.push({
      id: `q-bulk-${Date.now()}-${i}`,
      subjectId: defaults.subjectId,
      chapterId: defaults.chapterId,
      board: defaults.board,
      classLevel: defaults.classLevel,
      stream: defaults.stream,
      examFocus: defaults.examFocus,
      tag: defaults.tag || 'Standard',
      published: true,
      language,
      difficulty,
      question: q,
      options: [a, b, c, d],
      correctIndex,
      explanation: exp || 'Added via Bulk MCQ Importer.',
    });
  }
  return result;
}

export function parseBulkFlashcards(rawText: string, subjectId: string, chapterId?: string): Flashcard[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];
  const out: Flashcard[] = [];
  for (let i = 0; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    if (cols.length < 2) continue;
    if (i === 0 && cols[0].toLowerCase() === 'front') continue;
    const [front, back] = cols;
    if (!front || !back) continue;
    out.push({
      id: `fc-bulk-${Date.now()}-${i}`,
      subjectId,
      chapterId,
      front,
      back,
    });
  }
  return out;
}

export const SAMPLE_MCQ_CSV = [
  'question,option_a,option_b,option_c,option_d,correct,explanation,difficulty,language',
  '"SI unit of electric flux is:","V·m","N/C","J·s","Tesla",A,"Electric flux Φ = E·A has unit (N/C)·m² = V·m.",easy,en',
  '"Which lens is used to correct myopia?","Convex","Concave","Cylindrical","Plano-convex",B,"Myopia (nearsightedness) is corrected with a diverging concave lens.",easy,en',
  '"Dimension of Planck constant h is:","ML²T⁻¹","MLT⁻²","ML²T⁻²","M⁰LT⁻¹",A,"E = hν ⇒ [h] = [E]/[ν] = ML²T⁻² / T⁻¹ = ML²T⁻¹.",medium,en',
].join('\n');

export const SAMPLE_FLASHCARD_CSV = [
  'front,back',
  '"Ohm\'s Law","V = I × R  (at constant temperature)"',
  '"Quadratic Formula","x = (-b ± √(b² - 4ac)) / 2a"',
  '"Ideal Gas Equation","PV = nRT  (R = 8.314 J/mol·K)"',
].join('\n');

export function validateBackupJson(raw: string): { ok: boolean; data?: Partial<AppData>; error?: string } {
  try {
    const parsed = JSON.parse(raw) as { data?: Partial<AppData> } & Partial<AppData>;
    const candidate = parsed.data && typeof parsed.data === 'object' ? parsed.data : parsed;
    if (
      !candidate ||
      (!Array.isArray(candidate.subjects) &&
        !Array.isArray(candidate.chapters) &&
        !Array.isArray(candidate.mcqs))
    ) {
      return { ok: false, error: 'Backup JSON missing subjects, chapters, or mcqs arrays.' };
    }
    return { ok: true, data: candidate };
  } catch {
    return { ok: false, error: 'Invalid JSON file format.' };
  }
}

export function buildWhatsAppShareUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function csvCell(val: string | number | boolean | undefined): string {
  const s = String(val ?? '');
  return `"${s.replace(/"/g, '""')}"`;
}

export function exportChaptersCsv(chapters: Chapter[], subjects: Subject[], mcqs: McqItem[]): string {
  const subjMap = new Map(subjects.map((s) => [s.id, s.name]));
  const mcqCountMap = new Map<string, number>();
  for (const m of mcqs) {
    if (m.chapterId && m.published !== false) {
      mcqCountMap.set(m.chapterId, (mcqCountMap.get(m.chapterId) || 0) + 1);
    }
  }
  const header = [
    'id',
    'subject',
    'class',
    'board',
    'stream',
    'exam',
    'num',
    'title',
    'hi_title',
    'published',
    'has_pdf',
    'has_formula_pdf',
    'has_video',
    'has_audio',
    'mcq_count',
    'pdf_url',
    'formula_pdf_url',
    'video_url',
  ].join(',');
  const rows = chapters.map((c) =>
    [
      csvCell(c.id),
      csvCell(subjMap.get(c.subjectId) || c.subjectId),
      csvCell(c.classLevel),
      csvCell(c.board),
      csvCell(c.stream || ''),
      csvCell(c.examFocus),
      csvCell(c.num),
      csvCell(c.title),
      csvCell(c.hiTitle),
      csvCell(c.published !== false ? 'published' : 'draft'),
      csvCell(Boolean(c.pdfUrl)),
      csvCell(Boolean(c.formulaPdfUrl)),
      csvCell(Boolean(c.videoUrl)),
      csvCell(Boolean(c.audioUrl)),
      csvCell(mcqCountMap.get(c.id) || 0),
      csvCell(c.pdfUrl),
      csvCell(c.formulaPdfUrl || ''),
      csvCell(c.videoUrl),
    ].join(','),
  );
  return [header, ...rows].join('\n');
}
