import type { Metadata } from "next";
import { canonicalMetadata } from "@/components/json-ld";
import { AppFooter } from "@/components/app-footer";
import { DataControls } from "@/components/data-controls";
import { LibraryList } from "@/components/library-list";
import { LineAddCard } from "@/components/line-add-card";
import { LoginGate } from "@/components/login-gate";
import { BookmarkletCard } from "@/components/bookmarklet-card";
import { NotifySettingCard } from "@/components/notify-setting";
import { WatchlistPanel } from "@/components/watchlist-panel";
import { FirstRunTourLauncher } from "@/lib/tour/tour-launcher";
import { SoldHistoryPanel } from "@/components/sold-history-panel";
import { HouseholdSpendPanel } from "@/components/household-spend-panel";
import { identity } from "@/lib/current-user";
import { latestCheckedAt } from "@/lib/format";
import { listRecords } from "@/lib/store";
import { listWatchRules } from "@/lib/watchlist";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  ...canonicalMetadata("/"),
};

export default async function HomePage() {
  const id = await identity();
  if (id.state !== "ok") return <LoginGate state={id.state} withLineCard landing />;
  const user = id.user;
  const [listings, watchRules] = await Promise.all([
    listRecords(user.folder),
    listWatchRules(user.folder).catch(() => []),
  ]);
  const { lastCheckedAt, checkedCount } = latestCheckedAt(listings);

  return (
    <div className="space-y-6 pb-16">
      <section className="space-y-3">
        <LibraryList listings={listings} watchRules={watchRules} />
      </section>
      <NotifySettingCard
        lastCheckedAt={lastCheckedAt}
        checkedCount={checkedCount}
        totalCount={listings.length}
      />
      <SoldHistoryPanel listings={listings} />
      <HouseholdSpendPanel listings={listings} />
      <WatchlistPanel listings={listings} initialRules={watchRules} />
      <BookmarkletCard />
      <div id="line-add-card" className="scroll-mt-4">
        <LineAddCard />
      </div>
      <DataControls listingCount={listings.length} />
      <AppFooter />
      <FirstRunTourLauncher site="oku" />
    </div>
  );
}
