import { supabase } from "../supabase";

const TABLE = "magazine_downloads";

const isTableMissing = (error: { code?: string } | null) =>
    error?.code === "PGRST205" || error?.code === "42P01";

/** Thrown when supabase_magazine_downloads.sql hasn't been run yet. */
export class DownloadCounterNotSetUp extends Error {
    constructor() {
        super("The download counter table doesn't exist yet. Run supabase_magazine_downloads.sql in Supabase.");
    }
}

async function countWhere(build: (q: ReturnType<typeof base>) => ReturnType<typeof base>) {
    const { count, error } = await build(base());
    if (error) {
        if (isTableMissing(error)) throw new DownloadCounterNotSetUp();
        throw error;
    }
    return count ?? 0;
}

function base() {
    return supabase.from(TABLE).select("id", { count: "exact", head: true });
}

export const magazineDownloads = {
    /** Records one download. Never throws: counting must not block a download. */
    async record(fileUrl: string, issueLabel?: string) {
        const { error } = await supabase
            .from(TABLE)
            .insert([{ file_url: fileUrl.slice(0, 1000), issue_label: issueLabel?.slice(0, 200) || null }]);
        if (error) console.warn("Magazine download not counted:", error.message);
    },

    /** All-time download count per PDF address (admin only). */
    async countsByUrl(urls: string[]): Promise<Record<string, number>> {
        const unique = [...new Set(urls.filter(Boolean))];
        const counts = await Promise.all(unique.map((url) => countWhere((q) => q.eq("file_url", url))));
        return Object.fromEntries(unique.map((url, i) => [url, counts[i]]));
    },

    /** Downloads across all issues in the last `days` days (admin only). */
    async countSince(days: number) {
        const since = new Date();
        since.setDate(since.getDate() - days);
        return countWhere((q) => q.gte("created_at", since.toISOString()));
    },
};
