"use client";

import React, { useState, useCallback } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { UnifiedImageItem, GlobalSettings } from '@/types';
import { processImageUnified, UnifiedProcessingConfig } from '@/lib/unified-processor';
import { ColorStats } from '@/lib/color-transfer';
import Header from './Header';
import ReferenceImageUpload from './ReferenceImageUpload';
import UploadArea from './UploadArea';
import GlobalSettingsPanel from './GlobalSettingsPanel';
import ImageCard from './ImageCard';
import JSZip from 'jszip';
import { Download, RefreshCw } from 'lucide-react';
import { cn } from '@/lib/utils';

export default function MainApp() {
    const { t, lang } = useLanguage();

    // -- State --

    // Reference
    const [referenceFile, setReferenceFile] = useState<{ file: File; url: string } | null>(null);
    const [referenceStats, setReferenceStats] = useState<ColorStats | null>(null);

    // Targets
    const [targets, setTargets] = useState<UnifiedImageItem[]>([]);

    // Settings
    const [settings, setSettings] = useState<GlobalSettings>({
        color: { enabled: true, intensity: 50, shadow: 50 },
        resize: { width: 0 },
        compress: { maxKB: 0, quality: 0.85, format: 'image/jpeg', stripExif: true },
    });

    // Status
    const [isProcessing, setIsProcessing] = useState(false);
    const [isZipping, setIsZipping] = useState(false);
    const [isResetModalOpen, setIsResetModalOpen] = useState(false);
    const [globalProgress, setGlobalProgress] = useState(0);

    // -- Handlers --

    // 1. Reference Upload (Callback from ReferenceImageUpload with stats)
    const handleReferenceUpload = useCallback((file: File, stats: ColorStats) => {
        const url = URL.createObjectURL(file);
        // Explicitly verify stats validness if needed, but we trust component.
        setReferenceFile({ file, url });
        setReferenceStats(stats);
    }, []);

    const clearReference = useCallback(() => {
        if (referenceFile) URL.revokeObjectURL(referenceFile.url);
        setReferenceFile(null);
        setReferenceStats(null);
    }, [referenceFile]);

    // 2. Target Upload
    const handleTargetUpload = useCallback((files: File[]) => {
        const newItems: UnifiedImageItem[] = files.map(f => ({
            id: crypto.randomUUID(),
            file: f,
            originalUrl: URL.createObjectURL(f),
            name: f.name,
            processing: {
                quality: settings.compress.quality,
                format: settings.compress.format,
                stripExif: settings.compress.stripExif
            },
            status: 'pending',
            resultUrl: null,
            resultBlob: null,
            resultSize: null,
            originalSize: f.size,
            width: 0,
            height: 0
        }));
        setTargets(prev => [...prev, ...newItems]);
    }, [settings]); // Depend on settings to init defaults? Or just use global at process time? 
    // Current implementation uses global at process time, but initializes local config just in case we add per-item edit later.

    // 3. Process All
    const startProcessing = async () => {
        if (targets.length === 0) return;
        setIsProcessing(true);
        setGlobalProgress(0);

        // Prepare Config
        const configTemplate: UnifiedProcessingConfig = {
            colorAdjustment: {
                enabled: settings.color.enabled && !!referenceStats,
                referenceStats: referenceStats,
                intensity: settings.color.intensity,
                shadow: settings.color.shadow
            },
            output: {
                targetWidth: settings.resize.width,
                quality: settings.compress.quality,
                format: settings.compress.format,
                maxKB: settings.compress.maxKB,
                stripExif: settings.compress.stripExif
            }
        };

        let processedCount = 0;

        // Set all to processing (UI feedback)
        setTargets(prev => prev.map(t => t.status === 'done' ? t : { ...t, status: 'processing', errorMessage: undefined }));

        // Process sequentially to avoid browser crash on many large images
        for (let i = 0; i < targets.length; i++) {
            const item = targets[i];

            // Skip if already done? 
            // User might want to re-run with new settings.
            // We assume "Start" button click means "Apply current settings to all".
            // So we process EVERYTHING again.

            try {
                const result = await processImageUnified(item.file, configTemplate);

                setTargets(prev => prev.map(t => t.id === item.id ? {
                    ...t,
                    status: 'done',
                    resultBlob: result.blob,
                    resultUrl: URL.createObjectURL(result.blob),
                    resultSize: result.blob.size,
                    width: result.width,
                    height: result.height,
                } : t));

            } catch (err) {
                console.error(err);
                setTargets(prev => prev.map(t => t.id === item.id ? {
                    ...t,
                    status: 'error',
                    errorMessage: "Failed"
                } : t));
            }

            processedCount++;
            setGlobalProgress(Math.round((processedCount / targets.length) * 100));
            await new Promise(r => setTimeout(r, 10)); // Yield a bit
        }

        setIsProcessing(false);
    };

    const handleReset = () => {
        clearReference();
        targets.forEach(t => {
            URL.revokeObjectURL(t.originalUrl);
            if (t.resultUrl) URL.revokeObjectURL(t.resultUrl);
        });
        setTargets([]);
        setIsResetModalOpen(false);
        // Scroll top
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const handleDownloadZip = async () => {
        if (isZipping) return;
        setIsZipping(true);

        try {
            const zip = new JSZip();
            // Add processed files
            let count = 0;
            targets.forEach(t => {
                if (t.resultBlob) {
                    const ext = settings.compress.format.split('/')[1] === 'jpeg' ? 'jpg' : settings.compress.format.split('/')[1];
                    const name = t.name.replace(/\.[^/.]+$/, "") + `_processed.${ext}`;
                    zip.file(name, t.resultBlob);
                    count++;
                }
            });

            if (count > 0) {
                const content = await zip.generateAsync({ type: 'blob' });
                const link = document.createElement('a');
                link.href = URL.createObjectURL(content);
                link.download = "processed_images.zip";
                link.click();
                URL.revokeObjectURL(link.href);
            }
        } catch (e) {
            console.error("Zip failed", e);
            alert(t('msgZipFail') || "Zip Failed");
        } finally {
            setIsZipping(false);
        }
    };

    const removeTarget = (id: string) => {
        setTargets(prev => {
            const target = prev.find(t => t.id === id);
            if (target) {
                URL.revokeObjectURL(target.originalUrl);
                if (target.resultUrl) URL.revokeObjectURL(target.resultUrl);
            }
            return prev.filter(t => t.id !== id);
        });
    };

    // Check if we have processed results
    const hasResults = targets.some(t => t.status === 'done');

    return (
        <div className="min-h-screen pb-32">
            <Header />

            <main className="max-w-7xl mx-auto px-4 md:px-8 pt-24 space-y-8">
                {/* Intro */}
                <div className="text-center space-y-2 mb-8">
                    <h2 className="text-3xl md:text-4xl font-bold text-white tracking-tight">{t('header_subtitle')}</h2>
                    <p className="text-neutral-400">{t('menu_client_side')}</p>
                </div>

                {/* Top Section: Ref & Upload */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
                    {/* Left: Reference (4 cols) */}
                    <div className="md:col-span-4 space-y-4">
                        <ReferenceImageUpload
                            image={referenceFile}
                            onUpload={handleReferenceUpload}
                            onClear={clearReference}
                        />

                        {/* Note: Color settings are in GlobalPanel, but maybe we want a hint here? */}
                        {/* No, stick to panel */}
                    </div>

                    {/* Right: Targets (8 cols) */}
                    <div className="md:col-span-8 space-y-4">
                        <div className="flex items-center justify-between">
                            <h2 className="text-sm font-semibold text-neutral-300 uppercase tracking-wide">
                                {t('targetTitle')} {targets.length > 0 && <span className="text-emerald-400">({targets.length} {t('targetCount')})</span>}
                            </h2>
                            {targets.length > 0 && (
                                <button onClick={() => setTargets([])} className="text-xs text-red-400 hover:text-red-300">
                                    Clear All
                                </button>
                            )}
                        </div>

                        {/* Target List or Upload Area */}
                        {targets.length === 0 ? (
                            <UploadArea onUpload={handleTargetUpload} />
                        ) : (
                            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 max-h-[480px] overflow-y-auto pr-2 custom-scrollbar p-1">
                                {targets.map(item => (
                                    <ImageCard
                                        key={item.id}
                                        item={item}
                                        onChange={() => { }}
                                        onRemove={removeTarget}
                                    />
                                ))}
                                <div className="aspect-[4/3] h-full">
                                    <UploadArea onUpload={handleTargetUpload} compact />
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {/* Middle: Settings Panel */}
                {/* Sticky is nice but mobile considerations? */}
                <div className="sticky top-20 z-40">
                    <GlobalSettingsPanel
                        settings={settings}
                        onUpdate={setSettings}
                        onStart={startProcessing}
                        isProcessing={isProcessing}
                        hasReference={!!referenceFile}
                        hasTargets={targets.length > 0}
                    />
                </div>

                {/* Processing Progress Bar */}
                {isProcessing && (
                    <div className="fixed top-0 left-0 w-full h-1 z-[60] bg-neutral-900/50">
                        <div
                            className="h-full bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.7)] transition-all duration-300 ease-out"
                            style={{ width: `${globalProgress}%` }}
                        />
                    </div>
                )}
            </main>

            {/* Floating Action Bar (FAB) */}
            {hasResults && (
                <div className="fixed bottom-8 left-0 right-0 px-4 flex justify-center z-40 pointer-events-none">
                    <div className="bg-black/60 backdrop-blur-xl border border-white/20 shadow-2xl rounded-2xl p-2 md:p-3 pointer-events-auto flex items-center gap-3 md:gap-4 animate-slide-up">

                        <div className="px-4 text-sm font-bold text-white/80 hidden md:block">
                            <span className="text-xs text-gray-400 block mb-0.5">STATUS</span>
                            <span className="text-emerald-400">●</span> {targets.filter(t => t.status === 'done').length} / {targets.length} {t('statusDone')}
                        </div>

                        <button
                            onClick={handleDownloadZip}
                            disabled={isZipping}
                            className={cn(
                                "bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-3 px-8 rounded-xl flex items-center gap-2 transition-all shadow-lg shadow-emerald-900/40 active:scale-95",
                                isZipping && "opacity-50 cursor-wait"
                            )}
                        >
                            {isZipping ? (
                                <>
                                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                    Zip...
                                </>
                            ) : (
                                <>
                                    <Download className="w-5 h-5 mb-0.5" />
                                    {t('btnDownloadZip')}
                                </>
                            )}
                        </button>

                        {/* Reset Button */}
                        <button
                            onClick={() => setIsResetModalOpen(true)}
                            className="bg-white/5 hover:bg-white/10 text-white p-3.5 rounded-xl border border-white/10 transition-all hover:scale-105 active:scale-95"
                            title={t('btnReset')}
                        >
                            <RefreshCw className="w-5 h-5" />
                        </button>
                    </div>
                </div>
            )}

            {/* Reset Confirmation Modal */}
            {isResetModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
                    <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={() => setIsResetModalOpen(false)} />
                    <div className="relative bg-[#1a1a1a] border border-white/10 rounded-2xl p-6 md:p-8 max-w-md w-full shadow-2xl animate-in zoom-in-95 duration-200">
                        <h3 className="text-xl font-bold text-white mb-2">
                            {t('modal_reset_title')}
                        </h3>
                        <p className="text-gray-400 mb-6 leading-relaxed">
                            {t('modal_reset_desc')}
                        </p>
                        <div className="flex gap-3 justify-end">
                            <button
                                onClick={() => setIsResetModalOpen(false)}
                                className="px-4 py-2 rounded-lg text-gray-300 hover:text-white hover:bg-white/5 transition-colors font-medium"
                            >
                                {t('modal_cancel')}
                            </button>
                            <button
                                onClick={handleReset}
                                className="px-4 py-2 rounded-lg bg-red-500 hover:bg-red-400 text-white font-bold shadow-lg shadow-red-900/40 transition-all transform hover:scale-105 active:scale-95"
                            >
                                {t('modal_confirm')}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Footer */}
            <footer className="w-full py-8 text-center border-t border-white/5 bg-black/20 backdrop-blur-sm">
                <p className="font-medium text-sm text-neutral-500">
                    © 2025 Photo Processor | Privacy-first, client-side processing
                </p>
            </footer>
        </div>
    );
}
