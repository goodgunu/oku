import type { Metadata } from "next";
import Link from "next/link";
import { canonicalMetadata } from "@/components/json-ld";
import { LegalPage, Section } from "@/components/legal-page";
import { CONTACT_EMAIL, OPERATOR_NAME } from "@/lib/legal";

export const metadata: Metadata = {
  title: "利用規約",
  description: "おくの利用規約です。サービスの内容、著作権、禁止事項、免責事項などを定めています。",
  ...canonicalMetadata("/terms"),
  openGraph: {
    url: "/terms",
  },
};

export default function TermsPage() {
  return (
    <LegalPage title="利用規約">
      <p>
        この利用規約（以下「本規約」）は、{OPERATOR_NAME}（以下「運営者」）が提供するWebサービス「おく」（以下「本サービス」）の利用条件を定めるものです。本サービスをご利用いただくことで、本規約に同意したものとみなします。
      </p>

      <Section title="第1条（サービスの内容）">
        <p>
          本サービスは、ヤフオク！・メルカリ・Yahoo!フリマ（PayPayフリマ）・ジモティー等の出品ページ情報を、利用者が個人的な控え・比較検討メモとして保存・管理するためのツールです。本サービスは各プラットフォームの公式サービスではありません。
        </p>
      </Section>

      <Section title="第2条（アカウントとログイン）">
        <p>
          利用者は、LINE・Google・Yahoo! JAPAN ID・X・メールアドレス等のログイン手段を用いて本サービスを利用できます。アカウントおよび認証情報の管理は利用者自身の責任で行うものとし、第三者への譲渡・貸与はできません。
        </p>
      </Section>

      <Section title="第3条（著作権と保存データの扱い）">
        <p>
          保存された出品ページの文章・画像等の著作権およびその他の権利は、元の出品者または各プラットフォーム運営者に帰属します。本サービスは私的使用の範囲での控え・比較検討を目的としており、保存データを権利者の許諾なく商用利用・無断転載・再配布することはできません。
        </p>
      </Section>

      <Section title="第4条（共有機能の利用）">
        <p>
          利用者が共有リンクを作成した場合、当該URLを知る第三者が対象出品の情報・写真を閲覧できる状態になります（利用者のメモ・出品者名は含まれません）。共有リンクの管理および共有範囲の判断は利用者の責任で行うものとします。
        </p>
      </Section>

      <Section title="第5条（禁止事項）">
        <ul className="list-disc space-y-1 pl-5">
          <li>法令または公序良俗に反する行為、第三者の著作権・プライバシーその他の権利を侵害する行為。</li>
          <li>本サービスまたは対象サイトに過度な負荷をかける連続アクセス、自動ツールによる大量取得・不正なスクレイピング。</li>
          <li>保存データの商用目的での再配布・転売、または本サービスの運営を妨害する行為。</li>
          <li>不正アクセスや他者になりすましての利用。</li>
        </ul>
      </Section>

      <Section title="第6条（サービスの変更・停止・終了）">
        <p>
          運営者は、システム保守、外部サービスの仕様変更、障害対応その他やむを得ない事情により、事前の通知なく本サービスの全部または一部を変更・一時停止・終了することがあります。
        </p>
      </Section>

      <Section title="第7条（免責事項）">
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            対象サイトの仕様変更・アクセス制限・出品削除等により、価格・写真・終了状態などの一部または全部が取得・更新できない場合があります。
          </li>
          <li>
            巡回チェックおよびLINE通知はベストエフォートで提供しており、通信障害・外部API制限・メンテナンス等による<strong>通知の遅延・不達</strong>、またはこれに伴う購入機会の損失等について、運営者は責任を負いません。
          </li>
          <li>
            実際の購入・入札・取引条件は、必ず元の出品ページにてご自身で確認のうえ判断してください。
          </li>
          <li>
            本サービスの利用または利用不能により利用者に生じた損害について、運営者に故意または重過失がある場合を除き、一切の責任を負いません。
          </li>
        </ul>
      </Section>

      <Section title="第8条（規約の変更・準拠法・お問い合わせ）">
        <p>
          運営者は、必要に応じて本規約を改定できるものとします。改定後の規約は本サービス上に掲示した時点から効力を生じます。本規約の解釈には日本法を適用します。個人情報の取り扱いは{" "}
          <Link href="/privacy" className="font-bold underline decoration-[#ffdc00] decoration-2 underline-offset-2">
            プライバシーポリシー
          </Link>{" "}
          をご確認ください。
        </p>
        <p>
          お問い合わせ先：{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} className="font-bold underline decoration-[#ffdc00] decoration-2 underline-offset-2">
            {CONTACT_EMAIL}
          </a>
        </p>
      </Section>
    </LegalPage>
  );
}
