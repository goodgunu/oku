import type { Metadata } from "next";
import Link from "next/link";
import { canonicalMetadata } from "@/components/json-ld";
import { LegalPage, Section } from "@/components/legal-page";
import { CONTACT_EMAIL, OPERATOR_NAME } from "@/lib/legal";

export const metadata: Metadata = {
  title: "お問い合わせ・運営者情報",
  description: "おくの運営者情報、お問い合わせ方法、返信の目安をご案内しています。",
  ...canonicalMetadata("/contact"),
  openGraph: {
    url: "/contact",
  },
};

function mailtoHref(subject: string, body: string): string {
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

const CONTACT_TEMPLATES = [
  {
    title: "不具合・保存できないURLの報告",
    note: "対象URLや症状を添えていただけると調査が早くなります。",
    subject: "【おく】不具合・保存できないURLの報告",
    body: "・対象の出品URL：\n・利用している端末／ブラウザ（例：iPhone Safari、LINE内ブラウザ）：\n・起きたこと：\n",
  },
  {
    title: "アカウント削除・退会のご依頼",
    note: "保存データの一括削除はログイン後の画面から行えます。ログインそのものも消したいときにご利用ください。ご本人確認のうえ対応します。",
    subject: "【おく】アカウント削除（退会）のお願い",
    body: "・ログイン方法（LINE／Google／Yahoo! JAPAN ID／X／メール）：\n・登録メールアドレスまたはLINE表示名：\n・削除希望の内容（アカウント全削除／共有ページの削除など）：\n",
  },
  {
    title: "その他のご質問・ご要望",
    note: "機能のご要望やサービスについてのご質問はこちらからどうぞ。",
    subject: "【おく】お問い合わせ",
    body: "・お問い合わせ内容：\n",
  },
] as const;

export default function ContactPage() {
  return (
    <LegalPage title="お問い合わせ・運営者情報">
      <p>
        「おく」に関する不具合のご報告、ログインの削除依頼、ご要望などはメールにて受け付けています。保存データの書き出しや一括削除は、ログイン後の画面からご自身で行えます。
        よくある質問は{" "}
        <Link href="/faq" className="font-bold underline decoration-[#ffdc00] decoration-2 underline-offset-2">
          よくある質問・料金と保存期間
        </Link>{" "}
        にもまとめていますので、あわせてご確認ください。
      </p>

      <Section title="お問い合わせ方法と対応目安">
        <div className="rounded-xl border border-border bg-[#FAF7F2] p-4 text-xs leading-6 text-ink">
          <p className="font-bold">対応目安：原則 2〜3営業日以内にお返事します</p>
          <p className="mt-1 text-muted">
            個人運営のため、内容や時間帯によっては数日いただく場合があります。送信フォームは設けておらず、下のボタンから普段お使いのメールアプリを起動してご連絡いただく形です。
          </p>
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {CONTACT_TEMPLATES.map((tpl) => (
            <div key={tpl.title} className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-background p-4">
              <div>
                <h3 className="text-sm font-bold text-ink">{tpl.title}</h3>
                <p className="mt-1 text-xs leading-5 text-muted">{tpl.note}</p>
              </div>
              <a
                href={mailtoHref(tpl.subject, tpl.body)}
                className="inline-flex h-10 items-center justify-center rounded-full bg-[#ffdc00] px-4 text-xs font-extrabold text-black shadow-2xs hover:bg-[#f5c400]"
              >
                メールを作成する
              </a>
            </div>
          ))}
        </div>

        <p className="pt-2 text-xs text-muted">
          メールアプリが起動しない場合は、直接{" "}
          <a
            href={`mailto:${CONTACT_EMAIL}`}
            className="font-bold text-ink underline decoration-[#ffdc00] decoration-2 underline-offset-2"
          >
            {CONTACT_EMAIL}
          </a>{" "}
          あてにお送りください。
        </p>
      </Section>

      <Section title="運営者情報">
        <dl className="divide-y divide-border rounded-xl border border-border bg-background px-4 text-xs sm:text-sm">
          <div className="grid gap-1 py-3 sm:grid-cols-[140px_1fr]">
            <dt className="font-bold text-muted">サービス名</dt>
            <dd className="text-ink">おく（個人向け出品アーカイブ・比較メモ）</dd>
          </div>
          <div className="grid gap-1 py-3 sm:grid-cols-[140px_1fr]">
            <dt className="font-bold text-muted">運営者</dt>
            <dd className="text-ink">{OPERATOR_NAME}（個人運営）</dd>
          </div>
          <div className="grid gap-1 py-3 sm:grid-cols-[140px_1fr]">
            <dt className="font-bold text-muted">連絡先メール</dt>
            <dd className="text-ink">
              <a
                href={`mailto:${CONTACT_EMAIL}`}
                className="font-bold underline decoration-[#ffdc00] decoration-2 underline-offset-2"
              >
                {CONTACT_EMAIL}
              </a>
            </dd>
          </div>
          <div className="grid gap-1 py-3 sm:grid-cols-[140px_1fr]">
            <dt className="font-bold text-muted">利用料金</dt>
            <dd className="text-ink">無料（現在、有料プランや課金機能はありません）</dd>
          </div>
          <div className="grid gap-1 py-3 sm:grid-cols-[140px_1fr]">
            <dt className="font-bold text-muted">対象サイト</dt>
            <dd className="text-ink">ヤフオク！・メルカリ・Yahoo!フリマ（PayPayフリマ）・ジモティー（※各サイトの公式サービスではありません）</dd>
          </div>
          <div className="grid gap-1 py-3 sm:grid-cols-[140px_1fr]">
            <dt className="font-bold text-muted">関連ページ</dt>
            <dd className="flex flex-wrap gap-3 text-ink">
              <Link href="/faq" className="font-bold underline decoration-[#ffdc00] decoration-2 underline-offset-2">
                よくある質問・料金
              </Link>
              <Link href="/privacy" className="font-bold underline decoration-[#ffdc00] decoration-2 underline-offset-2">
                プライバシーポリシー
              </Link>
              <Link href="/terms" className="font-bold underline decoration-[#ffdc00] decoration-2 underline-offset-2">
                利用規約
              </Link>
            </dd>
          </div>
        </dl>
      </Section>
    </LegalPage>
  );
}
