import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { canonicalMetadata } from "@/components/json-ld";
import { LoginGate } from "@/components/login-gate";
import { identity } from "@/lib/current-user";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  ...canonicalMetadata("/"),
};

export default async function HomePage() {
  const id = await identity();
  // ログイン後の一覧は /home。middleware が / を書き換えるので、ここは保険。
  if (id.state === "ok") redirect("/home");
  if (id.state === "anonymous") {
    const { LandingPage } = await import("@/components/landing-page");
    return <LandingPage />;
  }
  return <LoginGate state={id.state} withLineCard />;
}
