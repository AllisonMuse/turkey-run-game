// Achievements: the twelve feats Pip can earn. The world tracks the stats;
// this module watches them, unlocks what is earned, remembers it between
// visits, and hands the game the toasts to show.
import { ACH_KEY, ACHIEVEMENTS } from './config.js';

export function createAchievements() {
  let unlocked = {};
  try {
    unlocked = JSON.parse(window.localStorage.getItem(ACH_KEY) || '{}') || {};
  } catch {
    unlocked = {};
  }
  const queue = [];

  function save() {
    try {
      window.localStorage.setItem(ACH_KEY, JSON.stringify(unlocked));
    } catch {
      // Storage can be off: feats then last this visit only.
    }
  }

  return {
    // Check the run's stats after each step; returns the feats just earned.
    check(stats) {
      const earned = [];
      for (const def of ACHIEVEMENTS) {
        if (unlocked[def.id]) continue;
        const value = stats[def.stat] || 0;
        if (value >= def.goal) {
          unlocked[def.id] = true;
          queue.push(def);
          earned.push(def);
        }
      }
      if (earned.length) save();
      return earned;
    },
    takeToasts() {
      return queue.splice(0, queue.length);
    },
    isUnlocked(id) {
      return !!unlocked[id];
    },
    list() {
      return ACHIEVEMENTS.map((def) => ({ ...def, unlocked: !!unlocked[def.id] }));
    },
    count() {
      return ACHIEVEMENTS.filter((def) => unlocked[def.id]).length;
    },
  };
}
