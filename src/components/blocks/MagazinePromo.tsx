"use client";

import { useState } from "react";
import Image from "next/image";
import styles from "./MagazinePromo.module.css";
import { Heart } from "lucide-react";
import { Button } from "../ui/Button";
import {
    MagazinePromoConfig,
    SUPPORT_DEFAULTS,
    validSupportOptions,
    getVisibleIssues,
    isGoogleDriveUrl,
    issueDownloadPath,
} from "@/lib/magazine";

interface MagazinePromoProps {
    config: MagazinePromoConfig;
}

export function MagazinePromo({ config }: MagazinePromoProps) {
    const issues = getVisibleIssues(config);
    const [selectedId, setSelectedId] = useState(issues[0].id);
    const issue = issues.find((i) => i.id === selectedId) || issues[0];
    const isLatest = issue.id === issues[0].id;

    // Preview image the reader clicked; null shows the cover.
    const [previewImage, setPreviewImage] = useState<string | null>(null);
    const coverImage = issue.coverImage || null;
    const activeImage = previewImage || coverImage;
    const showingPreview = previewImage !== null && previewImage !== coverImage;

    const selectIssue = (id: string) => {
        setSelectedId(id);
        setPreviewImage(null);
    };

    const previews = issue.previewImages || [];
    const opensExternalPage = isGoogleDriveUrl(issue.downloadUrl);
    const supportOptions = config.support?.enabled ? validSupportOptions(config.support) : [];
    const tag = isLatest ? "NEW RELEASE" : `PAST ISSUE${issue.label ? ` · ${issue.label.toUpperCase()}` : ""}`;

    return (
        <section className={styles.section}>
            <div className="container">
                <div className={styles.card}>
                    <div className={styles.content}>
                        <span className={styles.tag}>{tag}</span>
                        <h2 className={styles.title}>{issue.title || "THE RAQUEL FORD MAGAZINE"}</h2>
                        <p className={styles.description}>
                            {issue.description || "Download our latest digital issue featuring exclusive interviews, fashion trends, and culinary secrets."}
                        </p>
                        {issue.downloadUrl ? (
                            <a
                                href={issueDownloadPath(issue)}
                                {...(opensExternalPage ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                            >
                                <Button className={styles.button}>{isLatest ? "DOWNLOAD NOW" : "DOWNLOAD THIS ISSUE"}</Button>
                            </a>
                        ) : (
                            <Button className={styles.button} disabled>COMING SOON</Button>
                        )}

                        {issues.length > 1 && (
                            <div className={styles.editions}>
                                <p className={styles.editionsLabel}>
                                    {isLatest ? "Missed an issue? Browse past editions" : "Browse editions"}
                                </p>
                                <div className={styles.editionList} role="tablist" aria-label="Magazine editions">
                                    {issues.map((item, index) => (
                                        <button
                                            key={item.id}
                                            type="button"
                                            role="tab"
                                            aria-selected={item.id === issue.id}
                                            className={`${styles.editionButton} ${item.id === issue.id ? styles.editionActive : ""}`}
                                            onClick={() => selectIssue(item.id)}
                                        >
                                            {item.label || (index === 0 ? "Latest" : `Issue ${issues.length - index}`)}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                    <div className={styles.visual}>
                        <div
                            className={`${styles.mainCover} ${showingPreview ? styles.canReset : ""}`}
                            onClick={() => showingPreview && setPreviewImage(null)}
                            title={showingPreview ? "Return to main cover" : ""}
                        >
                            {activeImage ? (
                                <Image
                                    key={activeImage}
                                    src={activeImage}
                                    alt={issue.title || "Magazine cover"}
                                    fill
                                    className={styles.coverImage}
                                    loading="lazy"
                                />
                            ) : (
                                <div className={styles.magazinePlaceholder}>
                                    <span>COVER</span>
                                </div>
                            )}

                            {showingPreview && (
                                <div className={styles.resetOverlay}>
                                    <span>RETURN TO COVER</span>
                                </div>
                            )}
                        </div>

                        {previews.length > 0 && (
                            <div className={styles.previewStack}>
                                {previews.slice(0, 3).map((img, i) => (
                                    <div
                                        key={`${issue.id}-${i}`}
                                        className={`${styles.previewItem} ${previewImage === img ? styles.activePreview : ""}`}
                                        onClick={() => setPreviewImage(previewImage === img ? null : img)}
                                    >
                                        <Image src={img} alt={`Preview ${i + 1}`} fill className={styles.previewImage} />
                                    </div>
                                ))}
                                {previews.length < 3 &&
                                    Array.from({ length: 3 - previews.length }).map((_, i) => (
                                        <div key={`empty-${i}`} className={styles.previewPlaceholder}>
                                            <span>PREVIEW</span>
                                        </div>
                                    ))}
                            </div>
                        )}
                    </div>

                    {supportOptions.length > 0 && (
                        <aside className={styles.support} aria-label="Support the magazine">
                            <div className={styles.supportText}>
                                <span className={styles.supportTag}>
                                    <Heart size={12} aria-hidden="true" /> SUPPORT THE MAGAZINE
                                </span>
                                <h3 className={styles.supportHeading}>
                                    {config.support?.heading?.trim() || SUPPORT_DEFAULTS.heading}
                                </h3>
                                <p className={styles.supportMessage}>
                                    {config.support?.message?.trim() || SUPPORT_DEFAULTS.message}
                                </p>
                            </div>
                            <div className={styles.supportActions}>
                                {supportOptions.map((option, i) => (
                                    <a
                                        key={i}
                                        href={option.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className={`${styles.supportButton} ${i === 0 ? styles.supportPrimary : ""}`}
                                    >
                                        {option.label}
                                    </a>
                                ))}
                            </div>
                        </aside>
                    )}
                </div>
            </div>
        </section>
    );
}
