"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArchiveForm } from "@/components/archive-form";

type ArchiveResponse = {
  status: "ok" | "ended" | "error";
  message?: string;
  alreadySaved?: boolean;
  record?: { id: string; title: string };
};

export function ShareTargetScreen({ listingUrl }: { listingUrl: string | null }) {
  const router = useRouter();
  const [message, setMessage] = useState(
    listingUrl ? "出品を読み取っています" : "共有された文の中に、出品ページのURLが見つかりませんでした。",
  );
  const [error, setError] = useState(!listingUrl);

  useEffect(() => {
    if (!listingUrl) return;
    let cancelled = false;
    (async () => {
      try {
        const response = await fetch("/api/archive", {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({ url: listingUrl }),
          cache: "no-store",
        });
        const data = (await response.json()) as ArchiveResponse;
        if (cancelled) return;
        if (data.status === "error" || !data.record?.id) {
          setError(true);
          setMessage(data.message || "保存できませんでした。もう一度試してください。");
          return;
        }
        const note = data.status === "ended" ? "（終了済みとして保存）" : "";
        const text = data.alreadySaved
          ? `この出品はすでに保存してあります。内容を更新しました${note}。`
          : `保存しました${note}。開いています`;
        setMessage(text);
        router.replace(`/listings/${data.record.id}`);
      } catch {
        if (cancelled) return;
        setError(true);
        setMessage("通信に失敗しました。もう一度試してください。");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [listingUrl, router]);

  return (
    <div className="mx-auto w-full max-w-xl space-y-4 py-8">
      <p className="text-sm leading-7 text-ink" role="status">
        {message}
      </p>
      {error && (
        <>
          <ArchiveForm />
          <p className="text-xs leading-6 text-muted">
            <Link href="/" className="font-bold underline underline-offset-4">
              一覧へ戻る
            </Link>
          </p>
        </>
      )}
    </div>
  );
}
