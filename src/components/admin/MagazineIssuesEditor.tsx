"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ArrowDown, CalendarClock, Download, ArrowUp, ChevronDown, ChevronRight, Eye, EyeOff, FileText, Images, Plus, Trash2, X } from "lucide-react";
import { Input } from "../ui/Input";
import { MediaLibraryModal } from "./MediaLibraryModal";
import { mediaService } from "@/lib/services/media";
import { magazineStorage } from "@/lib/services/magazineStorage";
import { DownloadCounterNotSetUp, magazineDownloads } from "@/lib/services/magazineDownloads";
import {
    CURRENT_ISSUE_ID,
    MagazineIssue,
    MagazinePromoConfig,
    BankAccount,
    MagazineSupportConfig,
    SUPPORT_DEFAULTS,
    SupportOption,
    getCurrentIssue,
    isCurrentIssueReleased,
    isGoogleDriveUrl,
    newIssueId,
} from "@/lib/magazine";
import inspectorStyles from "./BlockInspector.module.css";
import styles from "./MagazineIssuesEditor.module.css";

interface MagazineIssuesEditorProps {
    config: MagazinePromoConfig;
    onChange: (config: MagazinePromoConfig) => void;
}

type LibraryTarget = { issueId: string; slot: "cover" | number } | null;

export function MagazineIssuesEditor({ config, onChange }: MagazineIssuesEditorProps) {
    const [libraryTarget, setLibraryTarget] = useState<LibraryTarget>(null);
    const [expandedPast, setExpandedPast] = useState<string | null>(null);

    const current = getCurrentIssue(config);
    const pastIssues = config.pastIssues || [];
    const downloads = useDownloadCounts([current.downloadUrl, ...pastIssues.map((p) => p.downloadUrl)]);

    const updateIssue = (issueId: string, patch: Partial<MagazineIssue>) => {
        if (issueId === CURRENT_ISSUE_ID) {
            const next: MagazinePromoConfig = { ...config };
            if ("label" in patch) next.issueLabel = patch.label;
            if ("title" in patch) next.title = patch.title;
            if ("description" in patch) next.description = patch.description;
            if ("coverImage" in patch) next.coverImage = patch.coverImage;
            if ("previewImages" in patch) next.previewImages = patch.previewImages;
            if ("downloadUrl" in patch) next.downloadUrl = patch.downloadUrl;
            onChange(next);
            return;
        }
        onChange({
            ...config,
            pastIssues: pastIssues.map((issue) => (issue.id === issueId ? { ...issue, ...patch } : issue)),
        });
    };

    const findIssue = (issueId: string) =>
        issueId === CURRENT_ISSUE_ID ? current : pastIssues.find((issue) => issue.id === issueId);

    const startNewIssue = () => {
        let label = current.label?.trim();
        if (!label) {
            const answer = window.prompt(
                "Give the current issue a label before it moves to Past Issues (readers see this on the edition buttons, e.g. \"2025 Edition\"):",
                ""
            );
            if (answer === null) return;
            label = answer.trim();
            if (!label) {
                alert("A label is needed so readers can tell the issues apart.");
                return;
            }
        }
        if (!window.confirm(`Move "${label}" to Past Issues and start a blank new issue?\n\nNothing is deleted: the old issue stays downloadable from the homepage. Remember to click Save on the template afterwards.`)) {
            return;
        }

        const archived: MagazineIssue = {
            id: newIssueId(),
            label,
            title: current.title,
            description: current.description,
            coverImage: current.coverImage,
            previewImages: current.previewImages,
            downloadUrl: current.downloadUrl,
        };

        onChange({
            ...config,
            issueLabel: "",
            title: "",
            description: "",
            coverImage: "",
            previewImages: [],
            downloadUrl: "",
            releaseAt: undefined,
            pastIssues: [archived, ...pastIssues],
        });
        setExpandedPast(null);
    };

    const movePast = (index: number, direction: -1 | 1) => {
        const target = index + direction;
        if (target < 0 || target >= pastIssues.length) return;
        const next = [...pastIssues];
        [next[index], next[target]] = [next[target], next[index]];
        onChange({ ...config, pastIssues: next });
    };

    const deletePast = (issue: MagazineIssue) => {
        if (!window.confirm(`Delete "${issue.label || issue.title || "this issue"}" from Past Issues?\n\nReaders will no longer be able to download it from the site. The PDF file itself is not deleted from storage.`)) {
            return;
        }
        onChange({ ...config, pastIssues: pastIssues.filter((p) => p.id !== issue.id) });
        if (expandedPast === issue.id) setExpandedPast(null);
    };

    return (
        <div className={styles.editor}>
            <section className={styles.section}>
                <div className={styles.sectionHeader}>
                    <div>
                        <h4 className={styles.sectionTitle}>Current issue</h4>
                        <p className={styles.hint}>Shown first on the homepage with the NEW RELEASE tag (once released, if scheduled).</p>
                    </div>
                    <DownloadBadge downloads={downloads} url={current.downloadUrl} />
                </div>
                <IssueFields
                    issue={current}
                    onChange={(patch) => updateIssue(CURRENT_ISSUE_ID, patch)}
                    onOpenLibrary={(slot) => setLibraryTarget({ issueId: CURRENT_ISSUE_ID, slot })}
                    labelPlaceholder="e.g. 2026 Edition"
                />
                <ReleaseSchedule
                    releaseAt={config.releaseAt}
                    onChange={(releaseAt) => onChange({ ...config, releaseAt })}
                />
                <button type="button" className={styles.newIssueButton} onClick={startNewIssue}>
                    <Plus size={16} />
                    Start new issue
                </button>
                <p className={styles.hint}>
                    Moves the current issue into Past Issues (still downloadable) and gives you a blank form for the new one.
                </p>
            </section>

            <section className={styles.section}>
                <div className={styles.sectionHeader}>
                    <div>
                        <h4 className={styles.sectionTitle}>Past issues ({pastIssues.length})</h4>
                        <p className={styles.hint}>Readers can switch to these from the edition buttons. Top of the list appears first.</p>
                    </div>
                </div>

                {pastIssues.length === 0 ? (
                    <p className={styles.empty}>No past issues yet. Use &quot;Start new issue&quot; when the next edition is ready.</p>
                ) : (
                    <ul className={styles.pastList}>
                        {pastIssues.map((issue, index) => {
                            const isOpen = expandedPast === issue.id;
                            return (
                                <li key={issue.id} className={`${styles.pastItem} ${issue.hidden ? styles.pastItemHidden : ""}`}>
                                    <div className={styles.pastRow}>
                                        <button
                                            type="button"
                                            className={styles.pastToggle}
                                            onClick={() => setExpandedPast(isOpen ? null : issue.id)}
                                            aria-expanded={isOpen}
                                        >
                                            {isOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                                            <span className={styles.pastThumb}>
                                                {issue.coverImage ? (
                                                    <Image src={issue.coverImage} alt="" fill style={{ objectFit: "cover" }} />
                                                ) : null}
                                            </span>
                                            <span className={styles.pastText}>
                                                <strong>{issue.label || "Untitled issue"}</strong>
                                                <span>{issue.hidden ? "Hidden from readers" : issue.downloadUrl ? "Downloadable" : "No PDF yet"}</span>
                                                {issue.downloadUrl && downloads.counts?.[issue.downloadUrl] !== undefined && (
                                                    <span className={styles.pastDownloads}>
                                                        <Download size={11} /> {formatDownloads(downloads.counts[issue.downloadUrl])}
                                                    </span>
                                                )}
                                            </span>
                                        </button>
                                        <div className={styles.pastActions}>
                                            <button type="button" title="Move up" disabled={index === 0} onClick={() => movePast(index, -1)}>
                                                <ArrowUp size={14} />
                                            </button>
                                            <button type="button" title="Move down" disabled={index === pastIssues.length - 1} onClick={() => movePast(index, 1)}>
                                                <ArrowDown size={14} />
                                            </button>
                                            <button
                                                type="button"
                                                title={issue.hidden ? "Show to readers" : "Hide from readers"}
                                                onClick={() => updateIssue(issue.id, { hidden: !issue.hidden })}
                                            >
                                                {issue.hidden ? <EyeOff size={14} /> : <Eye size={14} />}
                                            </button>
                                            <button type="button" title="Delete" className={styles.danger} onClick={() => deletePast(issue)}>
                                                <Trash2 size={14} />
                                            </button>
                                        </div>
                                    </div>
                                    {isOpen && (
                                        <div className={styles.pastBody}>
                                            <IssueFields
                                                issue={issue}
                                                onChange={(patch) => updateIssue(issue.id, patch)}
                                                onOpenLibrary={(slot) => setLibraryTarget({ issueId: issue.id, slot })}
                                                labelPlaceholder="e.g. 2025 Edition"
                                            />
                                        </div>
                                    )}
                                </li>
                            );
                        })}
                    </ul>
                )}
            </section>

            <SupportEditor
                support={config.support || {}}
                onChange={(support) => onChange({ ...config, support })}
            />

            <MediaLibraryModal
                isOpen={libraryTarget !== null}
                onClose={() => setLibraryTarget(null)}
                title={libraryTarget?.slot === "cover" ? "Select Cover Image" : "Select Preview Image"}
                onSelect={(url) => {
                    if (!libraryTarget) return;
                    const issue = findIssue(libraryTarget.issueId);
                    if (!issue) return;
                    if (libraryTarget.slot === "cover") {
                        updateIssue(libraryTarget.issueId, { coverImage: url });
                    } else {
                        const previews = [...(issue.previewImages || [])];
                        previews[libraryTarget.slot] = url;
                        updateIssue(libraryTarget.issueId, { previewImages: previews });
                    }
                }}
            />
        </div>
    );
}

interface IssueFieldsProps {
    issue: MagazineIssue;
    onChange: (patch: Partial<MagazineIssue>) => void;
    onOpenLibrary: (slot: "cover" | number) => void;
    labelPlaceholder: string;
}

function IssueFields({ issue, onChange, onOpenLibrary, labelPlaceholder }: IssueFieldsProps) {
    const [busy, setBusy] = useState<null | "cover" | "previews" | "pdf">(null);
    const [pdfError, setPdfError] = useState<string | null>(null);
    const coverInput = useRef<HTMLInputElement>(null);
    const previewInput = useRef<HTMLInputElement>(null);
    const pdfInput = useRef<HTMLInputElement>(null);
    const previewSlot = useRef(0);

    const previews = issue.previewImages || [];

    const uploadCover = async (file: File) => {
        setBusy("cover");
        try {
            const result = await mediaService.uploadMedia(file, "magazine");
            onChange({ coverImage: result.url });
        } catch (err) {
            console.error("Cover upload failed:", err);
            alert("Cover upload failed");
        } finally {
            setBusy(null);
        }
    };

    const uploadPreviews = async (files: File[], startSlot: number) => {
        setBusy("previews");
        try {
            const results = await Promise.all(files.map((f) => mediaService.uploadMedia(f, "magazine")));
            const next = [...previews];
            results.forEach((res, i) => {
                if (startSlot + i < 3) next[startSlot + i] = res.url;
            });
            onChange({ previewImages: next });
        } catch (err) {
            console.error("Preview upload failed:", err);
            alert("Preview upload failed");
        } finally {
            setBusy(null);
        }
    };

    const uploadPdf = async (file: File) => {
        setBusy("pdf");
        setPdfError(null);
        try {
            const url = await magazineStorage.uploadPdf(file);
            onChange({ downloadUrl: url });
        } catch (err) {
            console.error("PDF upload failed:", err);
            setPdfError(err instanceof Error ? err.message : "PDF upload failed");
        } finally {
            setBusy(null);
        }
    };

    const removePreview = (slot: number) => {
        const next = [...previews];
        next.splice(slot, 1);
        onChange({ previewImages: next });
    };

    return (
        <div className={styles.fields}>
            <div className={inspectorStyles.fieldGroup}>
                <label>Issue label</label>
                <Input
                    value={issue.label || ""}
                    onChange={(e) => onChange({ label: e.target.value })}
                    placeholder={labelPlaceholder}
                />
            </div>

            <div className={inspectorStyles.fieldGroup}>
                <label>Title</label>
                <Input
                    value={issue.title || ""}
                    onChange={(e) => onChange({ title: e.target.value })}
                    placeholder="THE RAQUEL FORD MAGAZINE"
                />
            </div>

            <div className={inspectorStyles.fieldGroup}>
                <label>Description</label>
                <textarea
                    className={inspectorStyles.textarea}
                    value={issue.description || ""}
                    onChange={(e) => onChange({ description: e.target.value })}
                />
            </div>

            <div className={inspectorStyles.fieldGroup}>
                <label>Cover image</label>
                <input
                    ref={coverInput}
                    type="file"
                    accept="image/*"
                    hidden
                    onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = "";
                        if (file) uploadCover(file);
                    }}
                />
                {issue.coverImage ? (
                    <div className={styles.coverRow}>
                        <div className={styles.coverThumb}>
                            <Image src={issue.coverImage} alt="Cover preview" fill style={{ objectFit: "cover" }} />
                        </div>
                        <div className={styles.stackedButtons}>
                            <button type="button" className={styles.smallButton} onClick={() => coverInput.current?.click()} disabled={busy !== null}>
                                {busy === "cover" ? "Uploading..." : "Replace"}
                            </button>
                            <button type="button" className={styles.smallButton} onClick={() => onOpenLibrary("cover")}>
                                <Images size={12} /> Library
                            </button>
                            <button type="button" className={`${styles.smallButton} ${styles.danger}`} onClick={() => onChange({ coverImage: "" })}>
                                Remove
                            </button>
                        </div>
                    </div>
                ) : (
                    <div className={styles.buttonRow}>
                        <button type="button" className={styles.dashedButton} onClick={() => coverInput.current?.click()} disabled={busy !== null}>
                            {busy === "cover" ? "Uploading..." : "Upload"}
                        </button>
                        <button type="button" className={styles.outlineButton} onClick={() => onOpenLibrary("cover")}>
                            <Images size={16} /> Library
                        </button>
                    </div>
                )}
            </div>

            <div className={inspectorStyles.fieldGroup}>
                <label>Preview images (up to 3)</label>
                <input
                    ref={previewInput}
                    type="file"
                    accept="image/*"
                    multiple
                    hidden
                    onChange={(e) => {
                        const files = Array.from(e.target.files || []);
                        e.target.value = "";
                        if (files.length) uploadPreviews(files, previewSlot.current);
                    }}
                />
                <div className={styles.previewGrid}>
                    {[0, 1, 2].map((slot) => {
                        const url = previews[slot];
                        return (
                            <div key={slot} className={styles.previewSlot}>
                                {url ? (
                                    <>
                                        <Image src={url} alt={`Preview ${slot + 1}`} fill style={{ objectFit: "cover" }} />
                                        <button type="button" className={styles.previewRemove} title="Remove" onClick={() => removePreview(slot)}>
                                            <X size={12} />
                                        </button>
                                    </>
                                ) : (
                                    <div className={styles.previewEmpty}>
                                        <button
                                            type="button"
                                            disabled={busy !== null}
                                            onClick={() => {
                                                previewSlot.current = Math.min(slot, previews.length);
                                                previewInput.current?.click();
                                            }}
                                        >
                                            {busy === "previews" ? "..." : "Upload"}
                                        </button>
                                        <button type="button" onClick={() => onOpenLibrary(Math.min(slot, previews.length))}>
                                            Library
                                        </button>
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            </div>

            <div className={inspectorStyles.fieldGroup}>
                <label>Magazine PDF</label>
                <input
                    ref={pdfInput}
                    type="file"
                    accept="application/pdf"
                    hidden
                    onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = "";
                        if (file) uploadPdf(file);
                    }}
                />
                <div className={styles.buttonRow}>
                    <button type="button" className={styles.dashedButton} onClick={() => pdfInput.current?.click()} disabled={busy !== null}>
                        <FileText size={16} />
                        {busy === "pdf" ? "Uploading PDF... (large files take a while)" : issue.downloadUrl ? "Replace PDF" : "Upload PDF"}
                    </button>
                </div>
                <Input
                    value={issue.downloadUrl || ""}
                    onChange={(e) => onChange({ downloadUrl: e.target.value })}
                    placeholder="...or paste a link to the PDF"
                />
                {pdfError && <p className={styles.error}>{pdfError}</p>}
                {isGoogleDriveUrl(issue.downloadUrl) && (
                    <p className={styles.warning}>
                        This is a Google Drive link. The site will try Drive&apos;s direct-download link, but for large files Google still shows its own page first. Upload the PDF here instead so readers get it straight away.
                    </p>
                )}
                {!issue.downloadUrl && <p className={styles.hint}>Without a PDF the download button won&apos;t do anything.</p>}
            </div>
        </div>
    );
}

const MAX_SUPPORT_OPTIONS = 3;
const MAX_BANK_ACCOUNTS = 2;

function isValidLink(url: string) {
    try {
        const { protocol } = new URL(url);
        return protocol === "https:" || protocol === "http:";
    } catch {
        return false;
    }
}

function SupportEditor({ support, onChange }: { support: MagazineSupportConfig; onChange: (s: MagazineSupportConfig) => void }) {
    const options = support.options || [];

    const accounts = support.accounts || [];

    const setAccount = (index: number, patch: Partial<BankAccount>) => {
        const next = accounts.map((a, i) => (i === index ? { ...a, ...patch } : a));
        onChange({ ...support, accounts: next });
    };

    const setOption = (index: number, patch: Partial<SupportOption>) => {
        const next = options.map((o, i) => (i === index ? { ...o, ...patch } : o));
        onChange({ ...support, options: next });
    };

    return (
        <section className={styles.section}>
            <div className={styles.sectionHeader}>
                <div>
                    <h4 className={styles.sectionTitle}>Donations</h4>
                    <p className={styles.hint}>Adds a &quot;Support the magazine&quot; strip under the magazine card. Readers can give online or by bank transfer.</p>
                </div>
            </div>

            <label className={styles.toggle}>
                <input
                    type="checkbox"
                    checked={!!support.enabled}
                    onChange={(e) => onChange({ ...support, enabled: e.target.checked })}
                />
                Show the donation section on the homepage
            </label>

            {support.enabled && (
                <div className={styles.fields}>
                    <div className={inspectorStyles.fieldGroup}>
                        <label>Heading</label>
                        <Input
                            value={support.heading || ""}
                            onChange={(e) => onChange({ ...support, heading: e.target.value })}
                            placeholder={SUPPORT_DEFAULTS.heading}
                        />
                    </div>
                    <div className={inspectorStyles.fieldGroup}>
                        <label>Message</label>
                        <textarea
                            className={inspectorStyles.textarea}
                            value={support.message || ""}
                            onChange={(e) => onChange({ ...support, message: e.target.value })}
                            placeholder={SUPPORT_DEFAULTS.message}
                        />
                    </div>
                    <div className={inspectorStyles.fieldGroup}>
                        <label>Give online: payment links (up to {MAX_SUPPORT_OPTIONS})</label>
                        <p className={styles.hint}>
                            Paste the link to a donation or payment page, e.g. a Paystack payment page, PayPal.me, Stripe payment link, Buy Me a Coffee or Ko-fi. The first button is highlighted.
                        </p>
                        {options.map((option, index) => {
                            const badLink = option.url.trim() !== "" && !isValidLink(option.url.trim());
                            return (
                                <div key={index} className={styles.supportOption}>
                                    <div className={styles.supportOptionRow}>
                                        <Input
                                            value={option.label}
                                            onChange={(e) => setOption(index, { label: e.target.value })}
                                            placeholder={index === 0 ? "e.g. Donate with Paystack" : "e.g. Donate in USD (PayPal)"}
                                        />
                                        <button
                                            type="button"
                                            className={styles.iconButton}
                                            title="Remove button"
                                            onClick={() => onChange({ ...support, options: options.filter((_, i) => i !== index) })}
                                        >
                                            <Trash2 size={14} />
                                        </button>
                                    </div>
                                    <Input
                                        value={option.url}
                                        onChange={(e) => setOption(index, { url: e.target.value.trim() })}
                                        placeholder="https://paystack.com/pay/..."
                                    />
                                    {badLink && <p className={styles.error}>This needs to be a full link starting with https://</p>}
                                </div>
                            );
                        })}
                        {options.length < MAX_SUPPORT_OPTIONS && (
                            <button
                                type="button"
                                className={styles.outlineButton}
                                onClick={() => onChange({ ...support, options: [...options, { label: "", url: "" }] })}
                            >
                                <Plus size={16} /> Add donation button
                            </button>
                        )}
                        {options.length === 0 && (
                            <p className={styles.hint}>Optional. Add a payment link, bank details below, or both.</p>
                        )}
                    </div>

                    <div className={inspectorStyles.fieldGroup}>
                        <label>Bank transfer (up to {MAX_BANK_ACCOUNTS} accounts)</label>
                        <p className={styles.hint}>
                            For readers who&apos;d rather not enter card details. Shown with a &quot;Copy&quot; button for the account number.
                        </p>
                        {accounts.map((account, index) => (
                            <div key={index} className={styles.supportOption}>
                                <div className={styles.supportOptionRow}>
                                    <Input
                                        value={account.bankName || ""}
                                        onChange={(e) => setAccount(index, { bankName: e.target.value })}
                                        placeholder="Bank name, e.g. GTBank"
                                    />
                                    <button
                                        type="button"
                                        className={styles.iconButton}
                                        title="Remove account"
                                        onClick={() => onChange({ ...support, accounts: accounts.filter((_, i) => i !== index) })}
                                    >
                                        <Trash2 size={14} />
                                    </button>
                                </div>
                                <Input
                                    value={account.accountNumber}
                                    onChange={(e) => setAccount(index, { accountNumber: e.target.value.replace(/[^0-9 ]/g, "") })}
                                    placeholder="Account number"
                                    inputMode="numeric"
                                />
                                <Input
                                    value={account.accountName || ""}
                                    onChange={(e) => setAccount(index, { accountName: e.target.value })}
                                    placeholder="Account name"
                                />
                                <Input
                                    value={account.label || ""}
                                    onChange={(e) => setAccount(index, { label: e.target.value })}
                                    placeholder={index === 0 ? "Label (optional), e.g. Naira" : "Label (optional), e.g. USD domiciliary"}
                                />
                            </div>
                        ))}
                        {accounts.length < MAX_BANK_ACCOUNTS && (
                            <button
                                type="button"
                                className={styles.outlineButton}
                                onClick={() => onChange({ ...support, accounts: [...accounts, { accountNumber: "" }] })}
                            >
                                <Plus size={16} /> Add bank account
                            </button>
                        )}
                        {accounts.length > 0 && (
                            <Input
                                value={support.transferNote || ""}
                                onChange={(e) => onChange({ ...support, transferNote: e.target.value })}
                                placeholder={'Note (optional), e.g. Use "Magazine" as your reference'}
                            />
                        )}
                    </div>

                    {options.length === 0 && accounts.length === 0 && (
                        <p className={styles.warning}>Add a payment link or bank account, otherwise the section stays hidden.</p>
                    )}
                </div>
            )}
        </section>
    );
}

/** ISO string -> value for <input type="datetime-local"> in the admin's own time zone. */
function toLocalInputValue(iso?: string) {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function ReleaseSchedule({ releaseAt, onChange }: { releaseAt?: string; onChange: (value: string | undefined) => void }) {
    const scheduled = !!releaseAt;
    const released = isCurrentIssueReleased({ releaseAt });
    const when = releaseAt
        ? new Date(releaseAt).toLocaleString(undefined, { dateStyle: "full", timeStyle: "short" })
        : "";

    const toggle = (on: boolean) => {
        if (!on) return onChange(undefined);
        // Default: tomorrow at 9:00 in the admin's time zone.
        const d = new Date();
        d.setDate(d.getDate() + 1);
        d.setHours(9, 0, 0, 0);
        onChange(d.toISOString());
    };

    return (
        <div className={styles.schedule}>
            <label className={styles.scheduleToggle}>
                <input type="checkbox" checked={scheduled} onChange={(e) => toggle(e.target.checked)} />
                <CalendarClock size={16} />
                Schedule release
            </label>
            {scheduled && (
                <>
                    <input
                        type="datetime-local"
                        className={styles.scheduleInput}
                        value={toLocalInputValue(releaseAt)}
                        onChange={(e) => {
                            const d = new Date(e.target.value);
                            if (!Number.isNaN(d.getTime())) onChange(d.toISOString());
                        }}
                    />
                    <p className={`${styles.scheduleStatus} ${released ? styles.scheduleLive : ""}`}>
                        {released
                            ? `Live: the release time (${when}) has passed, so readers can see this issue.`
                            : `Hidden until ${when}. Until then readers see the newest past issue, and this issue's download link doesn't work. It goes live by itself within a minute of that time.`}
                    </p>
                </>
            )}
            {!scheduled && (
                <p className={styles.hint}>Turn on to keep this issue hidden from readers until a date and time you choose.</p>
            )}
        </div>
    );
}

type DownloadCounts = { counts: Record<string, number> | null; notSetUp: boolean };

/** All-time download counts for the given PDF addresses, keyed by address. */
function useDownloadCounts(urls: (string | undefined)[]): DownloadCounts {
    const key = urls.filter(Boolean).join("\n");
    const [state, setState] = useState<DownloadCounts>({ counts: null, notSetUp: false });

    useEffect(() => {
        let cancelled = false;
        const list = key ? key.split("\n") : [];
        if (list.length === 0) return;
        magazineDownloads
            .countsByUrl(list)
            .then((counts) => !cancelled && setState({ counts, notSetUp: false }))
            .catch((err) => {
                if (cancelled) return;
                if (err instanceof DownloadCounterNotSetUp) setState({ counts: null, notSetUp: true });
                else console.warn("Couldn't load download counts:", err);
            });
        return () => {
            cancelled = true;
        };
    }, [key]);

    return state;
}

function formatDownloads(n: number) {
    return `${n.toLocaleString()} download${n === 1 ? "" : "s"}`;
}

function DownloadBadge({ downloads, url }: { downloads: DownloadCounts; url?: string }) {
    if (downloads.notSetUp) {
        return <span className={styles.downloadBadgeMuted} title="Run supabase_magazine_downloads.sql in Supabase to start counting">Counter not set up</span>;
    }
    if (!url || downloads.counts?.[url] === undefined) return null;
    return (
        <span className={styles.downloadBadge} title="Readers who downloaded this PDF (each browser counted once a month)">
            <Download size={13} />
            {formatDownloads(downloads.counts[url])}
        </span>
    );
}
