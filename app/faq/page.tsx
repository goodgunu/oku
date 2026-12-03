import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd, buildFaqJsonLd, canonicalMetadata } from "@/components/json-ld";
import { LegalPage, Section } from "@/components/legal-page";
import { CONTACT_EMAIL } from "@/lib/legal";

export const metadata: Metadata = {
  title: "よくある質問・料金と保存期間",
  description: "おくの料金、保存件数・保存期間、対応するURL、通知の止め方、退会・データ削除、写真の扱いについて。",
  ...canonicalMetadata("/faq"),
  openGraph: {
    url: "/faq",
  },
};

const FAQ_JSON_LD_ITEMS = [
  {
    question: "料金はかかりますか？",
    answer: "無料です。現在、有料プランや課金機能はありません。LINE連携・保存・毎朝のチェックまで無料で使えます。",
  },
  {
    question: "保存できる件数に上限はありますか？",
    answer: "出品件数の上限は設けていません。写真は1出品あたり最大20枚（1枚10MBまで、メルカリは最大10枚）、価格履歴は直近90件まで記録します。",
  },
  {
    question: "保存期間はどのくらいですか？",
    answer: "自動削除の期限は設けていません。元の出品が終わったり消えたりしても、ご自身で削除するまで残ります。",
  },
  {
    question: "どのサイトのURLに対応していますか？",
    answer: "ヤフオク！、メルカリ、Yahoo!フリマ（PayPayフリマ）、ジモティーの4サイトの出品ページURLに対応しています。",
  },
  {
    question: "LINE通知を止めることはできますか？",
    answer: "特定の出品だけ止めたい場合はお気に入り（♥）を外してください。まとめて止めたい場合はLINE公式アカウントの通知オフまたはブロックで止められます。",
  },
  {
    question: "退会やデータ削除はどうすればよいですか？",
    answer: "出品ごとの削除は一覧・詳細ページの「消す」からすぐに行えます。アカウント全体の削除をご希望の場合はお問い合わせメールまでご連絡ください。",
  },
] as const;

export default function FaqPage() {
  return (
    <>
      <JsonLd data={buildFaqJsonLd(FAQ_JSON_LD_ITEMS, { url: "https://oku-bice.vercel.app/faq" })} />
      <LegalPage title="よくある質問・料金と保存期間">
      <p>
        「おく」の料金や保存の仕組み、よくいただく質問を現行の仕様どおりにまとめています。
      </p>

      <Section title="料金・保存件数・保存期間">
        <dl className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-border bg-[#FAF7F2] p-3.5">
            <dt className="text-xs font-bold text-muted">料金</dt>
            <dd className="mt-1 text-sm font-bold text-ink">無料</dd>
            <p className="mt-1 text-xs leading-5 text-muted">
              現在、有料プランや課金機能はありません。LINE連携・保存・毎朝のチェックまで無料で使えます。
            </p>
          </div>
          <div className="rounded-xl border border-border bg-[#FAF7F2] p-3.5">
            <dt className="text-xs font-bold text-muted">保存できる件数の上限</dt>
            <dd className="mt-1 text-sm font-bold text-ink">上限の制限なし</dd>
            <p className="mt-1 text-xs leading-5 text-muted">
              出品件数の上限は設けていません。写真は1出品あたり最大20枚（1枚10MBまで、メルカリは最大10枚）、価格履歴は直近90件まで記録します。
            </p>
          </div>
          <div className="rounded-xl border border-border bg-[#FAF7F2] p-3.5">
            <dt className="text-xs font-bold text-muted">保存期間</dt>
            <dd className="mt-1 text-sm font-bold text-ink">削除するまで残ります</dd>
            <p className="mt-1 text-xs leading-5 text-muted">
              自動削除の期限は設けていません。元の出品が終わったり消えたりしても、ご自身で「消す」操作をするまで残ります。
            </p>
          </div>
        </dl>
      </Section>

      <Section title="対応しているURLの形式">
        <p>次の4サイトの出品ページURLに対応しています。LINEで共有したときの紹介文が混ざっていても、中のURLを自動で読み取ります。</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <strong>ヤフオク！</strong>：<code className="break-all">https://auctions.yahoo.co.jp/jp/auction/...</code>、
            <code className="break-all">https://page.auctions.yahoo.co.jp/jp/auction/...</code>（オークションID単体も対応）
          </li>
          <li>
            <strong>メルカリ</strong>：<code className="break-all">https://jp.mercari.com/item/...</code>
          </li>
          <li>
            <strong>Yahoo!フリマ（PayPayフリマ）</strong>：<code className="break-all">https://paypayfleamarket.yahoo.co.jp/item/...</code>
          </li>
          <li>
            <strong>ジモティー</strong>：<code className="break-all">https://jmty.jp/...</code>
          </li>
        </ul>
      </Section>

      <Section title="通知の止め方">
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            <strong>特定の出品だけ止めたいとき</strong>：一覧または詳細ページでお気に入り（♥）を外すと、毎朝7時ごろのLINE通知の対象から外れます（価格の記録自体は残ります）。
          </li>
          <li>
            <strong>LINE通知をまとめて止めたいとき</strong>：LINEの公式アカウント「おく」のトーク設定で通知オフにするか、ブロックすると届かなくなります。ブロックしてもアカウント内の保存データは消えません。
          </li>
        </ul>
      </Section>

      <Section title="退会とデータの削除">
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            <strong>出品ごとに消す</strong>：一覧または詳細ページの「消す」を押すと、その出品のデータと保存済みの写真はすぐに削除されます。
          </li>
          <li>
            <strong>アカウントと全データを消す（退会）</strong>：現在アプリ内に退会専用ボタンはないため、アカウントごとの削除をご希望の場合は{" "}
            <a href={`mailto:${CONTACT_EMAIL}`} className="font-bold underline decoration-[#ffdc00] decoration-2 underline-offset-2">
              {CONTACT_EMAIL}
            </a>{" "}
            までご連絡ください。ご本人確認のうえ、保存データを削除します（詳細は{" "}
            <Link href="/privacy" className="font-bold underline decoration-[#ffdc00] decoration-2 underline-offset-2">
              プライバシーポリシー
            </Link>
            ）。
          </li>
        </ul>
      </Section>

      <Section title="写真の扱い">
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            保存時に元ページの写真をおく専用ストレージ（Cloudflare R2）へコピーするため、元の出品ページが削除されても写真を見返せます（1出品あたり最大20枚）。
          </li>
          <li>
            保存した写真やメモはご自身のアカウント専用で、外部には公開されません。
          </li>
          <li>
            「共有」から共有ページを作った場合は、選んだ写真と出品情報だけが表示されます。自分のメモと出品者名は載りません。
          </li>
        </ul>
      </Section>
      </LegalPage>
    </>
  );
}
