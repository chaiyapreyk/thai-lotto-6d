"""
อัปเดตไฟล์ Static JSON ใน public/data/ จาก GLO Official API อัตโนมัติ (Zero-DB, Python stdlib ล้วน)
ใช้เฉพาะเลข 6 หลัก รางวัลที่ 1-5 เท่านั้น

ทำงานแบบ Idempotent:
- ดึงงวดล่าสุดจาก https://www.glo.or.th/api/lottery/getLatestLottery
- ถ้างวดนั้นมีอยู่ใน stats_profile_6d_p1_p5.json แล้ว -> ข้ามทันที
- ถ้าพบงวดใหม่ -> อัปเดต winners_history_6d.json และ recompute stats_profile_6d_p1_p5.json
"""

from collections import Counter
from datetime import datetime
import json
import os
import urllib.request

GLO_LATEST_URL = "https://www.glo.or.th/api/lottery/getLatestLottery"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PROFILE_PATH = os.path.join(ROOT, "public", "data", "stats_profile_6d_p1_p5.json")
HISTORY_PATH = os.path.join(ROOT, "public", "data", "winners_history_6d.json")


def fetch_latest_glo() -> dict | None:
    req = urllib.request.Request(
        GLO_LATEST_URL,
        data=b"{}",
        headers={"Content-Type": "application/json", "User-Agent": "Lotto6DUpdater/1.0"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=20) as resp:
        payload = json.loads(resp.read().decode("utf-8"))
    return (payload or {}).get("response")


def main():
    profile = json.load(open(PROFILE_PATH, encoding="utf-8"))
    history = json.load(open(HISTORY_PATH, encoding="utf-8"))

    latest = fetch_latest_glo()
    if not latest or not latest.get("data"):
        print("ไม่พบข้อมูลล่าสุดจาก GLO API")
        return

    draw_date = latest["date"]  # YYYY-MM-DD
    if draw_date <= profile["as_of_draw_date"]:
        print(f"อัปเดตล่าสุดแล้ว (as_of={profile['as_of_draw_date']}, latest={draw_date}) — ข้าม")
        return

    tier_map = {"first": 1, "second": 2, "third": 3, "fourth": 4, "fifth": 5}
    yy_mm_dd = f"{draw_date[2:4]}{draw_date[5:7]}{draw_date[8:10]}"
    data = latest["data"]
    new_numbers: list[tuple[int, str]] = []

    for key, tier in tier_map.items():
        for item in (data.get(key) or {}).get("number") or []:
            num = str(item.get("value", "")).strip()
            if len(num) == 6 and num.isdigit():
                new_numbers.append((tier, num))

    if len(new_numbers) < 160:
        print(f"จำนวนรางวัลไม่ครบ ({len(new_numbers)}) — ข้ามเพื่อความปลอดภัย")
        return

    # 1. Update winners_history_6d.json
    for tier, num in new_numbers:
        tag = f"{yy_mm_dd}:{tier}"
        existing = history.get(num, [])
        if tag not in existing:
            history[num] = [tag] + existing

    with open(HISTORY_PATH, "w", encoding="utf-8") as f:
        json.dump(dict(sorted(history.items())), f, separators=(",", ":"))

    # 2. Incrementally update summary stats_profile_6d_p1_p5.json
    total = profile["sample_count"] + len(new_numbers)
    draw_count = profile["draw_count"] + 1
    sums = Counter({int(k): v for k, v in profile["digit_sum"]["histogram"].items()})
    for _, num in new_numbers:
        s = sum(int(c) for c in num)
        sums[s] += 1
        for i, c in enumerate(num):
            pk = f"d{i+1}"
            profile["positional_all_p1_p5"][pk]["counts"][c] = (
                profile["positional_all_p1_p5"][pk]["counts"].get(c, 0) + 1
            )

    # Recompute chi2 per digit position
    exp = total / 10.0
    for i in range(1, 7):
        pk = f"d{i}"
        cnts = profile["positional_all_p1_p5"][pk]["counts"]
        profile["positional_all_p1_p5"][pk]["chi2"] = round(
            sum((v - exp) ** 2 / exp for v in cnts.values()), 2
        )
        profile["positional_all_p1_p5"][pk]["hot"] = list(max(cnts.items(), key=lambda x: x[1]))
        profile["positional_all_p1_p5"][pk]["cold"] = list(min(cnts.items(), key=lambda x: x[1]))

    avg_sum = sum(k * v for k, v in sums.items()) / total
    in_20_34 = sum(v for k, v in sums.items() if 20 <= k <= 34)
    in_18_36 = sum(v for k, v in sums.items() if 18 <= k <= 36)

    profile["as_of_draw_date"] = draw_date
    profile["generated_at"] = datetime.now().strftime("%Y-%m-%d")
    profile["draw_count"] = draw_count
    profile["sample_count"] = total
    profile["digit_sum"].update({
        "min": min(sums),
        "max": max(sums),
        "mean": round(avg_sum, 3),
        "pct_20_34": round(100 * in_20_34 / total, 2),
        "pct_18_36": round(100 * in_18_36 / total, 2),
        "histogram": {str(k): sums[k] for k in sorted(sums)},
    })
    profile["exact_6d_repeats"]["unique_seen"] = len(history)
    profile["exact_6d_repeats"]["seen_ge_2"] = sum(1 for v in history.values() if len(v) >= 2)
    profile["exact_6d_repeats"]["seen_ge_3"] = sum(1 for v in history.values() if len(v) >= 3)
    profile["exact_6d_repeats"]["seen_ge_4"] = sum(1 for v in history.values() if len(v) >= 4)

    with open(PROFILE_PATH, "w", encoding="utf-8") as f:
        json.dump(profile, f, ensure_ascii=False, indent=2)

    print(f"อัปเดตสำเร็จ: งวด {draw_date} (+{len(new_numbers)} รางวัล -> รวม {draw_count} งวด / {total:,} แถว)")


if __name__ == "__main__":
    main()
