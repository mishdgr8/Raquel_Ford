import { supabase } from "../supabase";

/** Public Supabase Storage bucket that holds magazine PDFs. Created by supabase_magazine_storage.sql. */
export const MAGAZINE_BUCKET = "magazines";

function safeFileName(name: string) {
    const base = name.replace(/\.pdf$/i, "").replace(/[^a-zA-Z0-9_-]+/g, "-").replace(/^-+|-+$/g, "");
    return `${base || "issue"}.pdf`;
}

export const magazineStorage = {
    /**
     * Uploads a PDF to Supabase Storage and returns its public URL.
     * Requires a signed-in admin (see the storage policies in supabase_magazine_storage.sql).
     */
    async uploadPdf(file: File): Promise<string> {
        if (file.type && file.type !== "application/pdf") {
            throw new Error("Please choose a PDF file.");
        }

        const path = `issues/${Date.now()}-${safeFileName(file.name)}`;
        const { error } = await supabase.storage.from(MAGAZINE_BUCKET).upload(path, file, {
            contentType: "application/pdf",
            cacheControl: "31536000",
            upsert: false,
        });

        if (error) {
            const message = error.message || "Upload failed";
            if (/bucket not found/i.test(message)) {
                throw new Error(`The "${MAGAZINE_BUCKET}" storage bucket does not exist yet. Run supabase_magazine_storage.sql in the Supabase SQL editor.`);
            }
            if (/exceeded the maximum allowed size|payload too large|413/i.test(message)) {
                throw new Error("This PDF is larger than the storage upload limit. Compress the PDF or raise the limit in Supabase (Storage → Settings).");
            }
            if (/row-level security|unauthorized|not authorized/i.test(message)) {
                throw new Error("Upload was refused. Make sure you are signed in to the admin.");
            }
            throw new Error(message);
        }

        const { data } = supabase.storage.from(MAGAZINE_BUCKET).getPublicUrl(path);
        return data.publicUrl;
    },
};
