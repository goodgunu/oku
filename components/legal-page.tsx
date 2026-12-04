import Link from "next/link";
import { NAV_FORWARD } from "@/lib/motion/shared";
import { LEGAL_UPDATED } from "@/lib/legal";

export function LegalPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Link
          href="/"
          className="inline-flex h-8 items-center rounded-full border border-border bg-card px-3.5 text-xs font-bold text-ink hover:bg-background"
        >
          ← トップへ戻る
        </Link>
        <span className="text-xs text-muted">最終更新日: {LEGAL_UPDATED}</span>
      </div>
      <div className="space-y-5 rounded-2xl border border-border bg-card p-5 text-sm leading-7 text-ink shadow-xs sm:p-7">
        <h1 className="text-xl font-bold text-ink sm:text-2xl">{title}</h1>
        {children}
      </div>
      <nav
        aria-label="関連ページ"
        className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 border-t border-border pt-4 text-xs font-bold text-muted"
      >
        <Link href="/faq" transitionTypes={[NAV_FORWARD]} className="hover:text-ink hover:underline">よくある質問・料金</Link>
        <Link href="/contact" transitionTypes={[NAV_FORWARD]} className="hover:text-ink hover:underline">お問い合わせ</Link>
        <Link href="/privacy" transitionTypes={[NAV_FORWARD]} className="hover:text-ink hover:underline">プライバシーポリシー</Link>
        <Link href="/terms" transitionTypes={[NAV_FORWARD]} className="hover:text-ink hover:underline">利用規約</Link>
      </nav>
    </div>
  );
}

export function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="font-bold">{title}</h2>
      <div className="space-y-2 text-ink/80">{children}</div>
    </section>
  );
}
