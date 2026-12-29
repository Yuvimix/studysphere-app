import { getSupabaseClient } from './supabase';
import type {
  AdminStats,
  AppData,
  AppNotification,
  BugReport,
  Chapter,
  ExamCountdown,
  Flashcard,
  LeaderboardEntry,
  McqItem,
  Subject,
  UserState,
} from './types';

function formatRelativeTime(iso?: string | null): string {
  if (!iso) return 'Recently';
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return 'Recently';
  const diffMin = Math.floor((Date.now() - ts) / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return `${Math.floor(diffHr / 24)}d ago`;
}

export async function checkServerIsAdmin(): Promise<boolean | null> {
  const sb = getSupabaseClient();
  if (!sb) return null;
  const { data, error } = await sb.rpc('check_is_admin');
  if (error) return null;
  return Boolean(data);
}

export async function fetchRemoteLeaderboard(): Promise<LeaderboardEntry[] | null> {
  const sb = getSupabaseClient();
  if (!sb) return null;

  // Prefer privacy-safe RPC with is_me highlight (no UUID exposure)
  const rpcRes = await sb.rpc('get_leaderboard', { p_limit: 20 });
  if (!rpcRes.error && Array.isArray(rpcRes.data) && rpcRes.data.length > 0) {
    return rpcRes.data.map(
      (r: {
        nickname: string;
        avatar?: string;
        selected_class: string;
        selected_board: string;
        xp: number;
        is_me?: boolean;
      }) => ({
        nickname: r.is_me ? `${r.nickname} (You)` : r.nickname,
        avatar: r.avatar,
        cls: `${r.selected_class} · ${r.selected_board}`,
        xp: r.xp,
        isMe: Boolean(r.is_me),
      }),
    );
  }

  // Fallback to v1 view before Batch 1 SQL migration is applied
  const { data } = await sb.from('public_leaderboard').select('*').limit(10);
  if (!data || data.length === 0) return null;
  return data.map((r: { nickname: string; selected_class: string; selected_board: string; xp: number }) => ({
    nickname: r.nickname,
    cls: `${r.selected_class} · ${r.selected_board}`,
    xp: r.xp,
  }));
}

export async function fetchRemoteContent(isAdmin: boolean): Promise<Partial<AppData> | null> {
  const sb = getSupabaseClient();
  if (!sb) return null;

  const [subjRes, chRes, flashRes, notifRes, cdRes] = await Promise.all([
    sb.from('subjects').select('*').order('sort_order', { ascending: true }),
    sb.from('chapters').select('*').order('created_at', { ascending: false }).limit(200),
    sb.from('flashcards').select('*').order('created_at', { ascending: false }).limit(200),
    sb.from('notifications').select('*').order('created_at', { ascending: false }).limit(50),
    sb.from('exam_countdowns').select('*'),
  ]);

  const out: Partial<AppData> = {};

  if (!subjRes.error && subjRes.data && subjRes.data.length > 0) {
    out.subjects = subjRes.data.map((s) => ({
      id: s.id,
      name: s.name,
      hiName: s.hi_name,
      icon: s.icon,
      grad: s.grad,
      description: s.description || '',
      boards: Array.isArray(s.boards) ? s.boards : undefined,
      classes: Array.isArray(s.classes) ? s.classes : undefined,
      streams: Array.isArray(s.streams) ? s.streams : undefined,
    }));
  }

  if (!chRes.error && chRes.data && chRes.data.length > 0) {
    out.chapters = chRes.data.map((c) => ({
      id: c.id,
      subjectId: c.subject_id,
      board: c.board,
      classLevel: c.class_level,
      stream: c.stream || undefined,
      examFocus: c.exam_focus,
      num: c.chapter_num,
      title: c.title,
      hiTitle: c.hi_title,
      duration: c.duration,
      summary: c.summary || '',
      formulas: Array.isArray(c.formulas) ? c.formulas : [],
      pdfUrl: c.pdf_url || '',
      videoTitle: c.video_title || '',
      videoUrl: c.video_url || '',
      audioTitle: c.audio_title || '',
      audioUrl: c.audio_url || '',
      audioLength: c.audio_length || '04:00',
    }));
  }

  // MCQs: Admin reads full `mcqs` table; Students read `public_mcqs` (no answer key leaked!)
  const mcqTable = isAdmin ? 'mcqs' : 'public_mcqs';
  const mcqRes = await sb.from(mcqTable).select('*').order('created_at', { ascending: false }).limit(200);
  if (!mcqRes.error && mcqRes.data && mcqRes.data.length > 0) {
    out.mcqs = mcqRes.data.map((m) => ({
      id: m.id,
      subjectId: m.subject_id,
      chapterId: m.chapter_id || undefined,
      board: m.board,
      classLevel: m.class_level,
      stream: m.stream || undefined,
      examFocus: m.exam_focus,
      language: m.language === 'hi' ? 'hi' : 'en',
      difficulty: m.difficulty === 'easy' || m.difficulty === 'hard' ? m.difficulty : 'medium',
      question: m.question,
      options: (Array.isArray(m.options) && m.options.length === 4 ? m.options : ['', '', '', '']) as [
        string,
        string,
        string,
        string,
      ],
      correctIndex: typeof m.correct_index === 'number' ? m.correct_index : -1,
      explanation: m.explanation || '',
      serverGraded: !isAdmin && typeof m.correct_index !== 'number',
    }));
  } else if (!isAdmin) {
    // Graceful fallback before Batch 1 SQL migration is applied
    const fallbackRes = await sb
      .from('mcqs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(200);
    if (!fallbackRes.error && fallbackRes.data && fallbackRes.data.length > 0) {
      out.mcqs = fallbackRes.data.map((m) => ({
        id: m.id,
        subjectId: m.subject_id,
        chapterId: m.chapter_id || undefined,
        board: m.board,
        classLevel: m.class_level,
        examFocus: m.exam_focus,
        language: m.language === 'hi' ? 'hi' : 'en',
        difficulty: m.difficulty === 'easy' || m.difficulty === 'hard' ? m.difficulty : 'medium',
        question: m.question,
        options: (Array.isArray(m.options) && m.options.length === 4 ? m.options : ['', '', '', '']) as [
          string,
          string,
          string,
          string,
        ],
        correctIndex: typeof m.correct_index === 'number' ? m.correct_index : 0,
        explanation: m.explanation || '',
        serverGraded: false,
      }));
    }
  }

  if (!flashRes.error && flashRes.data && flashRes.data.length > 0) {
    out.flashcards = flashRes.data.map((f) => ({
      id: f.id,
      subjectId: f.subject_id,
      chapterId: f.chapter_id || undefined,
      front: f.front_text,
      back: f.back_text,
    })) as Flashcard[];
  }

  if (!notifRes.error && notifRes.data && notifRes.data.length > 0) {
    out.notifications = notifRes.data.map((n) => ({
      id: n.id,
      title: n.title,
      body: n.body,
      targetBoard: n.target_board || 'All',
      targetClass: n.target_class || 'All',
      time: formatRelativeTime(n.created_at),
      read: false,
    })) as AppNotification[];
  }

  if (!cdRes.error && cdRes.data && cdRes.data.length > 0) {
    out.countdowns = cdRes.data.map((c) => ({
      id: c.id,
      label: c.label,
      targetDate: c.target_date,
    })) as ExamCountdown[];
  }

  if (isAdmin) {
    const bugRes = await sb
      .from('bug_reports')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100);
    if (!bugRes.error && bugRes.data) {
      out.bugs = bugRes.data.map((b) => ({
        id: b.id,
        message: b.message,
        pageHint: b.page_hint || '',
        time: formatRelativeTime(b.created_at),
        resolved: Boolean(b.resolved),
        reportType:
          b.report_type === 'question' || b.report_type === 'chapter_request' ? b.report_type : 'bug',
        targetId: b.target_id || undefined,
      })) as BugReport[];
    }
  }

  return out;
}

export async function fetchAndEnsureRemoteProfile(
  userId: string,
  fallbackNick: string,
): Promise<Partial<UserState> | null> {
  const sb = getSupabaseClient();
  if (!sb) return null;

  const { data, error } = await sb.from('profiles').select('*').eq('id', userId).maybeSingle();
  if (error) return null;

  if (!data) {
    const safeNick = fallbackNick.trim().slice(0, 24) || 'Student';
    await sb.from('profiles').insert({ id: userId, nickname: safeNick });
    return { nickname: safeNick };
  }

  return {
    nickname: data.nickname || fallbackNick,
    avatar: data.avatar || undefined,
    selectedClass: data.selected_class || 'Class 12',
    selectedBoard: data.selected_board || 'CBSE',
    selectedStream: data.selected_stream || undefined,
    selectedExam: data.selected_exam || 'JEE',
    lang: data.lang === 'hi' ? 'hi' : 'en',
    xp: typeof data.xp === 'number' ? data.xp : 0,
    streak: typeof data.streak === 'number' ? data.streak : 1,
    freezes: typeof data.freezes === 'number' ? data.freezes : 1,
    bookmarks: Array.isArray(data.bookmarks) ? data.bookmarks : [],
    completedNotes: Array.isArray(data.completed_notes) ? data.completed_notes : [],
    completedVideos: Array.isArray(data.completed_videos) ? data.completed_videos : [],
    completedAudios: Array.isArray(data.completed_audios) ? data.completed_audios : [],
    mistakeIds: Array.isArray(data.mistake_ids) ? data.mistake_ids : [],
    solvedQuizCount: typeof data.solved_quiz_count === 'number' ? data.solved_quiz_count : 0,
    pomoDoneCount: typeof data.pomo_done_count === 'number' ? data.pomo_done_count : 0,
    onboardingDone: typeof data.onboarding_done === 'boolean' ? data.onboarding_done : undefined,
    lastStudyDate: data.last_study_date || undefined,
  };
}

export async function syncProfilePrefs(userId: string, patch: Record<string, unknown>) {
  const sb = getSupabaseClient();
  if (!sb || !userId) return;
  await sb.from('profiles').update(patch).eq('id', userId);
}

// --- Anti-Cheat Server RPC Wrappers ---

export async function submitMcqRemote(mcqId: string, selectedIndex: number) {
  const sb = getSupabaseClient();
  if (!sb) return null;
  const { data, error } = await sb.rpc('submit_mcq', {
    p_mcq_id: mcqId,
    p_selected_index: selectedIndex,
  });
  if (error) return { error: 'RPC_MISSING' as const };
  return data as {
    error?: string;
    cooldown_hit?: boolean;
    message?: string;
    is_correct?: boolean;
    correct_index?: number;
    explanation?: string;
    xp_awarded?: number;
    new_xp?: number;
  };
}

export async function startActivityRemote(kind: 'pomodoro' | 'note' | 'video' | 'audio', targetId: string) {
  const sb = getSupabaseClient();
  if (!sb) return;
  await sb.rpc('start_activity', { p_kind: kind, p_target_id: targetId });
}

export async function completeChapterActivityRemote(kind: 'note' | 'video' | 'audio', chapterId: string) {
  const sb = getSupabaseClient();
  if (!sb) return null;
  const { data, error } = await sb.rpc('complete_chapter_activity', {
    p_kind: kind,
    p_chapter_id: chapterId,
  });
  if (error) return { error: 'RPC_MISSING' as const };
  return data as {
    error?: string;
    already_claimed?: boolean;
    xp_awarded?: number;
    new_xp?: number;
    remaining_sec?: number;
  };
}

export async function completePomodoroRemote() {
  const sb = getSupabaseClient();
  if (!sb) return null;
  const { data, error } = await sb.rpc('complete_pomodoro');
  if (error) return { error: 'RPC_MISSING' as const };
  return data as {
    error?: string;
    elapsed_sec?: number;
    xp_awarded?: number;
    new_xp?: number;
  };
}

export async function awardFlashcardXpRemote(cardId: string) {
  const sb = getSupabaseClient();
  if (!sb) return null;
  const { data, error } = await sb.rpc('award_flashcard_xp', { p_card_id: cardId });
  if (error) return { error: 'RPC_MISSING' as const };
  return data as {
    error?: string;
    already_claimed?: boolean;
    xp_awarded?: number;
    new_xp?: number;
  };
}

export async function fetchAdminStatsRemote(): Promise<AdminStats | null> {
  const sb = getSupabaseClient();
  if (!sb) return null;
  const { data, error } = await sb.rpc('get_admin_stats');
  if (error || !data) return null;
  return data as AdminStats;
}

export async function resolveSuspiciousFlagRemote(flagId: string): Promise<boolean> {
  const sb = getSupabaseClient();
  if (!sb) return false;
  const { error } = await sb.rpc('resolve_suspicious_flag', { p_flag_id: flagId });
  return !error;
}

export async function deleteMyAccountRemote(): Promise<{ ok: boolean; error?: string }> {
  const sb = getSupabaseClient();
  if (!sb) return { ok: true };
  const { error } = await sb.rpc('delete_my_account');
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

// --- Live Content Write Helpers ---

export async function upsertSubjectRemote(s: Subject): Promise<string | null> {
  const sb = getSupabaseClient();
  if (!sb) return null;
  const { error } = await sb.from('subjects').upsert({
    id: s.id,
    name: s.name,
    hi_name: s.hiName,
    icon: s.icon,
    grad: s.grad,
    description: s.description,
  });
  return error ? error.message : null;
}

export async function upsertChapterRemote(c: Chapter): Promise<string | null> {
  const sb = getSupabaseClient();
  if (!sb) return null;
  const { error } = await sb.from('chapters').upsert({
    id: c.id,
    subject_id: c.subjectId,
    board: c.board,
    class_level: c.classLevel,
    exam_focus: c.examFocus,
    chapter_num: c.num,
    title: c.title,
    hi_title: c.hiTitle,
    duration: c.duration,
    summary: c.summary,
    formulas: c.formulas,
    pdf_url: c.pdfUrl,
    video_title: c.videoTitle,
    video_url: c.videoUrl,
    audio_title: c.audioTitle,
    audio_url: c.audioUrl,
    audio_length: c.audioLength,
    published: true,
  });
  return error ? error.message : null;
}

export async function insertMcqsRemote(items: McqItem[]): Promise<string | null> {
  const sb = getSupabaseClient();
  if (!sb) return null;
  const rows = items.map((m) => ({
    id: m.id,
    subject_id: m.subjectId,
    chapter_id: m.chapterId || null,
    board: m.board,
    class_level: m.classLevel,
    exam_focus: m.examFocus,
    language: m.language,
    difficulty: m.difficulty,
    question: m.question,
    options: m.options,
    correct_index: m.correctIndex,
    explanation: m.explanation,
    published: true,
  }));
  const { error } = await sb.from('mcqs').upsert(rows);
  return error ? error.message : null;
}

export async function deleteMcqRemote(id: string): Promise<string | null> {
  const sb = getSupabaseClient();
  if (!sb) return null;
  const { error } = await sb.from('mcqs').delete().eq('id', id);
  return error ? error.message : null;
}

export async function insertNotificationRemote(n: AppNotification): Promise<string | null> {
  const sb = getSupabaseClient();
  if (!sb) return null;
  const { error } = await sb.from('notifications').insert({
    id: n.id,
    title: n.title,
    body: n.body,
    target_board: n.targetBoard,
    target_class: n.targetClass,
  });
  return error ? error.message : null;
}

export async function updateCountdownRemote(cd: ExamCountdown): Promise<string | null> {
  const sb = getSupabaseClient();
  if (!sb) return null;
  const { error } = await sb.from('exam_countdowns').upsert({
    id: cd.id,
    label: cd.label,
    target_date: cd.targetDate,
  });
  return error ? error.message : null;
}

export async function insertBugReportRemote(bug: BugReport, userId?: string | null): Promise<string | null> {
  const sb = getSupabaseClient();
  if (!sb) return null;
  const { error } = await sb.from('bug_reports').insert({
    id: bug.id,
    user_id: userId || null,
    message: bug.message,
    page_hint: bug.pageHint,
    resolved: false,
    report_type: bug.reportType || 'bug',
    target_id: bug.targetId || '',
  });
  // Fallback if Batch 1 columns aren't migrated yet
  if (error?.message.includes('report_type')) {
    const fb = await sb.from('bug_reports').insert({
      id: bug.id,
      user_id: userId || null,
      message: bug.message,
      page_hint: bug.pageHint,
      resolved: false,
    });
    return fb.error ? fb.error.message : null;
  }
  return error ? error.message : null;
}

export async function resolveBugRemote(id: string): Promise<string | null> {
  const sb = getSupabaseClient();
  if (!sb) return null;
  const { error } = await sb.from('bug_reports').update({ resolved: true }).eq('id', id);
  return error ? error.message : null;
}
