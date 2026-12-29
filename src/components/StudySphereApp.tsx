'use client';

import {
  awardFlashcardXpRemote,
  checkServerIsAdmin,
  completeChapterActivityRemote,
  completePomodoroRemote,
  deleteMcqRemote,
  deleteMyAccountRemote,
  fetchAdminStatsRemote,
  fetchAndEnsureRemoteProfile,
  fetchRemoteContent,
  fetchRemoteLeaderboard,
  insertBugReportRemote,
  insertMcqsRemote,
  insertNotificationRemote,
  resolveBugRemote,
  resolveSuspiciousFlagRemote,
  startActivityRemote,
  submitMcqRemote,
  syncProfilePrefs,
  updateCountdownRemote,
  upsertChapterRemote,
  upsertSubjectRemote,
} from '@/lib/cloud';
import { DEFAULT_DATA, DEFAULT_USER } from '@/lib/seed';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import type {
  AdminStats,
  AppData,
  Chapter,
  ExamCountdown,
  LeaderboardEntry,
  MainTab,
  McqItem,
  Subject,
  UserState,
} from '@/lib/types';
import { ADMIN_EMAIL, BOARDS, CLASSES, EXAMS, daysUntil, downloadTextFile, getLevelInfo } from '@/lib/utils';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bell,
  BookOpen,
  Bookmark,
  Bug,
  CalendarClock,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  EyeOff,
  HelpCircle,
  Home,
  Layers,
  Lock,
  LogOut,
  Moon,
  RotateCcw,
  Search,
  Shield,
  Sun,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import AdminPanel from './AdminPanel';
import ChapterReader from './ChapterReader';

const USER_KEY_PREFIX = 'studysphere_user_v2_';
const DATA_KEY = 'studysphere_data_v1';
const getUserKey = (uid?: string | null) => `${USER_KEY_PREFIX}${uid || 'guest'}`;

const NAV_ITEMS: { id: MainTab; en: string; hi: string; icon: typeof Home }[] = [
  { id: 'home', en: 'Home', hi: 'होम', icon: Home },
  { id: 'study', en: 'Study Hub', hi: 'स्टडी हब', icon: BookOpen },
  { id: 'quiz', en: 'MCQ Quiz', hi: 'MCQ क्विज़', icon: HelpCircle },
  { id: 'profile', en: 'Profile', hi: 'प्रोफ़ाइल', icon: User },
];

export default function StudySphereApp() {
  const [user, setUser] = useState<UserState>(DEFAULT_USER);
  const [data, setData] = useState<AppData>(DEFAULT_DATA);
  const [hydrated, setHydrated] = useState(false);

  const [tabIdx, setTabIdx] = useState(0);
  const [slideDir, setSlideDir] = useState(1);
  const [activeSubjectId, setActiveSubjectId] = useState<string | null>(null);
  const [activeChapterId, setActiveChapterId] = useState<string | null>(null);
  const [showAdmin, setShowAdmin] = useState(false);
  const [showNotifs, setShowNotifs] = useState(false);
  const [modal, setModal] = useState<
    'none' | 'track' | 'auth' | 'bug' | 'privacy' | 'flash' | 'recovery' | 'deleteConfirm'
  >('none');

  // Study Hub filters
  const [searchQuery, setSearchQuery] = useState('');
  const [savedOnly, setSavedOnly] = useState(false);

  // Quiz state
  const [mistakeMode, setMistakeMode] = useState(false);
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizPicked, setQuizPicked] = useState<number | null>(null);
  const [quizScore, setQuizScore] = useState(0);
  const [quizDone, setQuizDone] = useState(false);
  const [quizGrading, setQuizGrading] = useState(false);
  const [quizGraded, setQuizGraded] = useState<{
    isCorrect: boolean;
    correctIndex: number;
    explanation: string;
  } | null>(null);

  // Flashcards state
  const [flashIdx, setFlashIdx] = useState(0);
  const [flashFlipped, setFlashFlipped] = useState(false);

  // Pomodoro state
  const [pomoMode, setPomoMode] = useState<'study' | 'break'>('study');
  const [pomoSec, setPomoSec] = useState(25 * 60);
  const [pomoRunning, setPomoRunning] = useState(false);

  // Toasts
  const [toasts, setToasts] = useState<{ id: number; msg: string }[]>([]);

  // Auth inputs & verified Supabase session
  const [sessionUserId, setSessionUserId] = useState<string | null>(null);
  const [sessionEmail, setSessionEmail] = useState('');
  const [isAdminVerified, setIsAdminVerified] = useState(false);
  const [adminStats, setAdminStats] = useState<AdminStats | null>(null);
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [authNick, setAuthNick] = useState('Student');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [recoveryPassword, setRecoveryPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authMsg, setAuthMsg] = useState('');
  const [bugText, setBugText] = useState('');
  const [reportTargetMcq, setReportTargetMcq] = useState<McqItem | null>(null);

  // Leaderboard (live from Supabase or sample fallback)
  const [remoteBoard, setRemoteBoard] = useState<LeaderboardEntry[] | null>(null);

  // Only show Admin Panel button to verified Admin (or in Demo mode without Supabase keys)
  const canSeeAdmin =
    !isSupabaseConfigured ||
    Boolean(isAdminVerified) ||
    (Boolean(sessionEmail) && sessionEmail.toLowerCase() === ADMIN_EMAIL);

  const swipeStart = useRef<{ x: number; y: number } | null>(null);

  const toast = useCallback((msg: string) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-2), { id, msg }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 2600);
  }, []);

  const loadLocalUser = useCallback((uid?: string | null) => {
    try {
      const savedU = localStorage.getItem(getUserKey(uid));
      if (savedU) {
        const parsed = JSON.parse(savedU) as Partial<UserState>;
        setUser({ ...DEFAULT_USER, ...parsed });
        if (parsed.nickname) setAuthNick(parsed.nickname);
        if (parsed.email) setAuthEmail(parsed.email);
        return;
      }
    } catch {
      // Ignore storage errors
    }
    setUser(DEFAULT_USER);
  }, []);

  const refreshAdminStats = useCallback(async () => {
    const stats = await fetchAdminStatsRemote();
    setAdminStats(stats);
  }, []);

  // Load saved state + register PWA service worker
  useEffect(() => {
    loadLocalUser(null);
    try {
      const savedD = localStorage.getItem(DATA_KEY);
      if (savedD) {
        const parsedD = JSON.parse(savedD) as Partial<AppData>;
        setData((prev) => ({ ...prev, ...parsedD }));
      }
    } catch {
      // Ignore storage errors in restricted modes
    }
    setHydrated(true);

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  }, [loadLocalUser]);

  // Apply Light/Dark theme attribute
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', user.theme);
  }, [user.theme]);

  // Persist local state isolated per signed-in account
  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(getUserKey(sessionUserId), JSON.stringify(user));
      localStorage.setItem(DATA_KEY, JSON.stringify(data));
    } catch {
      // Ignore quota errors
    }
  }, [user, data, hydrated, sessionUserId]);

  // Full live Supabase session + content + profile + leaderboard sync
  useEffect(() => {
    const sb = getSupabaseClient();
    if (!sb) return;
    let cancelled = false;

    const hydrateForSession = async (
      session: {
        user: { id: string; email?: string; user_metadata?: Record<string, unknown> };
      } | null,
    ) => {
      const uid = session?.user?.id || null;
      const email = session?.user?.email || '';
      const metaName = String(
        session?.user?.user_metadata?.full_name ||
          session?.user?.user_metadata?.name ||
          session?.user?.user_metadata?.nickname ||
          '',
      ).trim();

      if (cancelled) return;
      setSessionUserId(uid);
      setSessionEmail(email);

      let adminFlag = false;
      if (uid) {
        loadLocalUser(uid);
        const serverAdmin = await checkServerIsAdmin();
        adminFlag = serverAdmin !== null ? serverAdmin : email.toLowerCase() === ADMIN_EMAIL;
      }
      if (cancelled) return;
      setIsAdminVerified(adminFlag);

      if (uid) {
        const fallbackNick = metaName.split(/\s+/)[0] || email.split('@')[0] || 'Student';
        const remoteProf = await fetchAndEnsureRemoteProfile(uid, fallbackNick);
        if (!cancelled && remoteProf) {
          setUser((u) => ({
            ...u,
            ...remoteProf,
            email,
            nickname: remoteProf.nickname || fallbackNick,
          }));
          if (remoteProf.nickname) setAuthNick(remoteProf.nickname);
        } else if (!cancelled) {
          setUser((u) => ({ ...u, email }));
        }
      } else {
        setAdminStats(null);
      }

      const [remoteContent, lb] = await Promise.all([
        fetchRemoteContent(adminFlag),
        fetchRemoteLeaderboard(),
      ]);
      if (cancelled) return;
      if (remoteContent) {
        setData((prev) => ({
          ...prev,
          ...(remoteContent.subjects ? { subjects: remoteContent.subjects } : {}),
          ...(remoteContent.chapters ? { chapters: remoteContent.chapters } : {}),
          ...(remoteContent.mcqs ? { mcqs: remoteContent.mcqs } : {}),
          ...(remoteContent.flashcards ? { flashcards: remoteContent.flashcards } : {}),
          ...(remoteContent.notifications ? { notifications: remoteContent.notifications } : {}),
          ...(remoteContent.countdowns ? { countdowns: remoteContent.countdowns } : {}),
          ...(remoteContent.bugs ? { bugs: remoteContent.bugs } : {}),
        }));
      }
      if (lb) setRemoteBoard(lb);

      if (adminFlag) {
        const stats = await fetchAdminStatsRemote();
        if (!cancelled) setAdminStats(stats);
      }
    };

    sb.auth.getSession().then(({ data: sessionData }) => {
      hydrateForSession(sessionData.session);
    });

    const { data: authListener } = sb.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        setAuthError('');
        setAuthMsg('');
        setModal('recovery');
      }
      hydrateForSession(session);
    });

    return () => {
      cancelled = true;
      authListener.subscription.unsubscribe();
    };
  }, [loadLocalUser]);

  const addXP = useCallback(
    (amount: number, reason: string) => {
      setUser((prev) => {
        const beforeLv = getLevelInfo(prev.xp).level;
        const nextXp = prev.xp + amount;
        const afterLv = getLevelInfo(nextXp).level;
        if (afterLv > beforeLv) {
          window.setTimeout(() => toast(`🎉 Level Up! Now Level ${afterLv}!`), 350);
        }
        return { ...prev, xp: nextXp };
      });
      toast(`+${amount} XP · ${reason}`);
    },
    [toast],
  );

  // Pomodoro timer loop
  useEffect(() => {
    if (!pomoRunning) return;
    const id = window.setInterval(() => {
      setPomoSec((s) => {
        if (s <= 1) {
          setPomoRunning(false);
          if (pomoMode === 'study') {
            setUser((u) => ({ ...u, pomoDoneCount: u.pomoDoneCount + 1 }));
            addXP(25, 'Focus Session Complete!');
            setPomoMode('break');
            return 5 * 60;
          }
          toast('Break over — back to study!');
          setPomoMode('study');
          return 25 * 60;
        }
        return s - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [pomoRunning, pomoMode, addXP, toast]);

  const goTab = useCallback(
    (next: number) => {
      const clamped = Math.max(0, Math.min(NAV_ITEMS.length - 1, next));
      setSlideDir(clamped >= tabIdx ? 1 : -1);
      setTabIdx(clamped);
    },
    [tabIdx],
  );

  // Keyboard navigation (← → switch tabs, Esc closes overlays)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'Escape') {
        if (modal !== 'none') return setModal('none');
        if (showNotifs) return setShowNotifs(false);
        if (activeChapterId) return setActiveChapterId(null);
        if (showAdmin) return setShowAdmin(false);
        if (activeSubjectId) return setActiveSubjectId(null);
      }
      if (!activeChapterId && !showAdmin && modal === 'none') {
        if (e.key === 'ArrowRight') goTab(tabIdx + 1);
        if (e.key === 'ArrowLeft') goTab(tabIdx - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modal, showNotifs, activeChapterId, showAdmin, activeSubjectId, tabIdx, goTab]);

  const levelInfo = useMemo(() => getLevelInfo(user.xp), [user.xp]);
  const unreadCount = useMemo(() => data.notifications.filter((n) => !n.read).length, [data.notifications]);
  const activeTab = NAV_ITEMS[tabIdx].id;

  const activeChapter = useMemo(
    () => data.chapters.find((c) => c.id === activeChapterId) || null,
    [data.chapters, activeChapterId],
  );
  const activeSubject = useMemo(
    () => data.subjects.find((s) => s.id === (activeChapter?.subjectId || activeSubjectId)) || null,
    [data.subjects, activeChapter, activeSubjectId],
  );

  const quizPool = useMemo(() => {
    if (mistakeMode) {
      return data.mcqs.filter((m) => user.mistakeIds.includes(m.id));
    }
    return data.mcqs;
  }, [data.mcqs, mistakeMode, user.mistakeIds]);

  const filteredChapters = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return data.chapters.filter((c) => {
      if (savedOnly && !user.bookmarks.includes(c.id)) return false;
      if (!q) return true;
      return (
        c.title.toLowerCase().includes(q) ||
        c.hiTitle.toLowerCase().includes(q) ||
        c.summary.toLowerCase().includes(q) ||
        c.board.toLowerCase().includes(q)
      );
    });
  }, [data.chapters, savedOnly, searchQuery, user.bookmarks]);

  const leaderboard = useMemo<LeaderboardEntry[]>(() => {
    if (remoteBoard && remoteBoard.length > 0) return remoteBoard;
    return [
      { nickname: 'Riya_12JEE', cls: 'Class 12 · JEE', xp: 490 },
      { nickname: 'Kabir_NEET', cls: 'Class 12 · NEET', xp: 380 },
      { nickname: 'Ananya_UP', cls: 'Class 10 · UP Board', xp: 295 },
      {
        nickname: `${user.nickname} (You)`,
        cls: `${user.selectedClass} · ${user.selectedBoard}`,
        xp: user.xp,
        isMe: true,
      },
      { nickname: 'Devansh_9', cls: 'Class 9 · CBSE', xp: 110 },
    ].sort((a, b) => b.xp - a.xp);
  }, [remoteBoard, user.nickname, user.selectedClass, user.selectedBoard, user.xp]);

  const handleAnswerMcq = useCallback(
    (mcq: McqItem, isRight: boolean, skipXp = false) => {
      if (isRight) {
        setUser((prev) => {
          const solved = prev.solvedQuizCount + 1;
          const gotMission = !prev.missionsDone.quiz && solved >= 2;
          return {
            ...prev,
            solvedQuizCount: solved,
            mistakeIds: prev.mistakeIds.filter((id) => id !== mcq.id),
            missionsDone: { ...prev.missionsDone, quiz: prev.missionsDone.quiz || gotMission },
          };
        });
        if (!skipXp) addXP(5, 'Correct Answer');
      } else {
        setUser((prev) => ({
          ...prev,
          mistakeIds: prev.mistakeIds.includes(mcq.id) ? prev.mistakeIds : [...prev.mistakeIds, mcq.id],
        }));
      }
    },
    [addXP],
  );

  const handleSubmitMcqServer = useCallback(
    async (mcq: McqItem, selectedIndex: number) => {
      const res = await submitMcqRemote(mcq.id, selectedIndex);
      if (!res || res.error === 'AUTH_REQUIRED') {
        toast('Sign in to save MCQ progress & earn verified XP!');
        return null;
      }
      if (res.error === 'COOLDOWN') {
        toast(res.message || 'Slow down — take 2 seconds to read the question!');
        return null;
      }
      if (res.error) {
        toast('Could not grade answer right now. Try again.');
        return null;
      }
      const isCorrect = Boolean(res.is_correct);
      if (typeof res.new_xp === 'number') {
        setUser((prev) => {
          const beforeLv = getLevelInfo(prev.xp).level;
          const nextXp = res.new_xp ?? prev.xp;
          const afterLv = getLevelInfo(nextXp).level;
          if (afterLv > beforeLv) {
            window.setTimeout(() => toast(`🎉 Level Up! Now Level ${afterLv}!`), 350);
          }
          return { ...prev, xp: nextXp };
        });
      }
      handleAnswerMcq(mcq, isCorrect, true);
      if (res.xp_awarded && res.xp_awarded > 0) {
        toast(`+${res.xp_awarded} XP · Verified Correct!`);
      } else if (isCorrect) {
        toast('Correct! (XP already claimed for this MCQ)');
      }
      return {
        isCorrect,
        correctIndex: typeof res.correct_index === 'number' ? res.correct_index : selectedIndex,
        explanation: res.explanation || mcq.explanation,
      };
    },
    [handleAnswerMcq, toast],
  );

  const handlePickQuiz = async (oi: number) => {
    if (quizPicked !== null || quizGrading) return;
    const item = quizPool[quizIdx];
    if (!item) return;

    if (item.serverGraded) {
      setQuizGrading(true);
      const graded = await handleSubmitMcqServer(item, oi);
      setQuizGrading(false);
      if (!graded) return;
      setQuizGraded(graded);
      setQuizPicked(oi);
      if (graded.isCorrect) setQuizScore((s) => s + 1);
      return;
    }

    setQuizGraded(null);
    setQuizPicked(oi);
    const isRight = oi === item.correctIndex;
    if (isRight) setQuizScore((s) => s + 1);
    handleAnswerMcq(item, isRight);
  };

  const handleNextQuiz = () => {
    setQuizPicked(null);
    setQuizGraded(null);
    if (quizIdx + 1 < quizPool.length) {
      setQuizIdx((i) => i + 1);
    } else {
      setQuizDone(true);
      if (!isSupabaseConfigured && quizPool.length > 0 && quizScore / quizPool.length >= 0.8) {
        addXP(30, '80%+ Quiz Bonus!');
      }
    }
  };

  const resetQuiz = (forMistakes?: boolean) => {
    if (typeof forMistakes === 'boolean') setMistakeMode(forMistakes);
    setQuizIdx(0);
    setQuizPicked(null);
    setQuizGraded(null);
    setQuizScore(0);
    setQuizDone(false);
  };

  const handleGoogleSignIn = async () => {
    setAuthError('');
    setAuthMsg('');
    const sb = getSupabaseClient();
    if (!sb) {
      setAuthError('Google Sign-In requires live cloud setup.');
      return;
    }
    setAuthBusy(true);
    const { error } = await sb.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    });
    setAuthBusy(false);
    if (error) {
      setAuthError(
        error.message.toLowerCase().includes('provider')
          ? 'Google Sign-In is not enabled yet. Please use Email & Password.'
          : error.message,
      );
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthMsg('');
    const email = authEmail.trim();
    const nick = authNick.trim() || 'Student';
    const sb = getSupabaseClient();

    if (!sb) {
      // Demo mode (no Supabase keys configured)
      setUser((u) => ({ ...u, nickname: nick, email }));
      toast(`Profile updated: ${nick}`);
      setModal('none');
      return;
    }

    if (!email) {
      setAuthError('Please enter your email address.');
      return;
    }
    if (authPassword.length < 6) {
      setAuthError('Password must be at least 6 characters.');
      return;
    }

    setAuthBusy(true);
    if (authMode === 'signin') {
      const { data: signInData, error } = await sb.auth.signInWithPassword({
        email,
        password: authPassword,
      });
      setAuthBusy(false);
      if (error) {
        setAuthError(error.message);
        return;
      }
      const verifiedEmail = signInData.user?.email || email;
      setSessionEmail(verifiedEmail);
      setUser((u) => ({ ...u, email: verifiedEmail, nickname: nick || u.nickname }));
      setAuthPassword('');
      toast('Signed in successfully!');
      setModal('none');
      return;
    }

    // Explicit Sign Up mode
    const { data: signUpData, error } = await sb.auth.signUp({
      email,
      password: authPassword,
      options: {
        data: { nickname: nick },
      },
    });
    setAuthBusy(false);
    if (error) {
      setAuthError(error.message);
      return;
    }
    if (signUpData.session?.user?.email) {
      setSessionEmail(signUpData.session.user.email);
      setUser((u) => ({ ...u, email: signUpData.session?.user?.email || email, nickname: nick }));
      setAuthPassword('');
      toast('Account created & signed in!');
      setModal('none');
    } else {
      setAuthPassword('');
      setAuthMsg('Account created! Please check your email inbox to confirm, then sign in.');
    }
  };

  const handleForgotPassword = async () => {
    setAuthError('');
    setAuthMsg('');
    const sb = getSupabaseClient();
    const email = authEmail.trim();
    if (!sb) return;
    if (!email) {
      setAuthError('Enter your email address first, then click Forgot Password.');
      return;
    }
    setAuthBusy(true);
    const { error } = await sb.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin,
    });
    setAuthBusy(false);
    if (error) {
      setAuthError(error.message);
      return;
    }
    setAuthMsg('Password reset link sent! Check your email inbox.');
  };

  const handleResendVerification = async () => {
    setAuthError('');
    setAuthMsg('');
    const sb = getSupabaseClient();
    const email = authEmail.trim();
    if (!sb || !email) {
      setAuthError('Enter your email address first.');
      return;
    }
    setAuthBusy(true);
    const { error } = await sb.auth.resend({
      type: 'signup',
      email,
    });
    setAuthBusy(false);
    if (error) {
      setAuthError(error.message);
      return;
    }
    setAuthMsg('Verification email resent! Please check your inbox & spam folder.');
  };

  const handleUpdateRecoveryPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthMsg('');
    if (recoveryPassword.length < 6) {
      setAuthError('New password must be at least 6 characters.');
      return;
    }
    const sb = getSupabaseClient();
    if (!sb) return;
    setAuthBusy(true);
    const { error } = await sb.auth.updateUser({ password: recoveryPassword });
    setAuthBusy(false);
    if (error) {
      setAuthError(error.message);
      return;
    }
    setRecoveryPassword('');
    setModal('none');
    toast('Password updated successfully!');
  };

  const handleSignOut = async () => {
    setAuthError('');
    setAuthMsg('');
    const sb = getSupabaseClient();
    if (sb) {
      await sb.auth.signOut();
    }
    setSessionUserId(null);
    setSessionEmail('');
    setIsAdminVerified(false);
    setAdminStats(null);
    setShowAdmin(false);
    loadLocalUser(null);
    setAuthPassword('');
    toast('Signed out');
    setModal('none');
  };

  const handleDeleteAccountConfirmed = async () => {
    setDeleteBusy(true);
    const uid = sessionUserId;
    if (uid && isSupabaseConfigured) {
      const res = await deleteMyAccountRemote();
      if (!res.ok) {
        setDeleteBusy(false);
        toast(`Could not delete cloud account: ${res.error || 'Run Batch 1 SQL migration first'}`);
        return;
      }
      const sb = getSupabaseClient();
      if (sb) await sb.auth.signOut();
    }
    try {
      localStorage.removeItem(getUserKey(uid));
      localStorage.removeItem(DATA_KEY);
    } catch {
      // Ignore storage errors
    }
    setSessionUserId(null);
    setSessionEmail('');
    setIsAdminVerified(false);
    setAdminStats(null);
    setShowAdmin(false);
    setUser(DEFAULT_USER);
    setData(DEFAULT_DATA);
    setDeleteBusy(false);
    setModal('none');
    toast(uid ? 'Account and all data permanently deleted.' : 'All local data reset.');
  };

  const handleSubmitBug = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bugText.trim()) return;
    const newBug = {
      id: `b-${Date.now()}`,
      message: bugText.trim(),
      pageHint: reportTargetMcq ? 'MCQ Quiz' : NAV_ITEMS[tabIdx].en,
      time: 'Just now',
      resolved: false,
      reportType: (reportTargetMcq ? 'question' : 'bug') as 'question' | 'bug',
      targetId: reportTargetMcq?.id,
    };
    setData((d) => ({ ...d, bugs: [newBug, ...d.bugs] }));
    if (isSupabaseConfigured) {
      const err = await insertBugReportRemote(newBug, sessionUserId);
      if (err) toast(`Saved locally (cloud sync note: ${err})`);
      else toast(reportTargetMcq ? 'Question flagged for Admin review!' : 'Report sent to Admin!');
    } else {
      toast(reportTargetMcq ? 'Question flagged!' : 'Bug report sent to Admin Panel!');
    }
    setBugText('');
    setReportTargetMcq(null);
    setModal('none');
  };

  const handleExportBackup = () => {
    downloadTextFile('studysphere_backup.json', JSON.stringify({ user, data }, null, 2), 'application/json');
    toast('JSON backup downloaded!');
  };

  const pomoTotal = (pomoMode === 'study' ? 25 : 5) * 60;
  const pomoDash = 263.89 * (1 - pomoSec / pomoTotal);
  const mm = String(Math.floor(pomoSec / 60)).padStart(2, '0');
  const ss = String(pomoSec % 60).padStart(2, '0');

  const isHindi = user.lang === 'hi';
  const trackLabel = `${user.selectedClass} · ${user.selectedBoard} · ${user.selectedExam}`;

  const flashCard = data.flashcards[flashIdx % Math.max(1, data.flashcards.length)];

  return (
    <div className="fixed inset-0 flex overflow-hidden" style={{ background: 'var(--bg-base)' }}>
      {/* GPU-Safe Aurora Orbs */}
      <div className="orb-layer">
        <div className="orb orb-1" />
        <div className="orb orb-2" />
        <div className="orb orb-3" />
        <div className="orb orb-4" />
      </div>

      {/* Floating Toasts */}
      <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[90] flex flex-col gap-2 items-center pointer-events-none">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: -14, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.94 }}
              className="glass-strong rounded-full px-4 py-2 text-[12.5px] font-bold"
            >
              {t.msg}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Desktop / Tablet Sidebar */}
      <aside className="hidden md:flex flex-col w-[228px] shrink-0 relative z-20 m-3.5 mr-0 rounded-[26px] glass p-4">
        <div
          className="flex items-center gap-3 px-2 pb-4 mb-3 border-b"
          style={{ borderColor: 'var(--glass-border)' }}
        >
          <div
            className="w-10 h-10 rounded-2xl flex items-center justify-center shadow-lg shrink-0"
            style={{ background: 'var(--accent-grad)' }}
          >
            <Layers className="w-5 h-5 text-white" />
          </div>
          <div className="min-w-0">
            <div className="font-bold text-[15.5px] tracking-tight truncate">StudySphere</div>
            <div className="text-[11px] truncate" style={{ color: 'var(--text-dim)' }}>
              {isSupabaseConfigured ? 'Live Cloud · v1' : 'Demo Ready · v1'}
            </div>
          </div>
        </div>

        <nav className="space-y-1.5 flex-1">
          {NAV_ITEMS.map((item, i) => {
            const Icon = item.icon;
            const active = i === tabIdx;
            return (
              <button
                key={item.id}
                onClick={() => goTab(i)}
                className="relative flex items-center gap-3 w-full px-3.5 py-2.5 rounded-2xl text-[13.5px] font-semibold cursor-pointer transition-colors"
                style={{ color: active ? 'var(--text-main)' : 'var(--text-sub)' }}
              >
                {active && (
                  <motion.span
                    layoutId="sidebarActivePill"
                    transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                    className="absolute inset-0 rounded-2xl"
                    style={{
                      background: 'var(--pill-active)',
                      border: '1px solid var(--pill-active-border)',
                      boxShadow: '0 6px 18px rgba(14,165,233,0.16)',
                    }}
                  />
                )}
                <Icon
                  className="w-[18px] h-[18px] relative z-10"
                  style={active ? { color: 'var(--accent-1)' } : undefined}
                />
                <span className="relative z-10">{isHindi ? item.hi : item.en}</span>
              </button>
            );
          })}
        </nav>

        <div className="pt-3 mt-3 border-t space-y-2.5" style={{ borderColor: 'var(--glass-border)' }}>
          <button
            onClick={() => setShowAdmin(true)}
            className="glass-btn w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl text-[13px] font-semibold"
          >
            <Shield className="w-[17px] h-[17px]" style={{ color: 'var(--accent-2)' }} />
            <span>{isHindi ? 'एडमिन पैनल' : 'Admin Panel'}</span>
          </button>
          <div
            className="rounded-2xl p-3"
            style={{ background: 'var(--glass-soft)', border: '1px solid var(--glass-border)' }}
          >
            <div className="flex items-center justify-between text-[12px] mb-1.5">
              <span className="font-semibold">
                Lv {levelInfo.level} · {levelInfo.title.split(' ')[0]}
              </span>
              <span className="font-mono text-[11px] font-bold" style={{ color: 'var(--accent-1)' }}>
                {user.xp} XP
              </span>
            </div>
            <div className="h-1.5 rounded-full overflow-hidden bg-slate-400/20">
              <div className="xp-fill h-full rounded-full" style={{ width: `${levelInfo.pct}%` }} />
            </div>
            <div
              className="flex items-center justify-between mt-2 text-[11px]"
              style={{ color: 'var(--text-dim)' }}
            >
              <span>🔥 {user.streak}d streak</span>
              <span>🧊 {user.freezes} freeze</span>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Stage */}
      <div className="relative z-10 flex-1 min-w-0 flex flex-col h-full p-2.5 sm:p-3.5 pb-0 sm:pb-3.5">
        {/* Top Glass Header */}
        <header className="glass rounded-[22px] px-3 sm:px-4 py-2.5 mb-2.5 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div
              className="w-8 h-8 rounded-xl flex items-center justify-center md:hidden shrink-0"
              style={{ background: 'var(--accent-grad)' }}
            >
              <Layers className="w-4 h-4 text-white" />
            </div>
            <button
              onClick={() => setModal('track')}
              className="glass-btn rounded-full px-3 py-1.5 text-[12px] font-semibold flex items-center gap-1.5 min-w-0"
            >
              <span className="w-2 h-2 rounded-full shrink-0" style={{ background: 'var(--accent-2)' }} />
              <span className="truncate max-w-[165px] sm:max-w-[260px]">{trackLabel}</span>
              <ChevronDown className="w-3.5 h-3.5 opacity-70 shrink-0" />
            </button>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={() => setUser((u) => ({ ...u, lang: u.lang === 'en' ? 'hi' : 'en' }))}
              className="glass-btn rounded-full px-2.5 py-1.5 text-[12px] font-bold"
            >
              {isHindi ? 'हिं / EN' : 'EN / हिं'}
            </button>
            <button
              onClick={() => setUser((u) => ({ ...u, theme: u.theme === 'light' ? 'dark' : 'light' }))}
              className="glass-btn w-9 h-9 rounded-full flex items-center justify-center"
              aria-label="Toggle theme"
            >
              {user.theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
            <button
              onClick={() => setShowNotifs(true)}
              className="glass-btn relative w-9 h-9 rounded-full flex items-center justify-center"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span
                  className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full border-2"
                  style={{ background: 'var(--accent-danger)', borderColor: 'var(--bg-base)' }}
                />
              )}
            </button>
          </div>
        </header>

        {/* Sub-bar Swipe Arrows & Dots */}
        <div
          className="flex items-center justify-between px-1 mb-2 text-[11px] shrink-0"
          style={{ color: 'var(--text-dim)' }}
        >
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => goTab((tabIdx + 3) % 4)}
              className="glass-btn w-6 h-6 rounded-full flex items-center justify-center"
              aria-label="Previous tab"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="font-semibold px-1" style={{ color: 'var(--text-sub)' }}>
              {isHindi ? NAV_ITEMS[tabIdx].hi : NAV_ITEMS[tabIdx].en}
            </span>
            <button
              onClick={() => goTab((tabIdx + 1) % 4)}
              className="glass-btn w-6 h-6 rounded-full flex items-center justify-center"
              aria-label="Next tab"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="hidden sm:inline">
              {isHindi ? 'बाएँ/दाएँ स्वाइप करें' : 'Swipe left/right or use ← →'}
            </span>
            <div className="flex items-center gap-1 ml-1">
              {NAV_ITEMS.map((it, i) => (
                <button
                  key={it.id}
                  onClick={() => goTab(i)}
                  className="h-1.5 rounded-full transition-all duration-300 border-0 cursor-pointer"
                  style={{
                    width: i === tabIdx ? 18 : 6,
                    background: i === tabIdx ? 'var(--accent-1)' : 'rgba(148,163,184,0.38)',
                  }}
                  aria-label={it.en}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Swipeable Page Container */}
        <div
          className="scroll-pane flex-1 pb-24 md:pb-6"
          onPointerDown={(e) => {
            if ((e.target as HTMLElement).closest('input,textarea,select,button')) return;
            swipeStart.current = { x: e.clientX, y: e.clientY };
          }}
          onPointerUp={(e) => {
            if (!swipeStart.current) return;
            const dx = e.clientX - swipeStart.current.x;
            const dy = e.clientY - swipeStart.current.y;
            swipeStart.current = null;
            if (Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy) * 1.25) {
              if (dx < 0 && tabIdx < 3) goTab(tabIdx + 1);
              if (dx > 0 && tabIdx > 0) goTab(tabIdx - 1);
            }
          }}
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, x: slideDir * 30, scale: 0.99 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: slideDir * -24, scale: 0.99 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="max-w-5xl mx-auto space-y-4 px-0.5"
            >
              {/* ================= HOME ================= */}
              {activeTab === 'home' && (
                <>
                  <div className="glass rounded-[26px] p-4 sm:p-6">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 mb-1.5">
                          <span
                            className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full"
                            style={{
                              background: 'var(--pill-active)',
                              border: '1px solid var(--pill-active-border)',
                              color: 'var(--accent-1)',
                            }}
                          >
                            {trackLabel}
                          </span>
                          <span
                            className="text-[11px] font-bold px-2.5 py-0.5 rounded-full"
                            style={{
                              background: 'rgba(245,158,11,0.16)',
                              color: 'var(--accent-3)',
                              border: '1px solid rgba(245,158,11,0.34)',
                            }}
                          >
                            🔥 {user.streak} Day Streak
                          </span>
                        </div>
                        <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
                          {isHindi ? `नमस्ते, ${user.nickname}!` : `Namaste, ${user.nickname}!`}
                        </h1>
                        <p className="text-[13px] mt-1" style={{ color: 'var(--text-sub)' }}>
                          {isHindi
                            ? 'नोट्स, वीडियो, ऑडियो, फ़्लैशकार्ड और MCQ से रोज़ XP बढ़ाएँ।'
                            : 'Build daily streaks with notes, videos, audio, flashcards & MCQs.'}
                        </p>
                      </div>
                      <div className="flex items-center gap-2.5 shrink-0">
                        <div className="glass-tile rounded-2xl px-4 py-2.5 text-center min-w-[88px]">
                          <div className="text-[11px] font-semibold" style={{ color: 'var(--text-dim)' }}>
                            {isHindi ? 'लेवल' : 'Level'}
                          </div>
                          <div className="text-xl font-extrabold" style={{ color: 'var(--accent-1)' }}>
                            {levelInfo.level}
                          </div>
                        </div>
                        <div className="glass-tile rounded-2xl px-4 py-2.5 text-center min-w-[100px]">
                          <div className="text-[11px] font-semibold" style={{ color: 'var(--text-dim)' }}>
                            {isHindi ? 'कुल XP' : 'Total XP'}
                          </div>
                          <div className="text-xl font-extrabold" style={{ color: 'var(--accent-2)' }}>
                            {user.xp}
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="mt-4 pt-3 border-t" style={{ borderColor: 'var(--glass-border)' }}>
                      <div className="flex justify-between text-[12px] mb-1.5">
                        <span className="font-semibold" style={{ color: 'var(--text-sub)' }}>
                          {levelInfo.title}
                        </span>
                        <span className="font-mono font-bold">
                          {levelInfo.into} / 100 XP → Lv {levelInfo.level + 1}
                        </span>
                      </div>
                      <div className="h-2.5 rounded-full overflow-hidden bg-slate-400/20">
                        <div className="xp-fill h-full rounded-full" style={{ width: `${levelInfo.pct}%` }} />
                      </div>
                    </div>
                  </div>

                  {/* Exam Countdown Strip */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {data.countdowns.map((cd) => {
                      const d = daysUntil(cd.targetDate);
                      return (
                        <div
                          key={cd.id}
                          className="glass-tile rounded-[20px] px-4 py-3 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div
                              className="text-[11px] font-semibold flex items-center gap-1"
                              style={{ color: 'var(--text-dim)' }}
                            >
                              <CalendarClock className="w-3.5 h-3.5" style={{ color: 'var(--accent-3)' }} />
                              <span className="truncate">{cd.label}</span>
                            </div>
                            <div
                              className="text-[11.5px] font-mono mt-0.5"
                              style={{ color: 'var(--text-sub)' }}
                            >
                              {cd.targetDate}
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <div
                              className="text-xl font-extrabold font-mono"
                              style={{ color: 'var(--accent-1)' }}
                            >
                              {d}
                            </div>
                            <div className="text-[10.5px] font-semibold" style={{ color: 'var(--text-dim)' }}>
                              days left
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Missions + Focus Timer */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <div className="glass rounded-[24px] p-4 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <h2 className="font-bold text-[15px]">{isHindi ? 'आज के मिशन' : 'Daily Missions'}</h2>
                        <span
                          className="text-[11px] font-bold px-2.5 py-0.5 rounded-full"
                          style={{ background: 'rgba(16,185,129,0.16)', color: 'var(--accent-2)' }}
                        >
                          {
                            [user.missionsDone.note, user.missionsDone.quiz, user.missionsDone.audio].filter(
                              Boolean,
                            ).length
                          }{' '}
                          / 3
                        </span>
                      </div>
                      {[
                        {
                          key: 'note',
                          done: user.missionsDone.note,
                          label: isHindi ? '1 नोट्स / फ़ॉर्मूला शीट पढ़ें' : 'Read 1 Notes / Formula Sheet',
                          xp: '+15 XP',
                          onClick: () => setActiveChapterId(data.chapters[0]?.id || null),
                        },
                        {
                          key: 'quiz',
                          done: user.missionsDone.quiz,
                          label: isHindi ? '2 MCQ सही हल करें' : 'Solve 2 MCQs correctly',
                          xp: '+20 XP',
                          onClick: () => goTab(2),
                        },
                        {
                          key: 'flash',
                          done: false,
                          label: isHindi ? 'फ़ॉर्मूला फ़्लैशकार्ड स्वाइप करें' : 'Revise Formula Flashcards',
                          xp: '+10 XP',
                          onClick: () => {
                            setFlashFlipped(false);
                            setModal('flash');
                          },
                        },
                      ].map((m) => (
                        <button
                          key={m.key}
                          onClick={m.onClick}
                          className="w-full glass-btn rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2 text-left"
                          style={
                            m.done
                              ? { background: 'rgba(16,185,129,0.14)', borderColor: 'rgba(16,185,129,0.4)' }
                              : undefined
                          }
                        >
                          <span
                            className={`text-[13px] font-semibold truncate ${m.done ? 'line-through opacity-75' : ''}`}
                          >
                            {m.done ? '✅ ' : '• '}
                            {m.label}
                          </span>
                          <span
                            className="text-[11px] font-bold px-2 py-0.5 rounded-full shrink-0"
                            style={{ background: 'var(--pill-active)', color: 'var(--accent-1)' }}
                          >
                            {m.done ? 'Done' : m.xp}
                          </span>
                        </button>
                      ))}
                    </div>

                    <div className="glass rounded-[24px] p-4 flex flex-col justify-between">
                      <div className="flex items-center justify-between mb-2">
                        <h2 className="font-bold text-[15px]">
                          {isHindi ? 'फोकस टाइमर (+25 XP)' : 'Focus Timer (+25 XP)'}
                        </h2>
                        <div className="flex gap-1">
                          {(['study', 'break'] as const).map((m) => (
                            <button
                              key={m}
                              onClick={() => {
                                setPomoRunning(false);
                                setPomoMode(m);
                                setPomoSec((m === 'study' ? 25 : 5) * 60);
                              }}
                              className="glass-btn rounded-full px-2.5 py-1 text-[11px] font-bold"
                              style={
                                pomoMode === m
                                  ? {
                                      background: 'var(--pill-active)',
                                      borderColor: 'var(--pill-active-border)',
                                    }
                                  : undefined
                              }
                            >
                              {m === 'study' ? '25m' : '5m'}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="flex items-center gap-4 my-1">
                        <div className="relative w-24 h-24 shrink-0">
                          <svg className="w-24 h-24 -rotate-90" viewBox="0 0 100 100">
                            <circle
                              cx="50"
                              cy="50"
                              r="42"
                              fill="none"
                              stroke="rgba(148,163,184,0.22)"
                              strokeWidth="8"
                            />
                            <circle
                              cx="50"
                              cy="50"
                              r="42"
                              fill="none"
                              stroke="url(#pomoGrad)"
                              strokeWidth="8"
                              strokeLinecap="round"
                              strokeDasharray="263.89"
                              strokeDashoffset={pomoDash}
                            />
                            <defs>
                              <linearGradient id="pomoGrad" x1="0" y1="0" x2="1" y2="1">
                                <stop offset="0%" stopColor="#0ea5e9" />
                                <stop offset="100%" stopColor="#10b981" />
                              </linearGradient>
                            </defs>
                          </svg>
                          <div className="absolute inset-0 flex items-center justify-center font-mono font-extrabold text-[17px]">
                            {mm}:{ss}
                          </div>
                        </div>
                        <div className="flex-1 space-y-2">
                          <div className="text-[12.5px]" style={{ color: 'var(--text-sub)' }}>
                            {pomoRunning
                              ? 'Deep focus mode active...'
                              : 'Ready for a distraction-free study block.'}
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <button
                              onClick={() => {
                                setPomoRunning((r) => {
                                  const next = !r;
                                  if (next && pomoMode === 'study' && sessionUserId) {
                                    startActivityRemote('pomodoro', 'active').catch(() => {});
                                  }
                                  return next;
                                });
                              }}
                              className="primary-btn rounded-full px-4 py-1.5 text-[12px] font-bold"
                            >
                              {pomoRunning ? 'Pause' : 'Start'}
                            </button>
                            <button
                              onClick={() => {
                                setPomoRunning(false);
                                setPomoSec((pomoMode === 'study' ? 25 : 5) * 60);
                              }}
                              className="glass-btn rounded-full px-3 py-1.5 text-[12px] font-semibold"
                            >
                              Reset
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Quick Extras: Subjects + Mistake Book + Flashcards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      onClick={() => {
                        setFlashFlipped(false);
                        setModal('flash');
                      }}
                      className="glass-tile rounded-[22px] p-4 text-left flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="font-bold text-[15px]">🃏 Formula Flashcards</div>
                        <div className="text-[12px]" style={{ color: 'var(--text-sub)' }}>
                          Swipe left/right to revise {data.flashcards.length} quick cards
                        </div>
                      </div>
                      <ChevronRight className="w-5 h-5 shrink-0" style={{ color: 'var(--accent-1)' }} />
                    </button>
                    <button
                      onClick={() => {
                        resetQuiz(true);
                        goTab(2);
                      }}
                      className="glass-tile rounded-[22px] p-4 text-left flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="font-bold text-[15px]">
                          📕 Mistake Book ({user.mistakeIds.length})
                        </div>
                        <div className="text-[12px]" style={{ color: 'var(--text-sub)' }}>
                          {user.mistakeIds.length === 0
                            ? 'Wrong MCQs auto-save here for fast revision'
                            : '1-tap revise every question you got wrong'}
                        </div>
                      </div>
                      <ChevronRight className="w-5 h-5 shrink-0" style={{ color: 'var(--accent-danger)' }} />
                    </button>
                  </div>

                  {/* Subjects */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between px-1">
                      <h2 className="font-bold text-[15px]">{isHindi ? 'विषय चुनें' : 'Jump Into Subjects'}</h2>
                      <button
                        onClick={() => goTab(1)}
                        className="text-[12px] font-semibold cursor-pointer bg-transparent border-0"
                        style={{ color: 'var(--accent-1)' }}
                      >
                        {isHindi ? 'सभी देखें →' : 'See all →'}
                      </button>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {data.subjects.map((s) => (
                        <button
                          key={s.id}
                          onClick={() => {
                            setActiveSubjectId(s.id);
                            goTab(1);
                          }}
                          className="glass-tile rounded-[22px] p-3.5 text-left"
                        >
                          <div
                            className="w-10 h-10 rounded-xl flex items-center justify-center text-lg text-white mb-2.5 shadow-md"
                            style={{ background: s.grad }}
                          >
                            {s.icon}
                          </div>
                          <div className="font-bold text-[14px] truncate">{isHindi ? s.hiName : s.name}</div>
                          <div className="text-[11px] truncate" style={{ color: 'var(--text-dim)' }}>
                            {data.chapters.filter((c) => c.subjectId === s.id).length} chapters
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Privacy-Safe Leaderboard */}
                  <div className="glass rounded-[24px] p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div>
                        <h2 className="font-bold text-[15px]">
                          {isHindi ? 'साप्ताहिक लीडरबोर्ड' : 'Weekly Leaderboard'}
                        </h2>
                        <div className="text-[11px]" style={{ color: 'var(--text-dim)' }}>
                          Nickname only · Zero phone/email exposed
                        </div>
                      </div>
                      <span
                        className="text-[11px] font-bold px-2.5 py-1 rounded-full"
                        style={{ background: 'var(--glass-soft)', border: '1px solid var(--glass-border)' }}
                      >
                        TOP 5
                      </span>
                    </div>
                    {leaderboard.map((u, idx) => (
                      <div
                        key={`${u.nickname}-${idx}`}
                        className="rounded-2xl px-3.5 py-2 flex items-center justify-between gap-3"
                        style={{
                          background: u.isMe ? 'var(--pill-active)' : 'var(--glass-soft)',
                          border: `1px solid ${u.isMe ? 'var(--pill-active-border)' : 'var(--glass-border)'}`,
                        }}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="font-mono font-extrabold text-[13px] w-6 text-center">
                            {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`}
                          </span>
                          <div className="min-w-0">
                            <div className="text-[13px] font-bold truncate">{u.nickname}</div>
                            <div className="text-[11px] truncate" style={{ color: 'var(--text-dim)' }}>
                              {u.cls}
                            </div>
                          </div>
                        </div>
                        <span
                          className="font-mono font-bold text-[12.5px]"
                          style={{ color: 'var(--accent-2)' }}
                        >
                          {u.xp} XP
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {/* ================= STUDY HUB ================= */}
              {activeTab === 'study' && (
                <>
                  <div className="glass rounded-[24px] p-3.5 flex flex-col sm:flex-row sm:items-center gap-2.5">
                    <div className="relative flex-1 min-w-0">
                      <Search
                        className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2"
                        style={{ color: 'var(--text-dim)' }}
                      />
                      <input
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={isHindi ? 'चैप्टर या नोट्स खोजें...' : 'Search chapters, notes, formulas...'}
                        className="glass-input w-full rounded-full pl-10 pr-4 py-2 text-[13px]"
                      />
                    </div>
                    <button
                      onClick={() => setSavedOnly((v) => !v)}
                      className="glass-btn rounded-full px-3.5 py-2 text-[12px] font-semibold flex items-center justify-center gap-1.5 shrink-0"
                      style={
                        savedOnly
                          ? { background: 'var(--pill-active)', borderColor: 'var(--pill-active-border)' }
                          : undefined
                      }
                    >
                      <Bookmark className="w-3.5 h-3.5" />
                      Saved Only
                    </button>
                  </div>

                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    {data.subjects.map((s) => {
                      const active = activeSubjectId === s.id;
                      return (
                        <button
                          key={s.id}
                          onClick={() => setActiveSubjectId(active ? null : s.id)}
                          className="glass-tile rounded-[22px] p-3.5 text-left flex items-center gap-3"
                          style={active ? { borderColor: 'var(--pill-active-border)' } : undefined}
                        >
                          <div
                            className="w-10 h-10 rounded-xl flex items-center justify-center text-lg text-white shrink-0"
                            style={{ background: s.grad }}
                          >
                            {s.icon}
                          </div>
                          <div className="min-w-0">
                            <div className="font-bold text-[14px] truncate">
                              {isHindi ? s.hiName : s.name}
                            </div>
                            <div className="text-[11px] truncate" style={{ color: 'var(--text-dim)' }}>
                              {data.chapters.filter((c) => c.subjectId === s.id).length} chapters
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="glass rounded-[24px] p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="font-bold text-[15px]">
                        {activeSubject
                          ? `${activeSubject.icon} ${isHindi ? activeSubject.hiName : activeSubject.name}`
                          : isHindi
                            ? 'सभी चैप्टर'
                            : 'Chapters & Study Material'}
                      </h2>
                      {activeSubjectId && (
                        <button
                          onClick={() => setActiveSubjectId(null)}
                          className="glass-btn rounded-full px-2.5 py-1 text-[11px] font-semibold"
                        >
                          Show all
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      {filteredChapters
                        .filter((c) => !activeSubjectId || c.subjectId === activeSubjectId)
                        .map((ch) => {
                          const subj = data.subjects.find((s) => s.id === ch.subjectId);
                          const saved = user.bookmarks.includes(ch.id);
                          const read = user.completedNotes.includes(ch.id);
                          return (
                            <button
                              key={ch.id}
                              onClick={() => setActiveChapterId(ch.id)}
                              className="glass-tile rounded-[20px] p-3.5 text-left flex items-center justify-between gap-3"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <div
                                  className="w-10 h-10 rounded-xl flex items-center justify-center text-lg text-white shrink-0"
                                  style={{ background: subj?.grad || 'var(--accent-grad)' }}
                                >
                                  {subj?.icon || '📘'}
                                </div>
                                <div className="min-w-0">
                                  <div className="font-bold text-[13.5px] truncate">
                                    {isHindi ? ch.hiTitle : ch.title}
                                  </div>
                                  <div className="text-[11px] truncate" style={{ color: 'var(--text-dim)' }}>
                                    {ch.board} · {ch.classLevel} · {ch.num} {read ? '· ✓' : ''}
                                  </div>
                                </div>
                              </div>
                              <ChevronRight
                                className="w-4 h-4 shrink-0"
                                style={{ color: saved ? 'var(--accent-1)' : 'var(--text-dim)' }}
                              />
                            </button>
                          );
                        })}
                    </div>
                  </div>
                </>
              )}

              {/* ================= QUIZ + MISTAKE BOOK ================= */}
              {activeTab === 'quiz' && (
                <div className="max-w-3xl mx-auto space-y-4">
                  <div className="glass rounded-[24px] p-4 flex flex-wrap items-center justify-between gap-2.5">
                    <div>
                      <h2 className="font-bold text-[17px]">
                        {mistakeMode
                          ? '📕 Mistake Book Revision'
                          : isHindi
                            ? 'MCQ प्रैक्टिस क्विज़'
                            : 'Practice MCQ Quiz'}
                      </h2>
                      <div className="text-[12px]" style={{ color: 'var(--text-sub)' }}>
                        +5 XP per right answer · +30 XP bonus at 80%+
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        onClick={() => resetQuiz(!mistakeMode)}
                        className="glass-btn rounded-full px-3 py-1.5 text-[11.5px] font-bold"
                        style={
                          mistakeMode
                            ? { background: 'rgba(251,113,133,0.18)', borderColor: 'rgba(251,113,133,0.45)' }
                            : undefined
                        }
                      >
                        📕 Mistakes ({user.mistakeIds.length})
                      </button>
                      <button
                        onClick={() => {
                          setUser((u) => ({ ...u, negMark: !u.negMark }));
                          resetQuiz();
                        }}
                        className="glass-btn rounded-full px-3 py-1.5 text-[11.5px] font-bold"
                      >
                        +4/-1: {user.negMark ? 'ON' : 'OFF'}
                      </button>
                      <button
                        onClick={() => resetQuiz()}
                        className="glass-btn rounded-full p-1.5"
                        aria-label="Restart quiz"
                      >
                        <RotateCcw className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="glass rounded-[26px] p-5 space-y-4">
                    {quizPool.length === 0 ? (
                      <div className="text-center py-8 space-y-3">
                        <div className="text-3xl">🎉</div>
                        <div className="font-bold text-[16px]">
                          {mistakeMode ? 'Your Mistake Book is Empty!' : 'No MCQs available yet.'}
                        </div>
                        {mistakeMode && (
                          <button
                            onClick={() => resetQuiz(false)}
                            className="primary-btn rounded-full px-5 py-2 text-[12.5px] font-bold"
                          >
                            Back to Full Quiz
                          </button>
                        )}
                      </div>
                    ) : quizDone ? (
                      <div className="text-center py-6 space-y-3">
                        <div className="text-4xl">{quizScore / quizPool.length >= 0.8 ? '🏆' : '🎯'}</div>
                        <div className="text-2xl font-extrabold">
                          Score: {quizScore} / {quizPool.length} (
                          {Math.round((quizScore / quizPool.length) * 100)}%)
                        </div>
                        {user.negMark && (
                          <div className="text-[13px]" style={{ color: 'var(--text-sub)' }}>
                            Exam Score: {quizScore * 4 - (quizPool.length - quizScore)} /{' '}
                            {quizPool.length * 4}
                          </div>
                        )}
                        <button
                          onClick={() => resetQuiz()}
                          className="primary-btn rounded-full px-6 py-2.5 text-[13px] font-bold"
                        >
                          Practice Again
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center justify-between text-[12px]">
                          <span
                            className="font-bold px-2.5 py-1 rounded-full"
                            style={{ background: 'var(--pill-active)', color: 'var(--accent-1)' }}
                          >
                            Q{quizIdx + 1} / {quizPool.length} · {quizPool[quizIdx].difficulty.toUpperCase()}
                          </span>
                          <span className="font-mono font-bold" style={{ color: 'var(--text-sub)' }}>
                            Correct: {quizScore}
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full overflow-hidden bg-slate-400/20">
                          <div
                            className="xp-fill h-full rounded-full transition-all duration-300"
                            style={{ width: `${(quizIdx / quizPool.length) * 100}%` }}
                          />
                        </div>
                        <h3 className="text-[16px] sm:text-[17px] font-bold leading-snug">
                          {quizPool[quizIdx].question}
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {quizPool[quizIdx].options.map((opt, oi) => {
                            const resolvedCorrect = quizGraded
                              ? quizGraded.correctIndex
                              : quizPool[quizIdx].correctIndex;
                            let style: React.CSSProperties = {};
                            if (quizPicked !== null) {
                              if (oi === resolvedCorrect) {
                                style = {
                                  background: 'rgba(16,185,129,0.22)',
                                  borderColor: 'rgba(16,185,129,0.6)',
                                };
                              } else if (oi === quizPicked) {
                                style = {
                                  background: 'rgba(251,113,133,0.20)',
                                  borderColor: 'rgba(251,113,133,0.58)',
                                };
                              }
                            }
                            return (
                              <button
                                key={oi}
                                disabled={quizGrading}
                                onClick={() => handlePickQuiz(oi)}
                                className="glass-btn rounded-2xl px-4 py-3 text-left text-[13.5px] font-semibold flex items-center gap-2.5 disabled:opacity-60"
                                style={style}
                              >
                                <span
                                  className="w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0"
                                  style={{
                                    background: 'var(--glass-soft)',
                                    border: '1px solid var(--glass-border)',
                                  }}
                                >
                                  {String.fromCharCode(65 + oi)}
                                </span>
                                <span>{opt}</span>
                              </button>
                            );
                          })}
                        </div>
                        {quizPicked !== null && (
                          <>
                            <div
                              className="rounded-2xl p-3.5 text-[13px] space-y-1.5"
                              style={{
                                background: 'var(--glass-soft)',
                                border: '1px solid var(--glass-border)',
                              }}
                            >
                              <div>
                                <b>
                                  {(
                                    quizGraded
                                      ? quizGraded.isCorrect
                                      : quizPicked === quizPool[quizIdx].correctIndex
                                  )
                                    ? '✅ Correct!'
                                    : '❌ Saved to Mistake Book:'}
                                </b>{' '}
                                {quizGraded ? quizGraded.explanation : quizPool[quizIdx].explanation}
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  setReportTargetMcq(quizPool[quizIdx]);
                                  setBugText('');
                                  setModal('bug');
                                }}
                                className="text-[11px] font-semibold underline opacity-75 hover:opacity-100"
                              >
                                Report wrong question / typo
                              </button>
                            </div>
                            <div className="flex justify-end">
                              <button
                                onClick={handleNextQuiz}
                                className="primary-btn rounded-full px-5 py-2 text-[13px] font-bold"
                              >
                                {quizIdx + 1 < quizPool.length ? 'Next Question →' : 'See Result'}
                              </button>
                            </div>
                          </>
                        )}
                      </>
                    )}
                  </div>
                </div>
              )}

              {/* ================= PROFILE ================= */}
              {activeTab === 'profile' && (
                <div className="max-w-4xl mx-auto space-y-4">
                  <div className="glass rounded-[26px] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-4 min-w-0">
                      <div
                        className="w-14 h-14 rounded-2xl flex items-center justify-center text-2xl font-bold text-white shrink-0 shadow-lg"
                        style={{ background: 'var(--accent-grad)' }}
                      >
                        {(user.nickname || 'S')[0].toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <div className="font-bold text-[17px] truncate">{user.nickname}</div>
                          {canSeeAdmin && isSupabaseConfigured && (
                            <span
                              className="px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0"
                              style={{ background: 'var(--pill-active)', color: 'var(--accent-1)' }}
                            >
                              Admin Verified
                            </span>
                          )}
                        </div>
                        <div className="text-[12px] truncate" style={{ color: 'var(--text-sub)' }}>
                          {trackLabel}
                        </div>
                        <div
                          className="text-[11px] font-semibold mt-0.5"
                          style={{ color: 'var(--accent-2)' }}
                        >
                          {isSupabaseConfigured
                            ? sessionEmail
                              ? `Signed in · ${sessionEmail}`
                              : 'Tap Sign In to sync progress'
                            : 'Local Mode · Demo Data'}
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2 shrink-0">
                      <button
                        onClick={() => {
                          setAuthError('');
                          setAuthMsg('');
                          setModal('auth');
                        }}
                        className="primary-btn rounded-full px-4 py-2 text-[12px] font-bold"
                      >
                        {sessionEmail ? 'Account' : 'Google / Email Login'}
                      </button>
                      {canSeeAdmin && (
                        <button
                          onClick={() => {
                            setShowAdmin(true);
                            if (isSupabaseConfigured) refreshAdminStats();
                          }}
                          className="glass-btn rounded-full px-4 py-2 text-[12px] font-semibold flex items-center gap-1.5"
                        >
                          <Shield className="w-3.5 h-3.5" style={{ color: 'var(--accent-2)' }} />
                          Admin Panel
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="glass rounded-[24px] p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <h2 className="font-bold text-[15px]">Achievements & Badges</h2>
                        <button
                          onClick={() => {
                            if (user.freezes > 0) {
                              setUser((u) => ({ ...u, freezes: u.freezes - 1 }));
                              toast('🧊 Streak Freeze activated!');
                            } else toast('No freezes left!');
                          }}
                          className="glass-btn rounded-full px-2.5 py-1 text-[11px] font-bold"
                        >
                          🧊 Freeze ({user.freezes})
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-2.5">
                        {[
                          { icon: '🔥', name: '4-Day Streak', ok: user.streak >= 4 },
                          { icon: '🎯', name: 'First Quiz', ok: user.solvedQuizCount >= 1 },
                          { icon: '📄', name: 'Note Reader', ok: user.completedNotes.length >= 1 },
                          { icon: '🎧', name: 'Audio Learner', ok: user.completedAudios.length >= 1 },
                        ].map((b) => (
                          <div
                            key={b.name}
                            className="rounded-2xl p-3 text-center"
                            style={{
                              background: b.ok ? 'var(--pill-active)' : 'var(--glass-soft)',
                              border: `1px solid ${b.ok ? 'var(--pill-active-border)' : 'var(--glass-border)'}`,
                              opacity: b.ok ? 1 : 0.55,
                            }}
                          >
                            <div className="text-xl mb-1">{b.icon}</div>
                            <div className="text-[12px] font-bold">{b.name}</div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="glass rounded-[24px] p-4 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <h2 className="font-bold text-[15px]">Offline Downloads</h2>
                        <span
                          className="text-[11px] font-semibold px-2 py-0.5 rounded-full"
                          style={{ background: 'rgba(16,185,129,0.16)', color: 'var(--accent-2)' }}
                        >
                          No Storage Perm Needed
                        </span>
                      </div>
                      <div className="space-y-2">
                        {user.offlineSaved
                          .map((id) => data.chapters.find((c) => c.id === id))
                          .filter((ch): ch is Chapter => Boolean(ch))
                          .map((ch) => (
                            <button
                              key={ch.id}
                              onClick={() => setActiveChapterId(ch.id)}
                              className="w-full glass-btn rounded-xl px-3 py-2 flex items-center justify-between text-[12.5px] font-semibold"
                            >
                              <span className="truncate">📄 {ch.title}</span>
                              <span className="text-[11px]" style={{ color: 'var(--accent-2)' }}>
                                Offline
                              </span>
                            </button>
                          ))}
                      </div>
                    </div>
                  </div>

                  {/* Future Monetization Slot */}
                  <div className="glass rounded-[24px] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div
                        className="text-[11px] font-bold uppercase tracking-wider"
                        style={{ color: 'var(--accent-3)' }}
                      >
                        Monetization Slot (Phase 2)
                      </div>
                      <div className="font-bold text-[15px]">StudySphere Pro Pass & Support ☕</div>
                      <div className="text-[12px]" style={{ color: 'var(--text-sub)' }}>
                        Plug in Razorpay / Cashfree / Affiliate Books / Rewarded Ads when users grow.
                      </div>
                    </div>
                    <button
                      onClick={() => toast('Ready to plug in Razorpay / Play Billing in Phase 2!')}
                      className="glass-btn rounded-full px-4 py-2 text-[12px] font-bold shrink-0"
                    >
                      Preview
                    </button>
                  </div>

                  <div className="glass rounded-[24px] p-4 space-y-2.5">
                    <h2 className="font-bold text-[15px]">Privacy, Security & Help</h2>
                    <div className="flex flex-wrap gap-2">
                      <button
                        onClick={() => setModal('bug')}
                        className="glass-btn rounded-full px-3.5 py-2 text-[12px] font-semibold flex items-center gap-1.5"
                      >
                        <Bug className="w-3.5 h-3.5" /> Report Bug
                      </button>
                      <button
                        onClick={() => setModal('privacy')}
                        className="glass-btn rounded-full px-3.5 py-2 text-[12px] font-semibold flex items-center gap-1.5"
                      >
                        <Lock className="w-3.5 h-3.5" /> Privacy Policy
                      </button>
                      <button
                        onClick={handleExportBackup}
                        className="glass-btn rounded-full px-3.5 py-2 text-[12px] font-semibold flex items-center gap-1.5"
                      >
                        <Download className="w-3.5 h-3.5" /> Export Data
                      </button>
                      <button
                        onClick={() => setModal('deleteConfirm')}
                        className="glass-btn rounded-full px-3.5 py-2 text-[12px] font-semibold flex items-center gap-1.5"
                        style={{ color: 'var(--accent-danger)' }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />{' '}
                        {sessionUserId ? 'Delete Account & Data' : 'Delete My Data'}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      {/* Mobile / Narrow Tablet Bottom Liquid-Glass Dock */}
      <nav className="md:hidden fixed left-3 right-3 bottom-3 z-30 glass-strong rounded-[24px] p-1.5 flex">
        {NAV_ITEMS.map((item, i) => {
          const Icon = item.icon;
          const active = i === tabIdx;
          return (
            <button
              key={item.id}
              onClick={() => goTab(i)}
              className="relative flex-1 flex flex-col items-center justify-center gap-0.5 py-2 rounded-[18px] text-[11px] font-semibold cursor-pointer"
              style={{ color: active ? 'var(--text-main)' : 'var(--text-sub)' }}
            >
              {active && (
                <motion.span
                  layoutId="dockActivePill"
                  transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                  className="absolute inset-0 rounded-[18px]"
                  style={{
                    background: 'var(--pill-active)',
                    border: '1px solid var(--pill-active-border)',
                    boxShadow: '0 6px 20px rgba(14,165,233,0.18)',
                  }}
                />
              )}
              <Icon
                className="w-5 h-5 relative z-10"
                style={active ? { color: 'var(--accent-1)' } : undefined}
              />
              <span className="relative z-10">{isHindi ? item.hi.split(' ')[0] : item.en.split(' ')[0]}</span>
            </button>
          );
        })}
      </nav>

      {/* Pushed Chapter Reader */}
      <AnimatePresence>
        {activeChapter && (
          <ChapterReader
            chapter={activeChapter}
            subject={activeSubject || undefined}
            lang={user.lang}
            mcqs={data.mcqs.filter((m) => m.subjectId === activeChapter.subjectId)}
            isBookmarked={user.bookmarks.includes(activeChapter.id)}
            noteDone={user.completedNotes.includes(activeChapter.id)}
            videoDone={user.completedVideos.includes(activeChapter.id)}
            audioDone={user.completedAudios.includes(activeChapter.id)}
            onBack={() => setActiveChapterId(null)}
            onToggleBookmark={() =>
              setUser((u) => {
                const exists = u.bookmarks.includes(activeChapter.id);
                toast(exists ? 'Bookmark removed' : 'Bookmarked 🔖');
                return {
                  ...u,
                  bookmarks: exists
                    ? u.bookmarks.filter((id) => id !== activeChapter.id)
                    : [...u.bookmarks, activeChapter.id],
                };
              })
            }
            onSaveOffline={() => {
              setUser((u) => ({
                ...u,
                offlineSaved: u.offlineSaved.includes(activeChapter.id)
                  ? u.offlineSaved
                  : [...u.offlineSaved, activeChapter.id],
              }));
              toast('Saved offline + Downloads folder!');
            }}
            onMarkNote={async () => {
              if (user.completedNotes.includes(activeChapter.id)) return toast('Already completed ✓');
              if (sessionUserId) {
                const res = await completeChapterActivityRemote('note', activeChapter.id);
                if (res?.error === 'TOO_FAST') {
                  return toast(`Keep reading ${res.remaining_sec || 10}s more for verified XP!`);
                }
                if (res && !res.error && typeof res.new_xp === 'number') {
                  setUser((u) => ({
                    ...u,
                    xp: res.new_xp ?? u.xp,
                    completedNotes: [...u.completedNotes, activeChapter.id],
                    missionsDone: { ...u.missionsDone, note: true },
                  }));
                  return toast(
                    res.already_claimed
                      ? 'Marked complete ✓ (XP already claimed)'
                      : `+${res.xp_awarded || 15} XP · Notes Verified!`,
                  );
                }
              }
              setUser((u) => ({
                ...u,
                completedNotes: [...u.completedNotes, activeChapter.id],
                missionsDone: { ...u.missionsDone, note: true },
              }));
              addXP(15, 'Notes Completed');
            }}
            onMarkVideo={async () => {
              if (user.completedVideos.includes(activeChapter.id)) return toast('Already watched ✓');
              if (sessionUserId) {
                const res = await completeChapterActivityRemote('video', activeChapter.id);
                if (res?.error === 'TOO_FAST') {
                  return toast(`Watch ${res.remaining_sec || 15}s more for verified XP!`);
                }
                if (res && !res.error && typeof res.new_xp === 'number') {
                  setUser((u) => ({
                    ...u,
                    xp: res.new_xp ?? u.xp,
                    completedVideos: [...u.completedVideos, activeChapter.id],
                  }));
                  return toast(
                    res.already_claimed
                      ? 'Marked watched ✓ (XP already claimed)'
                      : `+${res.xp_awarded || 25} XP · Video Verified!`,
                  );
                }
              }
              setUser((u) => ({ ...u, completedVideos: [...u.completedVideos, activeChapter.id] }));
              addXP(20, 'Video Lecture Complete');
            }}
            onMarkAudio={async () => {
              if (user.completedAudios.includes(activeChapter.id)) return toast('Already listened ✓');
              if (sessionUserId) {
                const res = await completeChapterActivityRemote('audio', activeChapter.id);
                if (res?.error === 'TOO_FAST') {
                  return toast(`Listen ${res.remaining_sec || 15}s more for verified XP!`);
                }
                if (res && !res.error && typeof res.new_xp === 'number') {
                  setUser((u) => ({
                    ...u,
                    xp: res.new_xp ?? u.xp,
                    completedAudios: [...u.completedAudios, activeChapter.id],
                    missionsDone: { ...u.missionsDone, audio: true },
                  }));
                  return toast(
                    res.already_claimed
                      ? 'Marked listened ✓ (XP already claimed)'
                      : `+${res.xp_awarded || 20} XP · Audio Verified!`,
                  );
                }
              }
              setUser((u) => ({
                ...u,
                completedAudios: [...u.completedAudios, activeChapter.id],
                missionsDone: { ...u.missionsDone, audio: true },
              }));
              addXP(20, 'Audio Revision Complete');
            }}
            onStartActivity={(kind) => {
              if (sessionUserId) startActivityRemote(kind, activeChapter.id).catch(() => {});
            }}
            onSubmitMcq={handleSubmitMcqServer}
            onReportQuestion={(mcq) => {
              setReportTargetMcq(mcq);
              setBugText('');
              setModal('bug');
            }}
            onAnswerMcq={handleAnswerMcq}
            onToast={toast}
          />
        )}
      </AnimatePresence>

      {/* Pushed Zero-Code Admin Panel */}
      <AnimatePresence>
        {showAdmin && (
          <AdminPanel
            data={data}
            isLiveSupabase={isSupabaseConfigured}
            userEmail={isSupabaseConfigured ? sessionEmail : user.email}
            isAdminVerified={isAdminVerified}
            adminStats={adminStats}
            onRefreshStats={() => {
              refreshAdminStats();
              toast('Stats refreshed!');
            }}
            onResolveFlag={async (flagId) => {
              const ok = await resolveSuspiciousFlagRemote(flagId);
              if (ok) {
                toast('Flag marked reviewed ✓');
                refreshAdminStats();
              } else {
                toast('Could not update flag');
              }
            }}
            onBack={() => setShowAdmin(false)}
            onOpenAuth={() => {
              setShowAdmin(false);
              setAuthError('');
              setAuthMsg('');
              setAuthMode('signin');
              setModal('auth');
            }}
            onAddSubject={async (s: Subject) => {
              setData((d) => ({ ...d, subjects: [...d.subjects, s] }));
              if (isSupabaseConfigured) {
                const err = await upsertSubjectRemote(s);
                if (err) return toast(`Cloud sync failed: ${err}`);
              }
              toast(`Added subject: ${s.name}`);
            }}
            onAddChapter={async (ch: Chapter) => {
              setData((d) => ({ ...d, chapters: [ch, ...d.chapters] }));
              if (isSupabaseConfigured) {
                const err = await upsertChapterRemote(ch);
                if (err) return toast(`Cloud sync failed: ${err}`);
              }
              toast(`Published ${ch.title}`);
            }}
            onAddMcqs={async (items: McqItem[]) => {
              setData((d) => ({ ...d, mcqs: [...items, ...d.mcqs] }));
              if (isSupabaseConfigured) {
                const err = await insertMcqsRemote(items);
                if (err) return toast(`Cloud sync failed: ${err}`);
              }
              toast(`Published ${items.length} MCQ${items.length > 1 ? 's' : ''}!`);
            }}
            onDeleteMcq={async (id) => {
              setData((d) => ({ ...d, mcqs: d.mcqs.filter((m) => m.id !== id) }));
              if (isSupabaseConfigured) {
                const err = await deleteMcqRemote(id);
                if (err) return toast(`Cloud delete failed: ${err}`);
              }
              toast('MCQ deleted');
            }}
            onSendNotification={async (title, body, targetBoard, targetClass) => {
              const notif = {
                id: `n-${Date.now()}`,
                title,
                body,
                targetBoard,
                targetClass,
                time: 'Just now',
                read: false,
              };
              setData((d) => ({ ...d, notifications: [notif, ...d.notifications] }));
              if (isSupabaseConfigured) {
                const err = await insertNotificationRemote(notif);
                if (err) return toast(`Cloud sync failed: ${err}`);
              }
              toast('Notification pushed 🔔');
            }}
            onUpdateCountdown={async (item: ExamCountdown) => {
              setData((d) => ({
                ...d,
                countdowns: d.countdowns.map((c) => (c.id === item.id ? item : c)),
              }));
              if (isSupabaseConfigured) {
                const err = await updateCountdownRemote(item);
                if (err) return toast(`Cloud sync failed: ${err}`);
              }
              toast(`Updated ${item.label}`);
            }}
            onResolveBug={async (id) => {
              setData((d) => ({
                ...d,
                bugs: d.bugs.map((b) => (b.id === id ? { ...b, resolved: true } : b)),
              }));
              if (isSupabaseConfigured) {
                const err = await resolveBugRemote(id);
                if (err) return toast(`Cloud update failed: ${err}`);
              }
              toast('Bug resolved ✓');
            }}
            onExportBackup={handleExportBackup}
            onToast={toast}
          />
        )}
      </AnimatePresence>

      {/* Notifications Drawer */}
      <AnimatePresence>
        {showNotifs && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 bg-slate-950/35 backdrop-blur-sm"
              onClick={() => setShowNotifs(false)}
            />
            <motion.aside
              initial={{ x: '110%' }}
              animate={{ x: 0 }}
              exit={{ x: '110%' }}
              transition={{ type: 'spring', stiffness: 320, damping: 32 }}
              className="fixed top-3 right-3 bottom-3 w-[min(390px,calc(100vw-24px))] z-[55] glass-strong rounded-[26px] p-4 flex flex-col"
            >
              <div
                className="flex items-center justify-between pb-3 mb-3 border-b"
                style={{ borderColor: 'var(--glass-border)' }}
              >
                <div>
                  <div className="font-bold text-[16px]">Notifications</div>
                  <div className="text-[11px]" style={{ color: 'var(--text-dim)' }}>
                    Board alerts & new material
                  </div>
                </div>
                <div className="flex gap-1.5">
                  <button
                    onClick={() => {
                      setData((d) => ({
                        ...d,
                        notifications: d.notifications.map((n) => ({ ...n, read: true })),
                      }));
                      toast('All read ✓');
                    }}
                    className="glass-btn rounded-full px-2.5 py-1 text-[11px] font-semibold"
                  >
                    Read all
                  </button>
                  <button
                    onClick={() => setShowNotifs(false)}
                    className="glass-btn rounded-full w-8 h-8 flex items-center justify-center"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="scroll-pane flex-1 space-y-2.5">
                {data.notifications.map((n) => (
                  <div
                    key={n.id}
                    className="rounded-2xl p-3.5 space-y-1"
                    style={{
                      background: n.read ? 'var(--glass-soft)' : 'var(--pill-active)',
                      border: `1px solid ${n.read ? 'var(--glass-border)' : 'var(--pill-active-border)'}`,
                    }}
                  >
                    <div className="flex justify-between gap-2">
                      <span className="font-bold text-[13px]">{n.title}</span>
                      <span className="text-[10.5px] shrink-0" style={{ color: 'var(--text-dim)' }}>
                        {n.time}
                      </span>
                    </div>
                    <p className="text-[12px]" style={{ color: 'var(--text-sub)' }}>
                      {n.body}
                    </p>
                  </div>
                ))}
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Modals */}
      <AnimatePresence>
        {modal !== 'none' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-950/45 backdrop-blur-sm"
            onClick={(e) => {
              if (e.target === e.currentTarget) setModal('none');
            }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 10 }}
              transition={{ type: 'spring', stiffness: 360, damping: 28 }}
              className="glass-strong rounded-[26px] p-5 w-[min(460px,100%)] max-h-[86dvh] scroll-pane"
            >
              {modal === 'track' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-[17px]">Select Class, Board & Exam</h3>
                    <button
                      onClick={() => setModal('none')}
                      className="glass-btn w-8 h-8 rounded-full flex items-center justify-center"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div>
                    <div
                      className="text-[11px] font-bold uppercase mb-2"
                      style={{ color: 'var(--text-dim)' }}
                    >
                      Class
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {CLASSES.map((c) => (
                        <button
                          key={c}
                          onClick={() => setUser((u) => ({ ...u, selectedClass: c }))}
                          className="glass-btn rounded-xl py-2 text-[12.5px] font-semibold"
                          style={
                            user.selectedClass === c
                              ? { background: 'var(--pill-active)', borderColor: 'var(--pill-active-border)' }
                              : undefined
                          }
                        >
                          {c}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <div
                      className="text-[11px] font-bold uppercase mb-2"
                      style={{ color: 'var(--text-dim)' }}
                    >
                      Board
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {BOARDS.map((b) => (
                        <button
                          key={b}
                          onClick={() => setUser((u) => ({ ...u, selectedBoard: b }))}
                          className="glass-btn rounded-xl py-2 text-[12.5px] font-semibold"
                          style={
                            user.selectedBoard === b
                              ? { background: 'var(--pill-active)', borderColor: 'var(--pill-active-border)' }
                              : undefined
                          }
                        >
                          {b}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <div
                      className="text-[11px] font-bold uppercase mb-2"
                      style={{ color: 'var(--text-dim)' }}
                    >
                      Exam
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {EXAMS.map((ex) => (
                        <button
                          key={ex}
                          onClick={() => setUser((u) => ({ ...u, selectedExam: ex }))}
                          className="glass-btn rounded-xl py-2 text-[12.5px] font-semibold"
                          style={
                            user.selectedExam === ex
                              ? { background: 'var(--pill-active)', borderColor: 'var(--pill-active-border)' }
                              : undefined
                          }
                        >
                          {ex}
                        </button>
                      ))}
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      setModal('none');
                      toast('Study track updated!');
                    }}
                    className="primary-btn w-full rounded-full py-2.5 text-[13px] font-bold"
                  >
                    Done
                  </button>
                </div>
              )}

              {modal === 'flash' && flashCard && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-[17px]">
                      Formula Flashcards ({(flashIdx % data.flashcards.length) + 1}/{data.flashcards.length})
                    </h3>
                    <button
                      onClick={() => setModal('none')}
                      className="glass-btn w-8 h-8 rounded-full flex items-center justify-center"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <motion.div
                    key={`${flashCard.id}-${flashFlipped}`}
                    drag="x"
                    dragConstraints={{ left: 0, right: 0 }}
                    dragElastic={0.45}
                    onDragEnd={async (_, info) => {
                      if (info.offset.x > 70) {
                        if (sessionUserId) {
                          const res = await awardFlashcardXpRemote(flashCard.id);
                          if (res && !res.error && typeof res.new_xp === 'number') {
                            setUser((u) => ({ ...u, xp: res.new_xp ?? u.xp }));
                            toast(
                              res.already_claimed
                                ? 'Revised ✓ (daily XP claimed for this card)'
                                : `+${res.xp_awarded || 10} XP · Flashcard Verified!`,
                            );
                          } else if (res?.error === 'RPC_MISSING') {
                            addXP(10, 'Flashcard Mastered!');
                          }
                        } else {
                          addXP(10, 'Flashcard Mastered!');
                        }
                        setFlashFlipped(false);
                        setFlashIdx((i) => i + 1);
                      } else if (info.offset.x < -70) {
                        toast('Added for quick repeat!');
                        setFlashFlipped(false);
                        setFlashIdx((i) => i + 1);
                      }
                    }}
                    onClick={() => setFlashFlipped((f) => !f)}
                    className="rounded-[24px] p-8 min-h-[190px] flex flex-col items-center justify-center text-center cursor-pointer select-none"
                    style={{
                      background: flashFlipped ? 'var(--pill-active)' : 'var(--glass-soft)',
                      border: `1px solid ${flashFlipped ? 'var(--pill-active-border)' : 'var(--glass-border)'}`,
                    }}
                  >
                    <div
                      className="text-[11px] font-bold uppercase mb-2"
                      style={{ color: 'var(--text-dim)' }}
                    >
                      {flashFlipped ? 'Answer / Formula' : 'Tap to Flip · Swipe Left/Right'}
                    </div>
                    <div className="text-[18px] font-bold leading-snug">
                      {flashFlipped ? flashCard.back : flashCard.front}
                    </div>
                  </motion.div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      onClick={() => {
                        setFlashFlipped(false);
                        setFlashIdx((i) => i + 1);
                      }}
                      className="glass-btn rounded-full py-2.5 text-[12.5px] font-bold"
                    >
                      ← Revise Again
                    </button>
                    <button
                      onClick={async () => {
                        if (sessionUserId) {
                          const res = await awardFlashcardXpRemote(flashCard.id);
                          if (res && !res.error && typeof res.new_xp === 'number') {
                            setUser((u) => ({ ...u, xp: res.new_xp ?? u.xp }));
                            toast(
                              res.already_claimed
                                ? 'Revised ✓ (daily XP claimed for this card)'
                                : `+${res.xp_awarded || 10} XP · Flashcard Verified!`,
                            );
                          } else if (res?.error === 'RPC_MISSING') {
                            addXP(10, 'Flashcard Mastered!');
                          }
                        } else {
                          addXP(10, 'Flashcard Mastered!');
                        }
                        setFlashFlipped(false);
                        setFlashIdx((i) => i + 1);
                      }}
                      className="primary-btn rounded-full py-2.5 text-[12.5px] font-bold"
                    >
                      Got It (+10 XP) →
                    </button>
                  </div>
                </div>
              )}

              {modal === 'auth' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-[17px]">
                      {sessionEmail ? 'Account' : authMode === 'signin' ? 'Sign In' : 'Create Account'}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setModal('none')}
                      className="glass-btn w-8 h-8 rounded-full flex items-center justify-center"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {sessionEmail ? (
                    <div className="space-y-3 pt-1">
                      <div
                        className="rounded-2xl p-3.5 text-[13px]"
                        style={{ background: 'var(--glass-soft)', border: '1px solid var(--glass-border)' }}
                      >
                        <div
                          className="text-[11px] font-bold uppercase mb-1"
                          style={{ color: 'var(--text-dim)' }}
                        >
                          Signed in as
                        </div>
                        <div className="font-bold break-all">{sessionEmail}</div>
                      </div>
                      <button
                        type="button"
                        onClick={handleSignOut}
                        className="glass-btn w-full rounded-full py-2.5 text-[13px] font-bold flex items-center justify-center gap-2"
                      >
                        <LogOut className="w-4 h-4" />
                        Sign Out
                      </button>
                    </div>
                  ) : (
                    <form onSubmit={handleEmailAuth} className="space-y-3">
                      {isSupabaseConfigured && (
                        <div
                          className="grid grid-cols-2 p-1 rounded-full gap-1"
                          style={{ background: 'var(--glass-soft)', border: '1px solid var(--glass-border)' }}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setAuthMode('signin');
                              setAuthError('');
                              setAuthMsg('');
                            }}
                            className="rounded-full py-1.5 text-[12.5px] font-bold transition-colors"
                            style={
                              authMode === 'signin'
                                ? {
                                    background: 'var(--pill-active)',
                                    border: '1px solid var(--pill-active-border)',
                                  }
                                : { color: 'var(--text-sub)' }
                            }
                          >
                            Sign In
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setAuthMode('signup');
                              setAuthError('');
                              setAuthMsg('');
                            }}
                            className="rounded-full py-1.5 text-[12.5px] font-bold transition-colors"
                            style={
                              authMode === 'signup'
                                ? {
                                    background: 'var(--pill-active)',
                                    border: '1px solid var(--pill-active-border)',
                                  }
                                : { color: 'var(--text-sub)' }
                            }
                          >
                            Sign Up
                          </button>
                        </div>
                      )}

                      <button
                        type="button"
                        disabled={authBusy}
                        onClick={handleGoogleSignIn}
                        className="glass-btn w-full rounded-full py-2.5 text-[13px] font-bold disabled:opacity-60"
                      >
                        Continue with Google
                      </button>

                      <div className="text-center text-[11px]" style={{ color: 'var(--text-dim)' }}>
                        — or continue with email —
                      </div>

                      {(!isSupabaseConfigured || authMode === 'signup') && (
                        <input
                          required
                          value={authNick}
                          onChange={(e) => setAuthNick(e.target.value)}
                          placeholder="Nickname (shown publicly)"
                          className="glass-input w-full rounded-xl px-3.5 py-2.5 text-[13px]"
                        />
                      )}

                      <input
                        required={isSupabaseConfigured}
                        type="email"
                        autoComplete="email"
                        value={authEmail}
                        onChange={(e) => setAuthEmail(e.target.value)}
                        placeholder="Email address"
                        className="glass-input w-full rounded-xl px-3.5 py-2.5 text-[13px]"
                      />

                      <div className="relative">
                        <input
                          required={isSupabaseConfigured}
                          type={showPassword ? 'text' : 'password'}
                          autoComplete={authMode === 'signin' ? 'current-password' : 'new-password'}
                          value={authPassword}
                          onChange={(e) => setAuthPassword(e.target.value)}
                          placeholder="Password (min 6 characters)"
                          className="glass-input w-full rounded-xl pl-3.5 pr-10 py-2.5 text-[13px]"
                        />
                        <button
                          type="button"
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          onClick={() => setShowPassword((v) => !v)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full opacity-70 hover:opacity-100"
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>

                      {authError && (
                        <div
                          className="rounded-xl px-3 py-2 text-[12px] font-medium"
                          style={{ background: 'rgba(239,68,68,0.12)', color: '#dc2626' }}
                        >
                          {authError}
                        </div>
                      )}
                      {authMsg && (
                        <div
                          className="rounded-xl px-3 py-2 text-[12px] font-medium"
                          style={{ background: 'rgba(16,185,129,0.14)', color: '#059669' }}
                        >
                          {authMsg}
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={authBusy}
                        className="primary-btn w-full rounded-full py-2.5 text-[13px] font-bold disabled:opacity-60"
                      >
                        {authBusy
                          ? 'Please wait...'
                          : !isSupabaseConfigured
                            ? 'Save Demo Profile'
                            : authMode === 'signin'
                              ? 'Sign In'
                              : 'Create Account'}
                      </button>

                      {isSupabaseConfigured && authMode === 'signin' && (
                        <div className="flex items-center justify-between pt-0.5 text-[12px] font-semibold">
                          <button
                            type="button"
                            disabled={authBusy}
                            onClick={handleForgotPassword}
                            className="opacity-80 hover:opacity-100"
                            style={{ color: 'var(--accent-2)' }}
                          >
                            Forgot Password?
                          </button>
                          <button
                            type="button"
                            disabled={authBusy}
                            onClick={handleResendVerification}
                            className="opacity-75 hover:opacity-100"
                            style={{ color: 'var(--text-sub)' }}
                          >
                            Resend verify email
                          </button>
                        </div>
                      )}
                    </form>
                  )}
                </div>
              )}

              {modal === 'recovery' && (
                <form onSubmit={handleUpdateRecoveryPassword} className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-[17px]">Set New Password</h3>
                    <button
                      type="button"
                      onClick={() => setModal('none')}
                      className="glass-btn w-8 h-8 rounded-full flex items-center justify-center"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="text-[12.5px]" style={{ color: 'var(--text-sub)' }}>
                    Enter a new password (min 6 characters) for your StudySphere account.
                  </p>
                  <input
                    required
                    type="password"
                    autoComplete="new-password"
                    value={recoveryPassword}
                    onChange={(e) => setRecoveryPassword(e.target.value)}
                    placeholder="New password (min 6 chars)"
                    className="glass-input w-full rounded-xl px-3.5 py-2.5 text-[13px]"
                  />
                  {authError && (
                    <div
                      className="rounded-xl px-3 py-2 text-[12px] font-medium"
                      style={{ background: 'rgba(239,68,68,0.12)', color: '#dc2626' }}
                    >
                      {authError}
                    </div>
                  )}
                  <button
                    type="submit"
                    disabled={authBusy}
                    className="primary-btn w-full rounded-full py-2.5 text-[13px] font-bold disabled:opacity-60"
                  >
                    {authBusy ? 'Updating...' : 'Update Password'}
                  </button>
                </form>
              )}

              {modal === 'deleteConfirm' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-[17px]" style={{ color: 'var(--accent-danger)' }}>
                      {sessionUserId ? 'Delete Account & Data?' : 'Reset Local Data?'}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setModal('none')}
                      className="glass-btn w-8 h-8 rounded-full flex items-center justify-center"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="text-[13px] leading-relaxed" style={{ color: 'var(--text-sub)' }}>
                    {sessionUserId
                      ? 'This will permanently delete your account, profile, XP, streak, bookmarks, and mistake book from StudySphere cloud and this device. This cannot be undone.'
                      : 'This will clear all saved progress, bookmarks, and settings stored on this device.'}
                  </p>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setModal('none')}
                      className="glass-btn rounded-full py-2.5 text-[13px] font-bold"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={deleteBusy}
                      onClick={handleDeleteAccountConfirmed}
                      className="rounded-full py-2.5 text-[13px] font-bold text-white disabled:opacity-60"
                      style={{ background: '#dc2626' }}
                    >
                      {deleteBusy ? 'Deleting...' : 'Yes, Delete'}
                    </button>
                  </div>
                </div>
              )}

              {modal === 'bug' && (
                <form onSubmit={handleSubmitBug} className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-[17px]">
                      {reportTargetMcq ? 'Report Wrong Question' : 'Report a Bug / Feedback'}
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        setReportTargetMcq(null);
                        setModal('none');
                      }}
                      className="glass-btn w-8 h-8 rounded-full flex items-center justify-center"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  {reportTargetMcq && (
                    <div
                      className="rounded-xl p-2.5 text-[12px]"
                      style={{ background: 'var(--glass-soft)', border: '1px solid var(--glass-border)' }}
                    >
                      <b>Question:</b> {reportTargetMcq.question}
                    </div>
                  )}
                  <textarea
                    required
                    rows={3}
                    value={bugText}
                    onChange={(e) => setBugText(e.target.value)}
                    placeholder={
                      reportTargetMcq
                        ? 'e.g., Option B should be correct / typo in formula...'
                        : 'e.g., Class 10 UP Board PDF link broken...'
                    }
                    className="glass-input w-full rounded-xl px-3.5 py-2.5 text-[13px]"
                  />
                  <button
                    type="submit"
                    className="primary-btn w-full rounded-full py-2.5 text-[13px] font-bold"
                  >
                    Submit to Admin Inbox
                  </button>
                </form>
              )}

              {modal === 'privacy' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-[17px]">Privacy & Student Safety</h3>
                    <button
                      onClick={() => setModal('none')}
                      className="glass-btn w-8 h-8 rounded-full flex items-center justify-center"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <ul className="text-[13px] space-y-2 list-disc pl-5" style={{ color: 'var(--text-sub)' }}>
                    <li>
                      <b>Minimal data:</b> No phone number, address, contacts, camera, or location needed.
                    </li>
                    <li>
                      <b>Private downloads:</b> Formula sheets save in private app storage or Downloads
                      dialog.
                    </li>
                    <li>
                      <b>Nickname-only leaderboard:</b> Emails are never shown publicly.
                    </li>
                    <li>
                      <b>No unmoderated chat:</b> Safe for Class 9–12 students.
                    </li>
                    <li>
                      <b>Server-locked Admin:</b> Only the authorized administrator can modify content via
                      server-side security (RLS).
                    </li>
                    <li>
                      <b>1-Click Delete:</b> Remove all your data anytime from Profile.
                    </li>
                  </ul>
                  <button
                    onClick={() => setModal('none')}
                    className="primary-btn w-full rounded-full py-2 text-[13px] font-bold"
                  >
                    Got it
                  </button>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
