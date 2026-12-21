import { NextResponse } from "next/server";
import { templateService } from "@/lib/services/templates";
import { magazineDownloads } from "@/lib/services/magazineDownloads";
import {
    MagazinePromoConfig,
    downloadFileName,
    findIssueBySlug,
    toDirectDownloadUrl,
} from "@/lib/magazine";

// Always resolve against the latest saved issues.
export const dynamic = "force-dynamic";

// Link previews (WhatsApp, Facebook, X...) and crawlers fetch the link without
// anyone downloading it, so they aren't counted.
const NOT_A_READER = /bot|crawl|spider|slurp|preview|whatsapp|facebookexternalhit|telegram|discord|skype|embedly|curl|wget|python|headless/i;

// Repeat downloads from the same browser within this window count once.
const REPEAT_WINDOW_SECONDS = 60 * 60 * 24 * 30;

function cookieName(fileUrl: string) {
    let hash = 5381;
    for (let i = 0; i < fileUrl.length; i++) hash = ((hash << 5) + hash + fileUrl.charCodeAt(i)) >>> 0;
    return `mag_dl_${hash.toString(36)}`;
}

/**
 * GET /magazine/download/[slug]
 * Looks up the issue in the active home template's MagazinePromo block,
 * counts the download, and redirects to a URL that makes the browser
 * download the PDF directly.
 */
export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;
    const fallback = new URL("/", request.url);

    try {
        const template = await templateService.getActiveTemplate("home");
        const block = template?.blocks.find((b) => b.blockType === "MagazinePromo");
        if (!block) return NextResponse.redirect(fallback);

        const issue = findIssueBySlug((block.configJson || {}) as MagazinePromoConfig, slug);
        if (!issue?.downloadUrl) return NextResponse.redirect(fallback);

        const target = toDirectDownloadUrl(issue.downloadUrl, downloadFileName(issue));
        const response = NextResponse.redirect(target, 302);

        const name = cookieName(issue.downloadUrl);
        const seen = request.headers.get("cookie")?.split(/;\s*/).some((c) => c.startsWith(`${name}=`));
        const userAgent = request.headers.get("user-agent") || "";
        // Only remember the browser once the download was actually stored, so a
        // failed insert (e.g. before the table was set up) doesn't block later counts.
        if (!seen && userAgent && !NOT_A_READER.test(userAgent) && (await magazineDownloads.record(issue.downloadUrl, issue.label))) {
            response.cookies.set(name, "1", {
                maxAge: REPEAT_WINDOW_SECONDS,
                path: "/magazine/download",
                httpOnly: true,
                sameSite: "lax",
                secure: new URL(request.url).protocol === "https:",
            });
        }
        return response;
    } catch (err) {
        console.error("Magazine download lookup failed:", err);
        return NextResponse.redirect(fallback);
    }
}
