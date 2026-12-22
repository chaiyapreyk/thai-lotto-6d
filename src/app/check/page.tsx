"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Copy, ListFilter, Search, Sparkles } from "lucide-react";
import {
  calcCoverageProbability,
  extractFeatures,
  formatThaiDate,
  isValid6Digit,
  parseBulk6DigitInput,
  rankTickets,
  scoreTicket,
} from "@/lib/scorer";
import {
  fetchStatsProfile,
  fetchWinnersHistory,
  loadScoringConfig,
  loadWatchlist,
} from "@/lib/storage";
import type {
  ScoringConfig,
  StatsProfile,
  WatchlistRule,
  WinnersHistoryMap,
} from "@/lib/types";

function CheckerContent() {
  const searchParams = useSearchParams();
  const initialQ = searchParams.get("q") ?? "";

  const [profile, setProfile] = useState<StatsProfile | null>(null);
  const [history, setHistory] = useState<WinnersHistoryMap | null>(null);
  const [config, setConfig] = useState<ScoringConfig>(() => loadScoringConfig());
  const [watchlist, setWatchlist] = useState<WatchlistRule[]>(() => loadWatchlist());

  const [mode, setMode] = useState<"single" | "bulk">(initialQ ? "single" : "single");
  const [singleInput, setSingleInput] = useState(initialQ.replace(/\D/g, "").slice(0, 6));
  const [bulkInput, setBulkInput] = useState(
    "385149\n720461\n193850\n323352\n840912\n271946\n584169\n307624"
  );
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setConfig(loadScoringConfig());
    setWatchlist(loadWatchlist());
    fetchStatsProfile().then(setProfile).catch(() => {});
    fetchWinnersHistory().then(setHistory).catch(() => {});
  }, []);

  useEffect(() => {
    const q = searchParams.get("q");
    if (q && isValid6Digit(q)) {
      setSingleInput(q);
      setMode("single");
    }
  }, [searchParams]);

  const singleResult = useMemo(() => {
    if (!profile || !isValid6Digit(singleInput)) return null;
    const features = extractFeatures(singleInput, history);
    const breakdown = scoreTicket(features, profile, config, watchlist);
    return { features, breakdown };
  }, [profile, history, singleInput, config, watchlist]);

  const bulkResults = useMemo(() => {
    if (!profile) return [];
    const nums = parseBulk6DigitInput(bulkInput);
    const detections = nums.map((num, idx) => ({
      id: `bulk-${idx}`,
      number6d: num,
      box2d: [0, 0, 0, 0] as [number, number, number, number],
      visualStatus: "verified" as const,
    }));
    return rankTickets(detections, profile, config, watchlist, history);
  }, [profile, history, bulkInput, config, watchlist]);

  const topPicks = bulkResults.filter((r) => r.isTopPick);

  const handleCopyTop = async () => {
    const text = topPicks.map((t) => `${t.features.number6d} (${t.breakdown.total} คะแนน)`).join("\n");
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--emerald)]">
            Zero-DB Instant Lookup · ทำงาน Offline ได้
          </p>
          <h1 className="text-2xl font-semibold tracking-tight mt-0.5">
            เช็กเลข 6 หลัก &amp; จัดอันดับหลายใบ
          </h1>
          <p className="text-sm text-[var(--ink-muted)] mt-1">
            {history
              ? `โหลดดัชนีประวัติ ${Object.keys(history).length.toLocaleString()} หมายเลข (รางวัลที่ 1–5 · 638 งวด) พร้อมใช้แล้ว`
              : "กำลังโหลดดัชนีประวัติ 6 หลัก (487 KB gzip)..."}
          </p>
        </div>

        <div className="flex rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] p-1 text-sm self-start">
          <button
            type="button"
            onClick={() => setMode("single")}
            className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 font-medium transition-colors ${
              mode === "single"
                ? "bg-[var(--surface)] text-[var(--ink)] shadow-xs"
                : "text-[var(--ink-muted)]"
            }`}
          >
            <Search className="h-4 w-4" />
            เช็กเดี่ยว
          </button>
          <button
            type="button"
            onClick={() => setMode("bulk")}
            className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 font-medium transition-colors ${
              mode === "bulk"
                ? "bg-[var(--surface)] text-[var(--ink)] shadow-xs"
                : "text-[var(--ink-muted)]"
            }`}
          >
            <ListFilter className="h-4 w-4" />
            วางหลายใบ (ฟรีไม่ใช้ AI)
          </button>
        </div>
      </div>

      {mode === "single" ? (
        <div className="space-y-5">
          <div className="lotto-card p-5 sm:p-6">
            <label htmlFor="single-6d-input" className="block text-sm font-medium mb-2">
              กรอกเลขสลาก 6 หลัก (รักษาเลข 0 นำหน้า)
            </label>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                id="single-6d-input"
                type="text"
                inputMode="numeric"
                maxLength={6}
                placeholder="เช่น 323352 หรือ 005170"
                value={singleInput}
                onChange={(e) => setSingleInput(e.target.value.replace(/\D/g, "").slice(0, 6))}
                className="flex-1 rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] px-4 py-3 font-mono text-2xl font-semibold tracking-[0.25em] tabular-nums outline-none focus:border-[var(--emerald)] focus:ring-2 focus:ring-[var(--emerald)]/15"
              />
              <div className="flex gap-2">
                {["323352", "605203", "005170"].map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => setSingleInput(sample)}
                    className="rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2 font-mono text-xs font-medium tabular-nums hover:border-[var(--emerald)]"
                  >
                    {sample}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {singleResult && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {/* Summary & Score */}
              <div className="lotto-card p-5 sm:p-6 space-y-4">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs text-[var(--ink-muted)]">เลขที่ตรวจสอบ</p>
                    <p className="font-mono text-3xl font-semibold tracking-[0.18em] tabular-nums mt-0.5">
                      {singleResult.features.number6d}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-[var(--ink-muted)]">คะแนนเกณฑ์ส่วนตัว</p>
                    <p className={`text-3xl font-semibold tabular-nums ${singleResult.breakdown.excluded ? "text-[var(--danger)]" : "text-[var(--emerald)]"}`}>
                      {singleResult.breakdown.excluded ? "ตัดออก" : singleResult.breakdown.total}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-lg bg-[var(--surface-muted)] p-2.5">
                    <p className="text-[11px] text-[var(--ink-muted)]">ผลรวม</p>
                    <p className="text-base font-semibold tabular-nums">{singleResult.features.digitSum}</p>
                  </div>
                  <div className="rounded-lg bg-[var(--surface-muted)] p-2.5">
                    <p className="text-[11px] text-[var(--ink-muted)]">คู่:คี่</p>
                    <p className="text-base font-semibold tabular-nums">
                      {singleResult.features.evenCount}:{6 - singleResult.features.evenCount}
                    </p>
                  </div>
                  <div className="rounded-lg bg-[var(--surface-muted)] p-2.5">
                    <p className="text-[11px] text-[var(--ink-muted)]">สูง:ต่ำ</p>
                    <p className="text-base font-semibold tabular-nums">
                      {singleResult.features.highCount}:{6 - singleResult.features.highCount}
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5 text-xs">
                  <p className="font-semibold text-[var(--ink-muted)]">โครงสร้าง</p>
                  <div className="flex flex-wrap gap-1.5">
                    {singleResult.features.hasDouble && (
                      <span className="rounded-md bg-[var(--emerald-soft)] px-2 py-0.5 text-[var(--emerald)] font-medium">
                        มีเลขเบิ้ลติดกัน
                      </span>
                    )}
                    {singleResult.features.hasTriple && (
                      <span className="rounded-md bg-[var(--amber-soft)] px-2 py-0.5 text-[var(--amber)] font-medium">
                        มีเลขตองติดกัน
                      </span>
                    )}
                    {singleResult.features.hasSeq3 && (
                      <span className="rounded-md bg-[var(--amber-soft)] px-2 py-0.5 text-[var(--amber)] font-medium">
                        เรียง 3 หลัก
                      </span>
                    )}
                    {singleResult.features.allUnique && (
                      <span className="rounded-md bg-[var(--surface-muted)] px-2 py-0.5 font-medium">
                        ไม่ซ้ำทั้ง 6 หลัก
                      </span>
                    )}
                    {singleResult.breakdown.matchedRules.map((r) => (
                      <span
                        key={r}
                        className="rounded-md border border-[var(--emerald)]/30 bg-[var(--emerald-soft)] px-2 py-0.5 text-[var(--emerald)] font-medium"
                      >
                        {r}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Score Breakdown */}
              <div className="lotto-card p-5 sm:p-6 space-y-3">
                <h2 className="text-sm font-semibold">รายละเอียดคะแนน (คำนวณด้วย Code 100%)</h2>
                <div className="space-y-2.5 text-xs">
                  {[
                    { label: "โครงสร้าง (ผลรวม/คู่คี่/สูงต่ำ)", val: singleResult.breakdown.struct, w: config.weights.struct },
                    { label: "ความถี่รายหลัก (26.7 ปี)", val: singleResult.breakdown.pos, w: config.weights.pos },
                    { label: "รูปแบบ & คู่ติดกัน", val: singleResult.breakdown.pattern, w: config.weights.pattern },
                    { label: "โมเมนตัม 12 งวดล่าสุด", val: singleResult.breakdown.momentum, w: config.weights.momentum },
                    { label: "ประวัติ 6 หลัก P1–P5", val: singleResult.breakdown.history6d, w: config.weights.history6d },
                    { label: "Watchlist ส่วนตัว", val: singleResult.breakdown.watch, w: config.weights.watch },
                  ].map((row) => (
                    <div key={row.label} className="space-y-1">
                      <div className="flex justify-between">
                        <span className="text-[var(--ink-muted)]">
                          {row.label} <span className="tabular-nums">({row.w}%)</span>
                        </span>
                        <span className="font-semibold tabular-nums">{row.val}</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[var(--surface-muted)] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[var(--emerald)] transition-all"
                          style={{ width: `${row.val}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* 26.7y Prize 1-5 History */}
              <div className="lotto-card p-5 sm:p-6">
                <h2 className="text-sm font-semibold mb-3">
                  ประวัติในรางวัลที่ 1–5 (638 งวด)
                </h2>
                {singleResult.features.historyHits.length === 0 ? (
                  <div className="rounded-xl bg-[var(--surface-muted)] p-4 text-center space-y-1">
                    <p className="text-sm font-medium text-[var(--ink)]">
                      ยังไม่เคยออกรางวัลที่ 1–5
                    </p>
                    <p className="text-xs text-[var(--ink-muted)]">
                      ในช่วง เม.ย. 2000 – ธ.ค. 2026 (เลขส่วนใหญ่ ~89.9% ยังไม่เคยออก)
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <p className="text-xs text-[var(--emerald)] font-medium">
                      เคยถูกรางวัลที่ 1–5 ทั้งหมด {singleResult.features.historyHits.length} ครั้ง
                    </p>
                    <ul className="divide-y divide-[var(--border)] rounded-lg border border-[var(--border)]">
                      {singleResult.features.historyHits.map((hit, idx) => (
                        <li
                          key={`${hit.dateIso}-${hit.tier}-${idx}`}
                          className="flex items-center justify-between px-3 py-2 text-xs"
                        >
                          <span className="tabular-nums font-medium">{formatThaiDate(hit.dateIso)}</span>
                          <span className="rounded-md bg-[var(--emerald-soft)] px-2 py-0.5 text-[var(--emerald)] font-semibold">
                            รางวัลที่ {hit.tier}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lotto-card p-5 space-y-3">
            <label htmlFor="bulk-input" className="block text-sm font-semibold">
              วางเลข 6 หลักที่เห็นบนแผง
            </label>
            <p className="text-xs text-[var(--ink-muted)]">
              คั่นด้วยเว้นวรรค, ลูกน้ำ หรือขึ้นบรรทัดใหม่ — โหมดนี้ฟรี 100% ไม่ใช้โควต้า AI (ใช้เป็น Fallback เมื่อติด 429)
            </p>
            <textarea
              id="bulk-input"
              rows={9}
              value={bulkInput}
              onChange={(e) => setBulkInput(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] p-3 font-mono text-sm leading-relaxed tabular-nums outline-none focus:border-[var(--emerald)]"
            />
            <div className="flex items-center justify-between text-xs text-[var(--ink-muted)]">
              <span>พบทั้งหมด {bulkResults.length} ใบ</span>
              <span>เลือกไม่ซ้ำ Top {config.topK}</span>
            </div>
          </div>

          <div className="lotto-card p-5 lg:col-span-2 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[var(--emerald)]" />
                  อันดับเลขไม่ซ้ำแนะนำ (Coverage: {(calcCoverageProbability(topPicks.length) * 100).toFixed(4)}%)
                </h2>
                <p className="text-xs text-[var(--ink-muted)]">
                  กรองเลขซ้ำและ Watchlist ตัดทิ้งออกอัตโนมัติ
                </p>
              </div>
              {topPicks.length > 0 && (
                <button
                  type="button"
                  onClick={handleCopyTop}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--surface-muted)]"
                >
                  {copied ? <CheckCircle2 className="h-3.5 w-3.5 text-[var(--emerald)]" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? "คัดลอกแล้ว" : "คัดลอก Top Picks"}
                </button>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="border-b border-[var(--border)] text-[11px] uppercase text-[var(--ink-muted)]">
                  <tr>
                    <th className="py-2 pr-3">อันดับ</th>
                    <th className="py-2 pr-3">เลข 6 หลัก</th>
                    <th className="py-2 pr-3">คะแนน</th>
                    <th className="py-2 pr-3">ผลรวม</th>
                    <th className="py-2 pr-3">คู่:คี่</th>
                    <th className="py-2">ประวัติ 26.7 ปี</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {bulkResults.map((row) => (
                    <tr
                      key={row.detection.id}
                      className={row.isTopPick ? "bg-[var(--emerald-soft)]/45" : ""}
                    >
                      <td className="py-2.5 pr-3 tabular-nums font-medium">
                        {row.isTopPick ? (
                          <span className="rounded-md bg-[var(--emerald)] px-2 py-0.5 text-[11px] text-white">
                            #{row.rank}
                          </span>
                        ) : row.isDuplicateNumber ? (
                          <span className="text-[11px] text-[var(--ink-muted)]">ซ้ำ</span>
                        ) : row.breakdown.excluded ? (
                          <span className="text-[11px] text-[var(--danger)]">ตัดออก</span>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="py-2.5 pr-3 font-mono font-semibold tracking-wider tabular-nums">
                        {row.features.number6d}
                      </td>
                      <td className="py-2.5 pr-3 font-semibold tabular-nums">
                        {row.breakdown.excluded ? "0" : row.breakdown.total}
                      </td>
                      <td className="py-2.5 pr-3 tabular-nums">{row.features.digitSum}</td>
                      <td className="py-2.5 pr-3 tabular-nums">
                        {row.features.evenCount}:{6 - row.features.evenCount}
                      </td>
                      <td className="py-2.5 text-xs text-[var(--ink-muted)]">
                        {row.features.historyHits.length > 0
                          ? `เคยออก ${row.features.historyHits.length} ครั้ง`
                          : "ยังไม่เคยออก"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function CheckPage() {
  return (
    <Suspense fallback={<div className="h-64 lotto-card animate-pulse bg-[var(--surface-muted)]" />}>
      <CheckerContent />
    </Suspense>
  );
}
