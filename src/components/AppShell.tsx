"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, Camera, Search, SlidersHorizontal } from "lucide-react";

const NAV_ITEMS = [
  { href: "/", label: "สถิติ 6 หลัก", shortLabel: "สถิติ", icon: BarChart3 },
  { href: "/check", label: "เช็กเลข", shortLabel: "เช็กเลข", icon: Search },
  { href: "/scan", label: "สแกนแผง AI", shortLabel: "สแกนแผง", icon: Camera },
  { href: "/watchlist", label: "Watchlist", shortLabel: "เกณฑ์", icon: SlidersHorizontal },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen flex flex-col">
      {/* Desktop & Tablet Top Header */}
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--bg)]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5 group">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--emerald)] text-white font-mono text-sm font-semibold tracking-tight transition-transform group-hover:scale-[1.03]">
              6D
            </span>
            <div className="leading-tight">
              <span className="block text-[15px] font-semibold tracking-tight text-[var(--ink)]">
                Lotto6D
              </span>
              <span className="block text-[11px] text-[var(--ink-muted)]">
                รางวัลที่ 1–5 · 2000–2026
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-1" aria-label="เมนูหลัก">
            {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
              const active = pathname === href;
              return (
                <Link
                  key={href}
                  href={href}
                  className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
                    active
                      ? "bg-[var(--emerald-soft)] text-[var(--emerald)]"
                      : "text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)]"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </Link>
              );
            })}
          </nav>

          <div className="hidden sm:flex items-center gap-2 text-xs text-[var(--ink-muted)]">
            <span className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 font-medium tabular-nums">
              Zero-DB · ฿0/เดือน
            </span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 mx-auto w-full max-w-6xl px-4 py-6 pb-24 sm:px-6 md:pb-10">
        {children}
      </main>

      {/* Footer */}
      <footer className="hidden md:block border-t border-[var(--border)] bg-[var(--surface)]/70">
        <div className="mx-auto flex max-w-6xl flex-col gap-1 px-6 py-5 text-xs text-[var(--ink-muted)] sm:flex-row sm:items-center sm:justify-between">
          <p>
            <strong>Statistical Disclaimer:</strong> การออกรางวัลแต่ละงวดเป็นเหตุการณ์อิสระ (โอกาสถูกรางวัลที่ 1–5 ต่อใบ = 166 / 1,000,000 หรือ 0.0166%) ใช้เพื่อการวิเคราะห์สถิติย้อนหลังเท่านั้น
          </p>
          <p className="shrink-0">ข้อมูลจาก GLO Official API · อัปเดตล่าสุด 17 ธ.ค. 2569</p>
        </div>
      </footer>

      {/* Mobile Bottom Tab Bar */}
      <nav
        className="fixed bottom-0 left-0 right-0 z-30 border-t border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur-sm md:hidden"
        aria-label="เมนูมือถือ"
      >
        <div className="grid grid-cols-4 px-1 py-1.5">
          {NAV_ITEMS.map(({ href, shortLabel, icon: Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-lg py-1.5 text-[11px] font-medium transition-colors ${
                  active ? "text-[var(--emerald)] bg-[var(--emerald-soft)]/70" : "text-[var(--ink-muted)]"
                }`}
              >
                <Icon className="h-5 w-5" strokeWidth={active ? 2.2 : 1.8} />
                <span>{shortLabel}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
