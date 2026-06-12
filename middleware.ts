import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";

const roles = [
  "OWNER",
  "PRODUCTION_MANAGER",
  "PARTS_MANAGER",
  "ESTIMATOR",
  "TECHNICIAN"
] as const;

type Role = (typeof roles)[number];

const allRoles = new Set<string>(roles);

const landingPageByRole: Record<Role, string> = {
  OWNER: "/",
  PRODUCTION_MANAGER: "/dashboard",
  PARTS_MANAGER: "/inventory",
  ESTIMATOR: "/repair-orders",
  TECHNICIAN: "/mobile/tech-queue"
};

const protectedRoutes: Array<{
  prefix: string;
  roles: Role[];
}> = [
  { prefix: "/", roles: ["OWNER", "PRODUCTION_MANAGER", "ESTIMATOR"] },
  { prefix: "/dashboard", roles: ["OWNER", "PRODUCTION_MANAGER", "ESTIMATOR"] },
  { prefix: "/production", roles: ["OWNER", "PRODUCTION_MANAGER"] },
  { prefix: "/notifications", roles: [...roles] },
  { prefix: "/inventory", roles: ["OWNER", "PARTS_MANAGER", "PRODUCTION_MANAGER"] },
  { prefix: "/inventory/stock-intake", roles: ["OWNER", "PARTS_MANAGER", "PRODUCTION_MANAGER"] },
  { prefix: "/repair-orders", roles: ["OWNER", "PRODUCTION_MANAGER", "ESTIMATOR"] },
  { prefix: "/ordering", roles: ["OWNER", "PARTS_MANAGER", "PRODUCTION_MANAGER"] },
  { prefix: "/receiving", roles: ["OWNER", "PARTS_MANAGER", "PRODUCTION_MANAGER"] },
  { prefix: "/leakage", roles: ["OWNER", "PRODUCTION_MANAGER", "ESTIMATOR"] },
  { prefix: "/invoicing", roles: ["OWNER", "ESTIMATOR"] },
  { prefix: "/ems", roles: ["OWNER", "PRODUCTION_MANAGER", "ESTIMATOR"] },
  { prefix: "/mobile/tech-queue", roles: ["OWNER", "TECHNICIAN", "PRODUCTION_MANAGER"] },
  { prefix: "/mobile/stock-intake", roles: ["OWNER", "PARTS_MANAGER", "PRODUCTION_MANAGER", "TECHNICIAN"] },
  { prefix: "/mobile/scan-inventory", roles: ["OWNER", "PARTS_MANAGER", "PRODUCTION_MANAGER", "TECHNICIAN"] },
  { prefix: "/users", roles: ["OWNER"] },
  { prefix: "/account", roles: [...roles] },
  { prefix: "/unauthorized", roles: [...roles] },
  { prefix: "/api/health", roles: [...roles] },
  { prefix: "/api/status", roles: [...roles] },
  { prefix: "/api/notifications", roles: [...roles] },
  { prefix: "/api/production", roles: ["OWNER", "PRODUCTION_MANAGER"] },
  { prefix: "/api/inventory", roles: ["OWNER", "PARTS_MANAGER", "PRODUCTION_MANAGER"] },
  { prefix: "/api/repair-orders", roles: ["OWNER", "PRODUCTION_MANAGER", "ESTIMATOR"] },
  { prefix: "/api/ordering", roles: ["OWNER", "PARTS_MANAGER", "PRODUCTION_MANAGER"] },
  { prefix: "/api/receiving", roles: ["OWNER", "PARTS_MANAGER", "PRODUCTION_MANAGER"] },
  { prefix: "/api/leakage", roles: ["OWNER", "PRODUCTION_MANAGER", "ESTIMATOR"] },
  { prefix: "/api/invoicing", roles: ["OWNER", "ESTIMATOR"] },
  { prefix: "/api/ems", roles: ["OWNER", "PRODUCTION_MANAGER", "ESTIMATOR"] },
  { prefix: "/api/mobile", roles: ["OWNER", "TECHNICIAN", "PRODUCTION_MANAGER"] },
  { prefix: "/api/users", roles: ["OWNER"] },
  { prefix: "/api", roles: ["OWNER"] }
];

const publicPrefixes = ["/login", "/api/auth"];

function isPublicPath(pathname: string) {
  return publicPrefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

function isApiPath(pathname: string) {
  return pathname.startsWith("/api/");
}

function isExactOrChildPath(pathname: string, prefix: string) {
  if (prefix === "/") {
    return pathname === "/";
  }

  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

function getRouteRoles(pathname: string) {
  return protectedRoutes
    .filter((route) => isExactOrChildPath(pathname, route.prefix))
    .sort((a, b) => b.prefix.length - a.prefix.length)[0]?.roles;
}

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (isPublicPath(pathname)) {
    const token = await getToken({ req: request });
    const role = typeof token?.role === "string" ? token.role : undefined;

    if (pathname === "/login" && role && allRoles.has(role)) {
      return NextResponse.redirect(new URL(landingPageByRole[role as Role], request.url));
    }

    return NextResponse.next();
  }

  const token = await getToken({ req: request });
  const role = typeof token?.role === "string" ? token.role : undefined;

  if (!role || !allRoles.has(role)) {
    if (isApiPath(pathname)) {
      return jsonError("Authentication required.", 401);
    }

    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("callbackUrl", request.nextUrl.pathname);
    return NextResponse.redirect(loginUrl);
  }

  const allowedRoles = getRouteRoles(pathname);

  if (allowedRoles && !allowedRoles.includes(role as Role)) {
    if (isApiPath(pathname)) {
      return jsonError("You do not have permission to access this resource.", 403);
    }

    return NextResponse.redirect(new URL("/unauthorized", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)"]
};
