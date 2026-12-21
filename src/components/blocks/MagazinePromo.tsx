"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import styles from "./MagazinePromo.module.css";
import { Check, Copy, CreditCard, Heart, Landmark, Lock } from "lucide-react";
import { Button } from "../ui/Button";
import {
    BankAccount,
    CURRENT_ISSUE_ID,
    MagazineIssue,
    MagazinePromoConfig,
    MagazineSupportConfig,
    SUPPORT_DEFAULTS,
    validBankAccounts,
    validSupportOptions,
    getVisibleIssues,
    isGoogleDriveUrl,
    issueDownloadPath,
} from "@/lib/magazine";

interface MagazinePromoProps {
    config: MagazinePromoConfig;
    /** Render time from the server, used for scheduled releases. */
    now?: number;
}

export function MagazinePromo({ config, now }: MagazinePromoProps) {
    const issues = getVisibleIssues(config, now);
    if (issues.length === 0) return null;
    // Keyed so the selection resets when a scheduled issue goes live.
    return <MagazinePromoCard key={issues[0].id} config={config} issues={issues} />;
}

function MagazinePromoCard({ config, issues }: { config: MagazinePromoConfig; issues: MagazineIssue[] }) {
    const [selectedId, setSelectedId] = useState(issues[0].id);
    const issue = issues.find((i) => i.id === selectedId) || issues[0];
    const isLatest = issue.id === issues[0].id;
    // While a new issue is scheduled, the newest past issue leads the card.
    const isNewRelease = isLatest && issue.id === CURRENT_ISSUE_ID;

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
    const tag = isNewRelease ? "NEW RELEASE" : isLatest ? "LATEST ISSUE" : `PAST ISSUE${issue.label ? ` · ${issue.label.toUpperCase()}` : ""}`;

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

                    {config.support?.enabled && <SupportPanel support={config.support} />}
                </div>
            </div>
        </section>
    );
}

function SupportPanel({ support }: { support: MagazineSupportConfig }) {
    const links = validSupportOptions(support);
    const accounts = validBankAccounts(support);
    if (links.length === 0 && accounts.length === 0) return null;

    const methodCount = (links.length > 0 ? 1 : 0) + (accounts.length > 0 ? 1 : 0);

    return (
        <aside id="support" className={styles.support} aria-label="Support the magazine">
            <div className={styles.supportText}>
                <span className={styles.supportTag}>
                    <Heart size={12} aria-hidden="true" /> SUPPORT THE MAGAZINE
                </span>
                <h3 className={styles.supportHeading}>{support.heading?.trim() || SUPPORT_DEFAULTS.heading}</h3>
                <p className={styles.supportMessage}>{support.message?.trim() || SUPPORT_DEFAULTS.message}</p>
            </div>

            <div className={`${styles.supportMethods} ${methodCount === 2 ? styles.supportMethodsTwo : ""}`}>
                {links.length > 0 && (
                    <div className={styles.method}>
                        <div className={styles.methodHeader}>
                            <CreditCard size={16} aria-hidden="true" />
                            <span>Give online</span>
                        </div>
                        <p className={styles.methodHint}>Quick and secure checkout. Card, bank or USSD.</p>
                        <div className={styles.methodButtons}>
                            {links.map((option, i) => (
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
                        <p className={styles.methodFooter}>
                            <Lock size={12} aria-hidden="true" />
                            Secure checkout. We never see your card details.
                        </p>
                    </div>
                )}

                {accounts.length > 0 && (
                    <div className={styles.method}>
                        <div className={styles.methodHeader}>
                            <Landmark size={16} aria-hidden="true" />
                            <span>{links.length > 0 ? "Prefer a bank transfer?" : "Bank transfer"}</span>
                        </div>
                        <p className={styles.methodHint}>Send any amount straight from your banking app.</p>
                        <div className={styles.accountList}>
                            {accounts.map((account, i) => (
                                <BankAccountCard key={i} account={account} />
                            ))}
                        </div>
                        {support.transferNote?.trim() && <p className={`${styles.methodFooter} ${styles.transferNote}`}>{support.transferNote.trim()}</p>}
                    </div>
                )}
            </div>
        </aside>
    );
}

function BankAccountCard({ account }: { account: BankAccount }) {
    const [copied, setCopied] = useState(false);
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const number = account.accountNumber.trim();

    useEffect(() => () => {
        if (timer.current) clearTimeout(timer.current);
    }, []);

    const copy = async () => {
        try {
            await navigator.clipboard.writeText(number.replace(/\s+/g, ""));
        } catch {
            // Older browsers: fall back to a temporary text field.
            const field = document.createElement("textarea");
            field.value = number.replace(/\s+/g, "");
            document.body.appendChild(field);
            field.select();
            document.execCommand("copy");
            field.remove();
        }
        setCopied(true);
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => setCopied(false), 2000);
    };

    return (
        <div className={styles.account}>
            {(account.label?.trim() || account.bankName?.trim()) && (
                <div className={styles.accountBank}>
                    {[account.label?.trim(), account.bankName?.trim()].filter(Boolean).join(" · ")}
                </div>
            )}
            <div className={styles.accountNumberRow}>
                <span className={styles.accountNumber}>{number}</span>
                <button
                    type="button"
                    onClick={copy}
                    className={`${styles.copyButton} ${copied ? styles.copied : ""}`}
                    aria-label={copied ? "Account number copied" : `Copy account number ${number}`}
                >
                    {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
                    <span>{copied ? "Copied" : "Copy"}</span>
                </button>
            </div>
            {account.accountName?.trim() && <div className={styles.accountName}>{account.accountName.trim()}</div>}
            <span className={styles.srOnly} aria-live="polite">{copied ? "Account number copied" : ""}</span>
        </div>
    );
}
