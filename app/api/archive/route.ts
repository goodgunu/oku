import { currentUser, unauthorized } from "@/lib/current-user";
import { fetchListing, unsupportedMessage } from "@/lib/sources";
import { getRecord, saveListing } from "@/lib/store";

export const maxDuration = 60;

export async function POST(request: Request) {
  const user = await currentUser(request);
  if (!user) return unauthorized();
  try {
    let body: { url?: unknown };
    try {
      body = await request.json();
    } catch {
      return Response.json({ status: "error", message: "URLを読み取れませんでした。" }, { status: 400 });
    }

    if (typeof body.url !== "string") {
      return Response.json(
        { status: "error", message: unsupportedMessage() },
        { status: 400 },
      );
    }

    const { parsed, httpStatus } = await fetchListing(body.url);

    if (parsed.status === "error") {
      return Response.json(parsed, { status: httpStatus });
    }

    const alreadySaved = Boolean(await getRecord(user.folder, parsed.listing.id));
    const record = await saveListing(user.folder, parsed.listing);
    return Response.json(
      { status: parsed.status, listing: parsed.listing, record, alreadySaved },
      { status: 200 },
    );
  } catch {
    return Response.json(
      { status: "error", message: "保存処理が途中で止まったので、もう一度試してください。" },
      { status: 500 },
    );
  }
}
