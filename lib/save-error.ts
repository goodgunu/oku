export type SaveErrorKind =
  | "empty"
  | "unsupported"
  | "not_found"
  | "gone"
  | "transient"
  | "too_large"
  | "parse"
  | "auth"
  | "network"
  | "generic";

export type SaveErrorExplain = {
  kind: SaveErrorKind;
  title: string;
  next: string;
};

/** 保存フォーム向け。失敗の理由と、次に試すことを短く揃える（404ページの文言は対象外） */
export function explainSaveError(message: string | null | undefined, httpStatus?: number): SaveErrorExplain {
  const text = (message || "").trim();
  const status = httpStatus ?? 0;
  if (!text || /URLを入れて/.test(text)) {
    return { kind: "empty", title: "出品ページのURLを入れてください。", next: "ヤフオク・メルカリ・PayPayフリマ・ジモティーの出品ページのURLを貼ってから、もう一度「おく」を押してください。" };
  }
  if (status === 401 || /ログイン/.test(text)) {
    return { kind: "auth", title: "保存するにはログインが必要です。", next: "ログインし直してから、もう一度試してください。" };
  }
  if (status === 404 || status === 410 || /見つかりません|削除された|削除済み|非公開/.test(text)) {
    return {
      kind: status === 410 || /削除|非公開/.test(text) ? "gone" : "not_found",
      title: text.split("\n")[0] || "出品ページが見つかりませんでした。",
      next: "URLが合っているか、元のページがまだ公開されているかを確かめてから、もう一度試してください。終了した出品でも、ページが残っていれば終了済みとして保存できます。",
    };
  }
  if (/対応しているサイト|出品ページURLを貼って/.test(text)) {
    return {
      kind: "unsupported",
      title: "対応しているサイトの出品ページURLを貼ってください。",
      next: "ヤフオク・メルカリ・PayPayフリマ・ジモティーの出品ページに対応しています。検索結果やお店のページではなく、1件の出品ページのURLを貼ってください。",
    };
  }
  if (/大きすぎ/.test(text)) {
    return { kind: "too_large", title: "ページが大きすぎて保存できませんでした。", next: "少し時間をおいてもう一度試すか、別の出品URLでお試しください。" };
  }
  if (status === 429 || status === 408 || status >= 500 || /今は取得|接続できません|しばらくして/.test(text)) {
    return {
      kind: "transient",
      title: text.split("\n")[0] || "今は出品ページを取得できませんでした。",
      next: "相手のサイトが混んでいるか、一時的につながらなかった可能性があります。しばらくしてからもう一度試してください。",
    };
  }
  if (/読み取れません|取得できませんでした/.test(text)) {
    return {
      kind: "parse",
      title: text.split("\n")[0],
      next: "ページの形が変わったか、ログインが必要なページの可能性があります。URLを確かめて、しばらくしてからもう一度試してください。",
    };
  }
  if (/通信に失敗|読み取れませんでした。$/.test(text) || /URLを読み取れません/.test(text)) {
    return { kind: "network", title: text || "通信に失敗しました。", next: "通信状況を見て、もう一度試してください。" };
  }
  return {
    kind: "generic",
    title: text.split("\n")[0] || "保存できませんでした。",
    next: "もう一度試してもうまくいかないときは、お問い合わせからURLを添えて知らせてください。",
  };
}

export function formatSaveError(explain: SaveErrorExplain): string {
  return `${explain.title}\n次は：${explain.next}`;
}
