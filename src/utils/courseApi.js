// Course Data Management & Fast Local Caching
let coursesMetaCache = null;
const courseDetailsCache = new Map();

// Load cached courses-meta from memory/localStorage for zero-latency instantaneous boot
const COURSES_META_CACHE_KEY = 'unlocked_courses_meta_v4';
export function getInstantCoursesMeta() {
  if (coursesMetaCache && coursesMetaCache.length > 0) return coursesMetaCache;
  try {
    const raw = localStorage.getItem(COURSES_META_CACHE_KEY);
    if (raw) {
      coursesMetaCache = JSON.parse(raw);
      return coursesMetaCache;
    }
  } catch (e) {}
  return [];
}

export async function fetchCoursesMeta() {
  if (coursesMetaCache && coursesMetaCache.length > 0) return coursesMetaCache;
  try {
    const res = await fetch('/courses-meta.json');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      throw new Error(`Expected JSON but received ${contentType || 'unknown'}`);
    }
    const data = await res.json();
    coursesMetaCache = data;
    // Offload heavy localStorage JSON stringify out of the main thread path
    if (typeof window !== 'undefined') {
      const scheduleWrite = window.requestIdleCallback || ((cb) => setTimeout(cb, 1200));
      scheduleWrite(() => {
        try {
          localStorage.removeItem('unlocked_courses_meta_v3');
          localStorage.setItem(COURSES_META_CACHE_KEY, JSON.stringify(data));
        } catch (_) {}
      });
    }
    return data;
  } catch (err) {
    console.warn('Could not fetch /courses-meta.json:', err);
    return getInstantCoursesMeta();
  }
}

export async function fetchCourseById(courseId) {
  if (!courseId || typeof courseId !== 'string') return null;
  if (courseDetailsCache.has(courseId)) {
    return courseDetailsCache.get(courseId);
  }
  try {
    const res = await fetch(`/data/courses/${courseId}.json`);
    const contentType = res.headers.get('content-type') || '';
    if (!res.ok || !contentType.includes('application/json')) {
      return null;
    }
    const data = await res.json();
    if (!data || typeof data !== 'object' || !data.id) {
      return null;
    }
    courseDetailsCache.set(courseId, data);
    return data;
  } catch (err) {
    console.warn(`Course ${courseId} could not be loaded:`, err);
    return null;
  }
}

// Slim lecture search index across all 36,000+ lessons (no video URLs)
let fullCoursesIndex = null;
let fullCoursesIndexPromise = null;
export async function getFullSearchIndex() {
  if (fullCoursesIndex) return fullCoursesIndex;
  if (fullCoursesIndexPromise) return fullCoursesIndexPromise;
  fullCoursesIndexPromise = fetch('/search-index.json')
    .then(res => {
      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || !contentType.includes('application/json')) {
        throw new Error(`HTTP ${res.status}`);
      }
      return res.json();
    })
    .then(data => {
      fullCoursesIndex = data;
      return data;
    })
    .catch(e => {
      console.warn('Search index not loaded:', e);
      return [];
    })
    .finally(() => {
      fullCoursesIndexPromise = null;
    });
  return fullCoursesIndexPromise;
}

// Progress & Storage Utilities
const STORAGE_PREFIX = 'apna_elite_';

export function getStoredTheme() {
  try {
    return localStorage.getItem('unlocked_theme') || localStorage.getItem(`${STORAGE_PREFIX}theme`) || 'cyber-amber';
  } catch (e) {
    return 'cyber-amber';
  }
}

export function saveStoredTheme(theme) {
  try {
    localStorage.setItem('unlocked_theme', theme);
    localStorage.setItem(`${STORAGE_PREFIX}theme`, theme);
    document.documentElement.setAttribute('data-theme', theme);
  } catch (e) {}
}

export function getStoredAuth() {
  try {
    return (
      localStorage.getItem('apna_session_auth') === 'true' ||
      localStorage.getItem(`${STORAGE_PREFIX}auth`) === 'true'
    );
  } catch (e) {
    return false;
  }
}

export function setStoredAuth(val, username = 'Developer') {
  try {
    localStorage.setItem('apna_session_auth', val ? 'true' : 'false');
    localStorage.setItem(`${STORAGE_PREFIX}auth`, val ? 'true' : 'false');
    if (val) {
      localStorage.setItem(`${STORAGE_PREFIX}user`, username);
    } else {
      localStorage.removeItem(`${STORAGE_PREFIX}user`);
    }
  } catch (e) {}
}

export function getStoredUser() {
  try {
    return localStorage.getItem(`${STORAGE_PREFIX}user`) || 'Elite Developer';
  } catch (e) {
    return 'Elite Developer';
  }
}

// Learning Progress
export function getStoredProgress() {
  try {
    const val = localStorage.getItem(`${STORAGE_PREFIX}progress`);
    return val ? JSON.parse(val) : {};
  } catch (e) {
    return {};
  }
}

export function saveLessonProgress(courseId, lessonNum, completed = true) {
  try {
    const p = getStoredProgress();
    if (!p[courseId]) p[courseId] = { completedLessons: [], lastFlatIndex: 0, lastUpdated: Date.now() };
    const set = new Set(p[courseId].completedLessons || []);
    if (completed) {
      set.add(lessonNum);
    } else {
      set.delete(lessonNum);
    }
    p[courseId].completedLessons = Array.from(set);
    p[courseId].lastUpdated = Date.now();
    localStorage.setItem(`${STORAGE_PREFIX}progress`, JSON.stringify(p));
  } catch (e) {}
}

// Batch Save Module Progress (Mark entire module completed or incomplete)
export function saveModuleProgress(courseId, lessonNums, completed = true) {
  try {
    if (!courseId || !Array.isArray(lessonNums) || lessonNums.length === 0) return null;
    const p = getStoredProgress();
    if (!p[courseId]) p[courseId] = { completedLessons: [], lastFlatIndex: 0, lastUpdated: Date.now() };
    const set = new Set(p[courseId].completedLessons || []);
    lessonNums.forEach(num => {
      if (completed) {
        set.add(num);
      } else {
        set.delete(num);
      }
    });
    p[courseId].completedLessons = Array.from(set);
    p[courseId].lastUpdated = Date.now();
    localStorage.setItem(`${STORAGE_PREFIX}progress`, JSON.stringify(p));
    return p;
  } catch (e) {
    return null;
  }
}

// Resume Last Watching
export function getStoredResume() {
  try {
    const val = localStorage.getItem(`${STORAGE_PREFIX}resume`);
    return val ? JSON.parse(val) : null;
  } catch (e) {
    return null;
  }
}

export function saveStoredResume(resumeObj) {
  try {
    localStorage.setItem(`${STORAGE_PREFIX}resume`, JSON.stringify({
      ...resumeObj,
      timestamp: Date.now()
    }));
  } catch (e) {}
}

// Per-Batch Last Watched Flat Index
export function getStoredBatchLastWatched(courseId) {
  try {
    const raw = localStorage.getItem('unlocked_batch_last_watched');
    if (!raw) return null;
    const map = JSON.parse(raw);
    const val = map[courseId];
    return typeof val === 'number' ? val : null;
  } catch (e) {
    return null;
  }
}

export function saveStoredBatchLastWatched(courseId, flatIndex) {
  try {
    if (!courseId || typeof flatIndex !== 'number') return;
    const raw = localStorage.getItem('unlocked_batch_last_watched');
    const map = raw ? JSON.parse(raw) : {};
    map[courseId] = flatIndex;
    localStorage.setItem('unlocked_batch_last_watched', JSON.stringify(map));
  } catch (e) {}
}

// Timestamped Notes
export function getStoredNotes(courseId, lessonNum) {
  try {
    const all = JSON.parse(localStorage.getItem(`${STORAGE_PREFIX}notes`) || '{}');
    const key = `${courseId}_${lessonNum}`;
    return all[key] || [];
  } catch (e) {
    return [];
  }
}

export function saveStoredNotes(courseId, lessonNum, notes) {
  try {
    const all = JSON.parse(localStorage.getItem(`${STORAGE_PREFIX}notes`) || '{}');
    const key = `${courseId}_${lessonNum}`;
    all[key] = notes;
    localStorage.setItem(`${STORAGE_PREFIX}notes`, JSON.stringify(all));
  } catch (e) {}
}

// Playback Speed
export function getStoredSpeed() {
  try {
    const s = parseFloat(localStorage.getItem('apna_preferred_playback_speed') || localStorage.getItem(`${STORAGE_PREFIX}speed`));
    return (!isNaN(s) && s >= 0.25 && s <= 4.0) ? s : 1.0;
  } catch (e) {
    return 1.0;
  }
}

export function saveStoredSpeed(speed) {
  try {
    localStorage.setItem('apna_preferred_playback_speed', speed.toString());
    localStorage.setItem(`${STORAGE_PREFIX}speed`, speed.toString());
  } catch (e) {}
}

// Detailed Playback Sessions & Netflix-Style Continue Learning
const PLAYBACK_SESSIONS_KEY = 'unlocked_playback_sessions';

export function getStoredPlaybackSessions() {
  try {
    const raw = localStorage.getItem(PLAYBACK_SESSIONS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch (e) {
    return {};
  }
}

export function saveStoredPlaybackSession(session) {
  try {
    if (!session || !session.courseId || session.lessonNum === undefined) return;
    const all = getStoredPlaybackSessions();
    const courseSessions = all[session.courseId] || {};
    courseSessions[session.lessonNum] = {
      courseId: session.courseId,
      courseTitle: session.courseTitle || '',
      lessonNum: session.lessonNum,
      lessonTitle: session.lessonTitle || '',
      flatIndex: session.flatIndex ?? 0,
      poster: session.poster || '',
      currentTime: Math.floor(session.currentTime || 0),
      duration: Math.floor(session.duration || 0),
      updatedAt: Date.now()
    };
    all[session.courseId] = courseSessions;

    // Strict FIFO: Maximum 5 continue learning sessions allowed.
    // When a user watches a new lecture, automatically remove the oldest session.
    const allSessions = [];
    Object.entries(all).forEach(([cId, cSess]) => {
      Object.entries(cSess).forEach(([lNum, s]) => {
        allSessions.push({ cId, lNum, updatedAt: s.updatedAt || 0 });
      });
    });

    if (allSessions.length > 5) {
      allSessions.sort((a, b) => a.updatedAt - b.updatedAt);
      const toRemove = allSessions.slice(0, allSessions.length - 5);
      toRemove.forEach(item => {
        if (all[item.cId]) {
          delete all[item.cId][item.lNum];
          if (Object.keys(all[item.cId]).length === 0) {
            delete all[item.cId];
          }
        }
      });
    }

    try {
      localStorage.setItem(PLAYBACK_SESSIONS_KEY, JSON.stringify(all));
    } catch (quotaErr) {
      // QuotaExceededError safety: Prune oldest 50% of sessions
      if (quotaErr && (quotaErr.name === 'QuotaExceededError' || quotaErr.code === 22)) {
        console.warn('LocalStorage quota exceeded. Pruning old playback sessions...');
        const entries = [];
        Object.entries(all).forEach(([cId, cSess]) => {
          Object.entries(cSess).forEach(([lNum, s]) => {
            entries.push({ cId, lNum, updatedAt: s.updatedAt || 0 });
          });
        });
        entries.sort((a, b) => a.updatedAt - b.updatedAt);
        const toDelete = entries.slice(0, Math.ceil(entries.length / 2));
        toDelete.forEach(item => {
          if (all[item.cId]) {
            delete all[item.cId][item.lNum];
            if (Object.keys(all[item.cId]).length === 0) {
              delete all[item.cId];
            }
          }
        });
        try {
          localStorage.setItem(PLAYBACK_SESSIONS_KEY, JSON.stringify(all));
        } catch (_) {}
      }
    }
  } catch (e) {}
}

export function getContinueLearningList() {
  try {
    const all = getStoredPlaybackSessions();
    const list = [];
    Object.values(all).forEach(courseSessions => {
      Object.values(courseSessions).forEach(sess => {
        if (sess && sess.duration > 0 && sess.currentTime > 5) {
          const remaining = Math.max(0, sess.duration - sess.currentTime);
          const percent = (sess.currentTime / sess.duration) * 100;
          if (percent < 95 && remaining > 10) {
            list.push(sess);
          }
        }
      });
    });
    list.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));

    // Prune storage immediately if user currently has > 5 active sessions
    if (list.length > 5) {
      const excess = list.slice(5);
      excess.forEach(item => {
        if (all[item.courseId] && all[item.courseId][item.lessonNum]) {
          delete all[item.courseId][item.lessonNum];
          if (Object.keys(all[item.courseId]).length === 0) {
            delete all[item.courseId];
          }
        }
      });
      try {
        localStorage.setItem(PLAYBACK_SESSIONS_KEY, JSON.stringify(all));
      } catch (_) {}
    }

    return list.slice(0, 5);
  } catch (e) {
    return [];
  }
}

// ==========================================
// Backup & Restore (JSON Export / Import)
// ==========================================
export function exportBackupData() {
  try {
    const backup = {
      app: 'CodeMoth',
      version: 1,
      exportedAt: new Date().toISOString(),
      data: {
        progress: JSON.parse(localStorage.getItem(`${STORAGE_PREFIX}progress`) || '{}'),
        notes: JSON.parse(localStorage.getItem(`${STORAGE_PREFIX}notes`) || '{}'),
        batchLastWatched: JSON.parse(localStorage.getItem('unlocked_batch_last_watched') || '{}'),
        playbackSessions: JSON.parse(localStorage.getItem(PLAYBACK_SESSIONS_KEY) || '{}'),
        resume: JSON.parse(localStorage.getItem(`${STORAGE_PREFIX}resume`) || 'null'),
        settings: {
          theme: localStorage.getItem('unlocked_theme') || 'cyber-amber',
          isAutoTheme: localStorage.getItem('unlocked_auto_theme') !== 'false',
          curriculumPreference: localStorage.getItem('unlocked_curriculum_pref') || 'always',
          autoAdvance: localStorage.getItem('unlocked_auto_advance') !== 'false',
          seekStepSeconds: parseInt(localStorage.getItem('unlocked_seek_step') || '5', 10) || 5,
          playbackSpeed: parseFloat(localStorage.getItem('apna_preferred_playback_speed') || '1') || 1.0
        }
      }
    };

    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dateStr = new Date().toISOString().split('T')[0];
    a.href = url;
    a.download = `codemoth-backup-${dateStr}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    return true;
  } catch (e) {
    console.error('Export backup failed:', e);
    return false;
  }
}

export function importBackupData(jsonString) {
  try {
    const parsed = typeof jsonString === 'string' ? JSON.parse(jsonString) : jsonString;
    if (!parsed || (!parsed.data && !parsed.progress)) {
      throw new Error('Invalid backup file format. Expected CodeMoth backup JSON.');
    }
    const d = parsed.data || parsed;

    if (d.progress) {
      localStorage.setItem(`${STORAGE_PREFIX}progress`, JSON.stringify(d.progress));
    }
    if (d.notes) {
      localStorage.setItem(`${STORAGE_PREFIX}notes`, JSON.stringify(d.notes));
    }
    if (d.batchLastWatched) {
      localStorage.setItem('unlocked_batch_last_watched', JSON.stringify(d.batchLastWatched));
    }
    if (d.playbackSessions) {
      localStorage.setItem(PLAYBACK_SESSIONS_KEY, JSON.stringify(d.playbackSessions));
    }
    if (d.resume) {
      localStorage.setItem(`${STORAGE_PREFIX}resume`, JSON.stringify(d.resume));
    }
    if (d.settings) {
      if (d.settings.theme) {
        localStorage.setItem('unlocked_theme', d.settings.theme);
        localStorage.setItem(`${STORAGE_PREFIX}theme`, d.settings.theme);
        document.documentElement.setAttribute('data-theme', d.settings.theme);
      }
      if (d.settings.isAutoTheme !== undefined) {
        localStorage.setItem('unlocked_auto_theme', String(d.settings.isAutoTheme));
      }
      if (d.settings.curriculumPreference) {
        localStorage.setItem('unlocked_curriculum_pref', d.settings.curriculumPreference);
      }
      if (d.settings.autoAdvance !== undefined) {
        localStorage.setItem('unlocked_auto_advance', String(d.settings.autoAdvance));
      }
      if (d.settings.seekStepSeconds !== undefined) {
        localStorage.setItem('unlocked_seek_step', String(d.settings.seekStepSeconds));
      }
      if (d.settings.playbackSpeed) {
        localStorage.setItem('apna_preferred_playback_speed', String(d.settings.playbackSpeed));
        localStorage.setItem(`${STORAGE_PREFIX}speed`, String(d.settings.playbackSpeed));
      }
    }

    const totalCompleted = Object.values(d.progress || {}).reduce((acc, curr) => acc + (curr?.completedLessons?.length || 0), 0);

    return {
      success: true,
      stats: { totalCompleted }
    };
  } catch (e) {
    console.error('Import backup failed:', e);
    return {
      success: false,
      error: e.message || 'Failed to parse backup JSON.'
    };
  }
}
