"use client";

import { useState, useEffect } from "react";
import { BlockInstance, Category } from "@/lib/types";
import { categoryService } from "@/lib/services/categories";
import { Input } from "../ui/Input";
import { Button } from "../ui/Button";
import { Plus, Trash2 } from "lucide-react";
import styles from "./BlockInspector.module.css";
import { MediaLibraryModal } from "./MediaLibraryModal";
import { MagazineIssuesEditor } from "./MagazineIssuesEditor";
import { Images } from "lucide-react";

interface BlockInspectorProps {
    block: BlockInstance;
    onUpdate: (config: any) => void;
}

export function BlockInspector({ block, onUpdate }: BlockInspectorProps) {
    const [categories, setCategories] = useState<Category[]>([]);
    const [showLibrary, setShowLibrary] = useState(false);

    useEffect(() => {
        categoryService.getCategories().then(setCategories);
    }, []);

    const handleChange = (key: string, value: any) => {
        const newConfig = { ...block.configJson, [key]: value };
        onUpdate(newConfig);
    };

    const renderFields = () => {
        switch (block.blockType) {
            case 'HeroCarousel':
                return (
                    <>
                        <div className={styles.fieldGroup}>
                            <label>Number of Slides</label>
                            <Input
                                type="number"
                                value={block.configJson.count || 5}
                                onChange={(e) => handleChange('count', parseInt(e.target.value))}
                            />
                        </div>
                        <div className={styles.fieldGroup}>
                            <label className={styles.checkboxLabel}>
                                <input
                                    type="checkbox"
                                    checked={block.configJson.autoplay ?? true}
                                    onChange={(e) => handleChange('autoplay', e.target.checked)}
                                />
                                Autoplay Slides
                            </label>
                        </div>
                    </>
                );
            case 'LatestArticles':
                return (
                    <>
                        <div className={styles.fieldGroup}>
                            <label>Section Title</label>
                            <Input
                                value={block.configJson.title || ""}
                                onChange={(e) => handleChange('title', e.target.value)}
                                placeholder="LATEST STORIES"
                            />
                        </div>
                        <div className={styles.fieldGroup}>
                            <label>Number of Articles</label>
                            <Input
                                type="number"
                                value={block.configJson.count || 5}
                                onChange={(e) => handleChange('count', parseInt(e.target.value))}
                            />
                        </div>
                    </>
                );
            case 'PostGrid':
                return (
                    <>
                        <div className={styles.fieldGroup}>
                            <label>Section Title</label>
                            <Input
                                value={block.configJson.title || ""}
                                onChange={(e) => handleChange('title', e.target.value)}
                            />
                        </div>
                        <div className={styles.fieldGroup}>
                            <label>Category Filter</label>
                            <select
                                className={styles.select}
                                value={block.configJson.categoryId || ""}
                                onChange={(e) => handleChange('categoryId', e.target.value)}
                            >
                                <option value="">All Categories</option>
                                {categories.map(cat => (
                                    <option key={cat.id} value={cat.id}>{cat.name}</option>
                                ))}
                            </select>
                        </div>
                        <div className={styles.row}>
                            <div className={styles.fieldGroup}>
                                <label>Count</label>
                                <Input
                                    type="number"
                                    value={block.configJson.count || 4}
                                    onChange={(e) => handleChange('count', parseInt(e.target.value))}
                                />
                            </div>
                            <div className={styles.fieldGroup}>
                                <label>Columns</label>
                                <Input
                                    type="number"
                                    value={block.configJson.columns || 4}
                                    onChange={(e) => handleChange('columns', parseInt(e.target.value))}
                                />
                            </div>
                        </div>
                    </>
                );
            case 'NewsletterSignup':
                return (
                    <>
                        <div className={styles.fieldGroup}>
                            <label>Title</label>
                            <Input
                                value={block.configJson.title || ""}
                                onChange={(e) => handleChange('title', e.target.value)}
                                placeholder="JOIN THE NEWSLETTER"
                            />
                        </div>
                        <div className={styles.fieldGroup}>
                            <label>Description</label>
                            <textarea
                                className={styles.textarea}
                                value={block.configJson.description || ""}
                                onChange={(e) => handleChange('description', e.target.value)}
                                placeholder="Stay ahead of the curve..."
                            />
                        </div>
                    </>
                );
            case 'BrandBanner':
                return (
                    <>
                        <div className={styles.fieldGroup}>
                            <label>Title (Use \n for line breaks)</label>
                            <textarea
                                className={styles.textarea}
                                value={block.configJson.title || ""}
                                onChange={(e) => handleChange('title', e.target.value)}
                                placeholder={"WE EMPOWER OUR\nAUDIENCE TO LIVE\nTHEIR BEST LIVE"}
                                style={{ height: '80px' }}
                            />
                        </div>
                        <div className={styles.fieldGroup}>
                            <label>Image URL</label>
                            <div style={{ display: 'flex', gap: '0.5rem' }}>
                                <Input
                                    value={block.configJson.imageUrl || ""}
                                    onChange={(e) => handleChange('imageUrl', e.target.value)}
                                    placeholder="https://..."
                                    style={{ flex: 1 }}
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowLibrary(true)}
                                    style={{
                                        padding: '0 0.75rem', background: '#f1f5f9', border: '1px solid #e2e8f0',
                                        borderRadius: '4px', cursor: 'pointer'
                                    }}
                                >
                                    <Images size={16} />
                                </button>
                            </div>
                        </div>
                    </>
                );
            case 'SimpleBanner':
                return (
                    <>
                        <div className={styles.fieldGroup}>
                            <label>Title</label>
                            <Input
                                value={block.configJson.title || ""}
                                onChange={(e) => handleChange('title', e.target.value)}
                                placeholder="ADVERTISE WITH RAQUEL FORD"
                            />
                        </div>
                        <div className={styles.row}>
                            <div className={styles.fieldGroup}>
                                <label>BG Color</label>
                                <div style={{ display: 'flex', gap: '0.4rem' }}>
                                    <Input
                                        type="color"
                                        value={block.configJson.backgroundColor || "#FFD447"}
                                        onChange={(e) => handleChange('backgroundColor', e.target.value)}
                                        style={{ width: '40px', padding: '2px', height: '36px' }}
                                    />
                                    <Input
                                        value={block.configJson.backgroundColor || "#FFD447"}
                                        onChange={(e) => handleChange('backgroundColor', e.target.value)}
                                        style={{ flex: 1 }}
                                    />
                                </div>
                            </div>
                            <div className={styles.fieldGroup}>
                                <label>Text Color</label>
                                <div style={{ display: 'flex', gap: '0.4rem' }}>
                                    <Input
                                        type="color"
                                        value={block.configJson.textColor || "#11001C"}
                                        onChange={(e) => handleChange('textColor', e.target.value)}
                                        style={{ width: '40px', padding: '2px', height: '36px' }}
                                    />
                                    <Input
                                        value={block.configJson.textColor || "#11001C"}
                                        onChange={(e) => handleChange('textColor', e.target.value)}
                                        style={{ flex: 1 }}
                                    />
                                </div>
                            </div>
                        </div>
                        <div className={styles.row}>
                            <div className={styles.fieldGroup}>
                                <label>Button Text</label>
                                <Input
                                    value={block.configJson.buttonText || ""}
                                    onChange={(e) => handleChange('buttonText', e.target.value)}
                                    placeholder="CONTACT US"
                                />
                            </div>
                            <div className={styles.fieldGroup}>
                                <label>Button Link</label>
                                <Input
                                    value={block.configJson.buttonLink || ""}
                                    onChange={(e) => handleChange('buttonLink', e.target.value)}
                                    placeholder="mailto:..."
                                />
                            </div>
                        </div>
                    </>
                );
            case 'IGReels':
                return (
                    <>
                        <div className={styles.fieldGroup}>
                            <label>Title</label>
                            <Input
                                value={block.configJson.title || ""}
                                onChange={(e) => handleChange('title', e.target.value)}
                                placeholder="FOLLOW THE VIBE"
                            />
                        </div>
                        <div className={styles.fieldGroup}>
                            <label>Instagram Handle</label>
                            <Input
                                value={block.configJson.handle || ""}
                                onChange={(e) => handleChange('handle', e.target.value)}
                                placeholder="@raquelford"
                            />
                        </div>
                        <div className={styles.fieldGroup}>
                            <label>Manual Reel URLs (Plan B)</label>
                            <div className={styles.listContainer}>
                                {(block.configJson.reelUrls || []).map((url: string, index: number) => (
                                    <div key={index} className={styles.listItem}>
                                        <Input
                                            value={url}
                                            onChange={(e) => {
                                                const newUrls = [...(block.configJson.reelUrls || [])];
                                                newUrls[index] = e.target.value;
                                                handleChange('reelUrls', newUrls);
                                            }}
                                            placeholder="https://www.instagram.com/reels/..."
                                        />
                                        <Button
                                            onClick={() => {
                                                const newUrls = (block.configJson.reelUrls || []).filter((_: any, i: number) => i !== index);
                                                handleChange('reelUrls', newUrls);
                                            }}
                                            style={{ padding: '0 0.5rem', background: '#fef2f2', color: '#dc2626', border: '1px solid #fecaca' }}
                                        >
                                            <Trash2 size={16} />
                                        </Button>
                                    </div>
                                ))}
                                <button
                                    className={styles.addBtn}
                                    onClick={() => handleChange('reelUrls', [...(block.configJson.reelUrls || []), ""])}
                                >
                                    <Plus size={14} />
                                    Add Reel URL
                                </button>
                            </div>
                            <p style={{ fontSize: '0.7rem', color: '#64748b', marginTop: '0.5rem' }}>
                                Use these if you don&apos;t have an API token yet. The reels will be embedded directly.
                            </p>
                        </div>
                    </>
                );
            case 'MagazinePromo':
                return <MagazineIssuesEditor config={block.configJson} onChange={onUpdate} />;
            default:
                return <p className={styles.info}>No configuration available for this block type.</p>;
        }
    };

    return (
        <div className={styles.container}>
            {renderFields()}
            {block.blockType === 'BrandBanner' && (
                <MediaLibraryModal
                    isOpen={showLibrary}
                    onClose={() => setShowLibrary(false)}
                    onSelect={(url) => handleChange('imageUrl', url)}
                    title="Select Image"
                />
            )}
        </div>
    );
}
