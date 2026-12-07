import { Suspense } from "react";
import type { Metadata } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import { AuthNotice } from "@/components/auth-notice";
import { SiteHeader } from "@/components/site-header";
import { clerkEnabled } from "@/lib/account";
import { MotionBoot } from "@/lib/motion/motion-boot";
import { NavProgress } from "@/lib/motion/nav-progress";
import { PageTransition } from "@/lib/motion/page-transition";
import { ToastHost } from "@/lib/motion/toast";
import { BackToTop } from "@/lib/motion/back-to-top";
import { ScrollTint } from "@/lib/motion/scroll-tint";
import { BackToTopGuard } from "@/components/back-to-top-guard";
import { JsonLd, buildSiteJsonLd } from "@/components/json-ld";
import { CONTACT_EMAIL, OPERATOR_NAME } from "@/lib/legal";
import { themeScript } from "@/lib/theme/theme-script";
import "./globals.css";
import "@/lib/motion/motion.css";
import "./theme-dark.css";

const SITE_URL = "https://oku-bice.vercel.app";
const SITE_TITLE = "おく｜気になった出品を、消える前に残す";
const SITE_DESCRIPTION =
  "ヤフオク・メルカリ・PayPayフリマ・ジモティーの出品を、落札や掲載終了で消える前に自分のアカウントへ残すメモ。URLを貼るか、LINEの「おく」に送るだけ。お気に入りに登録した出品の値下げや終了はLINEでお知らせします。";

const SITE_JSON_LD = buildSiteJsonLd({
  name: OPERATOR_NAME,
  url: SITE_URL,
  email: CONTACT_EMAIL,
  logo: `${SITE_URL}/icon.png`,
  description: SITE_DESCRIPTION,
  publisher: { name: OPERATOR_NAME, url: SITE_URL },
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: SITE_TITLE,
    template: "%s · おく",
  },
  description: SITE_DESCRIPTION,
  openGraph: {
    type: "website",
    locale: "ja_JP",
    siteName: "おく",
    url: "/",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
  },
  icons: {
    icon: [{ url: "/favicon.png", type: "image/png" }, { url: "/icon.png", type: "image/png" }],
    apple: "/apple-icon.png",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const enabled = clerkEnabled();
  const inner = (
    <>
      <Suspense fallback={null}>
        <NavProgress />
      </Suspense>
      <AuthNotice />
      <SiteHeader />
      <div className="site-shell mx-auto flex min-h-[calc(100vh-4rem)] max-w-4xl flex-col px-4 py-6 sm:px-6 sm:py-8">
        <main className="min-w-0 w-full flex-1">
          <PageTransition>{children}</PageTransition>
        </main>
      </div>
      <ToastHost />
      {/* スクロールで画面の色味がほんの少し黄色寄りに（重ねた層の opacity だけ。JS なし） */}
      <ScrollTint from="#ffdc00" to="#ffb800" max={0.035} layer="front" />
      <BackToTopGuard />
      <BackToTop
        style={
          {
            "--motion-totop-bottom": "84px",
            "--motion-totop-bg": "#0f1419",
            "--motion-totop-fg": "#ffdc00",
          } as import("react").CSSProperties
        }
      />
    </>
  );
  return (
    <html lang="ja" className="h-full antialiased" suppressHydrationWarning>
      <body className="min-h-full overflow-x-hidden bg-background text-foreground">
        {/* 表示テーマ（ダーク）を最初の描画の前に決める。白い画面が一瞬出ないように */}
        <script dangerouslySetInnerHTML={{ __html: themeScript("oku-theme") }} />
        <JsonLd data={SITE_JSON_LD} />
        <MotionBoot />
        {enabled ? (
          <ClerkProvider
            signInUrl="/"
            signUpUrl="/"
            signInForceRedirectUrl="/"
            signUpForceRedirectUrl="/"
            signInFallbackRedirectUrl="/"
            signUpFallbackRedirectUrl="/"
          >
            {inner}
          </ClerkProvider>
        ) : (
          inner
        )}
      </body>
    </html>
  );
}
