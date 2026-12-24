// Eight badges. Each has one number to reach, so it is always clear what is
// still missing.
export const BADGES = Object.freeze([
  { id: "words10", icon: "🌱", unit: "words", need: 10 },
  { id: "words50", icon: "🌿", unit: "words", need: 50 },
  { id: "words200", icon: "🌳", unit: "words", need: 200 },
  { id: "words500", icon: "🏆", unit: "words", need: 500 },
  { id: "days3", icon: "🔥", unit: "days", need: 3 },
  { id: "days7", icon: "⚡", unit: "days", need: 7 },
  { id: "days30", icon: "👑", unit: "days", need: 30 },
  { id: "places25", icon: "🗺️", unit: "places", need: 25 },
]);

// A badge once won stays won, also after a break in the row of days.
export function readBadges(have, won = []) {
  return BADGES.map((badge) => {
    const count = have[badge.unit] || 0;
    const isWon = count >= badge.need || won.includes(badge.id);
    return { ...badge, have: isWon ? badge.need : count, isWon };
  });
}

export function newBadges(have, won = []) {
  return readBadges(have, won).filter((badge) => badge.isWon && !won.includes(badge.id));
}
