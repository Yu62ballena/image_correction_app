"use client";

import React, { useRef, useState } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { ImageIcon, RefreshCw, X, Loader2 } from 'lucide-react';
import { cn, loadImage, resizeImageCanvas } from '@/lib/utils';
import { computeStats, ColorStats, RESIZE_LONG_EDGE } from '@/lib/color-transfer';

interface Props {
    image: { file: File; url: string } | null;
    onUpload: (file: File, stats: ColorStats) => void;
    onClear: () => void;
}

export default function ReferenceImageUpload({ image, onUpload, onClear }: Props) {
    const { t } = useLanguage();
    const inputRef = useRef<HTMLInputElement>(null);
    const [isAnalyzing, setIsAnalyzing] = useState(false);

    const processFile = async (file: File) => {
        setIsAnalyzing(true);
        try {
            const url = URL.createObjectURL(file);
            const img = await loadImage(url);

            // Compute stats immediately upon upload
            // Using strict logic from iroAwase: Resize to 3000px (RESIZE_LONG_EDGE) first?
            // iroAwase logic: 
            // 1. resizeImageCanvas(img, RESIZE_LONG_EDGE) -> refResized
            // 2. computeStats(refResized.ctx, ...)
            const refResized = resizeImageCanvas(img, RESIZE_LONG_EDGE);
            const stats = computeStats(refResized.ctx, refResized.width, refResized.height);

            // Pass back to parent
            onUpload(file, stats);

            // Cleanup temp URL (parent will handle its own URL creation if needed, 
            // but actually we usually want to keep one URL. 
            // Let's assume parent creates the URL for display state or we use this one?
            // The prop `image` comes from parent. So parent manages state.
            // We revoke this temp url because parent will likely create its own ObjectURL from the file passed.
            URL.revokeObjectURL(url);

        } catch (e) {
            console.error("Reference analysis failed", e);
            alert(t('msgLoadFail'));
        } finally {
            setIsAnalyzing(false);
        }
    };

    // Handle Drag & Drop
    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        if (e.dataTransfer.files && e.dataTransfer.files[0]) {
            const file = e.dataTransfer.files[0];
            if (file.type.startsWith('image/')) {
                processFile(file);
            }
        }
    };

    const handleDragOver = (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
    };

    const handleClick = () => {
        if (!isAnalyzing) inputRef.current?.click();
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            processFile(e.target.files[0]);
        }
    };

    return (
        <div className="w-full">
            <h2 className="text-sm font-semibold text-emerald-400 mb-2 uppercase tracking-wide flex justify-between items-center">
                {t('refTitle')}
                {isAnalyzing && <span className="text-xs text-neutral-400 flex items-center gap-1"><Loader2 size={12} className="animate-spin" /> {t('statusAnalyzing')}</span>}
            </h2>

            {!image ? (
                <div
                    onClick={handleClick}
                    onDrop={handleDrop}
                    onDragOver={handleDragOver}
                    className={cn(
                        "group relative w-full h-48 rounded-xl border-2 border-dashed border-white/20",
                        "bg-black/20 hover:bg-black/30 hover:border-emerald-500/50 transition-all cursor-pointer flex flex-col items-center justify-center text-center gap-3 overflow-hidden",
                        isAnalyzing && "opacity-50 pointer-events-none cursor-wait"
                    )}
                >
                    <div className="p-4 bg-white/5 rounded-full group-hover:scale-110 transition-transform duration-300">
                        {isAnalyzing ? <Loader2 className="w-8 h-8 text-emerald-400 animate-spin" /> : <ImageIcon className="w-8 h-8 text-neutral-400 group-hover:text-emerald-400 transition-colors" />}
                    </div>
                    <div className="space-y-1">
                        <p className="text-neutral-300 font-medium whitespace-pre-wrap">{t('dropRef')}</p>
                        <p className="text-xs text-neutral-500">{t('dropRefSub')}</p>
                    </div>
                    <input
                        ref={inputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleFileChange}
                    />
                </div>
            ) : (
                <div className="relative w-full h-48 rounded-xl overflow-hidden border border-emerald-500/30 group bg-black/40">
                    <img
                        src={image.url}
                        alt="Reference"
                        className="w-full h-full object-contain"
                    />
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-2">
                        <button
                            onClick={handleClick}
                            className="btn-secondary text-sm flex items-center gap-2"
                        >
                            <RefreshCw size={14} />
                            {t('changeRef')}
                        </button>
                    </div>
                    <div className="absolute top-2 right-2">
                        <button onClick={(e) => { e.stopPropagation(); onClear(); }} className="p-1 rounded-full bg-black/50 hover:bg-red-500/80 text-white transition-colors">
                            <X size={16} />
                        </button>
                    </div>
                    <input
                        ref={inputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleFileChange}
                    />
                </div>
            )}
        </div>
    );
}
