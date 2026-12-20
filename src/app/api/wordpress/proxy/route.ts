import { NextRequest, NextResponse } from "next/server";

const TIMEOUT_MS = 15000;
const MAX_REDIRECTS = 3;

/**
 * Only WordPress REST API addresses on public hosts may be fetched, so this
 * route can't be used as a general-purpose relay to arbitrary or internal URLs.
 */
function isAllowedTarget(raw: string): URL | null {
    let url: URL;
    try {
        url = new URL(raw);
    } catch {
        return null;
    }

    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (url.username || url.password) return null;
    if (url.port && url.port !== "80" && url.port !== "443") return null;
    if (!url.pathname.includes("/wp-json/") && url.searchParams.get("rest_route") === null) return null;

    const host = url.hostname.toLowerCase();
    const isIpLiteral = /^[\d.]+$/.test(host) || host.includes(":") || host.startsWith("[");
    if (
        isIpLiteral ||
        host === "localhost" ||
        host.endsWith(".localhost") ||
        host.endsWith(".local") ||
        host.endsWith(".internal") ||
        !host.includes(".")
    ) {
        return null;
    }

    return url;
}

export async function GET(request: NextRequest) {
    const raw = new URL(request.url).searchParams.get("url");
    if (!raw) {
        return NextResponse.json({ error: "URL is required" }, { status: 400 });
    }

    const target = isAllowedTarget(raw);
    if (!target) {
        return NextResponse.json({ error: "Only public WordPress REST API URLs (containing /wp-json/) are allowed" }, { status: 400 });
    }

    try {
        // Follow redirects manually so every hop is checked against the same rules.
        let current = target;
        let response: Response | null = null;
        for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
            response = await fetch(current, {
                headers: {
                    "User-Agent": "Mozilla/5.0 (compatible; RaquelFordImporter/1.0)",
                    Accept: "application/json",
                },
                redirect: "manual",
                signal: AbortSignal.timeout(TIMEOUT_MS),
            });
            if (response.status < 300 || response.status >= 400) break;
            const location = response.headers.get("location");
            const next = location ? isAllowedTarget(new URL(location, current).toString()) : null;
            if (!next) {
                return NextResponse.json({ error: "Upstream redirected to a URL that is not allowed" }, { status: 502 });
            }
            current = next;
            response = null;
        }
        if (!response) {
            return NextResponse.json({ error: "Too many redirects" }, { status: 502 });
        }

        if (!response.ok) {
            return NextResponse.json(
                { error: `Upstream error: ${response.status} ${response.statusText}` },
                { status: response.status }
            );
        }

        const contentType = response.headers.get("content-type") || "";
        if (!contentType.includes("json")) {
            return NextResponse.json({ error: "Upstream did not return JSON" }, { status: 502 });
        }

        const data = await response.json();
        const out = NextResponse.json(data);
        // Pass through WordPress pagination headers used by the importer.
        for (const header of ["x-wp-total", "x-wp-totalpages"]) {
            const value = response.headers.get(header);
            if (value) out.headers.set(header, value);
        }
        return out;
    } catch (error) {
        const message = error instanceof Error ? error.message : "Request failed";
        return NextResponse.json({ error: message }, { status: 502 });
    }
}
