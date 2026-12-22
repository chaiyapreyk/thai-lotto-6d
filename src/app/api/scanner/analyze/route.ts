import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import type { TicketDetection } from "@/lib/types";

const RequestSchema = z.object({
  imageBase64: z.string().min(100),
  mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]).default("image/jpeg"),
});

const OcrResponseSchema = z.object({
  tickets: z.array(
    z.object({
      number_6d: z.string(),
      box_2d: z.tuple([z.number(), z.number(), z.number(), z.number()]),
      is_bundle: z.boolean().optional(),
    })
  ),
});

const OCR_MODEL = "gemini-3.5-flash-lite";
const DECISION_MODEL = "gemini-decision-2";
const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB

// Simple best-effort per-instance cooldown (pair with Cloudflare WAF rate limit in prod)
const ipLastHit = new Map<string, number>();

export async function POST(req: NextRequest) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          "ยังไม่ได้ตั้งค่า GEMINI_API_KEY ในไฟล์ .env.local — สามารถกด 'ลองแผงตัวอย่าง' หรือใช้หน้า 'เช็กเลข -> วางหลายใบ' แทนได้ฟรีทันที",
      },
      { status: 503 }
    );
  }

  const ip =
    req.headers.get("cf-connecting-ip") ??
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "local";
  const now = Date.now();
  const last = ipLastHit.get(ip) ?? 0;
  if (now - last < 3000) {
    return NextResponse.json(
      { error: "กรุณารอสักครู่ (อย่างน้อย 3 วินาทีต่อการสแกน 1 ครั้ง เพื่อประหยัดโควต้าฟรี)" },
      { status: 429 }
    );
  }
  ipLastHit.set(ip, now);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "รูปแบบข้อมูลไม่ถูกต้อง" }, { status: 400 });
  }

  const parsed = RequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "ข้อมูลรูปภาพไม่ถูกต้อง" }, { status: 400 });
  }

  const { imageBase64, mimeType } = parsed.data;
  const approxBytes = Math.floor((imageBase64.length * 3) / 4);
  if (approxBytes > MAX_IMAGE_BYTES) {
    return NextResponse.json({ error: "ขนาดรูปภาพต้องไม่เกิน 2 MB" }, { status: 413 });
  }

  const ai = new GoogleGenAI({ apiKey });

  // Step 1: Vision OCR + Bounding Box with gemini-3.5-flash-lite
  const ocrStart = Date.now();
  let rawTickets: z.infer<typeof OcrResponseSchema>["tickets"] = [];
  try {
    const ocrRes = await ai.models.generateContent({
      model: OCR_MODEL,
      contents: [
        {
          role: "user",
          parts: [
            { inlineData: { data: imageBase64, mimeType } },
            {
              text: [
                "Read EVERY visible 6-digit Thai lottery ticket number on this board/stall.",
                "Return JSON strictly matching: {\"tickets\":[{\"number_6d\":\"123456\",\"box_2d\":[ymin,xmin,ymax,xmax],\"is_bundle\":false}]}",
                "Rules:",
                "- Preserve leading zeros (always 6 ASCII digits).",
                "- box_2d must be normalized integers in 0..1000 covering the ticket face/number area.",
                "- Set is_bundle=true if stacked/clipped together as a multi-ticket bundle (สลากชุด), otherwise false.",
                "- Do not invent numbers that are not visible.",
              ].join("\n"),
            },
          ],
        },
      ],
      config: {
        responseMimeType: "application/json",
        temperature: 0,
      },
    });

    const text = ocrRes.text ?? "{}";
    const json = JSON.parse(text);
    const validated = OcrResponseSchema.safeParse(json);
    if (!validated.success) {
      return NextResponse.json(
        { error: "OCR คืนข้อมูลไม่ตรงรูปแบบ กรุณาถ่ายภาพใหม่ให้สว่างและตรงขึ้น" },
        { status: 502 }
      );
    }
    rawTickets = validated.data.tickets;
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes("429") || msg.toLowerCase().includes("quota")) {
      return NextResponse.json(
        { error: "โควต้าฟรีของ Gemini API เต็มชั่วคราว (429) — กรุณารอสักครู่หรือใช้โหมดวางเลขเอง" },
        { status: 429 }
      );
    }
    return NextResponse.json({ error: `เรียก OCR ไม่สำเร็จ: ${msg}` }, { status: 502 });
  }
  const latencyOcrMs = Date.now() - ocrStart;

  // Normalize & strictly validate 6-digit numbers and normalized box_2d
  const tickets: TicketDetection[] = rawTickets
    .map((t, idx): TicketDetection | null => {
      const num = t.number_6d.replace(/\D/g, "");
      if (!/^\d{6}$/.test(num)) return null;
      const [y1, x1, y2, x2] = t.box_2d.map((v) => Math.max(0, Math.min(1000, Math.round(v))));
      if (y2 <= y1 || x2 <= x1) return null;
      return {
        id: `scan-${idx}-${num}`,
        number6d: num,
        box2d: [y1, x1, y2, x2],
        isBundle: Boolean(t.is_bundle),
        visualStatus: "unverified",
      };
    })
    .filter((x): x is TicketDetection => x !== null)
    .slice(0, 80); // Keep batch size friendly for free-tier TPM

  if (tickets.length === 0) {
    return NextResponse.json(
      { error: "ไม่พบเลขสลาก 6 หลักที่ชัดเจนในภาพ กรุณาถ่ายใกล้ขึ้นและหลีกเลี่ยงแสงสะท้อน" },
      { status: 422 }
    );
  }

  // Step 2: Parallel visual verification with gemini-decision-2 (graceful fallback if unavailable)
  const decStart = Date.now();
  let latencyDecisionMs: number | undefined;
  let decisionModelUsed: string = DECISION_MODEL;

  try {
    const questions: Record<
      string,
      | { type: "noul"; instructions: string }
      | { type: "score"; instructions: string; criteria: string[] }
    > = {};

    tickets.forEach((t, i) => {
      const boxStr = `[${t.box2d.join(", ")}]`;
      questions[`unreadable_${i}`] = {
        type: "noul",
        instructions: `Look at the Thai lottery ticket located at normalized box [ymin,xmin,ymax,xmax]=${boxStr} (OCR read "${t.number6d}"). Is the 6-digit number blurry, out of focus, or glare-washed enough that a digit could easily be misread?`,
      };
      questions[`occluded_${i}`] = {
        type: "noul",
        instructions: `In box ${boxStr} (ticket "${t.number6d}"), is any digit blocked or occluded by a price sticker, finger, shadow, clip, or another ticket?`,
      };
      questions[`bundle_${i}`] = {
        type: "noul",
        instructions: `In box ${boxStr}, does this appear to be a multi-ticket stacked bundle (สลากชุด) rather than a single ticket?`,
      };
      questions[`legibility_${i}`] = {
        type: "score",
        instructions: `Rate the 6-digit printed legibility inside box ${boxStr} ("${t.number6d}").`,
        criteria: [
          "0: Unreadable or severely obscured",
          "1: Partially readable; user should verify digits manually",
          "2: Crisp and unambiguously readable across all 6 digits",
        ],
      };
    });

    const decRes = await ai.decisions.create({
      model: DECISION_MODEL,
      input: [
        { type: "image", data: imageBase64, mime_type: mimeType },
        {
          type: "text",
          text: "Evaluate the visual legibility, occlusion, and bundle status of each ticket bounding box on this Thai lottery board (coordinates normalized 0..1000 as [ymin,xmin,ymax,xmax]).",
        },
      ],
      questions,
    });

    const answers = decRes.answers ?? {};
    tickets.forEach((t, i) => {
      const un = answers[`unreadable_${i}`];
      const oc = answers[`occluded_${i}`];
      const bd = answers[`bundle_${i}`];
      const lg = answers[`legibility_${i}`];

      const pUn = un && un.type === "noul" ? un.noul : 0;
      const pOc = oc && oc.type === "noul" ? oc.noul : 0;
      const pBd = bd && bd.type === "noul" ? bd.noul : 0;
      const sLg = lg && lg.type === "score" ? lg.score : 1.5;

      t.probUnreadable = Number(pUn.toFixed(3));
      t.probOccluded = Number(pOc.toFixed(3));
      t.probBundle = Number(pBd.toFixed(3));
      t.legibilityScore = Number(sLg.toFixed(2));
      if (pBd >= 0.65) t.isBundle = true;

      if (sLg < 0.7 || pUn > 0.75) {
        t.visualStatus = "blur";
      } else if (sLg < 1.4 || pUn >= 0.4 || pOc >= 0.4) {
        t.visualStatus = "check";
      } else {
        t.visualStatus = "verified";
      }
    });

    latencyDecisionMs = Date.now() - decStart;
  } catch {
    // Graceful fallback: keep OCR tickets marked as unverified
    decisionModelUsed = "unavailable-fallback";
    tickets.forEach((t) => {
      t.visualStatus = "check";
    });
  }

  return NextResponse.json({
    ocrModel: OCR_MODEL,
    decisionModel: decisionModelUsed,
    latencyOcrMs,
    latencyDecisionMs,
    tickets,
  });
}
