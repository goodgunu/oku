import { notFound } from "next/navigation";
import { ListingDetail } from "@/components/listing-detail";
import { LoginGate } from "@/components/login-gate";
import { identity } from "@/lib/current-user";
import { getRecord, listRecords } from "@/lib/store";
import { alternativeCandidates, marketEstimate } from "@/lib/similar";
import { DEFAULT_SORT, sortListings } from "@/lib/library-sort";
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
  // 掲載終了のときだけ、自分の保存分から出品中の代わりを出す（外部からは取らない）
  const alternatives = listing.availability === "ended" ? alternativeCandidates(listing, all) : [];

  const navItems = sortListings(all, DEFAULT_SORT).map((item) => ({ id: item.id, title: item.title }));
  return <ListingDetail initialListing={listing} market={market} alternatives={alternatives} navItems={navItems} />;
}
