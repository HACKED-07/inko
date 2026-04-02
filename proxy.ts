import { auth } from "@/lib/auth";
import { NextResponse } from "next/server";

export async function proxy(request: Request & { nextUrl: URL }) {
  const session = await auth();
  const { pathname } = request.nextUrl;

  // Public routes
  const publicPaths = ["/", "/login", "/api/auth"];
  const isPublic = publicPaths.some((p) =>
    pathname === p || pathname.startsWith(p + "/")
  );

  if (isPublic) {
    return NextResponse.next();
  }

  // Protected routes
  if (!session?.user) {
    const loginUrl = new URL("/login", request.nextUrl.origin);
    loginUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
