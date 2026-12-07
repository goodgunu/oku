import type { Metadata } from "next";
import { LoginGate } from "@/components/login-gate";
import { ShareTargetScreen } from "@/components/share-target-screen";
import { identity } from "@/lib/current-user";
import { sharedListingUrl } from "@/lib/share-target";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "共有から保存",
  robots: { index: false, follow: false },
};

export default async function ShareTargetPage({
  searchParams,
}: {
  searchParams: Promise<{ title?: string; text?: string; url?: string }>;
}) {
  const params = await searchParams;
  const who = await identity();
  if (who.state !== "ok") return <LoginGate state={who.state} />;
  return <ShareTargetScreen listingUrl={sharedListingUrl(params)} />;
}
