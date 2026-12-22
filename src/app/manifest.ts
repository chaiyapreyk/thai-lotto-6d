import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Lotto6D — สถิติ 6 หลัก & AI Stall Scanner",
    short_name: "Lotto6D",
    description:
      "วิเคราะห์สถิติสลากกินแบ่งรัฐบาล 6 หลัก รางวัลที่ 1–5 และสแกนแผงสลากแบบฟรี Zero-DB",
    start_url: "/",
    display: "standalone",
    background_color: "#f6f4ee",
    theme_color: "#0f5c4a",
    lang: "th",
    icons: [
      {
        src: "/favicon.ico",
        sizes: "any",
        type: "image/x-icon",
      },
    ],
  };
}
