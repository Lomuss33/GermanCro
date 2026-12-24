// What was answered right today, over the week, and how many days in a row.
// Kept on this device only.
const KEY = "germancro.daily.v1";
const KEEP_DAYS = 400;
export const DAILY_GOAL = 20;

export function dayKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

// Noon keeps the date right when the clocks change.
function shiftDay(date, days) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days, 12);
}

export function countDaysInARow(days, today) {
  let date = shiftDay(today, 0);
  // A day that has only just begun does not break the row yet.
  if (!days[dayKey(date)]) date = shiftDay(date, -1);
  let row = 0;
  while (days[dayKey(date)]) {
    row += 1;
    date = shiftDay(date, -1);
  }
  return row;
}

// Monday to Sunday of the current week.
export function weekOf(days, today) {
  const sinceMonday = (today.getDay() + 6) % 7;
  return Array.from({ length: 7 }, (_, index) => {
    const date = shiftDay(today, index - sinceMonday);
    return { date, count: days[dayKey(date)] || 0, isToday: index === sinceMonday, isFuture: index > sinceMonday };
  });
}

export function createDailyProgress({ storage, now = () => new Date() } = {}) {
  let store = storage;
  let days = {};
  function read() {
    try {
      store ??= globalThis.localStorage;
      const saved = JSON.parse(store?.getItem(KEY) || "{}");
      if (!saved || typeof saved !== "object") return;
      days = Object.fromEntries(Object.entries(saved)
        .filter(([key, count]) => /^\d{4}-\d\d-\d\d$/.test(key) && Number.isInteger(count) && count > 0));
    } catch { /* Storage is optional. */ }
  }
  read();

  function snapshot() {
    const today = now();
    const count = days[dayKey(today)] || 0;
    return { count, goal: DAILY_GOAL, row: countDaysInARow(days, today), week: weekOf(days, today) };
  }

  return {
    snapshot,
    // The last days up to today, oldest first.
    recent(count) {
      const today = now();
      return Array.from({ length: count }, (_, index) => {
        const date = shiftDay(today, index - count + 1);
        return { date, count: days[dayKey(date)] || 0 };
      });
    },
    // Returns the new state and whether this answer reached the goal.
    add() {
      read(); // Another tab may have counted in the meantime.
      const key = dayKey(now());
      const count = (days[key] || 0) + 1;
      days = Object.fromEntries(Object.entries({ ...days, [key]: count })
        .sort(([a], [b]) => (a < b ? -1 : 1)).slice(-KEEP_DAYS));
      try { store?.setItem(KEY, JSON.stringify(days)); } catch { /* Counts for this visit. */ }
      return { ...snapshot(), reachedGoal: count === DAILY_GOAL };
    },
  };
}
