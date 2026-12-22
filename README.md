# Lotto6D — วิเคราะห์สลาก 6 หลัก (รางวัลที่ 1–5) & AI Stall Scanner

เว็บแอป **Zero-DB ฟรี (`$0/เดือน`)** สำหรับวิเคราะห์สถิติสลากกินแบ่งรัฐบาล **เลข 6 หลัก รางวัลที่ 1–5 เท่านั้น** (`638` งวด / `105,908` หมายเลข, ช่วง `2000-04-01` – `2026-12-17`) พร้อม AI Stall Scanner แบบ AR Overlay

> **Statistical Disclaimer:** การออกรางวัลแต่ละงวดเป็นเหตุการณ์อิสระ (โอกาสถูกรางวัลที่ 1–5 ต่อใบ = `166 / 1,000,000 = 0.0166%`) จัดทำเพื่อวิเคราะห์สถิติย้อนหลังเท่านั้น

## เริ่มใช้งานบนเครื่อง (Local Dev)

```bash
npm install
cp .env.example .env.local   # ใส่ GEMINI_API_KEY ฟรีจาก https://aistudio.google.com/apikey
npm run dev
```

*แม้ยังไม่ใส่ `GEMINI_API_KEY` ก็สามารถใช้งาน Dashboard สถิติ 26.7 ปี, เช็กเลข 6 หลัก (Offline ได้), จัดอันดับหลายใบ, Watchlist (`localStorage`), และกด **"ลองแผงตัวอย่าง"** ในหน้า `/scan` ได้ทันที*

## โครงสร้าง Stack ฟรี (`$0/เดือน`)
- **Hosting + API:** Vercel Hobby หรือ Cloudflare Pages + Functions (100,000 req/วันฟรี)
- **Data Layer (Zero-DB):**
  - `public/data/stats_profile_6d_p1_p5.json` (`9 KB`)
  - `public/data/winners_history_6d.json` (`~2.2 MB` raw / `487 KB` gzip — ครบ `100,565` เลข)
- **AI Pipeline (Google AI Studio Free Tier):**
  - OCR + `box_2d`: `gemini-3.5-flash-lite`
  - Visual Verification (`noul` / `score`): `gemini-decision-2`
- **Auto-update Cron:** `.github/workflows/update-lotto.yml` + `scripts/update_from_glo.py` (ดึงจาก GLO Official API อัตโนมัติวันที่ `1–3, 15–18, 30–31`)
