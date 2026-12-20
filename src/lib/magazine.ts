/**
 * Magazine issues: shared types and helpers used by the homepage
 * MagazinePromo block, the admin editor and the download route.
 *
 * Storage shape (inside the MagazinePromo block's config_json):
 *   - The current issue keeps the original top-level fields
 *     (title, description, coverImage, previewImages, downloadUrl)
 *     plus `issueLabel`, so blocks saved before this change keep working.
 *   - `pastIssues` holds older issues, newest first.
 */

export interface MagazineIssue {
    id: string;
    label?: string;
    title?: string;
    description?: string;
    coverImage?: string;
    previewImages?: string[];
    downloadUrl?: string;
    hidden?: boolean;
}

export interface SupportOption {
    label: string;
    url: string;
}

/** Bank details for donors who prefer a direct transfer to entering card details. */
export interface BankAccount {
    label?: string;
    bankName?: string;
    accountName?: string;
    accountNumber: string;
}

/** Optional "support the magazine" donation panel shown under the magazine card. */
export interface MagazineSupportConfig {
    enabled?: boolean;
    heading?: string;
    message?: string;
    /** Online payment links (Paystack, PayPal...). */
    options?: SupportOption[];
    /** Direct bank transfer details. */
    accounts?: BankAccount[];
    transferNote?: string;
}

/** Bank accounts that have an account number to show. */
export function validBankAccounts(support?: MagazineSupportConfig): BankAccount[] {
    return (support?.accounts || []).filter((a) => !!a?.accountNumber?.trim());
}

export const SUPPORT_DEFAULTS = {
    heading: "Enjoying the magazine?",
    message: "The Raquel Ford Magazine is free to read. If you enjoyed it, a small donation helps cover the cost of producing each issue.",
};

/** Donation links that are safe to render: labelled and http(s) only. */
export function validSupportOptions(support?: MagazineSupportConfig): SupportOption[] {
    return (support?.options || []).filter((o) => {
        if (!o?.label?.trim() || !o?.url) return false;
        try {
            const { protocol } = new URL(o.url);
            return protocol === "https:" || protocol === "http:";
        } catch {
            return false;
        }
    });
}

export interface MagazinePromoConfig {
    issueLabel?: string;
    /**
     * ISO date-time. Until then the current issue is hidden from readers and
     * the newest visible past issue is shown in its place.
     */
    releaseAt?: string;
    title?: string;
    description?: string;
    coverImage?: string;
    previewImages?: string[];
    downloadUrl?: string;
    pastIssues?: MagazineIssue[];
    support?: MagazineSupportConfig;
}

export const CURRENT_ISSUE_ID = "latest";

export function newIssueId() {
    if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
        return crypto.randomUUID().slice(0, 8);
    }
    return Math.random().toString(36).slice(2, 10);
}

export function slugify(value: string) {
    return value
        .toLowerCase()
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
}

/** The current issue, expressed as a MagazineIssue. */
export function getCurrentIssue(config: MagazinePromoConfig): MagazineIssue {
    return {
        id: CURRENT_ISSUE_ID,
        label: config.issueLabel,
        title: config.title,
        description: config.description,
        coverImage: config.coverImage,
        previewImages: config.previewImages,
        downloadUrl: config.downloadUrl,
    };
}

/** The scheduled release time in ms, or null when the issue is not scheduled. */
export function releaseTime(config: MagazinePromoConfig): number | null {
    if (!config.releaseAt) return null;
    const t = Date.parse(config.releaseAt);
    return Number.isNaN(t) ? null : t;
}

/** Whether readers can see the current issue at the given time. */
export function isCurrentIssueReleased(config: MagazinePromoConfig, now: number = Date.now()) {
    const t = releaseTime(config);
    return t === null || now >= t;
}

/** Current issue first (once released), followed by visible past issues. */
export function getVisibleIssues(config: MagazinePromoConfig, now: number = Date.now()): MagazineIssue[] {
    const past = (config.pastIssues || []).filter((issue) => !issue.hidden);
    return isCurrentIssueReleased(config, now) ? [getCurrentIssue(config), ...past] : past;
}

/** The URL-safe identifier used in /magazine/download/[slug]. */
export function issueSlug(issue: MagazineIssue) {
    if (issue.id === CURRENT_ISSUE_ID) return CURRENT_ISSUE_ID;
    const fromLabel = issue.label ? slugify(issue.label) : "";
    return fromLabel ? `${fromLabel}-${issue.id}` : issue.id;
}

export function findIssueBySlug(config: MagazinePromoConfig, slug: string, now: number = Date.now()): MagazineIssue | null {
    if (slug === CURRENT_ISSUE_ID) return isCurrentIssueReleased(config, now) ? getCurrentIssue(config) : null;
    const past = config.pastIssues || [];
    return (
        past.find((issue) => issueSlug(issue) === slug) ||
        // Fallback: match on the trailing id so links survive a label rename.
        past.find((issue) => slug === issue.id || slug.endsWith(`-${issue.id}`)) ||
        null
    );
}

/** Path to the site's own download route for an issue. */
export function issueDownloadPath(issue: MagazineIssue) {
    return `/magazine/download/${issueSlug(issue)}`;
}

export function downloadFileName(issue: MagazineIssue) {
    const base = slugify(issue.label || issue.title || "issue") || "issue";
    return `Raquel-Ford-Magazine-${base}.pdf`;
}

export function isGoogleDriveUrl(url?: string) {
    if (!url) return false;
    try {
        const host = new URL(url).hostname;
        return host === "drive.google.com" || host === "docs.google.com";
    } catch {
        return false;
    }
}

function googleDriveFileId(url: URL) {
    // https://drive.google.com/file/d/<id>/view?usp=sharing
    const match = url.pathname.match(/\/file\/d\/([^/]+)/);
    if (match) return match[1];
    // https://drive.google.com/open?id=<id>  or  /uc?id=<id>
    return url.searchParams.get("id");
}

/**
 * Turns a stored download URL into one that makes the browser save the file
 * instead of opening a viewer page, where the host supports that.
 */
export function toDirectDownloadUrl(rawUrl: string, fileName: string): string {
    let url: URL;
    try {
        url = new URL(rawUrl);
    } catch {
        return rawUrl;
    }

    // Supabase Storage public object: ?download=<name> sets Content-Disposition: attachment.
    if (url.hostname.endsWith(".supabase.co") && url.pathname.includes("/storage/v1/object/public/")) {
        url.searchParams.set("download", fileName);
        return url.toString();
    }

    // Cloudinary asset: inject the fl_attachment flag after /upload/.
    if (url.hostname === "res.cloudinary.com" && url.pathname.includes("/upload/") && !url.pathname.includes("fl_attachment")) {
        const name = fileName.replace(/\.pdf$/i, "");
        url.pathname = url.pathname.replace("/upload/", `/upload/fl_attachment:${name}/`);
        return url.toString();
    }

    // Google Drive share link: use the direct-download endpoint.
    // Large files still show Google's "can't scan for viruses" page.
    if (isGoogleDriveUrl(rawUrl)) {
        const id = googleDriveFileId(url);
        if (id) return `https://drive.google.com/uc?export=download&id=${encodeURIComponent(id)}`;
    }

    return rawUrl;
}

/** Current time for a server render; kept here so components stay pure. */
export function getRenderTime() {
    return Date.now();
}
