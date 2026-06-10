const STORAGE_KEY = "habit-ledger-v4";
const LEGACY_STORAGE_KEYS = ["habit-ledger-v3", "habit-ledger-v2", "habit-ledger-v1"];
const RING_CIRCUMFERENCE = 389.56;
const XP_PER_COMPLETED_HABIT = 10;
const BONUS_XP_SEVEN = 50;
const BONUS_XP_THIRTY = 250;
const LEVEL_STEP_XP = 100;
const HEATMAP_DAYS = 35;
const DEFAULT_ICON = "✨";
const DEFAULT_CATEGORY = "General";

const BADGE_DEFINITIONS = [
  { id: "first-day", threshold: 1, title: "First Day", note: "You showed up and started." },
  { id: "three-day", threshold: 3, title: "3 Day Streak", note: "Three strong days in a row." },
  { id: "seven-day", threshold: 7, title: "7 Day Streak", note: "A full week of focus." },
  { id: "fifteen-day", threshold: 15, title: "15 Day Streak", note: "Your routine is getting stronger." },
  { id: "thirty-day", threshold: 30, title: "30 Day Legend", note: "This is elite consistency." },
];

const elements = {
  heroGreeting: document.getElementById("heroGreeting"),
  heroDate: document.getElementById("heroDate"),
  heroCurrentStreak: document.getElementById("heroCurrentStreak"),
  heroLongestStreak: document.getElementById("heroLongestStreak"),
  heroHabitsValue: document.getElementById("heroHabitsValue"),
  heroCompletedValue: document.getElementById("heroCompletedValue"),
  heroProgressValue: document.getElementById("heroProgressValue"),
  heroCompletedSummary: document.getElementById("heroCompletedSummary"),
  progressRingFill: document.getElementById("progressRingFill"),
  progressRingValue: document.getElementById("progressRingValue"),
  progressRingCaption: document.getElementById("progressRingCaption"),
  dailyScoreValue: document.getElementById("dailyScoreValue"),
  dailyScoreText: document.getElementById("dailyScoreText"),
  todayDoneCount: document.getElementById("todayDoneCount"),
  todayMotivationText: document.getElementById("todayMotivationText"),
  todayProgressBarFill: document.getElementById("todayProgressBarFill"),
  levelBadge: document.getElementById("levelBadge"),
  levelTitle: document.getElementById("levelTitle"),
  levelCopy: document.getElementById("levelCopy"),
  levelBarFill: document.getElementById("levelBarFill"),
  levelXpValue: document.getElementById("levelXpValue"),
  levelXpNext: document.getElementById("levelXpNext"),
  sidebarInsightText: document.getElementById("sidebarInsightText"),
  openCreateButton: document.getElementById("openCreateButton"),
  openCreateButtonInline: document.getElementById("openCreateButtonInline"),
  mobileFab: document.getElementById("mobileFab"),
  habitModal: document.getElementById("habitModal"),
  modalBackdrop: document.getElementById("modalBackdrop"),
  closeModalButton: document.getElementById("closeModalButton"),
  cancelModalButton: document.getElementById("cancelModalButton"),
  habitModalTitle: document.getElementById("habitModalTitle"),
  habitForm: document.getElementById("habitForm"),
  formSubmitButton: document.getElementById("formSubmitButton"),
  habitNameInput: document.getElementById("habitNameInput"),
  habitIconInput: document.getElementById("habitIconInput"),
  habitCategoryInput: document.getElementById("habitCategoryInput"),
  habitGoalInput: document.getElementById("habitGoalInput"),
  habitList: document.getElementById("habitList"),
  emptyState: document.getElementById("emptyState"),
  habitCardTemplate: document.getElementById("habitCardTemplate"),
  heatmapGrid: document.getElementById("heatmapGrid"),
  heatmapCaption: document.getElementById("heatmapCaption"),
  calendarRange: document.getElementById("calendarRange"),
  calendarConsistency: document.getElementById("calendarConsistency"),
  calendarProductivity: document.getElementById("calendarProductivity"),
  statsGrid: document.getElementById("statsGrid"),
  insightText: document.getElementById("insightText"),
  projectionThirty: document.getElementById("projectionThirty"),
  projectionSixMonths: document.getElementById("projectionSixMonths"),
  projectionYear: document.getElementById("projectionYear"),
  badgeGrid: document.getElementById("badgeGrid"),
  settingsInstall: document.getElementById("installButton"),
  resetTodayButton: document.getElementById("resetTodayButton"),
  resetAllButton: document.getElementById("resetAllButton"),
  toast: document.getElementById("toast"),
  toastTitle: document.getElementById("toastTitle"),
  toastText: document.getElementById("toastText"),
  undoButton: document.getElementById("undoButton"),
};

let state = loadState();
let editingHabitId = null;
let toastUndoPayload = null;
let toastTimeoutId = null;
let deferredInstallPrompt = null;

function getTodayKey() {
  const now = new Date();
  return formatDateKey(now);
}

function parseDateKey(dateKey) {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function formatDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function shiftDateKey(dateKey, offset) {
  const nextDate = parseDateKey(dateKey);
  nextDate.setDate(nextDate.getDate() + offset);
  return formatDateKey(nextDate);
}

function formatFullDate(dateKey) {
  return new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(parseDateKey(dateKey));
}

function formatShortDate(dateKey) {
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
  }).format(parseDateKey(dateKey));
}

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) {
    return "Good morning, Ayush";
  }
  if (hour < 18) {
    return "Good afternoon, Ayush";
  }
  return "Good evening, Ayush";
}

function normalizeText(value) {
  return value.trim().replace(/\s+/g, " ");
}

function normalizeIcon(value) {
  const text = value.trim();
  return text ? Array.from(text)[0] : DEFAULT_ICON;
}

function normalizeCategory(value) {
  const text = normalizeText(value || "");
  return text || DEFAULT_CATEGORY;
}

function normalizeGoal(value) {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed)) {
    return 1;
  }
  return Math.min(12, Math.max(1, parsed));
}

function buildDefaultState() {
  return {
    habits: [],
    history: {},
    dailySummaries: {},
    unlockedBadges: [],
    meta: {
      trackingStartedAt: null,
    },
  };
}

function normalizeState(input) {
  const base = buildDefaultState();
  const nextState = {
    habits: Array.isArray(input?.habits) ? input.habits : [],
    history: input?.history && typeof input.history === "object" ? input.history : {},
    dailySummaries: input?.dailySummaries && typeof input.dailySummaries === "object" ? input.dailySummaries : {},
    unlockedBadges: Array.isArray(input?.unlockedBadges) ? input.unlockedBadges : [],
    meta: input?.meta && typeof input.meta === "object" ? input.meta : base.meta,
  };

  nextState.habits = nextState.habits
    .filter((habit) => habit && typeof habit === "object")
    .map((habit) => ({
      id: typeof habit.id === "string" ? habit.id : crypto.randomUUID(),
      name: normalizeText(typeof habit.name === "string" ? habit.name : typeof habit.text === "string" ? habit.text : "New Habit"),
      icon: normalizeIcon(typeof habit.icon === "string" ? habit.icon : DEFAULT_ICON),
      category: normalizeCategory(typeof habit.category === "string" ? habit.category : DEFAULT_CATEGORY),
      goal: normalizeGoal(habit.goal),
      createdAt: typeof habit.createdAt === "string" ? habit.createdAt : getTodayKey(),
      updatedAt: typeof habit.updatedAt === "string" ? habit.updatedAt : getTodayKey(),
    }));

  Object.keys(nextState.history).forEach((dateKey) => {
    const dayHistory = nextState.history[dateKey];
    if (!dayHistory || typeof dayHistory !== "object") {
      delete nextState.history[dateKey];
      return;
    }

    const cleaned = {};
    Object.keys(dayHistory).forEach((habitId) => {
      const value = Math.max(0, Number(dayHistory[habitId]) || 0);
      if (value > 0) {
        cleaned[habitId] = value;
      }
    });

    if (Object.keys(cleaned).length) {
      nextState.history[dateKey] = cleaned;
    } else {
      delete nextState.history[dateKey];
    }
  });

  Object.keys(nextState.dailySummaries).forEach((dateKey) => {
    const summary = nextState.dailySummaries[dateKey];
    if (!summary || typeof summary !== "object") {
      delete nextState.dailySummaries[dateKey];
      return;
    }

    nextState.dailySummaries[dateKey] = {
      totalHabits: Math.max(0, Number(summary.totalHabits) || 0),
      completedHabits: Math.max(0, Number(summary.completedHabits) || 0),
      partialHabits: Math.max(0, Number(summary.partialHabits) || 0),
      completionRate: Math.max(0, Math.min(100, Number(summary.completionRate) || 0)),
    };
  });

  if (!nextState.meta.trackingStartedAt) {
    const createdKeys = nextState.habits.map((habit) => habit.createdAt).filter(Boolean).sort();
    nextState.meta.trackingStartedAt = createdKeys[0] || null;
  }

  return nextState;
}

function migrateLegacyState(raw) {
  try {
    return normalizeState(JSON.parse(raw));
  } catch {
    return buildDefaultState();
  }
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return normalizeState(JSON.parse(raw));
    }
  } catch {
    return buildDefaultState();
  }

  for (const legacyKey of LEGACY_STORAGE_KEYS) {
    const legacyRaw = localStorage.getItem(legacyKey);
    if (!legacyRaw) {
      continue;
    }
    const migrated = migrateLegacyState(legacyRaw);
    LEGACY_STORAGE_KEYS.forEach((key) => {
      localStorage.removeItem(key);
    });
    return migrated;
  }

  return buildDefaultState();
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function getTrackingStartKey() {
  return state.meta.trackingStartedAt;
}

function setTrackingStartIfNeeded(dateKey = getTodayKey()) {
  if (!state.meta.trackingStartedAt) {
    state.meta.trackingStartedAt = dateKey;
  }
}

function getHabitById(habitId) {
  return state.habits.find((habit) => habit.id === habitId);
}

function getHabitProgress(habitId, dateKey = getTodayKey()) {
  return Math.max(0, Number(state.history[dateKey]?.[habitId]) || 0);
}

function setHabitProgress(habitId, nextValue, dateKey = getTodayKey()) {
  const value = Math.max(0, Number(nextValue) || 0);
  const dayHistory = state.history[dateKey] ? { ...state.history[dateKey] } : {};

  if (value > 0) {
    dayHistory[habitId] = value;
  } else {
    delete dayHistory[habitId];
  }

  if (Object.keys(dayHistory).length) {
    state.history[dateKey] = dayHistory;
  } else {
    delete state.history[dateKey];
  }
}

function buildSummaryFromHabits(dateKey = getTodayKey()) {
  const totalHabits = state.habits.length;
  let completedHabits = 0;
  let partialHabits = 0;

  state.habits.forEach((habit) => {
    const progress = Math.min(getHabitProgress(habit.id, dateKey), habit.goal);
    if (progress >= habit.goal) {
      completedHabits += 1;
    } else if (progress > 0) {
      partialHabits += 1;
    }
  });

  return {
    totalHabits,
    completedHabits,
    partialHabits,
    completionRate: totalHabits ? Math.round((completedHabits / totalHabits) * 100) : 0,
  };
}

function syncSummaryForDate(dateKey = getTodayKey()) {
  state.dailySummaries[dateKey] = buildSummaryFromHabits(dateKey);
}

function getSummaryForDay(dateKey) {
  const todayKey = getTodayKey();
  if (dateKey === todayKey) {
    return buildSummaryFromHabits(dateKey);
  }

  if (state.dailySummaries[dateKey]) {
    return state.dailySummaries[dateKey];
  }

  if (state.history[dateKey]) {
    const values = Object.values(state.history[dateKey]).map((value) => Math.max(0, Number(value) || 0));
    const completedHabits = values.filter((value) => value > 0).length;
    const totalHabits = completedHabits || 0;
    return {
      totalHabits,
      completedHabits,
      partialHabits: 0,
      completionRate: totalHabits ? 100 : 0,
    };
  }

  const trackingStartKey = getTrackingStartKey();
  if (trackingStartKey && dateKey >= trackingStartKey && dateKey < todayKey) {
    return {
      totalHabits: Math.max(state.habits.length, 1),
      completedHabits: 0,
      partialHabits: 0,
      completionRate: 0,
    };
  }

  return {
    totalHabits: 0,
    completedHabits: 0,
    partialHabits: 0,
    completionRate: 0,
  };
}

function getTrackedDateKeys() {
  const startKey = getTrackingStartKey();
  if (!startKey) {
    return [];
  }

  const keys = [];
  let cursor = startKey;
  const todayKey = getTodayKey();
  while (cursor <= todayKey) {
    keys.push(cursor);
    cursor = shiftDateKey(cursor, 1);
  }
  return keys;
}

function getLastDateKeys(count) {
  const keys = [];
  const todayKey = getTodayKey();
  for (let index = count - 1; index >= 0; index -= 1) {
    keys.push(shiftDateKey(todayKey, -index));
  }
  return keys;
}

function getProductiveRuns() {
  const keys = getTrackedDateKeys();
  const runs = [];
  let runLength = 0;

  keys.forEach((dateKey) => {
    const summary = getSummaryForDay(dateKey);
    const productive = summary.completedHabits > 0 || summary.partialHabits > 0;
    if (productive) {
      runLength += 1;
    } else if (runLength > 0) {
      runs.push(runLength);
      runLength = 0;
    }
  });

  if (runLength > 0) {
    runs.push(runLength);
  }

  return runs;
}

function getProductiveStreaks() {
  const runs = getProductiveRuns();
  const longest = runs.length ? Math.max(...runs) : 0;

  let current = 0;
  const keys = getTrackedDateKeys();
  for (let index = keys.length - 1; index >= 0; index -= 1) {
    const summary = getSummaryForDay(keys[index]);
    const productive = summary.completedHabits > 0 || summary.partialHabits > 0;
    if (!productive) {
      break;
    }
    current += 1;
  }

  return { current, longest };
}

function getHabitStreak(habit) {
  let streak = 0;
  let cursor = getTodayKey();
  while (cursor >= habit.createdAt) {
    if (getHabitProgress(habit.id, cursor) >= habit.goal) {
      streak += 1;
      cursor = shiftDateKey(cursor, -1);
    } else {
      break;
    }
  }
  return streak;
}

function syncBadges() {
  const { longest } = getProductiveStreaks();
  state.unlockedBadges = BADGE_DEFINITIONS
    .filter((badge) => longest >= badge.threshold)
    .map((badge) => badge.id);
}

function getCompletedActionsAllTime() {
  const knownDateKeys = new Set([
    ...Object.keys(state.history),
    ...Object.keys(state.dailySummaries),
  ]);

  if (state.meta.trackingStartedAt) {
    getTrackedDateKeys().forEach((dateKey) => {
      knownDateKeys.add(dateKey);
    });
  }

  return Array.from(knownDateKeys).reduce((sum, dateKey) => {
    return sum + getSummaryForDay(dateKey).completedHabits;
  }, 0);
}

function getBonusXp() {
  return getProductiveRuns().reduce((sum, runLength) => {
    const sevenBonuses = Math.floor(runLength / 7) * BONUS_XP_SEVEN;
    const thirtyBonuses = Math.floor(runLength / 30) * BONUS_XP_THIRTY;
    return sum + sevenBonuses + thirtyBonuses;
  }, 0);
}

function getTotalXp() {
  return (getCompletedActionsAllTime() * XP_PER_COMPLETED_HABIT) + getBonusXp();
}

function getLevelName(level) {
  if (level >= 50) {
    return "Habit Legend";
  }
  if (level >= 20) {
    return "Discipline Master";
  }
  if (level >= 10) {
    return "Focus Machine";
  }
  if (level >= 5) {
    return "Consistent";
  }
  return "Beginner";
}

function getLevelData() {
  const totalXp = getTotalXp();
  const level = Math.floor(totalXp / LEVEL_STEP_XP) + 1;
  const xpIntoLevel = totalXp % LEVEL_STEP_XP;
  return {
    totalXp,
    level,
    levelName: getLevelName(level),
    progressPercent: Math.round((xpIntoLevel / LEVEL_STEP_XP) * 100),
    xpToNext: xpIntoLevel === 0 ? LEVEL_STEP_XP : LEVEL_STEP_XP - xpIntoLevel,
  };
}

function getDailyScore(todaySummary, currentStreak, weeklyConsistencyRate) {
  const streakScore = Math.min(100, currentStreak * 10);
  const score = Math.round((todaySummary.completionRate * 0.6) + (streakScore * 0.2) + (weeklyConsistencyRate * 0.2));
  return Math.max(0, Math.min(100, score));
}

function getDailyScoreMeta(score) {
  if (score >= 75) {
    return {
      state: "score-great",
      text: "You are building strong discipline.",
    };
  }
  if (score >= 40) {
    return {
      state: "score-okay",
      text: "You are doing good, but one more habit daily will help.",
    };
  }
  return {
    state: "score-low",
    text: "Start small. Complete just one habit today.",
  };
}

function buildStats() {
  const today = buildSummaryFromHabits(getTodayKey());
  const lastSeven = getLastDateKeys(7).map((dateKey) => getSummaryForDay(dateKey));
  const lastThirtyKeys = getLastDateKeys(30);
  const lastThirty = lastThirtyKeys.map((dateKey) => ({ dateKey, summary: getSummaryForDay(dateKey) }));
  const weeklyAverage = lastSeven.reduce((sum, summary) => sum + summary.completedHabits, 0) / 7;
  const weeklyConsistencyRate = Math.round(lastSeven.reduce((sum, summary) => sum + summary.completionRate, 0) / 7);
  const totalCompletedThirty = lastThirty.reduce((sum, item) => sum + item.summary.completedHabits, 0);
  const totalPossibleThirty = lastThirty.reduce((sum, item) => sum + item.summary.totalHabits, 0);
  const completionRate = totalPossibleThirty ? Math.round((totalCompletedThirty / totalPossibleThirty) * 100) : 0;
  const missedDays = lastThirty.filter((item) => item.summary.totalHabits > 0 && item.summary.completedHabits === 0 && item.summary.partialHabits === 0).length;
  const bestDay = lastThirty.reduce((best, item) => {
    if (!best || item.summary.completedHabits > best.summary.completedHabits) {
      return item;
    }
    return best;
  }, null);
  const { current, longest } = getProductiveStreaks();
  const levelData = getLevelData();
  const dailyScore = getDailyScore(today, current, weeklyConsistencyRate);

  return {
    today,
    weeklyAverage,
    weeklyConsistencyRate,
    bestDay,
    missedDays,
    completionRate,
    currentStreak: current,
    longestStreak: longest,
    totalHabits: state.habits.length,
    totalXp: levelData.totalXp,
    currentLevel: levelData.level,
    dailyScore,
  };
}

function getInsightText(completionRate) {
  if (completionRate >= 75) {
    return "You are building strong discipline. Keep protecting your streak.";
  }
  if (completionRate >= 40) {
    return "You are making progress. Try completing one more habit daily.";
  }
  return "Every streak starts with Day 1. Focus on one clean win today.";
}

function getProjectionData(stats) {
  const projectedDailyActions = state.habits.length ? (state.habits.length * stats.completionRate) / 100 : 0;
  return {
    thirty: Math.round(projectedDailyActions * 30),
    sixMonths: Math.round(projectedDailyActions * 180),
    year: Math.round(projectedDailyActions * 365),
  };
}

function getHeatmapCellClass(summary) {
  if (summary.totalHabits > 0 && summary.completedHabits === 0 && summary.partialHabits === 0) {
    return "level-missed";
  }
  if (summary.completionRate > 0 && summary.completionRate < 50) {
    return "level-partial";
  }
  if (summary.completionRate >= 100) {
    return "level-4";
  }
  if (summary.completionRate >= 75) {
    return "level-3";
  }
  if (summary.completionRate >= 50) {
    return "level-2";
  }
  if (summary.completionRate > 0) {
    return "level-1";
  }
  return "level-0";
}

function getHeatmapMeta() {
  const keys = getLastDateKeys(HEATMAP_DAYS);
  const entries = keys.map((dateKey) => ({ dateKey, summary: getSummaryForDay(dateKey) }));
  const trackedEntries = entries.filter((entry) => entry.summary.totalHabits > 0);
  const consistency = trackedEntries.length
    ? Math.round(trackedEntries.reduce((sum, entry) => sum + entry.summary.completionRate, 0) / trackedEntries.length)
    : 0;
  const productivity = trackedEntries.reduce((sum, entry) => sum + (entry.summary.completedHabits * XP_PER_COMPLETED_HABIT), 0);
  return {
    entries,
    consistency,
    productivity,
    startLabel: formatShortDate(keys[0]),
    endLabel: formatShortDate(keys[keys.length - 1]),
  };
}

function setToast(title, text, undoPayload = null) {
  toastUndoPayload = undoPayload;
  elements.toastTitle.textContent = title;
  elements.toastText.textContent = text;
  elements.undoButton.classList.toggle("hidden", !undoPayload);
  elements.toast.classList.remove("hidden");

  window.clearTimeout(toastTimeoutId);
  toastTimeoutId = window.setTimeout(() => {
    hideToast();
  }, 3200);
}

function hideToast() {
  elements.toast.classList.add("hidden");
  toastUndoPayload = null;
  window.clearTimeout(toastTimeoutId);
}

function openModal(mode = "create", habit = null) {
  editingHabitId = habit?.id || null;
  elements.habitModal.classList.remove("hidden");
  elements.habitModal.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";

  if (mode === "edit" && habit) {
    elements.habitModalTitle.textContent = "Edit Habit";
    elements.formSubmitButton.textContent = "Save Changes";
    elements.habitNameInput.value = habit.name;
    elements.habitIconInput.value = habit.icon;
    elements.habitCategoryInput.value = habit.category;
    elements.habitGoalInput.value = String(habit.goal);
  } else {
    elements.habitModalTitle.textContent = "Add Habit";
    elements.formSubmitButton.textContent = "Save Habit";
    elements.habitNameInput.value = "";
    elements.habitIconInput.value = "";
    elements.habitCategoryInput.value = "";
    elements.habitGoalInput.value = "1";
  }

  window.setTimeout(() => {
    elements.habitNameInput.focus();
  }, 60);
}

function closeModal() {
  elements.habitModal.classList.add("hidden");
  elements.habitModal.setAttribute("aria-hidden", "true");
  document.body.style.overflow = "";
  editingHabitId = null;
}

function createHabit({ name, icon, category, goal }) {
  const todayKey = getTodayKey();
  state.habits.unshift({
    id: crypto.randomUUID(),
    name,
    icon,
    category,
    goal,
    createdAt: todayKey,
    updatedAt: todayKey,
  });
  setTrackingStartIfNeeded(todayKey);
}

function updateHabit(habitId, nextFields) {
  const habit = getHabitById(habitId);
  if (!habit) {
    return;
  }

  const previousGoal = habit.goal;
  habit.name = nextFields.name;
  habit.icon = nextFields.icon;
  habit.category = nextFields.category;
  habit.goal = nextFields.goal;
  habit.updatedAt = getTodayKey();

  const todayProgress = getHabitProgress(habitId);
  if (nextFields.goal < previousGoal && todayProgress > nextFields.goal) {
    setHabitProgress(habitId, nextFields.goal);
  }
}

function markHabitComplete(habit, source = "tap") {
  const todayKey = getTodayKey();
  const previousProgress = getHabitProgress(habit.id, todayKey);
  if (previousProgress >= habit.goal) {
    return;
  }

  setTrackingStartIfNeeded(todayKey);
  setHabitProgress(habit.id, habit.goal, todayKey);
  commitAndRender();

  const streak = getHabitStreak(habit);
  const streakMessage = streak >= 1 ? "Streak protected" : "Nice start";
  setToast("+10 XP", streakMessage, {
    type: "restore-progress",
    habitId: habit.id,
    dateKey: todayKey,
    progress: previousProgress,
    source,
  });
}

function getMotivationText(todaySummary) {
  if (todaySummary.totalHabits === 0) {
    return "Add one habit, complete it fast, and build the routine from there.";
  }
  if (todaySummary.completedHabits === todaySummary.totalHabits) {
    return "Everything is done. Nice work keeping the streak alive.";
  }
  if (todaySummary.completedHabits > 0) {
    return "Momentum is live. Finish one more habit and keep the chain going.";
  }
  return "Start with one quick win. Small consistency beats perfect plans.";
}

function renderDesktopAndBottomNav() {
  const sections = ["today", "habits", "calendar", "statistics", "settings"];
  const nearest = sections
    .map((id) => ({
      id,
      top: Math.abs(document.getElementById(id).getBoundingClientRect().top),
    }))
    .sort((left, right) => left.top - right.top)[0]?.id;

  document.querySelectorAll(".nav-link").forEach((link) => {
    link.classList.toggle("is-active", link.getAttribute("href") === `#${nearest}`);
  });

  document.querySelectorAll(".bottom-link").forEach((link) => {
    link.classList.toggle("is-active", link.getAttribute("href") === `#${nearest}`);
  });

  const showFab = nearest === "today" || nearest === "habits";
  elements.mobileFab.classList.toggle("hidden", !showFab && window.innerWidth < 768);
}

function renderSidebar(stats) {
  const level = getLevelData();
  elements.levelBadge.textContent = `Level ${level.level}`;
  elements.levelTitle.textContent = level.levelName;
  elements.levelCopy.textContent = `${getCompletedActionsAllTime()} completed habits and ${state.unlockedBadges.length} badges unlocked so far.`;
  elements.levelBarFill.style.width = `${level.progressPercent}%`;
  elements.levelXpValue.textContent = `${level.totalXp} XP`;
  elements.levelXpNext.textContent = `${level.xpToNext} XP to next level`;
  elements.sidebarInsightText.textContent = getInsightText(stats.completionRate);
}

function renderHero(stats) {
  const today = stats.today;
  const scoreMeta = getDailyScoreMeta(stats.dailyScore);
  const scoreCard = document.querySelector(".score-card");

  elements.heroGreeting.textContent = getGreeting();
  elements.heroDate.textContent = formatFullDate(getTodayKey());
  elements.heroCurrentStreak.textContent = `🔥 ${stats.currentStreak} Day Streak`;
  elements.heroLongestStreak.textContent = `Longest: ${stats.longestStreak} Days`;
  elements.heroHabitsValue.textContent = String(stats.totalHabits);
  elements.heroCompletedValue.textContent = String(today.completedHabits);
  elements.heroProgressValue.textContent = `${today.completionRate}%`;
  elements.heroCompletedSummary.textContent = `${today.completedHabits} of ${today.totalHabits} done`;
  elements.progressRingValue.textContent = `${today.completionRate}%`;
  elements.progressRingCaption.textContent = `${today.completedHabits}/${today.totalHabits} complete`;
  elements.progressRingFill.style.strokeDashoffset = String(
    RING_CIRCUMFERENCE - ((RING_CIRCUMFERENCE * today.completionRate) / 100),
  );

  elements.dailyScoreValue.textContent = String(stats.dailyScore);
  elements.dailyScoreText.textContent = scoreMeta.text;
  scoreCard.classList.remove("score-great", "score-okay", "score-low");
  scoreCard.classList.add(scoreMeta.state);

  elements.todayDoneCount.textContent = `${today.completedHabits} of ${today.totalHabits} done`;
  elements.todayMotivationText.textContent = getMotivationText(today);
  elements.todayProgressBarFill.style.width = `${today.completionRate}%`;
}

function renderHabits() {
  elements.habitList.innerHTML = "";

  if (!state.habits.length) {
    elements.emptyState.classList.add("show");
    return;
  }

  elements.emptyState.classList.remove("show");
  const todayKey = getTodayKey();

  state.habits.forEach((habit) => {
    const node = elements.habitCardTemplate.content.firstElementChild.cloneNode(true);
    const progress = Math.min(getHabitProgress(habit.id, todayKey), habit.goal);
    const completionRate = Math.round((progress / habit.goal) * 100);
    const complete = progress >= habit.goal;
    const streak = getHabitStreak(habit);

    node.dataset.id = habit.id;
    node.classList.toggle("is-complete", complete);
    node.querySelector(".habit-icon").textContent = habit.icon;
    node.querySelector(".habit-name").textContent = habit.name;
    node.querySelector(".habit-category").textContent = habit.category;
    node.querySelector(".habit-streak").textContent = `${streak} day streak`;
    node.querySelector(".habit-goal").textContent = `${habit.goal} step goal`;
    node.querySelector(".habit-progress-text").textContent = `${progress}/${habit.goal} completed`;
    node.querySelector(".habit-progress-meta").textContent = complete ? "Completed" : completionRate > 0 ? `${completionRate}% done` : "Tap to complete";
    node.querySelector(".mini-progress-fill").style.width = `${completionRate}%`;

    const status = node.querySelector(".habit-status");
    status.textContent = complete ? "Done" : "Pending";
    status.classList.toggle("done", complete);

    const checkbox = node.querySelector(".habit-check-input");
    checkbox.checked = complete;

    elements.habitList.appendChild(node);
  });
}

function renderHeatmap() {
  elements.heatmapGrid.innerHTML = "";

  const heatmap = getHeatmapMeta();
  elements.calendarRange.textContent = `${heatmap.startLabel} - ${heatmap.endLabel}`;
  elements.calendarConsistency.textContent = `${heatmap.consistency}%`;
  elements.calendarProductivity.textContent = String(heatmap.productivity);

  heatmap.entries.forEach(({ dateKey, summary }) => {
    const button = document.createElement("button");
    const productivity = summary.completedHabits * XP_PER_COMPLETED_HABIT;
    const tooltip = `${formatFullDate(dateKey)} • ${summary.completedHabits}/${summary.totalHabits} habits • ${summary.completionRate}% • ${productivity} XP`;

    button.type = "button";
    button.className = `heatmap-day ${getHeatmapCellClass(summary)}`;
    if (dateKey === getTodayKey()) {
      button.classList.add("is-today");
    }
    button.title = tooltip;
    button.addEventListener("mouseenter", () => {
      elements.heatmapCaption.textContent = tooltip;
    });
    button.addEventListener("focus", () => {
      elements.heatmapCaption.textContent = tooltip;
    });
    button.addEventListener("click", () => {
      elements.heatmapCaption.textContent = tooltip;
    });

    elements.heatmapGrid.appendChild(button);
  });
}

function renderStats(stats) {
  const projection = getProjectionData(stats);
  const statCards = [
    { label: "Completed Today", value: String(stats.today.completedHabits) },
    { label: "Weekly Average", value: stats.weeklyAverage.toFixed(1) },
    { label: "Best Day", value: stats.bestDay ? formatShortDate(stats.bestDay.dateKey) : "None" },
    { label: "Missed Days", value: String(stats.missedDays) },
    { label: "Completion Rate", value: `${stats.completionRate}%` },
    { label: "Total Habits", value: String(stats.totalHabits) },
    { label: "Total XP", value: String(stats.totalXp) },
    { label: "Current Level", value: `Level ${stats.currentLevel}` },
  ];

  elements.statsGrid.innerHTML = "";
  statCards.forEach((item) => {
    const article = document.createElement("article");
    article.className = "stat-card";
    article.innerHTML = `
      <span class="stat-key">${item.label}</span>
      <strong class="stat-value">${item.value}</strong>
    `;
    elements.statsGrid.appendChild(article);
  });

  elements.insightText.textContent = getInsightText(stats.completionRate);
  elements.projectionThirty.textContent = String(projection.thirty);
  elements.projectionSixMonths.textContent = String(projection.sixMonths);
  elements.projectionYear.textContent = String(projection.year);
}

function renderBadges() {
  const { longest } = getProductiveStreaks();
  elements.badgeGrid.innerHTML = "";

  BADGE_DEFINITIONS.forEach((badge) => {
    const unlocked = state.unlockedBadges.includes(badge.id);
    const card = document.createElement("article");
    card.className = `badge-card ${unlocked ? "unlocked" : "locked"}`;
    card.innerHTML = `
      <p class="label-text">${unlocked ? "Unlocked" : "Locked"}</p>
      <strong>${badge.title}</strong>
      <p>${badge.note}</p>
      <p>${longest}/${badge.threshold} streak days</p>
    `;
    elements.badgeGrid.appendChild(card);
  });
}

function render() {
  const stats = buildStats();
  renderSidebar(stats);
  renderHero(stats);
  renderHabits();
  renderHeatmap();
  renderStats(stats);
  renderBadges();
  renderDesktopAndBottomNav();
}

function commitAndRender() {
  syncSummaryForDate(getTodayKey());
  syncBadges();
  saveState();
  render();
}

function deleteHabit(habit) {
  const confirmed = window.confirm(`Delete "${habit.name}"?`);
  if (!confirmed) {
    return;
  }

  state.habits = state.habits.filter((entry) => entry.id !== habit.id);
  commitAndRender();
}

function handleUndo() {
  if (!toastUndoPayload) {
    return;
  }

  const payload = toastUndoPayload;
  if (payload.type === "restore-progress") {
    setHabitProgress(payload.habitId, payload.progress, payload.dateKey);
    commitAndRender();
  }

  hideToast();
}

function registerPwa() {
  const isLocalPreview = ["localhost", "127.0.0.1"].includes(window.location.hostname);

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", async () => {
      if (isLocalPreview) {
        try {
          const registrations = await navigator.serviceWorker.getRegistrations();
          await Promise.all(registrations.map((registration) => registration.unregister()));
          if ("caches" in window) {
            const cacheKeys = await caches.keys();
            await Promise.all(cacheKeys.map((cacheKey) => caches.delete(cacheKey)));
          }
        } catch (_) {}
        return;
      }

      navigator.serviceWorker.register("sw.js").catch(() => {});
    });
  }

  if (isLocalPreview) {
    elements.settingsInstall.classList.add("hidden");
  }

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredInstallPrompt = event;
    elements.settingsInstall.classList.remove("hidden");
  });

  window.addEventListener("appinstalled", () => {
    deferredInstallPrompt = null;
    elements.settingsInstall.classList.add("hidden");
  });
}

elements.openCreateButton?.addEventListener("click", () => {
  openModal("create");
});

elements.openCreateButtonInline?.addEventListener("click", () => {
  openModal("create");
});

elements.mobileFab.addEventListener("click", () => {
  openModal("create");
});

elements.closeModalButton.addEventListener("click", closeModal);
elements.cancelModalButton.addEventListener("click", closeModal);
elements.modalBackdrop.addEventListener("click", closeModal);

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !elements.habitModal.classList.contains("hidden")) {
    closeModal();
  }
});

elements.habitForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const name = normalizeText(elements.habitNameInput.value);
  const icon = normalizeIcon(elements.habitIconInput.value);
  const category = normalizeCategory(elements.habitCategoryInput.value);
  const goal = normalizeGoal(elements.habitGoalInput.value);

  if (!name) {
    elements.habitNameInput.focus();
    return;
  }

  if (editingHabitId) {
    updateHabit(editingHabitId, { name, icon, category, goal });
  } else {
    createHabit({ name, icon, category, goal });
  }

  closeModal();
  commitAndRender();
});

document.querySelectorAll(".icon-chip").forEach((button) => {
  button.addEventListener("click", () => {
    elements.habitIconInput.value = button.dataset.icon || DEFAULT_ICON;
    elements.habitIconInput.focus();
  });
});

elements.habitList.addEventListener("click", (event) => {
  const actionButton = event.target.closest("[data-action]");
  if (actionButton) {
    const card = actionButton.closest(".habit-card");
    const habitId = card?.dataset.id;
    const habit = getHabitById(habitId);
    if (!habit) {
      return;
    }

    if (actionButton.dataset.action === "edit") {
      openModal("edit", habit);
      return;
    }

    if (actionButton.dataset.action === "delete") {
      deleteHabit(habit);
    }
    return;
  }

  const habitTapArea = event.target.closest(".habit-tap-area");
  if (!habitTapArea) {
    return;
  }

  const card = habitTapArea.closest(".habit-card");
  const habit = getHabitById(card?.dataset.id);
  if (!habit) {
    return;
  }

  markHabitComplete(habit, "tap");
});

elements.habitList.addEventListener("change", (event) => {
  const checkbox = event.target.closest(".habit-check-input");
  if (!checkbox) {
    return;
  }

  const card = checkbox.closest(".habit-card");
  const habit = getHabitById(card?.dataset.id);
  if (!habit) {
    return;
  }

  if (checkbox.checked) {
    markHabitComplete(habit, "checkbox");
  } else {
    setHabitProgress(habit.id, 0);
    commitAndRender();
  }
});

elements.undoButton.addEventListener("click", handleUndo);

elements.resetTodayButton.addEventListener("click", () => {
  const confirmed = window.confirm("Clear only today's progress?");
  if (!confirmed) {
    return;
  }

  delete state.history[getTodayKey()];
  syncSummaryForDate(getTodayKey());
  commitAndRender();
});

elements.resetAllButton.addEventListener("click", () => {
  const confirmed = window.confirm("Reset all habits, history, streaks, badges, and XP?");
  if (!confirmed) {
    return;
  }

  state = buildDefaultState();
  localStorage.removeItem(STORAGE_KEY);
  LEGACY_STORAGE_KEYS.forEach((key) => {
    localStorage.removeItem(key);
  });
  closeModal();
  hideToast();
  commitAndRender();
});

elements.settingsInstall.addEventListener("click", async () => {
  if (!deferredInstallPrompt) {
    return;
  }

  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  elements.settingsInstall.classList.add("hidden");
});

window.addEventListener("scroll", renderDesktopAndBottomNav, { passive: true });
window.addEventListener("resize", renderDesktopAndBottomNav);

registerPwa();
commitAndRender();
