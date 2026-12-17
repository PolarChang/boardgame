import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { SITE_DESCRIPTION, SITE_TITLE } from "@/lib/site-metadata";

export const alt = SITE_TITLE;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpenGraphImage() {
  const font = await readFile(join(/* turbopackIgnore: true */ process.cwd(), "src/assets/site-share-tc.otf"));
  return new ImageResponse(
    <div style={{ display: "flex", width: "100%", height: "100%", background: "#2d1e16", padding: 48, color: "#f7ebd4", fontFamily: "Share TC" }}>
      <div style={{ display: "flex", width: "100%", flexDirection: "column", justifyContent: "center", border: "2px solid #f8cb83", padding: 58 }}>
        <div style={{ display: "flex", color: "#f8cb83", fontSize: 55, marginBottom: 22 }}>拾</div>
        <div style={{ display: "flex", fontSize: 56 }}>{SITE_TITLE}</div>
        <div style={{ display: "flex", fontSize: 33, marginTop: 24 }}>{SITE_DESCRIPTION}</div>
      </div>
    </div>,
    { ...size, fonts: [{ name: "Share TC", data: font, weight: 400 }] },
  );
}
