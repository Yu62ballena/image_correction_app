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
import { Download, RefreshCw, X, Trash2 } from 'lucide-react';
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

    const handleReferenceUpload = useCallback((file: File, stats: ColorStats) => {
        const url = URL.createObjectURL(file);
        setReferenceFile({ file, url });
        setReferenceStats(stats);
    }, []);

    const clearReference = useCallback(() => {
        if (referenceFile) URL.revokeObjectURL(referenceFile.url);
        setReferenceFile(null);
        setReferenceStats(null);
    }, [referenceFile]);

    const handleTargetUpload = useCallback((files: File[]) => {
        const newItems: UnifiedImageItem[] = files.map(f => ({
            id: crypto.randomUUID(),
            file: f,
            originalUrl: URL.createObjectURL(f),
            name: f.name,
            colorAdjustment: {
                enabled: settings.color.enabled,
                intensity: settings.color.intensity,
                shadow: settings.color.shadow
            },
            processing: {
                quality: settings.compress.quality,
                format: settings.compress.format,
                stripExif: settings.compress.stripExif,
                targetWidth: settings.resize.width,
                maxKB: settings.compress.maxKB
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
    }, [settings]);

    // Process All (Batch)
    const startProcessing = async () => {
        // Only process pending items? Or all? Usually Start means Start All.
        // But we might have mixed states. Let's process ALL specific items again.
        // Or filter pending? Let's process everything to apply current Global Settings.
        if (targets.length === 0) return;
        setIsProcessing(true);
        setGlobalProgress(0);

        const globalConfig: UnifiedProcessingConfig = {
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

        // Set all to processing
        setTargets(prev => prev.map(t => ({ ...t, status: 'processing', errorMessage: undefined })));

        for (let i = 0; i < targets.length; i++) {
            const item = targets[i];

            try {
                const result = await processImageUnified(item.file, globalConfig);

                setTargets(prev => prev.map(t => t.id === item.id ? {
                    ...t,
                    status: 'done',
                    resultBlob: result.blob,
                    resultUrl: URL.createObjectURL(result.blob),
                    resultSize: result.blob.size,
                    width: result.width,
                    height: result.height,
                    processing: {
                        ...t.processing,
                        quality: result.quality
                    },
                    colorAdjustment: {
                        ...t.colorAdjustment!,
                        enabled: globalConfig.colorAdjustment?.enabled ?? false,
                        intensity: globalConfig.colorAdjustment?.intensity ?? 50,
                        shadow: globalConfig.colorAdjustment?.shadow ?? 50
                    }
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
            await new Promise(r => setTimeout(r, 10)); // Yield
        }

        setIsProcessing(false);

        // Scroll to results if needed
        // window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' }); // Optional
    };

    // Individual Update & Reprocess
    const handleUpdateImage = useCallback(async (id: string, updates: Partial<UnifiedImageItem>) => {
        setTargets(prev => prev.map(t => {
            if (t.id !== id) return t;
            return { ...t, ...updates, status: 'processing' };
        }));

        const currentItem = targets.find(t => t.id === id);
        if (!currentItem) return;

        const newItemState = { ...currentItem, ...updates };

        try {
            const config: UnifiedProcessingConfig = {
                colorAdjustment: {
                    enabled: newItemState.colorAdjustment?.enabled ?? (settings.color.enabled && !!referenceStats),
                    referenceStats: referenceStats,
                    intensity: newItemState.colorAdjustment?.intensity ?? settings.color.intensity,
                    shadow: newItemState.colorAdjustment?.shadow ?? settings.color.shadow
                },
                output: {
                    targetWidth: (newItemState.processing.targetWidth && newItemState.processing.targetWidth > 0)
                        ? newItemState.processing.targetWidth
                        : settings.resize.width,

                    quality: newItemState.processing.quality,
                    format: newItemState.processing.format,
                    maxKB: 0, // Performance: Disable binary search during manual slider adjustment. We prioritize the user-selected quality.
                    stripExif: newItemState.processing.stripExif
                }
            };

            const result = await processImageUnified(newItemState.file, config);

            setTargets(prev => prev.map(t => t.id === id ? {
                ...t,
                status: 'done',
                resultBlob: result.blob,
                resultUrl: URL.createObjectURL(result.blob),
                resultSize: result.blob.size,
                width: result.width,
                height: result.height,
                processing: {
                    ...t.processing,
                    quality: result.quality
                }
            } : t));

        } catch (e) {
            console.error("Reprocess failed", e);
            setTargets(prev => prev.map(t => t.id === id ? { ...t, status: 'error' } : t));
        }
    }, [targets, referenceStats, settings]);

    const handleReset = () => {
        clearReference();
        targets.forEach(t => {
            URL.revokeObjectURL(t.originalUrl);
            if (t.resultUrl) URL.revokeObjectURL(t.resultUrl);
        });
        setTargets([]);
        setIsResetModalOpen(false);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const handleDownloadZip = async () => {
        if (isZipping) return;
        setIsZipping(true);
        try {
            const zip = new JSZip();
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

    const pendingTargets = targets.filter(t => t.status === 'pending');
    const processedTargets = targets.filter(t => t.status !== 'pending');
    // Note: 'processing' items are usually treated as processed regarding UI placement, 
    // but if we are in initial batch, they might be better hidden or shown in results area.
    // Actually, 'processing' state during initial batch -> show in results area to see progress.
    // So 'pending' -> Input List. 'processing', 'done', 'error' -> Result List.

    const hasResults = targets.some(t => t.status === 'done');

    return (
        <div className="min-h-screen pb-32">
            <Header />

            <main className="max-w-6xl mx-auto px-4 md:px-8 pt-24 space-y-12">
                {/* Intro */}
                <div className="text-center space-y-2">
                    <h2 className="text-3xl md:text-4xl font-bold text-white tracking-tight">{t('header_subtitle')}</h2>
                    <p className="text-neutral-400 max-w-2xl mx-auto">{t('menu_client_side')}</p>
                </div>

                {/* 1. INPUT AREA */}
                <section className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
                        <div className="md:col-span-4 space-y-4">
                            <ReferenceImageUpload
                                image={referenceFile}
                                onUpload={handleReferenceUpload}
                                onClear={clearReference}
                            />
                        </div>
                        <div className="md:col-span-8 space-y-4">
                            <div className="flex items-center justify-between">
                                <h2 className="text-sm font-bold text-neutral-300 uppercase tracking-widest pl-1">
                                    {t('targetTitle')}
                                </h2>
                                {targets.length > 0 && (
                                    <button onClick={() => setTargets([])} className="text-xs text-red-400 hover:text-red-300 flex items-center gap-1">
                                        <Trash2 size={12} /> Clear All
                                    </button>
                                )}
                            </div>

                            <UploadArea onUpload={handleTargetUpload} />

                            {/* Pending List (Small Cards) */}
                            {pendingTargets.length > 0 && (
                                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 pt-2">
                                    {pendingTargets.map(t => (
                                        <div key={t.id} className="bg-white/5 border border-white/5 rounded-lg p-2 flex items-center gap-3 relative group">
                                            <div className="w-10 h-10 rounded overflow-hidden bg-black/50 shrink-0">
                                                <img src={t.originalUrl} className="w-full h-full object-cover opacity-70" />
                                            </div>
                                            <div className="min-w-0 flex-1">
                                                <p className="text-xs text-neutral-300 truncate font-mono">{t.name}</p>
                                                <p className="text-[10px] text-neutral-500">{Math.round(t.originalSize / 1024)} KB</p>
                                            </div>
                                            <button
                                                onClick={() => removeTarget(t.id)}
                                                className="absolute top-1 right-1 p-1 bg-black/50 rounded-full opacity-0 group-hover:opacity-100 transition-opacity text-white hover:bg-red-500"
                                            >
                                                <X size={10} />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </section>

                {/* 2. GLOBAL SETTINGS & START */}
                <section>
                    <GlobalSettingsPanel
                        settings={settings}
                        onUpdate={setSettings}
                        onStart={startProcessing}
                        isProcessing={isProcessing}
                        hasReference={!!referenceFile}
                        hasTargets={targets.length > 0}
                    />
                </section>

                {/* 3. RESULTS AREA */}
                {processedTargets.length > 0 && (
                    <section className="space-y-8 animate-in fade-in slide-in-from-bottom-8 duration-700">
                        <div className="flex items-center gap-4">
                            <h2 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-emerald-200 to-teal-400">
                                Conversion Results
                            </h2>
                            <div className="h-px bg-white/10 flex-1" />
                        </div>

                        <div className="space-y-12">
                            {processedTargets.map((item, idx) => (
                                <ImageCard
                                    key={item.id}
                                    item={item}
                                    onChange={handleUpdateImage}
                                    onRemove={removeTarget}
                                    index={idx}
                                />
                            ))}
                        </div>
                    </section>
                )}

                {/* Progress Bar */}
                {isProcessing && (
                    <div className="fixed top-0 left-0 w-full h-1 z-[60] bg-neutral-900/50">
                        <div
                            className="h-full bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.7)] transition-all duration-300 ease-out"
                            style={{ width: `${globalProgress}%` }}
                        />
                    </div>
                )}
            </main>

            {/* FAB (Download All) */}
            {hasResults && (
                <div className="fixed bottom-8 left-0 right-0 px-4 flex justify-center z-40 pointer-events-none">
                    <div className="bg-black/80 backdrop-blur-xl border border-emerald-500/30 shadow-2xl rounded-2xl p-2 pointer-events-auto flex items-center gap-2 animate-slide-up">

                        <div className="px-4 text-sm font-bold text-white/80 hidden sm:block border-r border-white/10 pr-4 mr-2">
                            <span className="text-emerald-400">{targets.filter(t => t.status === 'done').length}</span>
                            <span className="text-neutral-500 mx-1">/</span>
                            <span className="text-neutral-400">{targets.length}</span>
                        </div>

                        <button
                            onClick={handleDownloadZip}
                            disabled={isZipping}
                            className={cn(
                                "btn-primary py-2.5 px-6 flex items-center gap-2 shadow-lg shadow-emerald-900/40 active:scale-95",
                                isZipping && "opacity-50 cursor-wait"
                            )}
                        >
                            {isZipping ? (
                                <>
                                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                    Zipping...
                                </>
                            ) : (
                                <>
                                    <Download className="w-4 h-4" />
                                    Download All (ZIP)
                                </>
                            )}
                        </button>

                        <button
                            onClick={() => setIsResetModalOpen(true)}
                            className="p-2.5 rounded-xl text-neutral-400 hover:text-white hover:bg-white/10 transition-all border border-transparent hover:border-white/10"
                            title={t('btnReset')}
                        >
                            <RefreshCw className="w-5 h-5" />
                        </button>
                    </div>
                </div>
            )}

            {/* Reset Modal */}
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
            <footer className="w-full py-8 text-center border-t border-white/5 bg-black/20 backdrop-blur-sm mt-24">
                <p className="font-medium text-sm text-neutral-500">
                    © 2025 Photo Processor
                </p>
            </footer>
        </div>
    );
}
