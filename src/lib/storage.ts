"use client";

import { DEFAULT_SCORING_CONFIG, DEFAULT_WATCHLIST } from "./scorer";
import type { ScoringConfig, StatsProfile, WatchlistRule, WinnersHistoryMap } from "./types";

const KEY_WATCHLIST = "lotto6d_watchlist_v1";
const KEY_CONFIG = "lotto6d_config_v1";

export function loadWatchlist(): WatchlistRule[] {
  if (typeof window === "undefined") return DEFAULT_WATCHLIST;
  try {
    const raw = localStorage.getItem(KEY_WATCHLIST);
    if (!raw) return DEFAULT_WATCHLIST;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : DEFAULT_WATCHLIST;
  } catch {
    return DEFAULT_WATCHLIST;
  }
}

export function saveWatchlist(rules: WatchlistRule[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(KEY_WATCHLIST, JSON.stringify(rules));
  } catch {
    // ignore storage quota errors
  }
}

export function loadScoringConfig(): ScoringConfig {
  if (typeof window === "undefined") return DEFAULT_SCORING_CONFIG;
  try {
    const raw = localStorage.getItem(KEY_CONFIG);
    if (!raw) return DEFAULT_SCORING_CONFIG;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_SCORING_CONFIG,
      ...parsed,
      weights: { ...DEFAULT_SCORING_CONFIG.weights, ...(parsed?.weights ?? {}) },
    };
  } catch {
    return DEFAULT_SCORING_CONFIG;
  }
}

export function saveScoringConfig(config: ScoringConfig): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(KEY_CONFIG, JSON.stringify(config));
  } catch {
    // ignore storage quota errors
  }
}

let cachedProfile: StatsProfile | null = null;
let cachedHistory: WinnersHistoryMap | null = null;
let historyPromise: Promise<WinnersHistoryMap> | null = null;

export async function fetchStatsProfile(): Promise<StatsProfile> {
  if (cachedProfile) return cachedProfile;
  const res = await fetch("/data/stats_profile_6d_p1_p5.json");
  if (!res.ok) throw new Error("โหลดข้อมูลสถิติไม่สำเร็จ");
  cachedProfile = (await res.json()) as StatsProfile;
  return cachedProfile;
}

export async function fetchWinnersHistory(): Promise<WinnersHistoryMap> {
  if (cachedHistory) return cachedHistory;
  if (historyPromise) return historyPromise;
  historyPromise = fetch("/data/winners_history_6d.json")
    .then(async (res) => {
      if (!res.ok) throw new Error("โหลดดัชนีประวัติ 6 หลักไม่สำเร็จ");
      const data = (await res.json()) as WinnersHistoryMap;
      cachedHistory = data;
      return data;
    })
    .finally(() => {
      historyPromise = null;
    });
  return historyPromise;
}
