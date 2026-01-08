"use client";

import React, { useState, useEffect } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { UnifiedImageItem } from '@/types';
import { X, Download, ArrowRightLeft, FileDigit, Sliders } from 'lucide-react';
import { cn } from '@/lib/utils';
// import { formatBytes } from '@/lib/image-processing'; 
import { formatBytes } from '@/lib/image-processing';

interface Props {
    item: UnifiedImageItem;
    onChange: (id: string, updates: Partial<UnifiedImageItem>) => void;
    onRemove: (id: string) => void;
}

export default function ImageCard({ item, onChange, onRemove }: Props) {
    const { t } = useLanguage();
    const [showOriginal, setShowOriginal] = useState(false);
    const [showSettings, setShowSettings] = useState(false);

    // Calculate improvement
    const sizeDiff = item.resultSize && item.originalSize
        ? Math.round(((item.resultSize - item.originalSize) / item.originalSize) * 100)
        : 0;

    const handleDownload = () => {
        if (item.resultUrl) {
            const a = document.createElement('a');
            a.href = item.resultUrl;
            const ext = item.processing.format.split('/')[1];
            a.download = `${item.name.replace(/\.[^/.]+$/, "")}_processed.${ext}`;
            a.click();
        }
    };

    return (
        <div className="glass-card rounded-xl overflow-hidden flex flex-col group relative">
            {/* Header / Remove */}
            <div className="absolute top-2 right-2 z-10 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                <button
                    onClick={() => onRemove(item.id)}
                    className="p-1.5 rounded-full bg-black/60 text-white hover:bg-red-500/80 transition-colors"
                >
                    <X size={14} />
                </button>
            </div>

            {/* Preview Area */}
            <div
                className="relative h-48 bg-black/40 overflow-hidden cursor-crosshair"
                onMouseEnter={() => setShowOriginal(true)}
                onMouseLeave={() => setShowOriginal(false)}
                onTouchStart={() => setShowOriginal(true)}
                onTouchEnd={() => setShowOriginal(false)}
            >
                <img
                    src={showOriginal ? item.originalUrl : (item.resultUrl || item.originalUrl)}
                    alt="Preview"
                    className="w-full h-full object-contain"
                />

                {/* Status Overlay */}
                {item.status === 'processing' && (
                    <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                        <div className="text-emerald-400 font-medium animate-pulse">{t('statusProcessing')}</div>
                    </div>
                )}

                {/* Labels */}
                <div className="absolute bottom-2 left-2 px-2 py-1 bg-black/60 rounded text-xs text-white font-mono pointer-events-none">
                    {showOriginal ? t('card_original') : t('card_converted')}
                </div>
            </div>

            {/* Info / Controls */}
            <div className="p-3 space-y-3 flex-1 flex flex-col">
                <div className="flex items-start justify-between min-h-[40px]">
                    <p className="text-sm font-medium text-neutral-200 line-clamp-2 pr-6 break-all" title={item.name}>
                        {item.name}
                    </p>
                </div>

                {/* Stats */}
                <div className="grid grid-cols-2 gap-2 text-xs text-neutral-400 bg-black/20 p-2 rounded-lg">
                    <div className="flex flex-col">
                        <span className="text-[10px] uppercase opacity-70">Original</span>
                        <span className="font-mono text-neutral-300">{formatBytes(item.originalSize)}</span>
                        <span className="font-mono text-[10px]">{item.width}x{item.height}</span>
                    </div>
                    <div className="flex flex-col border-l border-white/10 pl-2">
                        <span className="text-[10px] uppercase opacity-70 text-emerald-400">Result</span>
                        {item.resultSize ? (
                            <>
                                <span className="font-mono text-emerald-300">{formatBytes(item.resultSize)}</span>
                                <span className={cn("text-[10px] font-bold", sizeDiff > 0 ? "text-red-400" : "text-emerald-400")}>
                                    {sizeDiff > 0 ? '+' : ''}{sizeDiff}%
                                </span>
                            </>
                        ) : (
                            <span className="text-neutral-600">-</span>
                        )}
                    </div>
                </div>

                {/* Actions */}
                <div className="mt-auto flex items-center gap-2 pt-2">
                    <button
                        onClick={() => handleDownload()}
                        disabled={!item.resultUrl}
                        className="flex-1 btn-secondary text-xs py-1.5 h-8 flex items-center justify-center gap-1.5 disabled:opacity-30 disabled:cursor-not-allowed bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-100 hover:text-emerald-300"
                    >
                        <Download size={14} />
                        Download
                    </button>
                    {/* Future: Settings toggle */}
                    {/* <button className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-neutral-400 hover:text-white transition-colors">
                <Sliders size={16} />
            </button> */}
                </div>
            </div>
        </div>
    );
}
