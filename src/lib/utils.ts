import type { LangMode, McqItem } from './types';

export const ADMIN_EMAIL = (process.env.NEXT_PUBLIC_ADMIN_EMAIL || 'dcironmangamer@gmail.com').toLowerCase();

export const BOARDS = ['UP Board', 'CBSE'] as const;
export const CLASSES = ['Class 9', 'Class 10', 'Class 11', 'Class 12', 'Dropper'] as const;
export const EXAMS = ['Boards', 'JEE', 'NEET'] as const;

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
      if (u.pathname.startsWith('/embed/'))
        return safe.replace('www.youtube.com', 'www.youtube-nocookie.com');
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

export function daysUntil(dateStr: string): number {
  const target = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(target.getTime())) return 0;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diff = Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  return Math.max(0, diff);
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
  examFocus: string;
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
    // Skip header row automatically
    if (i === 0 && cols[0].toLowerCase() === 'question') continue;

    const [q, a, b, c, d, rawCorrect, exp = '', rawDiff = 'medium', rawLang = 'en'] = cols;
    if (!q || !a || !b || !c || !d) continue;

    let correctIndex = 0;
    const cUp = rawCorrect.toUpperCase();
    if (cUp === 'A' || cUp === '0' || (cUp === '1' && cols[5] === '0')) correctIndex = 0;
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
      examFocus: defaults.examFocus,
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

export const SAMPLE_MCQ_CSV = [
  'question,option_a,option_b,option_c,option_d,correct,explanation,difficulty,language',
  '"SI unit of electric flux is:","V·m","N/C","J·s","Tesla",A,"Electric flux Φ = E·A has unit (N/C)·m² = V·m.",easy,en',
  '"Which lens is used to correct myopia?","Convex","Concave","Cylindrical","Plano-convex",B,"Myopia (nearsightedness) is corrected with a diverging concave lens.",easy,en',
  '"Dimension of Planck constant h is:","ML²T⁻¹","MLT⁻²","ML²T⁻²","M⁰LT⁻¹",A,"E = hν ⇒ [h] = [E]/[ν] = ML²T⁻² / T⁻¹ = ML²T⁻¹.",medium,en',
].join('\n');

export function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
