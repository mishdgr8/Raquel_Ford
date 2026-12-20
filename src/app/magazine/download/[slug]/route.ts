import { NextResponse } from "next/server";
import { templateService } from "@/lib/services/templates";
import {
    MagazinePromoConfig,
    downloadFileName,
    findIssueBySlug,
    toDirectDownloadUrl,
} from "@/lib/magazine";

// Always resolve against the latest saved issues.
export const dynamic = "force-dynamic";

/**
 * GET /magazine/download/[slug]
 * Looks up the issue in the active home template's MagazinePromo block and
 * redirects to a URL that makes the browser download the PDF directly.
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
        return NextResponse.redirect(target, 302);
    } catch (err) {
        console.error("Magazine download lookup failed:", err);
        return NextResponse.redirect(fallback);
    }
}
