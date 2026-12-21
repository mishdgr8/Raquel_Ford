"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useParams } from "next/navigation";
import { articleService } from "@/lib/services/articles";
import { serializeFirestoreData } from "@/lib/utils";
import type { Article } from "@/lib/types";

const ArticleEditor = dynamic(
    () => import("@/components/admin/ArticleEditor").then(m => ({ default: m.ArticleEditor })),
    { loading: () => <Message>Loading editor...</Message> }
);

function Message({ children }: { children: React.ReactNode }) {
    return <div style={{ padding: '4rem', textAlign: 'center', color: 'var(--muted-foreground)' }}>{children}</div>;
}

type LoadState =
    | { status: "loading" }
    | { status: "ready"; article: Article }
    | { status: "missing" }
    | { status: "error"; message: string };

/**
 * Loads the article in the browser, with the signed-in admin's session.
 * Drafts are only readable by admins (row level security), so loading on
 * the server, where there is no session, can't see them.
 */
export default function EditArticlePage() {
    const { id } = useParams<{ id: string }>();
    const [state, setState] = useState<LoadState>({ status: "loading" });

    useEffect(() => {
        let cancelled = false;
        articleService
            .getArticleById(id)
            .then((article) => {
                if (!cancelled) setState({ status: "ready", article: serializeFirestoreData(article) });
            })
            .catch((err: { code?: string; message?: string }) => {
                if (cancelled) return;
                if (err?.code === "PGRST116") setState({ status: "missing" });
                else setState({ status: "error", message: err?.message || "Unknown error" });
            });
        return () => {
            cancelled = true;
        };
    }, [id]);

    if (state.status === "loading") return <Message>Loading article...</Message>;
    if (state.status === "missing") {
        return (
            <Message>
                This article wasn&apos;t found, or your account doesn&apos;t have admin access.{" "}
                <Link href="/admin/articles">Back to articles</Link>
            </Message>
        );
    }
    if (state.status === "error") {
        return (
            <Message>
                Couldn&apos;t load this article: {state.message}{" "}
                <Link href="/admin/articles">Back to articles</Link>
            </Message>
        );
    }

    return (
        <div style={{ padding: '0 2rem' }}>
            <ArticleEditor articleId={id} initialData={state.article} />
        </div>
    );
}
