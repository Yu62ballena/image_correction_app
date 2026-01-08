"use client";

import React, { useState, useEffect } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { UnifiedImageItem } from '@/types';
import { X, Download, RefreshCw, ArrowRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatBytes } from '@/lib/image-processing';

interface Props {
    item: UnifiedImageItem;
    onChange: (id: string, updates: Partial<UnifiedImageItem>) => void;
    onRemove: (id: string) => void;
    index: number;
}

export default function ImageCard({ item, onChange, onRemove, index }: Props) {
    const { t } = useLanguage();

    // Local state for sliders
    const [localIntensity, setLocalIntensity] = useState(item.colorAdjustment?.intensity ?? 50);
    const [localQuality, setLocalQuality] = useState(Math.round(item.processing.quality * 100));

    // Sync from item
    useEffect(() => {
        if (item.colorAdjustment?.intensity !== undefined) {
            setLocalIntensity(item.colorAdjustment.intensity);
        }
        setLocalQuality(Math.round(item.processing.quality * 100));
    }, [item.colorAdjustment?.intensity, item.processing.quality]);

    const handleDownload = () => {
        if (item.resultUrl) {
            const a = document.createElement('a');
            a.href = item.resultUrl;
            const ext = item.processing.format.split('/')[1] === 'jpeg' ? 'jpg' : item.processing.format.split('/')[1];
            a.download = `${item.name.replace(/\.[^/.]+$/, "")}_processed.${ext}`;
            a.click();
        }
    };

    const commitChanges = (newIntensity: number, newQuality: number) => {
        const updates: Partial<UnifiedImageItem> = {
            colorAdjustment: {
                enabled: true,
                intensity: newIntensity,
                shadow: item.colorAdjustment?.shadow ?? 50
            },
            processing: {
                ...item.processing,
                quality: newQuality / 100
            }
        };
        onChange(item.id, updates);
    };

    return (
        <div className="glass-panel rounded-2xl p-6 w-full animate-in fade-in slide-in-from-bottom-4 duration-500">

            {/* Header */}
            <div className="flex items-center justify-between mb-6 pb-4 border-b border-white/5">
                <div className="flex items-center gap-3">
                    <div className="flex items-center justify-center w-8 h-8 rounded-full bg-white/10 text-xs font-mono text-neutral-400">
                        {index + 1}
                    </div>
                    <h3 className="font-medium text-neutral-200 truncate max-w-md" title={item.name}>
                        {item.name}
                    </h3>
                </div>

                <div className="flex items-center gap-3">
                    <button
                        onClick={() => handleDownload()}
                        disabled={!item.resultUrl || item.status === 'processing'}
                        className="btn-primary text-xs py-1.5 px-4 flex items-center gap-2 h-9"
                    >
                        <Download size={14} />
                        Download
                    </button>
                    <button
                        onClick={() => onRemove(item.id)}
                        className="p-2 rounded-lg hover:bg-white/10 text-neutral-400 hover:text-red-400 transition-colors"
                    >
                        <X size={18} />
                    </button>
                </div>
            </div>

            {/* Comparison Area */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center relative">

                {/* Original */}
                <div className="space-y-2">
                    <div className="relative aspect-[4/3] bg-black/40 rounded-xl overflow-hidden border border-white/5">
                        <img
                            src={item.originalUrl}
                            alt="Original"
                            className="w-full h-full object-contain"
                        />
                        <div className="absolute top-3 left-3 px-2 py-1 bg-black/60 backdrop-blur-md rounded text-[10px] text-neutral-300 font-medium">
                            {t('card_original')}
                        </div>
                    </div>
                    <div className="flex justify-between px-1 text-xs text-neutral-500 font-mono">
                        <span>{item.width} x {item.height}</span>
                        <span>{formatBytes(item.originalSize)}</span>
                    </div>
                </div>

                {/* Arrow (Desktop only) */}
                <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-8 hidden md:flex items-center justify-center w-10 h-10 rounded-full bg-neutral-800 border border-white/10 text-neutral-400 z-10 pointer-events-none">
                    <ArrowRight size={20} />
                </div>

                {/* Result */}
                <div className="space-y-2 relative">
                    <div className="relative aspect-[4/3] bg-black/40 rounded-xl overflow-hidden border border-emerald-500/20 shadow-[0_0_30px_-10px_rgba(16,185,129,0.1)]">
                        {item.resultUrl ? (
                            <img
                                src={item.resultUrl}
                                alt="Result"
                                className={cn("w-full h-full object-contain transition-opacity duration-300")}
                            />
                        ) : (
                            <div className="w-full h-full flex items-center justify-center text-neutral-600 text-sm">
                                Waiting...
                            </div>
                        )}

                        {/* Processing Indicator (Subtle) */}
                        {item.status === 'processing' && (
                            <div className="absolute bottom-3 right-3 px-2 py-1 bg-black/60 backdrop-blur-md rounded-full flex items-center gap-2 border border-white/10 z-10">
                                <div className="w-3 h-3 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
                                <span className="text-[10px] text-emerald-400 font-medium">Updating...</span>
                            </div>
                        )}

                        <div className="absolute top-3 left-3 px-2 py-1 bg-emerald-500/20 backdrop-blur-md border border-emerald-500/20 rounded text-[10px] text-emerald-300 font-medium">
                            Result
                        </div>
                    </div>
                    <div className="flex justify-between px-1 text-xs font-mono">
                        <span className="text-neutral-500">{item.width} x {item.height}</span>
                        {item.resultSize ? (
                            <span className="text-emerald-400 font-bold">{formatBytes(item.resultSize)}</span>
                        ) : (
                            <span className="text-neutral-600">-</span>
                        )}
                    </div>
                </div>
            </div>

            {/* Controls */}
            <div className="mt-8 bg-black/30 rounded-xl p-6 border border-white/5 space-y-6">
                <h4 className="text-xs font-bold text-neutral-500 uppercase tracking-widest mb-4">Remote Adjustment</h4>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    {/* Intensity Slider */}
                    <div className="space-y-3">
                        <div className="flex justify-between text-xs font-medium">
                            <span className="text-neutral-300">Color Intensity</span>
                            <span className="text-emerald-400 font-mono text-base">{localIntensity}</span>
                        </div>
                        <input
                            type="range"
                            min="0"
                            max="100"
                            value={localIntensity}
                            disabled={item.status === 'processing'}
                            onChange={(e) => setLocalIntensity(Number(e.target.value))}
                            onMouseUp={() => commitChanges(localIntensity, localQuality)}
                            onTouchEnd={() => commitChanges(localIntensity, localQuality)}
                            className="w-full h-2 bg-neutral-800 rounded-full appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:bg-emerald-500 [&::-webkit-slider-thumb]:rounded-full hover:[&::-webkit-slider-thumb]:bg-emerald-400 hover:[&::-webkit-slider-thumb]:scale-110 transition-all focus:outline-none"
                        />
                        <div className="flex justify-between text-[10px] text-neutral-600 px-1">
                            <span>Original</span>
                            <span>Strong</span>
                        </div>
                    </div>

                    {/* Quality Slider */}
                    <div className="space-y-3">
                        <div className="flex justify-between text-xs font-medium">
                            <span className="text-neutral-300">JPEG/WebP Quality</span>
                            <span className="text-blue-400 font-mono text-base">{localQuality}%</span>
                        </div>
                        <input
                            type="range"
                            min="10"
                            max="100"
                            value={localQuality}
                            disabled={item.status === 'processing'}
                            onChange={(e) => setLocalQuality(Number(e.target.value))}
                            onMouseUp={() => commitChanges(localIntensity, localQuality)}
                            onTouchEnd={() => commitChanges(localIntensity, localQuality)}
                            className="w-full h-2 bg-neutral-800 rounded-full appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:bg-blue-500 [&::-webkit-slider-thumb]:rounded-full hover:[&::-webkit-slider-thumb]:bg-blue-400 hover:[&::-webkit-slider-thumb]:scale-110 transition-all focus:outline-none"
                        />
                        <div className="flex justify-between text-[10px] text-neutral-600 px-1">
                            <span>Low Size</span>
                            <span>High Quality</span>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
