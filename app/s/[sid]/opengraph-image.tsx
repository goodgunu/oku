import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { getShare, getSharePhoto } from "@/lib/store";

export const runtime = "nodejs";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

async function loadJapaneseFont(text: string, fallbackFont: Buffer): Promise<ArrayBuffer | Buffer> {
  try {
    const unique = Array.from(new Set(text)).join("").slice(0, 220);
    const cssRes = await fetch(
      `https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@700&text=${encodeURIComponent(unique)}`,
      {
        headers: {
          "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
        },
        signal: AbortSignal.timeout(2500),
      },
    );
    if (cssRes.ok) {
      const css = await cssRes.text();
      const match = css.match(/src:\s*url\((https:[^)]+)\)\s*format\(['"](?:opentype|truetype|woff2?)['"]\)/i);
      if (match?.[1]) {
        const fontRes = await fetch(match[1], { signal: AbortSignal.timeout(2500) });
        if (fontRes.ok) return await fontRes.arrayBuffer();
      }
    }
  } catch {
    /* fallback to bundled subset font */
  }
  return fallbackFont;
}

export default async function ShareOpengraphImage({ params }: { params: Promise<{ sid: string }> }) {
  const { sid } = await params;
  const root = process.cwd();
  const [share, fallbackFont, wordmark] = await Promise.all([
    getShare(sid),
    readFile(path.join(root, "assets/og-font.otf")),
    readFile(path.join(root, "public/wordmark.png")),
  ]);

  const wordmarkSrc = `data:image/png;base64,${wordmark.toString("base64")}`;

  if (!share) {
    return new ImageResponse(
      (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            alignItems: "center",
            background: "#ffdc00",
            color: "#111111",
            fontFamily: "NotoSansJP",
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={wordmarkSrc} width={220} height={87} alt="" />
          <div style={{ marginTop: 28, fontSize: 40, fontWeight: 700 }}>気になった出品を、消える前に残す。</div>
        </div>
      ),
      {
        ...size,
        fonts: [{ name: "NotoSansJP", data: fallbackFont, weight: 700, style: "normal" }],
      },
    );
  }

  const { listing } = share;
  const statusLabel =
    listing.availability === "ended" ? "掲載終了" : listing.availability === "live" ? "出品中" : "保存済み";
  const titleText = listing.name.length > 54 ? `${listing.name.slice(0, 53)}…` : listing.name;
  const priceText = listing.price || "—";
  const priceHeading = listing.priceLabel || "価格";
  const metaChips = [listing.condition, listing.shipping, listing.prefecture].filter(Boolean).slice(0, 3);

  let photoSrc: string | null = null;
  if (listing.photoCount > 0) {
    try {
      const photo = await getSharePhoto(share.id, listing.coverIndex ?? 0);
      if (photo) {
        const buf = Buffer.from(await new Response(photo.body as BodyInit).arrayBuffer());
        if (buf.length > 0 && buf.length <= 2_500_000) {
          const mime = photo.contentType || "image/jpeg";
          photoSrc = `data:${mime};base64,${buf.toString("base64")}`;
        }
      }
    } catch {
      /* ignore missing photo */
    }
  }

  const allText = [
    "おく",
    statusLabel,
    listing.sourceLabel,
    titleText,
    priceHeading,
    priceText,
    ...metaChips,
    "気になった出品を、消える前に残す。",
  ].join("");
  const fontData = await loadJapaneseFont(allText, fallbackFont);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          background: "#ffdc00",
          padding: 40,
          fontFamily: "NotoSansJP",
          color: "#111111",
        }}
      >
        <div
          style={{
            display: "flex",
            width: "100%",
            height: "100%",
            background: "#ffffff",
            borderRadius: 28,
            overflow: "hidden",
            boxShadow: "0 18px 40px rgba(0,0,0,0.14)",
          }}
        >
          {/* Left: photo */}
          <div
            style={{
              display: "flex",
              width: 470,
              height: "100%",
              background: "#f5f5f4",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            {photoSrc ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photoSrc} width={470} height={550} style={{ width: 470, height: 550, objectFit: "cover" }} alt="" />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={wordmarkSrc} width={180} height={71} alt="" />
            )}
          </div>

          {/* Right: details */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              flex: 1,
              padding: "36px 40px",
              justifyContent: "space-between",
            }}
          >
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span
                  style={{
                    display: "flex",
                    borderRadius: 999,
                    padding: "6px 16px",
                    fontSize: 20,
                    fontWeight: 700,
                    color: "#ffffff",
                    background: listing.availability === "ended" ? "#dc2626" : "#15803d",
                  }}
                >
                  {statusLabel}
                </span>
                <span
                  style={{
                    display: "flex",
                    borderRadius: 999,
                    padding: "6px 16px",
                    fontSize: 20,
                    fontWeight: 700,
                    background: "#fff8d6",
                    border: "2px solid #e5c200",
                    color: "#111111",
                  }}
                >
                  {listing.sourceLabel}
                </span>
              </div>

              <div
                style={{
                  marginTop: 22,
                  fontSize: 34,
                  lineHeight: 1.35,
                  fontWeight: 700,
                  color: "#111111",
                  wordBreak: "break-word",
                }}
              >
                {titleText}
              </div>

              <div style={{ display: "flex", alignItems: "baseline", gap: 14, marginTop: 28 }}>
                <span style={{ fontSize: 22, fontWeight: 700, color: "#57534e" }}>{priceHeading}</span>
                <span style={{ fontSize: 52, fontWeight: 700, color: "#111111" }}>{priceText}</span>
              </div>

              {metaChips.length > 0 && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 18 }}>
                  {metaChips.map((chip) => (
                    <span
                      key={chip}
                      style={{
                        display: "flex",
                        borderRadius: 999,
                        background: "#f5f5f4",
                        padding: "6px 14px",
                        fontSize: 18,
                        color: "#44403c",
                      }}
                    >
                      {chip}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                borderTop: "2px solid #f5f5f4",
                paddingTop: 18,
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={wordmarkSrc} width={116} height={46} alt="" />
              <span style={{ fontSize: 18, color: "#57534e", fontWeight: 700 }}>
                気になった出品を、消える前に残す。
              </span>
            </div>
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [{ name: "NotoSansJP", data: fontData, weight: 700, style: "normal" }],
    },
  );
}
