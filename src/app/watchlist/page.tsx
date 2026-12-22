"use client";

import { useEffect, useState } from "react";
import { Plus, RotateCcw, Trash2 } from "lucide-react";
import {
  DEFAULT_SCORING_CONFIG,
  DEFAULT_WATCHLIST,
  isValidMask,
  normalizeMask,
} from "@/lib/scorer";
import {
  loadScoringConfig,
  loadWatchlist,
  saveScoringConfig,
  saveWatchlist,
} from "@/lib/storage";
import type { HistoryMode, PosMode, ScoringConfig, WatchlistRule } from "@/lib/types";

export default function WatchlistPage() {
  const [rules, setRules] = useState<WatchlistRule[]>(DEFAULT_WATCHLIST);
  const [config, setConfig] = useState<ScoringConfig>(DEFAULT_SCORING_CONFIG);
  const [mounted, setMounted] = useState(false);

  const [newLabel, setNewLabel] = useState("");
  const [newMask, setNewMask] = useState("");
  const [newExclude, setNewExclude] = useState(false);
  const [newWeight, setNewWeight] = useState(15);
  const [formErr, setFormErr] = useState<string | null>(null);

  useEffect(() => {
    setRules(loadWatchlist());
    setConfig(loadScoringConfig());
    setMounted(true);
  }, []);

  useEffect(() => {
    if (mounted) saveWatchlist(rules);
  }, [rules, mounted]);

  useEffect(() => {
    if (mounted) saveScoringConfig(config);
  }, [config, mounted]);

  const handleAddRule = (e: React.FormEvent) => {
    e.preventDefault();
    const mask = normalizeMask(newMask);
    if (!isValidMask(mask)) {
      setFormErr("กรุณากรอก mask ครบ 6 หลัก โดยใช้เลข 0–9 และ x แทนหลักใดก็ได้ (ต้องมีตัวเลขอย่างน้อย 1 หลัก)");
      return;
    }
    setFormErr(null);
    setRules((prev) => [
      {
        id: `rule-${Date.now()}`,
        label: newLabel.trim() || `Pattern ${mask}`,
        pattern: mask,
        isExclude: newExclude,
        weight: newWeight,
      },
      ...prev,
    ]);
    setNewLabel("");
    setNewMask("");
  };

  const handleReset = () => {
    setRules(DEFAULT_WATCHLIST);
    setConfig(DEFAULT_SCORING_CONFIG);
  };

  const updateWeight = (key: keyof ScoringConfig["weights"], val: number) => {
    setConfig((prev) => ({ ...prev, weights: { ...prev.weights, [key]: val } }));
  };

  const weightTotal = Object.values(config.weights).reduce((a, b) => a + b, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--emerald)]">
            บันทึกในเบราว์เซอร์ (localStorage · $0)
          </p>
          <h1 className="text-2xl font-semibold tracking-tight mt-0.5">
            Watchlist 6 หลัก &amp; เกณฑ์ให้คะแนน
          </h1>
          <p className="text-sm text-[var(--ink-muted)] mt-1">
            กำหนดเลขที่ชอบ เลขตัดทิ้ง และน้ำหนักคะแนนสำหรับใช้ร่วมกับหน้าเช็กเลขและ AI Stall Scanner
          </p>
        </div>
        <button
          type="button"
          onClick={handleReset}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2 text-xs font-medium hover:bg-[var(--surface-muted)] self-start"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          รีเซ็ตค่าเริ่มต้น
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Watchlist Manager */}
        <section className="lotto-card p-5 sm:p-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold">Watchlist แบบ Mask 6 หลัก</h2>
            <p className="text-xs text-[var(--ink-muted)] mt-0.5">
              ใช้ <code className="font-mono bg-[var(--surface-muted)] px-1 rounded">x</code> แทนหลักใดก็ได้ เช่น{" "}
              <code className="font-mono bg-[var(--surface-muted)] px-1 rounded">60xxxx</code>,{" "}
              <code className="font-mono bg-[var(--surface-muted)] px-1 rounded">xx52xx</code>,{" "}
              <code className="font-mono bg-[var(--surface-muted)] px-1 rounded">123456</code>
            </p>
          </div>

          <form onSubmit={handleAddRule} className="space-y-3 rounded-xl bg-[var(--surface-muted)] p-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                placeholder="ชื่อเงื่อนไข เช่น ทะเบียนรถ"
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                className="rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2 text-sm outline-none focus:border-[var(--emerald)]"
              />
              <input
                type="text"
                maxLength={6}
                placeholder="เช่น 60xxxx"
                value={newMask}
                onChange={(e) => setNewMask(e.target.value)}
                className="rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2 font-mono text-sm tracking-widest outline-none focus:border-[var(--emerald)]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 text-xs">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    checked={!newExclude}
                    onChange={() => setNewExclude(false)}
                    className="accent-[var(--emerald)]"
                  />
                  เลขชอบ (เพิ่มคะแนน)
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    checked={newExclude}
                    onChange={() => setNewExclude(true)}
                    className="accent-[var(--danger)]"
                  />
                  ตัดทิ้ง
                </label>
              </div>
              {!newExclude && (
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-[var(--ink-muted)]">น้ำหนัก</span>
                  <input
                    type="range"
                    min={5}
                    max={20}
                    value={newWeight}
                    onChange={(e) => setNewWeight(Number(e.target.value))}
                    className="w-20 accent-[var(--emerald)]"
                  />
                  <span className="w-6 font-mono font-semibold tabular-nums">{newWeight}</span>
                </div>
              )}
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--emerald)] px-3.5 py-2 text-xs font-medium text-white hover:bg-[var(--emerald-hover)]"
              >
                <Plus className="h-3.5 w-3.5" />
                เพิ่มเงื่อนไข
              </button>
            </div>
            {formErr && <p className="text-xs text-[var(--danger)]">{formErr}</p>}
          </form>

          <ul className="divide-y divide-[var(--border)]">
            {rules.length === 0 ? (
              <li className="py-6 text-center text-sm text-[var(--ink-muted)]">
                ยังไม่มีเงื่อนไข Watchlist
              </li>
            ) : (
              rules.map((r) => (
                <li key={r.id} className="flex items-center justify-between py-3 gap-3">
                  <div>
                    <p className="text-sm font-medium">{r.label}</p>
                    <p className="font-mono text-xs text-[var(--ink-muted)] tracking-widest mt-0.5">
                      {r.pattern} ·{" "}
                      <span className={r.isExclude ? "text-[var(--danger)]" : "text-[var(--emerald)]"}>
                        {r.isExclude ? "ตัดออก" : `น้ำหนัก ${r.weight}`}
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label={`ลบ ${r.label}`}
                    onClick={() => setRules((prev) => prev.filter((x) => x.id !== r.id))}
                    className="rounded-lg p-2 text-[var(--ink-muted)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))
            )}
          </ul>
        </section>

        {/* Scoring Weights & Preferences */}
        <section className="lotto-card p-5 sm:p-6 space-y-5">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-base font-semibold">ปรับน้ำหนักสูตรคะแนน</h2>
              <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                ระบบคำนวณสัดส่วนให้อัตโนมัติ (ผลรวมปัจจุบัน = {weightTotal})
              </p>
            </div>
          </div>

          <div className="space-y-3.5 text-sm">
            {[
              { key: "struct" as const, label: "โครงสร้าง (ผลรวม / คู่:คี่ / สูง:ต่ำ)" },
              { key: "pos" as const, label: "ความถี่รายหลัก d1–d6 (26.7 ปี)" },
              { key: "pattern" as const, label: "รูปแบบเลข & คู่ติดกันยอดนิยม" },
              { key: "momentum" as const, label: "โมเมนตัม 12 งวดล่าสุด" },
              { key: "history6d" as const, label: "ประวัติ 6 หลักรางวัลที่ 1–5" },
              { key: "watch" as const, label: "Watchlist ส่วนตัว" },
            ].map((item) => (
              <div key={item.key} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span>{item.label}</span>
                  <span className="font-mono font-semibold tabular-nums">
                    {config.weights[item.key]}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={50}
                  value={config.weights[item.key]}
                  onChange={(e) => updateWeight(item.key, Number(e.target.value))}
                  className="w-full accent-[var(--emerald)]"
                />
              </div>
            ))}
          </div>

          <div className="border-t border-[var(--border)] pt-4 space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[var(--ink-muted)] mb-1.5 font-medium">
                  โหมดความถี่รายหลัก
                </label>
                <select
                  value={config.posMode}
                  onChange={(e) => setConfig((p) => ({ ...p, posMode: e.target.value as PosMode }))}
                  className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2 text-sm outline-none"
                >
                  <option value="balanced">Balanced (ค่ากลาง)</option>
                  <option value="hot">Hot (เลขออกบ่อย)</option>
                  <option value="cold">Cold (เลขออกน้อย)</option>
                </select>
              </div>
              <div>
                <label className="block text-[var(--ink-muted)] mb-1.5 font-medium">
                  ประวัติ 6 หลักที่เคยออก
                </label>
                <select
                  value={config.historyMode}
                  onChange={(e) =>
                    setConfig((p) => ({ ...p, historyMode: e.target.value as HistoryMode }))
                  }
                  className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2 text-sm outline-none"
                >
                  <option value="any">ไม่เน้น (กลางๆ)</option>
                  <option value="never_won">เน้นเลขยังไม่เคยออก</option>
                  <option value="repeat_ok">ชอบเลขเคยออกซ้ำ</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[var(--ink-muted)] mb-1.5 font-medium">
                  ผลรวมต่ำสุดที่ชอบ
                </label>
                <input
                  type="number"
                  min={0}
                  max={54}
                  value={config.sumRange[0]}
                  onChange={(e) =>
                    setConfig((p) => ({ ...p, sumRange: [Number(e.target.value), p.sumRange[1]] }))
                  }
                  className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2 font-mono text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[var(--ink-muted)] mb-1.5 font-medium">
                  ผลรวมสูงสุดที่ชอบ
                </label>
                <input
                  type="number"
                  min={0}
                  max={54}
                  value={config.sumRange[1]}
                  onChange={(e) =>
                    setConfig((p) => ({ ...p, sumRange: [p.sumRange[0], Number(e.target.value)] }))
                  }
                  className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2 font-mono text-sm tabular-nums"
                />
              </div>
            </div>

            <label className="flex items-center gap-2.5 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={config.skipBundles}
                onChange={(e) => setConfig((p) => ({ ...p, skipBundles: e.target.checked }))}
                className="h-4 w-4 accent-[var(--emerald)]"
              />
              <span className="text-sm">
                ข้ามสลากชุดใน Top Picks (เน้นซื้อใบเดี่ยวเลขไม่ซ้ำกัน)
              </span>
            </label>
          </div>
        </section>
      </div>
    </div>
  );
}
