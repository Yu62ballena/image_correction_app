"use client";

import React from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { GlobalSettings } from '@/types';
import { Settings2, Sliders, Image as ImageIcon, Zap, FileOutput } from 'lucide-react';
import { cn } from '@/lib/utils';

interface Props {
    settings: GlobalSettings;
    onUpdate: (s: GlobalSettings) => void;
    onStart: () => void;
    isProcessing: boolean;
    hasReference: boolean;
    hasTargets: boolean;
}

export default function GlobalSettingsPanel({
    settings,
    onUpdate,
    onStart,
    isProcessing,
    hasReference,
    hasTargets
}: Props) {
    const { t } = useLanguage();

    const updateColor = (key: keyof GlobalSettings['color'], val: any) => {
        onUpdate({ ...settings, color: { ...settings.color, [key]: val } });
    };
    const updateResize = (key: keyof GlobalSettings['resize'], val: any) => {
        onUpdate({ ...settings, resize: { ...settings.resize, [key]: val } });
    };
    const updateCompress = (key: keyof GlobalSettings['compress'], val: any) => {
        onUpdate({ ...settings, compress: { ...settings.compress, [key]: val } });
    };

    return (
        <div className="glass-panel rounded-2xl p-6 space-y-8 w-full">
            <div className="flex items-center gap-3 border-b border-white/10 pb-4">
                <div className="p-2 bg-emerald-500/20 rounded-lg text-emerald-400">
                    <Settings2 size={24} />
                </div>
                <h2 className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-white to-emerald-200">
                    {t('global_settings')}
                </h2>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

                {/* 1. Color Transfer Settings */}
                <div className={cn("space-y-4 p-4 rounded-xl transition-colors", !hasReference ? "opacity-50 grayscale" : "bg-white/5")}>
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 text-emerald-300 font-semibold">
                            <Sliders size={18} />
                            <span>{t('sett_color_title')}</span>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                            <input
                                type="checkbox"
                                checked={settings.color.enabled}
                                onChange={(e) => updateColor('enabled', e.target.checked)}
                                disabled={!hasReference}
                                className="sr-only peer"
                            />
                            <div className="w-9 h-5 bg-neutral-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-500"></div>
                        </label>
                    </div>

                    <div className="space-y-4 pt-2">
                        <div>
                            <div className="flex justify-between text-xs text-neutral-400 mb-1">
                                <span>{t('sett_intensity')}</span>
                                <span>{settings.color.intensity}</span>
                            </div>
                            <input
                                type="range"
                                min="0"
                                max="100"
                                value={settings.color.intensity}
                                onChange={(e) => updateColor('intensity', Number(e.target.value))}
                                disabled={!hasReference || !settings.color.enabled}
                                className="w-full h-1.5 bg-neutral-700 rounded-lg appearance-none cursor-pointer accent-emerald-500"
                            />
                        </div>
                        <div>
                            <div className="flex justify-between text-xs text-neutral-400 mb-1">
                                <span>{t('sett_shadow')}</span>
                                <span>{settings.color.shadow}</span>
                            </div>
                            <input
                                type="range"
                                min="0"
                                max="100"
                                value={settings.color.shadow}
                                onChange={(e) => updateColor('shadow', Number(e.target.value))}
                                disabled={!hasReference || !settings.color.enabled}
                                className="w-full h-1.5 bg-neutral-700 rounded-lg appearance-none cursor-pointer accent-emerald-500"
                            />
                        </div>
                    </div>
                </div>

                {/* 2. Resize Settings */}
                <div className="space-y-4 p-4 rounded-xl bg-white/5">
                    <div className="flex items-center gap-2 text-blue-300 font-semibold">
                        <ImageIcon size={18} />
                        <span>{t('sett_resize_title')}</span>
                    </div>

                    <div className="space-y-3">
                        <label className="block text-xs text-neutral-400">{t('resize_label')}</label>
                        <div className="flex flex-wrap gap-2">
                            {[0, 1000, 1500, 2000].map(w => (
                                <button
                                    key={w}
                                    onClick={() => updateResize('width', w)}
                                    className={cn(
                                        "px-3 py-1.5 rounded-md text-xs font-medium border transition-colors",
                                        settings.resize.width === w
                                            ? "bg-blue-500/20 border-blue-500 text-blue-200"
                                            : "bg-black/20 border-white/10 hover:bg-white/10"
                                    )}
                                >
                                    {w === 0 ? t('resize_original') : `${w}px`}
                                </button>
                            ))}
                            <div className="flex items-center gap-2 bg-black/20 border border-white/10 rounded-md px-2">
                                <span className="text-xs text-neutral-500">Input</span>
                                <input
                                    type="number"
                                    value={settings.resize.width || ''}
                                    placeholder="Custom"
                                    onChange={(e) => updateResize('width', Number(e.target.value))}
                                    className="w-16 bg-transparent text-xs py-1.5 focus:outline-none"
                                />
                            </div>
                        </div>
                    </div>
                </div>

                {/* 3. Compression Settings */}
                <div className="space-y-4 p-4 rounded-xl bg-white/5">
                    <div className="flex items-center gap-2 text-purple-300 font-semibold">
                        <FileOutput size={18} />
                        <span>{t('sett_compress_title')}</span>
                    </div>

                    <div className="space-y-3">
                        <div className="grid grid-cols-2 gap-2">
                            <div>
                                <label className="block text-xs text-neutral-400 mb-1">{t('format_label')}</label>
                                <select
                                    value={settings.compress.format}
                                    onChange={(e) => updateCompress('format', e.target.value)}
                                    className="w-full bg-black/30 border border-white/10 rounded-md px-2 py-1.5 text-xs focus:ring-1 focus:ring-purple-500 outline-none"
                                >
                                    <option value="image/jpeg">JPEG</option>
                                    <option value="image/png">PNG</option>
                                    <option value="image/webp">WebP</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-xs text-neutral-400 mb-1">{t('max_size_label')}</label>
                                <input
                                    type="number"
                                    value={settings.compress.maxKB || ''}
                                    onChange={(e) => updateCompress('maxKB', Number(e.target.value))}
                                    placeholder={t('max_size_unlimited')}
                                    className="w-full bg-black/30 border border-white/10 rounded-md px-2 py-1.5 text-xs focus:ring-1 focus:ring-purple-500 outline-none"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs text-neutral-400 mb-1">{t('card_quality')} ({(settings.compress.quality * 100).toFixed(0)}%)</label>
                            <input
                                type="range"
                                min="0.1"
                                max="1.0"
                                step="0.05"
                                value={settings.compress.quality}
                                onChange={(e) => updateCompress('quality', Number(e.target.value))}
                                className="w-full h-1.5 bg-neutral-700 rounded-lg appearance-none cursor-pointer accent-purple-500"
                            />
                        </div>

                        <label className="flex items-center gap-2 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={settings.compress.stripExif}
                                onChange={(e) => updateCompress('stripExif', e.target.checked)}
                                className="rounded border-neutral-600 bg-neutral-800 text-purple-600 focus:ring-purple-500"
                            />
                            <span className="text-xs text-neutral-300">{t('sett_exif')}</span>
                        </label>
                    </div>
                </div>
            </div>

            <button
                onClick={onStart}
                disabled={isProcessing || !hasTargets}
                className={cn(
                    "w-full py-4 rounded-xl text-lg font-bold flex items-center justify-center gap-3 transition-all shadow-xl",
                    isProcessing
                        ? "bg-neutral-700 text-neutral-400 cursor-wait"
                        : hasTargets
                            ? "bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white hover:scale-[1.01] active:scale-[0.99] shadow-emerald-900/40"
                            : "bg-neutral-800 text-neutral-500 cursor-not-allowed"
                )}
            >
                {isProcessing ? (
                    <>
                        <div className="animate-spin h-5 w-5 border-2 border-white/30 border-t-white rounded-full"></div>
                        {t('statusProcessing')}
                    </>
                ) : (
                    <>
                        <Zap className={cn("inline-block", hasTargets && "fill-current")} />
                        {t('processing_start')}
                    </>
                )}
            </button>
        </div>
    );
}
