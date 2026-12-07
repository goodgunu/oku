import { clerkMiddleware } from "@clerk/nextjs/server";
import { NextResponse, type NextRequest } from "next/server";

// Clerk のキーが無いときは、LINE などのクッキーだけでログイン判定する
const enabled = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && process.env.CLERK_SECRET_KEY);

/** ログイン後の一覧は /home のモジュール。アドレスは / のままにする */
function rewriteHomeIfSignedIn(request: NextRequest, clerkSignedIn: boolean) {
  if (request.nextUrl.pathname !== "/") return NextResponse.next();
  const hasOkuSession = Boolean(request.cookies.get("oku_session")?.value);
  if (!clerkSignedIn && !hasOkuSession) return NextResponse.next();
  const url = request.nextUrl.clone();
  url.pathname = "/home";
  return NextResponse.rewrite(url);
}

export default enabled
  ? clerkMiddleware(async (auth, request) => {
      const { userId } = await auth();
      return rewriteHomeIfSignedIn(request, Boolean(userId));
    })
  : (request: NextRequest) => rewriteHomeIfSignedIn(request, false);

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
