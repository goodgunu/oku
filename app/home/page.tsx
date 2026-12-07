import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoggedInHome } from "@/components/logged-in-home";
import { identity } from "@/lib/current-user";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "おく",
  robots: { index: false, follow: false },
};

/** ログイン後の一覧。公開の / とはモジュールを分け、初回 JS に載せない */
export default async function LoggedInHomePage() {
  const id = await identity();
  if (id.state !== "ok") redirect("/");
  return <LoggedInHome folder={id.user.folder} />;
}
