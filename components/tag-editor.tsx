"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { MAX_TAG_LENGTH, MAX_TAGS, addTag, normalizeTag, removeTag } from "@/lib/tags";

/** 詳細画面のタグ編集（足す・消す）。保存は onChange で親に任せる */
export function TagEditor({
  tags,
  disabled,
  onChange,
}: {
  tags: string[];
  disabled?: boolean;
  onChange: (next: string[]) => void;
}) {
  const [draft, setDraft] = useState("");
  const [note, setNote] = useState("");
  const full = tags.length >= MAX_TAGS;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const tag = normalizeTag(draft);
    if (!tag) return;
    if (tags.some((t) => t.toLowerCase() === tag.toLowerCase())) {
      setNote("同じタグがあります");
      return;
    }
    if (full) {
      setNote(`タグは${MAX_TAGS}個までです`);
      return;
    }
    setNote("");
    setDraft("");
    onChange(addTag(tags, tag));
  }

  return (
    <div className="space-y-2" data-control="tags">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-bold text-ink">タグ</h3>
        <span className="text-[11px] tabular-nums text-muted">
          {tags.length}/{MAX_TAGS}
        </span>
      </div>
      {tags.length > 0 && (
        <ul className="flex flex-wrap gap-1.5" aria-label="付けたタグ">
          {tags.map((tag) => (
            <li key={tag}>
              <span className="inline-flex h-8 items-center gap-0.5 rounded-full border border-[#ffdc00] bg-[#fff8d6] pl-3 text-xs font-bold text-ink">
                #{tag}
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onChange(removeTag(tags, tag))}
                  aria-label={`タグ「${tag}」を外す`}
                  className="inline-flex size-8 items-center justify-center rounded-full text-ink/60 hover:text-ink focus-visible:outline-2 focus-visible:outline-ink disabled:opacity-50"
                >
                  <X className="size-3.5" aria-hidden="true" />
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={submit} className="flex gap-2">
        <label className="sr-only" htmlFor="tag-input">
          タグを追加
        </label>
        <input
          id="tag-input"
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            if (note) setNote("");
          }}
          maxLength={MAX_TAG_LENGTH + 2}
          disabled={full}
          placeholder={full ? `タグは${MAX_TAGS}個までです` : "例：本命、保留、予算オーバー"}
          className="h-9 min-w-0 flex-1 rounded-lg border border-border bg-background px-3 text-xs outline-none focus:border-ink disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={disabled || full || !draft.trim()}
          className="rounded-lg border border-border bg-background px-3 text-xs font-bold text-ink hover:bg-card disabled:opacity-50"
        >
          付ける
        </button>
      </form>
      {note && (
        <p role="status" className="text-[11px] font-bold text-ended">
          {note}
        </p>
      )}
    </div>
  );
}
