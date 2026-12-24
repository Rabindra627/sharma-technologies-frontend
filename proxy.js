import { NextResponse } from "next/server";
import { jwtVerify } from "jose";

export async function proxy(request) {
  const hostname = (request.headers.get("host") || "").split(":")[0].toLowerCase();
  const isTelehealthDomain =
    hostname === "stelehealth.sharmatechnologies.com";

  if (isTelehealthDomain) {
    if (request.nextUrl.pathname === "/") {
      const destination = request.nextUrl.clone();
      destination.pathname = "/telehealth-dashboard";
      destination.search = "";
      return NextResponse.rewrite(destination);
    }
    if (request.nextUrl.pathname === "/register") {
      return NextResponse.next();
    }
    if (
      request.nextUrl.pathname === "/login" ||
      request.nextUrl.pathname === "/signup"
    ) {
      const destination = request.nextUrl.clone();
      destination.pathname = "/telehealth-dashboard";
      destination.search = "";
      return NextResponse.rewrite(destination);
    }
    if (request.nextUrl.pathname === "/telehealth-dashboard") {
      return NextResponse.redirect(new URL("/", request.url));
    }
  }

  const token = request.cookies.get("token")?.value;
  const path = request.nextUrl.pathname;
  const isDashboardPath =
    path === "/dashboard" || path.startsWith("/dashboard/");

  const isAuthPage =
    path === "/" || path === "/login" || path === "/signup" || path === "/register";
  const isAuthDestination =
    path === "/login" || path === "/signup" || path === "/register";
  const isBlogIndex = path === "/blogs" || path === "/blogs/";
  const isBlogDetail = path.startsWith("/blogs/") && !isBlogIndex;
  const isPublicPath = isAuthPage || isBlogIndex || isBlogDetail;

  // 1. Unauthenticated users can't see protected pages
  if (!isPublicPath && !token) {
    const destination = new URL("/", request.url);
    if (isDashboardPath) {
      destination.searchParams.set("auth", "required");
      destination.searchParams.set(
        "returnTo",
        `${path}${request.nextUrl.search}`
      );
    }
    return NextResponse.redirect(destination);
  }

  // 2. Authenticated users shouldn't see auth pages
  if (isAuthPage && token) {
    try {
      const secret = new TextEncoder().encode(process.env.JWT_SECRET);
      const { payload } = await jwtVerify(token, secret);

      if (payload.role === "USER" && isAuthDestination) {
        return NextResponse.redirect(new URL("/", request.url));
      }

      if (payload.role === "ADMIN" && isAuthDestination) {
        return NextResponse.redirect(new URL("/dashboard", request.url));
      }
    } catch (error) {
      const response = NextResponse.redirect(new URL("/", request.url));
      response.cookies.delete("token");
      return response;
    }
  }

  // 3. Token verification for protected pages
  if (token && (!isPublicPath || isBlogDetail)) {
    try {
      const secret = new TextEncoder().encode(process.env.JWT_SECRET);
      const { payload } = await jwtVerify(token, secret);

      // Role-based access control
      if (path.startsWith("/admin") && payload.role !== "ADMIN") {
        return NextResponse.redirect(new URL("/unauthorized", request.url));
      }

      if (
        (isBlogDetail ||
         path.startsWith("/comments") ||
         path.startsWith("/ratings")) &&
        payload.role !== "USER"
      ) {
        return NextResponse.redirect(new URL("/unauthorized", request.url));
      }

    } catch (error) {
      const destination = new URL("/", request.url);
      if (isDashboardPath) {
        destination.searchParams.set("auth", "required");
        destination.searchParams.set(
          "returnTo",
          `${path}${request.nextUrl.search}`
        );
      }
      const response = isBlogDetail
        ? NextResponse.next()
        : NextResponse.redirect(destination);
      response.cookies.delete("token");
      return response;
    }
  }

  return NextResponse.next();
}

// Apply Proxy only to relevant routes
export const config = {
  matcher: [
    "/", 
    "/login", 
    "/signup",
    "/register",
    "/telehealth-dashboard",
    "/dashboard/:path*", 
    "/admin/:path*", 
    "/blogs/:path*", 
    "/comments/:path*", 
    "/ratings/:path*"
  ]
};
