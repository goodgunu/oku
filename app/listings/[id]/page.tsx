import { notFound } from "next/navigation";
import { ListingDetail } from "@/components/listing-detail";
import { LoginGate } from "@/components/login-gate";
import { identity } from "@/lib/current-user";
import { getRecord, listRecords } from "@/lib/store";
import { marketEstimate } from "@/lib/similar";
import { isListingId } from "@/lib/sources";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export default async function ListingPage({ params }: Props) {
  const { id } = await params;
  if (!isListingId(id)) notFound();
  const who = await identity();
  if (who.state !== "ok") return <LoginGate state={who.state} />;
  const user = who.user;
  const [listing, all] = await Promise.all([
    getRecord(user.folder, id),
    listRecords(user.folder).catch(() => []),
  ]);
  if (!listing) notFound();
  // 自分の保存履歴から出す相場の目安（3件未満なら出さない）
  const market = marketEstimate(listing, all);

  return <ListingDetail initialListing={listing} market={market} />;
}
