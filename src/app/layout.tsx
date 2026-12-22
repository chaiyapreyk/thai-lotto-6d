import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans_Thai } from "next/font/google";
import "./globals.css";
import { AppShell } from "@/components/AppShell";

const ibmPlexThai = IBM_Plex_Sans_Thai({
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-ibm-plex-thai",
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-ibm-plex-mono",
});

export const metadata: Metadata = {
  title: "Lotto6D — สถิติสลาก 6 หลัก รางวัลที่ 1–5 & AI Stall Scanner",
  description:
    "วิเคราะห์สถิติสลากกินแบ่งรัฐบาล 6 หลัก รางวัลที่ 1–5 ย้อนหลัง 26.7 ปี (638 งวด, 105,908 หมายเลข) พร้อมระบบเช็กเลขและ AI Stall Scanner แบบ Zero-DB ฟรี",
};

export const viewport: Viewport = {
  themeColor: "#0f5c4a",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="th"
      className={`${ibmPlexThai.variable} ${ibmPlexMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-[var(--bg)] text-[var(--ink)]">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
