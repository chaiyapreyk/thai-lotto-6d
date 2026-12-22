"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ArrowRight, Camera, Info, Search } from "lucide-react";
import { calcCoverageProbability, formatThaiDate } from "@/lib/scorer";
import { fetchStatsProfile } from "@/lib/storage";
import type { StatsProfile } from "@/lib/types";

const POS_LABELS = [
  { key: "d1", label: "หลักแสน (d1)" },
  { key: "d2", label: "หลักหมื่น (d2)" },
  { key: "d3", label: "หลักพัน (d3)" },
  { key: "d4", label: "หลักร้อย (d4)" },
  { key: "d5", label: "หลักสิบ (d5)" },
  { key: "d6", label: "หลักหน่วย (d6)" },
];

export default function DashboardPage() {
  const [profile, setProfile] = useState<StatsProfile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedPos, setSelectedPos] = useState<string>("d1");
  const [posWindow, setPosWindow] = useState<"all" | "12d">("all");
  const [ticketCount, setTicketCount] = useState<number>(5);

  useEffect(() => {
    fetchStatsProfile()
      .then(setProfile)
      .catch((e) => setError(e instanceof Error ? e.message : "เกิดข้อผิดพลาด"));
  }, []);

  const sumData = useMemo(() => {
    if (!profile) return [];
    return Object.entries(profile.digit_sum.histogram).map(([sum, count]) => {
      const s = Number(sum);
      return { sum: s, count, inCore: s >= 20 && s <= 34 };
    });
  }, [profile]);

  const posData = useMemo(() => {
    if (!profile) return [];
    const src =
      posWindow === "all"
        ? profile.positional_all_p1_p5[selectedPos]?.counts
        : profile.positional_recent_12_draws[selectedPos]?.counts;
    if (!src) return [];
    const values = Object.values(src);
    const total = values.reduce((a, b) => a + b, 0);
    const expected = total / 10;
    return Array.from({ length: 10 }, (_, d) => ({
      digit: String(d),
      count: src[String(d)] ?? 0,
      expected: Math.round(expected),
    }));
  }, [profile, selectedPos, posWindow]);

  const evenHighData = useMemo(() => {
    if (!profile) return [];
    const binom = [1.56, 9.38, 23.44, 31.25, 23.44, 9.38, 1.56];
    return Array.from({ length: 7 }, (_, k) => ({
      label: `${k}:${6 - k}`,
      even: profile.even_count_pct[String(k)] ?? 0,
      high: profile.high_count_pct[String(k)] ?? 0,
      theory: binom[k],
    }));
  }, [profile]);

  const coverageDistinct = calcCoverageProbability(ticketCount) * 100;
  const coverageSingle = calcCoverageProbability(1) * 100;
  const activeChi2 = profile?.positional_all_p1_p5[selectedPos]?.chi2;

  if (error) {
    return (
      <div className="lotto-card p-8 text-center">
        <p className="text-[var(--danger)] font-medium">{error}</p>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="space-y-4">
        <div className="h-32 lotto-card animate-pulse bg-[var(--surface-muted)]" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 lotto-card animate-pulse bg-[var(--surface-muted)]" />
          ))}
        </div>
        <div className="h-72 lotto-card animate-pulse bg-[var(--surface-muted)]" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Hero Header */}
      <section className="lotto-card p-6 sm:p-7">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--emerald)]">
              ข้อมูล 6 หลัก รางวัลที่ 1–5 เท่านั้น
            </p>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--ink)]">
              สถิติสลากกินแบ่งรัฐบาล 26.7 ปี
            </h1>
            <p className="text-sm leading-relaxed text-[var(--ink-muted)]">
              ฐานข้อมูลทางการตั้งแต่ {formatThaiDate(profile.first_draw_date)} ถึง{" "}
              {formatThaiDate(profile.as_of_draw_date)} รวม{" "}
              <span className="font-semibold text-[var(--ink)] tabular-nums">
                {profile.draw_count.toLocaleString()}
              </span>{" "}
              งวด ({profile.sample_count.toLocaleString()} หมายเลข) ตัดเลข 2–3 ตัว ข้างเคียง และยุค 7 หลักออกทั้งหมด
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link
              href="/scan"
              className="inline-flex items-center gap-2 rounded-lg bg-[var(--emerald)] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[var(--emerald-hover)]"
            >
              <Camera className="h-4 w-4" />
              สแกนแผง AI
            </Link>
            <Link
              href="/check"
              className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-4 py-2.5 text-sm font-medium text-[var(--ink)] transition-colors hover:bg-[var(--surface-muted)]"
            >
              <Search className="h-4 w-4" />
              เช็กเลข 6 หลัก
            </Link>
          </div>
        </div>
      </section>

      {/* KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="lotto-card p-4 sm:p-5">
          <p className="text-xs text-[var(--ink-muted)]">งวดที่สมบูรณ์ (166 เลข/งวด)</p>
          <p className="mt-1.5 text-2xl font-semibold tabular-nums tracking-tight">
            {profile.draw_count.toLocaleString()}
          </p>
          <p className="mt-1 text-[11px] text-[var(--emerald)]">0 งวดขาดข้อมูล</p>
        </div>
        <div className="lotto-card p-4 sm:p-5">
          <p className="text-xs text-[var(--ink-muted)]">ผลรวม 6 หลักเฉลี่ย</p>
          <p className="mt-1.5 text-2xl font-semibold tabular-nums tracking-tight">
            {profile.digit_sum.mean.toFixed(2)}
          </p>
          <p className="mt-1 text-[11px] text-[var(--ink-muted)] tabular-nums">
            ทฤษฎี = {profile.digit_sum.theoretical_mean.toFixed(1)} · [20–34] = {profile.digit_sum.pct_20_34}%
          </p>
        </div>
        <div className="lotto-card p-4 sm:p-5">
          <p className="text-xs text-[var(--ink-muted)]">เลขไม่ซ้ำที่เคยออก</p>
          <p className="mt-1.5 text-2xl font-semibold tabular-nums tracking-tight">
            {profile.exact_6d_repeats.unique_seen.toLocaleString()}
          </p>
          <p className="mt-1 text-[11px] text-[var(--ink-muted)] tabular-nums">
            จาก 1,000,000 · ซ้ำ ≥2x = {profile.exact_6d_repeats.seen_ge_2.toLocaleString()}
          </p>
        </div>
        <div className="lotto-card p-4 sm:p-5">
          <p className="text-xs text-[var(--ink-muted)]">โอกาสถูกรางวัล 1–5 / ใบ</p>
          <p className="mt-1.5 text-2xl font-semibold tabular-nums tracking-tight text-[var(--emerald)]">
            0.0166%
          </p>
          <p className="mt-1 text-[11px] text-[var(--ink-muted)] tabular-nums">
            166 ใน 1,000,000 (~1 : 6,024)
          </p>
        </div>
      </section>

      {/* Distinct-Ticket Coverage Calculator */}
      <section className="lotto-card p-5 sm:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1.5 max-w-xl">
            <h2 className="text-base font-semibold tracking-tight flex items-center gap-2">
              <Info className="h-4 w-4 text-[var(--emerald)]" />
              กลยุทธ์จริงสำหรับรางวัลที่ 1–5: ซื้อเลขไม่ซ้ำกัน (Coverage Mode)
            </h2>
            <p className="text-xs sm:text-sm text-[var(--ink-muted)] leading-relaxed">
              แต่ละงวดเป็นเหตุการณ์อิสระ วิธีเดียวที่เพิ่มโอกาส &ldquo;ถูกอย่างน้อย 1 รางวัลในงวดนั้น&rdquo; ได้จริงทางคณิตศาสตร์คือการเลือกซื้อเลข 6 หลักที่ต่างกัน (ไม่ซ้ำชุดเลขเดียวกัน)
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="flex shrink-0 items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] p-1">
              {[1, 3, 5, 10, 20].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setTicketCount(n)}
                  className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold tabular-nums transition-colors ${
                    ticketCount === n
                      ? "bg-[var(--emerald)] text-white"
                      : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                  }`}
                >
                  {n} ใบ
                </button>
              ))}
            </div>
            <div className="flex gap-4 text-right">
              <div>
                <p className="text-[11px] text-[var(--ink-muted)]">ใบเดี่ยว {ticketCount} เลขไม่ซ้ำ</p>
                <p className="text-lg font-semibold text-[var(--emerald)] tabular-nums">
                  {coverageDistinct.toFixed(4)}%
                </p>
                <p className="text-[11px] text-[var(--ink-muted)] tabular-nums">
                  ≈ 1 : {Math.round(100 / coverageDistinct).toLocaleString()}
                </p>
              </div>
              <div className="border-l border-[var(--border)] pl-4">
                <p className="text-[11px] text-[var(--ink-muted)]">สลากชุด {ticketCount} ใบเลขเดิม</p>
                <p className="text-lg font-semibold text-[var(--amber)] tabular-nums">
                  {coverageSingle.toFixed(4)}%
                </p>
                <p className="text-[11px] text-[var(--ink-muted)] tabular-nums">
                  คูณรางวัล ×{ticketCount}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Digit Sum Distribution */}
        <section className="lotto-card p-5 sm:p-6">
          <div className="flex items-start justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-semibold tracking-tight">การแจกแจงผลรวม 6 หลัก (digit_sum)</h2>
              <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                โซนสีเขียว [20–34] ครอบคลุม{" "}
                <span className="font-semibold text-[var(--emerald)] tabular-nums">
                  {profile.digit_sum.pct_20_34}%
                </span>{" "}
                ของผลทั้งหมด (เฉลี่ย {profile.digit_sum.mean})
              </p>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={sumData} margin={{ top: 8, right: 6, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e9e4d9" vertical={false} />
                <XAxis dataKey="sum" tick={{ fontSize: 11, fill: "#5a6168" }} interval={3} />
                <YAxis tick={{ fontSize: 11, fill: "#5a6168" }} />
                <Tooltip
                  formatter={(v) => [`${Number(v).toLocaleString()} รางวัล`, "จำนวน"]}
                  labelFormatter={(l) => `ผลรวม = ${l}`}
                  contentStyle={{ borderRadius: 10, borderColor: "#e0dbd0", fontSize: 12 }}
                />
                <ReferenceLine x={27} stroke="#b4690e" strokeDasharray="3 3" />
                <Bar dataKey="count" radius={[2, 2, 0, 0]}>
                  {sumData.map((entry) => (
                    <Cell
                      key={`sum-${entry.sum}`}
                      fill={entry.inCore ? "#0f5c4a" : "#c7c1b3"}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Positional Frequency d1..d6 */}
        <section className="lotto-card p-5 sm:p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold tracking-tight flex items-center gap-2">
                ความถี่เลข 0–9 แยกตามหลัก
                {posWindow === "all" && activeChi2 !== undefined && (
                  <span className="rounded-md bg-[var(--emerald-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--emerald)] tabular-nums">
                    χ² = {activeChi2} (Uniform)
                  </span>
                )}
              </h2>
              <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                {posWindow === "all"
                  ? "เกณฑ์ p=0.05 คือ χ² > 16.92 (ทุกหลักผ่านเกณฑ์ไม่ลำเอียง)"
                  : "เปรียบเทียบแนวโน้มระยะสั้น 12 งวดล่าสุด (1,992 รางวัล)"}
              </p>
            </div>
            <div className="flex rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setPosWindow("all")}
                className={`rounded-md px-2.5 py-1 font-medium ${
                  posWindow === "all" ? "bg-[var(--surface)] text-[var(--ink)] shadow-xs" : "text-[var(--ink-muted)]"
                }`}
              >
                26.7 ปี
              </button>
              <button
                type="button"
                onClick={() => setPosWindow("12d")}
                className={`rounded-md px-2.5 py-1 font-medium ${
                  posWindow === "12d" ? "bg-[var(--surface)] text-[var(--ink)] shadow-xs" : "text-[var(--ink-muted)]"
                }`}
              >
                12 งวดล่าสุด
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-1 mb-3">
            {POS_LABELS.map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => setSelectedPos(p.key)}
                className={`whitespace-nowrap rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                  selectedPos === p.key
                    ? "bg-[var(--emerald)] text-white"
                    : "border border-[var(--border)] bg-[var(--surface)] text-[var(--ink-muted)] hover:text-[var(--ink)]"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={posData} margin={{ top: 8, right: 6, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e9e4d9" vertical={false} />
                <XAxis dataKey="digit" tick={{ fontSize: 12, fill: "#15191c", fontWeight: 500 }} />
                <YAxis
                  domain={posWindow === "all" ? [9800, 11100] : [0, "auto"]}
                  tick={{ fontSize: 11, fill: "#5a6168" }}
                />
                <Tooltip
                  formatter={(v) => [`${Number(v).toLocaleString()} ครั้ง`, "จำนวนออก"]}
                  labelFormatter={(l) => `เลข ${l} (${selectedPos})`}
                  contentStyle={{ borderRadius: 10, borderColor: "#e0dbd0", fontSize: 12 }}
                />
                <ReferenceLine
                  y={posData[0]?.expected ?? 0}
                  stroke="#b4690e"
                  strokeDasharray="4 4"
                />
                <Bar dataKey="count" fill="#0f5c4a" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Structural Balance & Patterns + Repeats */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Even:Odd and High:Low */}
        <section className="lotto-card p-5 sm:p-6 lg:col-span-2">
          <h2 className="text-base font-semibold tracking-tight">สัดส่วนคู่:คี่ และ สูง:ต่ำ (เทียบทฤษฎี Binomial)</h2>
          <p className="text-xs text-[var(--ink-muted)] mt-0.5 mb-4">
            กลุ่มสมดุล 2:4, 3:3 และ 4:2 คิดเป็น ~78.2% ของเลขที่ออกรางวัลที่ 1–5 ทั้งหมด
          </p>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={evenHighData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e9e4d9" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: "#5a6168" }} />
                <YAxis tick={{ fontSize: 11, fill: "#5a6168" }} unit="%" />
                <Tooltip
                  formatter={(v, name) => [
                    `${Number(v).toFixed(2)}%`,
                    name === "even" ? "คู่:คี่" : name === "high" ? "สูง:ต่ำ" : "ทฤษฎี",
                  ]}
                  contentStyle={{ borderRadius: 10, borderColor: "#e0dbd0", fontSize: 12 }}
                />
                <Bar dataKey="even" fill="#0f5c4a" radius={[3, 3, 0, 0]} />
                <Bar dataKey="high" fill="#639689" radius={[3, 3, 0, 0]} />
                <Bar dataKey="theory" fill="#d9cbb3" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-3 flex flex-wrap gap-4 text-xs text-[var(--ink-muted)]">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-[#0f5c4a]" /> คู่:คี่ (จริง)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-[#639689]" /> สูง:ต่ำ (จริง)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-[#d9cbb3]" /> ค่าคาดหวังทฤษฎี
            </span>
          </div>
        </section>

        {/* Pattern & Top Repeated 6-Digit */}
        <section className="lotto-card p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div>
            <h2 className="text-base font-semibold tracking-tight mb-3">รูปแบบโครงสร้าง 6 หลัก</h2>
            <div className="space-y-2.5 text-sm">
              {[
                { label: "มีเลขเบิ้ลติดกัน", val: profile.patterns_pct.adj_double, theory: "40.95%" },
                { label: "ไม่ซ้ำกันทั้ง 6 หลัก", val: profile.patterns_pct.all_6_unique_digits, theory: "15.12%" },
                { label: "มีเลขตองติดกัน", val: profile.patterns_pct.adj_triple, theory: "3.94%" },
                { label: "เรียงขึ้น / ลง 3 หลัก", val: Number((profile.patterns_pct.seq3_asc + profile.patterns_pct.seq3_desc).toFixed(2)), theory: "~6.0%" },
              ].map((row) => (
                <div key={row.label} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-[var(--ink)]">{row.label}</span>
                    <span className="tabular-nums font-medium">
                      {row.val}% <span className="text-[var(--ink-muted)] font-normal">(ทฤษฎี {row.theory})</span>
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[var(--surface-muted)] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[var(--emerald)]"
                      style={{ width: `${Math.min(100, row.val * 2)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="border-t border-[var(--border)] pt-4">
            <h3 className="text-xs font-semibold text-[var(--ink-muted)] uppercase tracking-wider mb-2.5">
              เลข 6 หลักที่เคยออกรางวัลที่ 1–5 บ่อยสุด
            </h3>
            <div className="grid grid-cols-2 gap-1.5">
              {profile.exact_6d_repeats.top_10.slice(0, 6).map((item) => (
                <Link
                  key={item.number_6d}
                  href={`/check?q=${item.number_6d}`}
                  className="flex items-center justify-between rounded-lg border border-[var(--border)] bg-[var(--surface-muted)]/60 px-2.5 py-1.5 text-xs hover:border-[var(--emerald)] hover:bg-[var(--emerald-soft)]/50 transition-colors"
                >
                  <span className="font-mono font-semibold tabular-nums tracking-wider">
                    {item.number_6d}
                  </span>
                  <span className="text-[11px] text-[var(--emerald)] font-medium tabular-nums">
                    ×{item.count}
                  </span>
                </Link>
              ))}
            </div>
            <Link
              href="/check"
              className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-[var(--emerald)] hover:underline"
            >
              เช็กประวัติหรือจัดอันดับหลายใบ <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
