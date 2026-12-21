import { NextResponse } from "next/server";
import { templateService } from "@/lib/services/templates";
import { MagazinePromoConfig, validBankAccounts, validSupportOptions } from "@/lib/magazine";

// Always follow the latest saved donation settings.
export const dynamic = "force-dynamic";

const FALLBACK = "mailto:momentswithraquel@gmail.com?subject=Support%20Media";

/**
 * GET /donate
 * Used by the footer DONATE button. Sends readers to the same place as the
 * magazine block's donation section, so it's managed in one spot:
 *   1. the first "Give online" link (e.g. Paystack), if donations are on;
 *   2. otherwise, if only bank details are set, the donation panel on the homepage;
 *   3. otherwise, the original email link.
 */
export async function GET(request: Request) {
    try {
        const template = await templateService.getActiveTemplate("home");
        const block = template?.blocks.find((b) => b.blockType === "MagazinePromo");
        const support = ((block?.configJson || {}) as MagazinePromoConfig).support;

        if (support?.enabled) {
            const [online] = validSupportOptions(support);
            if (online) return NextResponse.redirect(online.url, 302);
            if (validBankAccounts(support).length > 0) {
                return NextResponse.redirect(new URL("/#support", request.url), 302);
            }
        }
    } catch (err) {
        console.error("Donate link lookup failed:", err);
    }
    return NextResponse.redirect(FALLBACK, 302);
}
