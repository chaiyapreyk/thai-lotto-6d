"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Edit3,
  ImagePlus,
  Loader2,
  ShieldAlert,
  Sparkles,
  Upload,
} from "lucide-react";
import { DEMO_STALL_DETECTIONS, DEMO_STALL_IMAGE } from "@/lib/demo-data";
import {
  calcCoverageProbability,
  isValid6Digit,
  rankTickets,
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
  TicketDetection,
  WatchlistRule,
  WinnersHistoryMap,
} from "@/lib/types";

async function compressImageToDataUrl(file: File, maxDim = 1600, quality = 0.84): Promise<{ dataUrl: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      let { width, height } = img;
      if (Math.max(width, height) > maxDim) {
        const scale = maxDim / Math.max(width, height);
        width = Math.round(width * scale);
        height = Math.round(height * scale);
      }
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("Canvas unavailable"));
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      const dataUrl = canvas.toDataURL("image/jpeg", quality);
      resolve({ dataUrl, mimeType: "image/jpeg" });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("ไม่สามารถอ่านไฟล์รูปภาพได้"));
    };
    img.src = objectUrl;
  });
}

export default function ScanPage() {
  const fileRef = useRef<HTMLInputElement>(null);

  const [profile, setProfile] = useState<StatsProfile | null>(null);
  const [history, setHistory] = useState<WinnersHistoryMap | null>(null);
  const [config, setConfig] = useState<ScoringConfig>(() => loadScoringConfig());
  const [watchlist, setWatchlist] = useState<WatchlistRule[]>(() => loadWatchlist());

  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [detections, setDetections] = useState<TicketDetection[]>([]);
  const [sourceMode, setSourceMode] = useState<"idle" | "demo" | "live">("idle");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [meta, setMeta] = useState<{ ocrModel?: string; decisionModel?: string; ocrMs?: number; decisionMs?: number } | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingValue, setEditingValue] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    setConfig(loadScoringConfig());
    setWatchlist(loadWatchlist());
    fetchStatsProfile().then(setProfile).catch(() => {});
    fetchWinnersHistory().then(setHistory).catch(() => {});
  }, []);

  const ranked = useMemo(() => {
    if (!profile || detections.length === 0) return [];
    return rankTickets(detections, profile, config, watchlist, history);
  }, [profile, detections, config, watchlist, history]);

  const topPicks = ranked.filter((r) => r.isTopPick);
  const distinctCoveragePct = calcCoverageProbability(topPicks.length) * 100;

  const handleLoadDemo = () => {
    setErrorMsg(null);
    setImageSrc(DEMO_STALL_IMAGE);
    setDetections(DEMO_STALL_DETECTIONS);
    setSourceMode("demo");
    setMeta({ ocrModel: "demo-fixture", decisionModel: "demo-fixture" });
    setSelectedId(null);
    setEditingId(null);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setLoading(true);
    setSourceMode("live");
    setDetections([]);
    setMeta(null);

    try {
      const { dataUrl, mimeType } = await compressImageToDataUrl(file);
      setImageSrc(dataUrl);
      const base64 = dataUrl.split(",")[1];

      const res = await fetch("/api/scanner/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageBase64: base64, mimeType }),
      });

      const payload = await res.json();
      if (!res.ok) {
        setErrorMsg(payload.error || "สแกนภาพไม่สำเร็จ กรุณาลองใหม่หรือใช้โหมดวางเลขเอง");
        return;
      }

      setDetections(payload.tickets ?? []);
      setMeta({
        ocrModel: payload.ocrModel,
        decisionModel: payload.decisionModel,
        ocrMs: payload.latencyOcrMs,
        decisionMs: payload.latencyDecisionMs,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "เกิดข้อผิดพลาดในการเชื่อมต่อ");
    } finally {
      setLoading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const openEdit = (det: TicketDetection) => {
    setEditingId(det.id);
    setEditingValue(det.number6d);
    setSelectedId(det.id);
  };

  const saveEdit = () => {
    if (!editingId || !isValid6Digit(editingValue)) return;
    setDetections((prev) =>
      prev.map((d) =>
        d.id === editingId
          ? { ...d, number6d: editingValue, edited: true, visualStatus: "verified" }
          : d
      )
    );
    setEditingId(null);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--emerald)]">
            gemini-3.5-flash-lite + gemini-decision-2 (Free Tier)
          </p>
          <h1 className="text-2xl font-semibold tracking-tight mt-0.5">
            AI Stall Scanner
          </h1>
          <p className="text-sm text-[var(--ink-muted)] mt-1">
            ถ่ายรูปแผงเพื่ออ่านเลข 6 หลัก ตรวจความชัด/สลากชุด และไฮไลต์ Top Picks แบบไม่ซ้ำเลข
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={handleFileChange}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg bg-[var(--emerald)] px-4 py-2.5 text-sm font-medium text-white hover:bg-[var(--emerald-hover)] disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
            ถ่ายรูป / อัปโหลดแผง
          </button>
          <button
            type="button"
            onClick={handleLoadDemo}
            className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 py-2.5 text-sm font-medium hover:bg-[var(--surface-muted)]"
          >
            <ImagePlus className="h-4 w-4 text-[var(--emerald)]" />
            ลองแผงตัวอย่าง
          </button>
        </div>
      </div>

      {/* Privacy Notice */}
      <div className="flex items-start gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-xs text-[var(--ink-muted)]">
        <ShieldAlert className="h-4 w-4 shrink-0 text-[var(--amber)] mt-0.5" />
        <p>
          <strong>ความเป็นส่วนตัว (PDPA &amp; Free Tier):</strong> ระบบไม่เก็บรูปถาวรบนเซิร์ฟเวอร์ แต่โควต้าฟรี Google AI Studio อาจใช้ข้อมูลปรับปรุงโมเดล — กรุณาเลี่ยงการถ่ายติดใบหน้าคน บัตรประชาชน หรือ QR ส่วนตัว
        </p>
      </div>

      {/* Controls Bar */}
      <div className="lotto-card px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2">
          <span className="text-[var(--ink-muted)] font-medium">จำนวน Top Picks (ไม่ซ้ำเลข):</span>
          <div className="flex rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] p-0.5">
            {[1, 3, 5, 10].map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setConfig((p) => ({ ...p, topK: k }))}
                className={`rounded-md px-2.5 py-1 font-semibold tabular-nums ${
                  config.topK === k
                    ? "bg-[var(--emerald)] text-white"
                    : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                }`}
              >
                {k} ใบ
              </button>
            ))}
          </div>
        </div>

        <label className="inline-flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={config.skipBundles}
            onChange={(e) => setConfig((p) => ({ ...p, skipBundles: e.target.checked }))}
            className="h-4 w-4 accent-[var(--emerald)]"
          />
          <span className="font-medium">ข้ามสลากชุด (เน้นใบเดี่ยวเพิ่มโอกาสถูก)</span>
        </label>

        {topPicks.length > 0 && (
          <div className="font-medium text-[var(--emerald)] tabular-nums">
            โอกาสถูก ≥1 รางวัล (P1–P5): {distinctCoveragePct.toFixed(4)}%
          </div>
        )}
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-[var(--danger)]/30 bg-[var(--danger-soft)] p-4 text-sm text-[var(--danger)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
          <Link
            href="/check"
            className="shrink-0 rounded-lg border border-[var(--danger)]/40 bg-white px-3 py-1.5 text-xs font-medium text-[var(--danger)] hover:bg-[var(--surface-muted)]"
          >
            ไปโหมดวางเลขเอง (ฟรี)
          </Link>
        </div>
      )}

      {/* Main Scanner Area */}
      {!imageSrc ? (
        <div className="lotto-card p-10 text-center space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--emerald-soft)] text-[var(--emerald)]">
            <Upload className="h-7 w-7" />
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <h2 className="text-base font-semibold">พร้อมสแกนแผงลอตเตอรี่</h2>
            <p className="text-xs sm:text-sm text-[var(--ink-muted)] leading-relaxed">
              ถ่ายหน้าตรงระยะ 40–60 ซม. และหลีกเลี่ยงแสงสะท้อนซองพลาสติก หรือกด <strong>&ldquo;ลองแผงตัวอย่าง&rdquo;</strong> เพื่อทดสอบ AR Overlay และ Tap-to-Edit ทันทีโดยไม่ใช้โควต้า AI
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-2.5">
            <button
              type="button"
              onClick={handleLoadDemo}
              className="inline-flex items-center gap-2 rounded-lg bg-[var(--emerald)] px-4 py-2.5 text-sm font-medium text-white hover:bg-[var(--emerald-hover)]"
            >
              <Sparkles className="h-4 w-4" />
              ทดสอบด้วยแผงตัวอย่าง (12 ใบ)
            </button>
            <Link
              href="/check"
              className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-strong)] px-4 py-2.5 text-sm font-medium hover:bg-[var(--surface-muted)]"
            >
              กรอก/วางเลขเอง
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-5 gap-6">
          {/* AR Overlay Canvas */}
          <div className="xl:col-span-3 space-y-3">
            <div className="lotto-card overflow-hidden relative bg-[#1a1f1c]">
              <img
                src={imageSrc}
                alt="ภาพแผงลอตเตอรี่ที่สแกน"
                className="w-full h-auto block select-none"
              />
              {loading && (
                <div className="absolute inset-0 bg-black/50 backdrop-blur-[2px] flex flex-col items-center justify-center gap-2 text-white">
                  <Loader2 className="h-8 w-8 animate-spin" />
                  <p className="text-sm font-medium">กำลังอ่านเลข 6 หลัก &amp; ตรวจความคมชัด...</p>
                </div>
              )}

              {/* Bounding Boxes Overlay */}
              {!loading &&
                ranked.map((item) => {
                  const [ymin, xmin, ymax, xmax] = item.detection.box2d;
                  const top = `${ymin / 10}%`;
                  const left = `${xmin / 10}%`;
                  const height = `${(ymax - ymin) / 10}%`;
                  const width = `${(xmax - xmin) / 10}%`;
                  const isCheck = item.detection.visualStatus === "check";
                  const isSelected = selectedId === item.detection.id;

                  let borderClass = "border-white/55 bg-black/5";
                  let badgeClass = "bg-black/70 text-white";
                  if (item.isTopPick) {
                    borderClass = "border-[#10b981] bg-[#10b981]/18 border-2";
                    badgeClass = "bg-[#0f5c4a] text-white";
                  } else if (isCheck) {
                    borderClass = "border-[#f59e0b] bg-[#f59e0b]/18 border-2";
                    badgeClass = "bg-[#b4690e] text-white";
                  } else if (item.detection.isBundle) {
                    borderClass = "border-white/70 border-dashed border";
                    badgeClass = "bg-neutral-800/85 text-white";
                  }

                  return (
                    <button
                      key={item.detection.id}
                      type="button"
                      onClick={() => openEdit(item.detection)}
                      style={{ top, left, width, height }}
                      className={`absolute rounded-md transition-all cursor-pointer ${borderClass} ${
                        isSelected ? "ring-2 ring-white ring-offset-1 ring-offset-black/40" : ""
                      }`}
                      title={`แตะเพื่อแก้เลข ${item.features.number6d}`}
                    >
                      <span
                        className={`absolute -top-2.5 left-1 rounded px-1.5 py-0.5 text-[10px] font-mono font-semibold leading-none shadow-sm ${badgeClass}`}
                      >
                        {item.isTopPick
                          ? `#${item.rank} · ${item.breakdown.total}`
                          : isCheck
                          ? "⚠ ตรวจ"
                          : item.detection.isBundle
                          ? "ชุด"
                          : `${item.breakdown.total}`}
                      </span>
                    </button>
                  );
                })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
              <div className="flex flex-wrap gap-3">
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-[#10b981]" /> Top Picks
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-[#f59e0b]" /> ควรตรวจเลข
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs border border-dashed border-neutral-500" /> สลากชุด
                </span>
              </div>
              {meta && (
                <span className="tabular-nums">
                  {sourceMode === "demo"
                    ? "โหมดสาธิต (ไม่ใช้โควต้า AI)"
                    : `OCR: ${meta.ocrModel} (${meta.ocrMs}ms) · Verify: ${meta.decisionModel} (${meta.decisionMs ?? "-"}ms)`}
                </span>
              )}
            </div>
          </div>

          {/* Ranked List & Tap-to-Edit */}
          <div className="xl:col-span-2 space-y-3">
            {editingId && (
              <div className="lotto-card border-[var(--emerald)] p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-[var(--emerald)]">
                    แก้ไขเลข 6 หลัก (Rescore ฟรีในเครื่องทันที)
                  </p>
                  <button
                    type="button"
                    onClick={() => setEditingId(null)}
                    className="text-xs text-[var(--ink-muted)] hover:underline"
                  >
                    ยกเลิก
                  </button>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={editingValue}
                    onChange={(e) => setEditingValue(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    className="flex-1 rounded-lg border border-[var(--border-strong)] px-3 py-2 font-mono text-lg font-semibold tracking-widest tabular-nums outline-none focus:border-[var(--emerald)]"
                  />
                  <button
                    type="button"
                    disabled={!isValid6Digit(editingValue)}
                    onClick={saveEdit}
                    className="rounded-lg bg-[var(--emerald)] px-4 py-2 text-xs font-medium text-white disabled:opacity-50"
                  >
                    บันทึก
                  </button>
                </div>
              </div>
            )}

            <div className="lotto-card p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold">
                  ผลการจัดอันดับ ({ranked.length} ใบ)
                </h2>
                <span className="text-[11px] text-[var(--ink-muted)]">แตะที่ใบเพื่อแก้เลข</span>
              </div>

              <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
                {ranked.map((item) => {
                  const isCheck = item.detection.visualStatus === "check";
                  return (
                    <div
                      key={item.detection.id}
                      onClick={() => openEdit(item.detection)}
                      className={`cursor-pointer rounded-xl border p-3 transition-colors ${
                        item.isTopPick
                          ? "border-[var(--emerald)] bg-[var(--emerald-soft)]/50"
                          : isCheck
                          ? "border-[var(--amber)]/50 bg-[var(--amber-soft)]/50"
                          : "border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-muted)]/60"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          {item.isTopPick ? (
                            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[var(--emerald)] text-white text-xs font-semibold tabular-nums">
                              {item.rank}
                            </span>
                          ) : (
                            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[var(--surface-muted)] text-[var(--ink-muted)] text-[11px]">
                              {item.detection.isBundle ? "ชุด" : "—"}
                            </span>
                          )}
                          <span className="font-mono text-lg font-semibold tracking-wider tabular-nums">
                            {item.features.number6d}
                          </span>
                          {item.detection.visualStatus === "verified" && !isCheck && (
                            <CheckCircle2 className="h-3.5 w-3.5 text-[var(--emerald)]" />
                          )}
                          {isCheck && (
                            <span className="rounded bg-[var(--amber-soft)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--amber)]">
                              ตรวจเลข
                            </span>
                          )}
                          {item.detection.edited && (
                            <span className="rounded bg-[var(--surface-muted)] px-1.5 py-0.5 text-[10px] text-[var(--ink-muted)]">
                              แก้แล้ว
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sm font-semibold tabular-nums">
                            {item.breakdown.excluded ? "ตัดออก" : item.breakdown.total}
                          </span>
                          <Edit3 className="h-3.5 w-3.5 text-[var(--ink-muted)]" />
                        </div>
                      </div>
                      <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-[var(--ink-muted)] tabular-nums">
                        <span>ผลรวม {item.features.digitSum}</span>
                        <span>คู่:คี่ {item.features.evenCount}:{6 - item.features.evenCount}</span>
                        <span>สูง:ต่ำ {item.features.highCount}:{6 - item.features.highCount}</span>
                        <span>
                          {item.features.historyHits.length > 0
                            ? `เคยออก ×${item.features.historyHits.length}`
                            : "ยังไม่เคยออก"}
                        </span>
                      </div>
                      {item.breakdown.reasons.length > 0 && (
                        <p className="mt-1 text-[11px] text-[var(--emerald)]">
                          {item.breakdown.reasons[0]}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
