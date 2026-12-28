import { NextResponse, type NextRequest } from "next/server";

// Browsers always send an Origin header with cross-origin POST requests. Only accept it if it is
// the host this app is served from, so other websites can't control devices through a visitor's
// browser. Clients that aren't browsers (e.g. curl) send no Origin and are still allowed.
export function proxy(request: NextRequest) {
    const origin = request.headers.get("origin");
    if (origin !== null && !isSameHost(origin, request.headers.get("host"))) {
        return new NextResponse("Cross-origin requests are not allowed", { status: 403 });
    }
    return NextResponse.next();
}

function isSameHost(origin: string, host: string | null) {
    try {
        return new URL(origin).host === host?.toLowerCase();
    } catch {
        // e.g. "Origin: null" from sandboxed iframes
        return false;
    }
}

export const config = {
    matcher: "/api/:path*",
};
