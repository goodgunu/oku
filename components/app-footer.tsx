"use client";

import Link from "next/link";
import { NAV_FORWARD } from "@/lib/motion";

const LINK = "inline-flex min-h-11 items-center px-2 text-sm font-bold text-ink underline underline-offset-4";

/** ログイン後（一覧画面）の下に出す小さなフッター。トップページのフッターと同じリンクを並べる */
export function AppFooter() {
  return (
    <footer className="border-t-2 border-[#ffdc00] pt-3">
      <nav className="-mx-2 flex flex-wrap" aria-label="規約とお問い合わせ">
        <Link href="/faq" transitionTypes={[NAV_FORWARD]} className={LINK}>
          よくある質問・料金
        </Link>
        <Link href="/contact" transitionTypes={[NAV_FORWARD]} className={LINK}>
          お問い合わせ
        </Link>
        <Link href="/privacy" transitionTypes={[NAV_FORWARD]} className={LINK}>
          プライバシーポリシー
        </Link>
        <Link href="/terms" transitionTypes={[NAV_FORWARD]} className={LINK}>
          利用規約
        </Link>
      </nav>
    </footer>
  );
}
