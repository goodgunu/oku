import dynamic from "next/dynamic";
import { AppFooter } from "@/components/app-footer";
import { LibraryList } from "@/components/library-list";
import { LineAddCard } from "@/components/line-add-card";
import { FirstRunTourLauncher } from "@/lib/tour/tour-launcher";
import { latestCheckedAt } from "@/lib/format";
import { listRecords } from "@/lib/store";
import { listWatchRules } from "@/lib/watchlist";

const NotifySettingCard = dynamic(() => import("@/components/notify-setting").then((m) => m.NotifySettingCard));
const SoldHistoryPanel = dynamic(() => import("@/components/sold-history-panel").then((m) => m.SoldHistoryPanel));
const HouseholdSpendPanel = dynamic(() => import("@/components/household-spend-panel").then((m) => m.HouseholdSpendPanel));
const WatchlistPanel = dynamic(() => import("@/components/watchlist-panel").then((m) => m.WatchlistPanel));
const BookmarkletCard = dynamic(() => import("@/components/bookmarklet-card").then((m) => m.BookmarkletCard));
const DataControls = dynamic(() => import("@/components/data-controls").then((m) => m.DataControls));

/** ログイン後のトップ。ログイン前のランディングとはファイルを分け、初回 JS に載せない */
export async function LoggedInHome({ folder }: { folder: string }) {
  const [listings, watchRules] = await Promise.all([
    listRecords(folder),
    listWatchRules(folder).catch(() => []),
  ]);
  const { lastCheckedAt, checkedCount } = latestCheckedAt(listings);

  return (
    <div className="space-y-6 pb-16">
      <section className="space-y-3">
        <LibraryList listings={listings} watchRules={watchRules} />
      </section>
      <NotifySettingCard lastCheckedAt={lastCheckedAt} checkedCount={checkedCount} totalCount={listings.length} />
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
