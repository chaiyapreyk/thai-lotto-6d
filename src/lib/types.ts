export interface PositionalStat {
  counts: Record<string, number>;
  chi2: number;
  hot: [string, number];
  cold: [string, number];
}

export interface StatsProfile {
  schema_version: string;
  generated_at: string;
  scope: string;
  as_of_draw_date: string;
  first_draw_date: string;
  draw_count: number;
  sample_count: number;
  theoretical_win_prob_p1_p5_per_ticket: number;
  digit_sum: {
    min: number;
    max: number;
    mean: number;
    theoretical_mean: number;
    pct_20_34: number;
    pct_18_36: number;
    histogram: Record<string, number>;
  };
  even_count_pct: Record<string, number>;
  high_count_pct: Record<string, number>;
  patterns_pct: {
    adj_double: number;
    adj_triple: number;
    seq3_asc: number;
    seq3_desc: number;
    all_6_unique_digits: number;
  };
  positional_all_p1_p5: Record<string, PositionalStat>;
  positional_recent_12_draws: Record<string, { counts: Record<string, number>; hot: [string, number]; cold: [string, number] }>;
  prize1_draws_since_digit: Record<string, Record<string, number>>;
  top_10_adjacent_pairs: Record<string, Record<string, number>>;
  draw_day_split: Record<string, { draws: number; rows: number; avg_digit_sum: number }>;
  exact_6d_repeats: {
    unique_seen: number;
    expected_unique_uniform: number;
    seen_ge_2: number;
    seen_ge_3: number;
    seen_ge_4: number;
    top_10: { number_6d: string; count: number }[];
  };
}

export interface WinnerHit {
  dateIso: string;
  tier: number;
}

export type WinnersHistoryMap = Record<string, string[]>;

export interface WatchlistRule {
  id: string;
  label: string;
  /** 6-char mask using digits 0-9 or 'x'/'*' wildcard, e.g. "60xxxx", "xx52xx", "123456" */
  pattern: string;
  isExclude: boolean;
  weight: number;
}

export type PosMode = "balanced" | "hot" | "cold";
export type HistoryMode = "any" | "never_won" | "repeat_ok";

export interface ScoringWeights {
  struct: number;
  pos: number;
  pattern: number;
  momentum: number;
  history6d: number;
  watch: number;
}

export interface ScoringConfig {
  weights: ScoringWeights;
  posMode: PosMode;
  historyMode: HistoryMode;
  sumRange: [number, number];
  preferDouble: "any" | "yes" | "no";
  skipBundles: boolean;
  topK: number;
}

export interface TicketFeatures {
  number6d: string;
  digits: number[];
  digitSum: number;
  evenCount: number;
  highCount: number;
  hasDouble: boolean;
  hasTriple: boolean;
  hasSeq3: boolean;
  allUnique: boolean;
  historyHits: WinnerHit[];
}

export interface TicketDetection {
  id: string;
  number6d: string;
  /** Normalized [ymin, xmin, ymax, xmax] in 0..1000 */
  box2d: [number, number, number, number];
  isBundle?: boolean;
  bundleCount?: number;
  probUnreadable?: number;
  probOccluded?: number;
  probBundle?: number;
  legibilityScore?: number; // 0..2
  visualStatus?: "verified" | "check" | "blur" | "unverified";
  edited?: boolean;
}

export interface ScoreBreakdown {
  struct: number;
  pos: number;
  pattern: number;
  momentum: number;
  history6d: number;
  watch: number;
  total: number;
  excluded: boolean;
  excludedBy?: string;
  matchedRules: string[];
  reasons: string[];
}

export interface ScoredTicket {
  detection: TicketDetection;
  features: TicketFeatures;
  breakdown: ScoreBreakdown;
  isTopPick: boolean;
  isDuplicateNumber: boolean;
  rank: number | null;
}
