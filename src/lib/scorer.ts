import type {
  ScoreBreakdown,
  ScoredTicket,
  ScoringConfig,
  StatsProfile,
  TicketDetection,
  TicketFeatures,
  WatchlistRule,
  WinnerHit,
  WinnersHistoryMap,
} from "./types";

export const PRIZES_PER_DRAW = 166;
export const TOTAL_COMBINATIONS = 1_000_000;
export const SINGLE_TICKET_WIN_PROB = PRIZES_PER_DRAW / TOTAL_COMBINATIONS; // 0.000166

export const DEFAULT_SCORING_CONFIG: ScoringConfig = {
  weights: {
    struct: 25,
    pos: 15,
    pattern: 15,
    momentum: 10,
    history6d: 10,
    watch: 25,
  },
  posMode: "balanced",
  historyMode: "any",
  sumRange: [20, 34],
  preferDouble: "any",
  skipBundles: true,
  topK: 5,
};

export const DEFAULT_WATCHLIST: WatchlistRule[] = [
  {
    id: "sample-1",
    label: "เลขท้ายลงตัว (ตัวอย่าง)",
    pattern: "xxxxx9",
    isExclude: false,
    weight: 10,
  },
];

export function isValid6Digit(value: string): boolean {
  return /^\d{6}$/.test(value.trim());
}

export function normalizeMask(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/\*/g, "x")
    .replace(/[^0-9x]/g, "")
    .slice(0, 6);
}

export function isValidMask(pattern: string): boolean {
  return /^[0-9x]{6}$/.test(pattern) && /[0-9]/.test(pattern);
}

export function matchesMask(number6d: string, mask: string): boolean {
  if (!isValid6Digit(number6d) || !isValidMask(mask)) return false;
  for (let i = 0; i < 6; i++) {
    if (mask[i] !== "x" && mask[i] !== number6d[i]) return false;
  }
  return true;
}

/** Decode compact YYMMDD:tier string from winners_history_6d.json */
export function decodeHit(entry: string): WinnerHit {
  const [yymmdd, tierStr] = entry.split(":");
  const yy = Number(yymmdd.slice(0, 2));
  const yyyy = yy >= 90 ? 1900 + yy : 2000 + yy;
  const mm = yymmdd.slice(2, 4);
  const dd = yymmdd.slice(4, 6);
  return {
    dateIso: `${yyyy}-${mm}-${dd}`,
    tier: Number(tierStr),
  };
}

export function getHistoryHits(
  number6d: string,
  historyMap?: WinnersHistoryMap | null
): WinnerHit[] {
  if (!historyMap) return [];
  const raw = historyMap[number6d];
  if (!raw || !raw.length) return [];
  return raw.map(decodeHit);
}

export function extractFeatures(
  number6d: string,
  historyMap?: WinnersHistoryMap | null
): TicketFeatures {
  const clean = number6d.trim();
  const digits = clean.split("").map(Number);
  const digitSum = digits.reduce((a, b) => a + b, 0);
  const evenCount = digits.filter((d) => d % 2 === 0).length;
  const highCount = digits.filter((d) => d >= 5).length;
  const hasDouble = digits.some((d, i) => i < 5 && d === digits[i + 1]);
  const hasTriple = digits.some(
    (d, i) => i < 4 && d === digits[i + 1] && d === digits[i + 2]
  );
  const hasSeq3 = digits.some(
    (d, i) =>
      i < 4 &&
      ((d + 1 === digits[i + 1] && digits[i + 1] + 1 === digits[i + 2]) ||
        (d - 1 === digits[i + 1] && digits[i + 1] - 1 === digits[i + 2]))
  );
  const allUnique = new Set(digits).size === 6;

  return {
    number6d: clean,
    digits,
    digitSum,
    evenCount,
    highCount,
    hasDouble,
    hasTriple,
    hasSeq3,
    allUnique,
    historyHits: getHistoryHits(clean, historyMap),
  };
}

/** Exact probability of winning at least 1 prize (Tier 1-5) with N distinct 6-digit tickets */
export function calcCoverageProbability(distinctCount: number): number {
  if (distinctCount <= 0) return 0;
  return 1 - Math.pow(1 - SINGLE_TICKET_WIN_PROB, distinctCount);
}

export function formatThaiDate(dateIso: string): string {
  const months = [
    "ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.",
    "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค.",
  ];
  const [y, m, d] = dateIso.split("-").map(Number);
  if (!y || !m || !d) return dateIso;
  return `${d} ${months[m - 1]} ${y + 543}`;
}

export function scoreTicket(
  features: TicketFeatures,
  profile: StatsProfile,
  config: ScoringConfig,
  watchlist: WatchlistRule[]
): ScoreBreakdown {
  const reasons: string[] = [];
  const matchedRules: string[] = [];
  let excluded = false;
  let excludedBy: string | undefined;

  // 1. Check watchlist exclusions & boosts
  let watchRaw = 0;
  for (const rule of watchlist) {
    if (!isValidMask(rule.pattern)) continue;
    if (matchesMask(features.number6d, rule.pattern)) {
      if (rule.isExclude) {
        excluded = true;
        excludedBy = rule.label || rule.pattern;
        matchedRules.push(`ตัดออก: ${rule.label}`);
      } else {
        watchRaw += Math.min(100, Math.max(10, rule.weight * 5));
        matchedRules.push(rule.label || rule.pattern);
      }
    }
  }
  const watch = Math.min(100, watchRaw);
  if (matchedRules.length > 0 && !excluded) {
    reasons.push(`ตรง Watchlist: ${matchedRules[0]}`);
  }

  // 2. Structural Score (digit_sum + even:odd + high:low)
  const [minSum, maxSum] = config.sumRange;
  let sumScore = 40;
  if (features.digitSum >= minSum && features.digitSum <= maxSum) {
    const center = (minSum + maxSum) / 2;
    const dist = Math.abs(features.digitSum - center);
    const half = Math.max(1, (maxSum - minSum) / 2);
    sumScore = Math.round(100 - (dist / half) * 18);
    reasons.push(`ผลรวม ${features.digitSum} อยู่ในโซน [${minSum}-${maxSum}]`);
  } else {
    const gap = features.digitSum < minSum ? minSum - features.digitSum : features.digitSum - maxSum;
    sumScore = Math.max(10, Math.round(55 - gap * 5));
  }

  const evenScore =
    features.evenCount === 3
      ? 100
      : features.evenCount === 2 || features.evenCount === 4
      ? 85
      : features.evenCount === 1 || features.evenCount === 5
      ? 50
      : 20;

  const highScore =
    features.highCount === 3
      ? 100
      : features.highCount === 2 || features.highCount === 4
      ? 85
      : features.highCount === 1 || features.highCount === 5
      ? 50
      : 20;

  const struct = Math.round(sumScore * 0.45 + evenScore * 0.275 + highScore * 0.275);
  if (features.evenCount >= 2 && features.evenCount <= 4 && features.highCount >= 2 && features.highCount <= 4) {
    reasons.push(`คู่:คี่ ${features.evenCount}:${6 - features.evenCount} · สูง:ต่ำ ${features.highCount}:${6 - features.highCount}`);
  }

  // 3. Positional Frequency Score (all 26.7y)
  let posAcc = 0;
  for (let i = 0; i < 6; i++) {
    const key = `d${i + 1}`;
    const counts = profile.positional_all_p1_p5[key]?.counts ?? {};
    const vals = Object.values(counts);
    const minC = vals.length ? Math.min(...vals) : 0;
    const maxC = vals.length ? Math.max(...vals) : 1;
    const c = counts[String(features.digits[i])] ?? minC;
    const norm = maxC > minC ? (c - minC) / (maxC - minC) : 0.5;
    if (config.posMode === "hot") posAcc += norm;
    else if (config.posMode === "cold") posAcc += 1 - norm;
    else posAcc += 1 - Math.abs(norm - 0.5) * 0.8;
  }
  const pos = Math.round((posAcc / 6) * 100);

  // 4. Pattern & Adjacent Pairs Score
  let pattern = 65;
  if (config.preferDouble === "yes") {
    pattern = features.hasDouble ? 92 : 42;
    if (features.hasDouble) reasons.push("มีเลขเบิ้ลติดกัน");
  } else if (config.preferDouble === "no") {
    pattern = features.hasDouble ? 35 : 90;
    if (features.allUnique) reasons.push("เลขไม่ซ้ำทั้ง 6 หลัก");
  } else {
    pattern = features.hasTriple ? 52 : features.hasSeq3 ? 60 : features.hasDouble ? 78 : 80;
  }

  let pairHits = 0;
  for (let i = 0; i < 5; i++) {
    const pair = features.number6d.slice(i, i + 2);
    const topPairs = profile.top_10_adjacent_pairs[`d${i + 1}_d${i + 2}`];
    if (topPairs && topPairs[pair] !== undefined) pairHits++;
  }
  pattern = Math.min(100, pattern + pairHits * 5);
  if (pairHits > 0) reasons.push(`ตรงคู่ติดกันยอดนิยม ${pairHits} คู่`);

  // 5. Recent 12-draw Momentum Score
  let momAcc = 0;
  for (let i = 0; i < 6; i++) {
    const key = `d${i + 1}`;
    const counts = profile.positional_recent_12_draws[key]?.counts ?? {};
    const vals = Object.values(counts);
    const minC = vals.length ? Math.min(...vals) : 0;
    const maxC = vals.length ? Math.max(...vals) : 1;
    const c = counts[String(features.digits[i])] ?? minC;
    const norm = maxC > minC ? (c - minC) / (maxC - minC) : 0.5;
    momAcc += config.posMode === "cold" ? 1 - norm : norm;
  }
  const momentum = Math.round((momAcc / 6) * 100);

  // 6. 6-digit Prize 1-5 History Score
  const hitCount = features.historyHits.length;
  let history6d = 75;
  if (config.historyMode === "never_won") {
    history6d = hitCount === 0 ? 100 : Math.max(15, 70 - hitCount * 25);
    if (hitCount === 0) reasons.push("ยังไม่เคยออกรางวัลที่ 1–5");
  } else if (config.historyMode === "repeat_ok") {
    history6d = hitCount > 0 ? Math.min(100, 70 + hitCount * 15) : 45;
    if (hitCount > 0) reasons.push(`เคยออกรางวัลที่ 1–5 แล้ว ${hitCount} ครั้ง`);
  } else {
    history6d = hitCount === 0 ? 78 : 72;
  }

  // Weighted total (renormalize active weights if user has no matching watchlist rules)
  const w = config.weights;
  const weightSum = w.struct + w.pos + w.pattern + w.momentum + w.history6d + (watchlist.some((r) => !r.isExclude) ? w.watch : 0);
  const effectiveDiv = Math.max(1, weightSum);

  const totalRaw =
    (w.struct * struct +
      w.pos * pos +
      w.pattern * pattern +
      w.momentum * momentum +
      w.history6d * history6d +
      (watchlist.some((r) => !r.isExclude) ? w.watch * watch : 0)) /
    effectiveDiv;

  const total = excluded ? 0 : Math.round(totalRaw * 10) / 10;

  return {
    struct,
    pos,
    pattern,
    momentum,
    history6d,
    watch,
    total,
    excluded,
    excludedBy,
    matchedRules,
    reasons: reasons.slice(0, 3),
  };
}

/**
 * Score & rank stall tickets using Distinct-Ticket Coverage Mode.
 * Guarantees top picks do not waste budget on duplicate 6-digit numbers.
 */
export function rankTickets(
  detections: TicketDetection[],
  profile: StatsProfile,
  config: ScoringConfig,
  watchlist: WatchlistRule[],
  historyMap?: WinnersHistoryMap | null
): ScoredTicket[] {
  const scored: ScoredTicket[] = detections.map((det) => {
    const features = extractFeatures(det.number6d, historyMap);
    const breakdown = scoreTicket(features, profile, config, watchlist);
    return {
      detection: det,
      features,
      breakdown,
      isTopPick: false,
      isDuplicateNumber: false,
      rank: null,
    };
  });

  // Sort eligible tickets by total score descending (verified visual status gets tiny tie-break)
  const order = [...scored].sort((a, b) => {
    if (a.breakdown.excluded !== b.breakdown.excluded) {
      return a.breakdown.excluded ? 1 : -1;
    }
    const aBlocked = a.detection.visualStatus === "blur";
    const bBlocked = b.detection.visualStatus === "blur";
    if (aBlocked !== bBlocked) return aBlocked ? 1 : -1;

    if (config.skipBundles) {
      const aBundle = Boolean(a.detection.isBundle);
      const bBundle = Boolean(b.detection.isBundle);
      if (aBundle !== bBundle) return aBundle ? 1 : -1;
    }

    if (b.breakdown.total !== a.breakdown.total) {
      return b.breakdown.total - a.breakdown.total;
    }
    const aVis = a.detection.legibilityScore ?? 1.5;
    const bVis = b.detection.legibilityScore ?? 1.5;
    return bVis - aVis;
  });

  const seenNumbers = new Set<string>();
  let picks = 0;

  for (const item of order) {
    if (seenNumbers.has(item.features.number6d)) {
      item.isDuplicateNumber = true;
      continue;
    }
    seenNumbers.add(item.features.number6d);

    const canPick =
      !item.breakdown.excluded &&
      item.detection.visualStatus !== "blur" &&
      (!config.skipBundles || !item.detection.isBundle);

    if (canPick && picks < config.topK) {
      picks++;
      item.isTopPick = true;
      item.rank = picks;
    }
  }

  return order;
}

/** Extract clean unique 6-digit numbers from arbitrary pasted text */
export function parseBulk6DigitInput(text: string): string[] {
  const matches = text.match(/\b\d{6}\b/g) ?? [];
  return matches;
}
