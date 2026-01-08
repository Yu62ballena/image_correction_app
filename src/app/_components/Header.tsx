"use client";

import React, { useState } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { Menu, X, ArrowUpRight, Palette, Layout, Globe } from 'lucide-react';
import { cn } from '@/lib/utils';

export default function Header() {
    const { t, lang, setLang } = useLanguage();
    const [isMenuOpen, setIsMenuOpen] = useState(false);

    const toggleLang = () => {
        setLang(lang === 'ja' ? 'en' : 'ja');
    };

    return (
        <header className="fixed top-0 left-0 w-full z-50 bg-black/40 backdrop-blur-md border-b border-white/5">
            <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">

                {/* Logo */}
                <div className="flex items-center gap-3">
                    <div className="bg-gradient-to-br from-emerald-500 to-teal-400 w-8 h-8 rounded-lg flex items-center justify-center shadow-lg shadow-emerald-900/50">
                        <Palette className="text-white w-5 h-5" />
                    </div>
                    <h1 className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-white to-neutral-400 font-sans tracking-tight">
                        {t('app_title')}
                    </h1>
                </div>

                {/* Right Actions */}
                <div className="flex items-center gap-4">
                    <button
                        onClick={toggleLang}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/5 hover:bg-white/10 text-xs font-medium text-neutral-300 transition-colors"
                    >
                        <Globe size={14} />
                        {lang === 'ja' ? 'English' : '日本語'}
                    </button>

                    <button
                        onClick={() => setIsMenuOpen(true)}
                        className="p-2 rounded-full hover:bg-white/10 text-white transition-colors"
                    >
                        <Menu size={24} />
                    </button>
                </div>
            </div>

            {/* Slide-out Menu */}
            <div className={cn(
                "fixed inset-0 bg-black/80 z-[60] backdrop-blur-sm transition-opacity duration-300",
                isMenuOpen ? "opacity-100" : "opacity-0 pointer-events-none"
            )} onClick={() => setIsMenuOpen(false)}>
                <div className={cn(
                    "absolute top-0 right-0 w-80 h-full bg-neutral-900 border-l border-white/10 p-6 shadow-2xl transition-transform duration-300 transform",
                    isMenuOpen ? "translate-x-0" : "translate-x-full"
                )} onClick={e => e.stopPropagation()}>
                    <div className="flex justify-between items-center mb-8">
                        <h2 className="text-lg font-bold text-white">Menu</h2>
                        <button onClick={() => setIsMenuOpen(false)} className="p-2 rounded-full hover:bg-white/10 text-neutral-400 hover:text-white">
                            <X size={24} />
                        </button>
                    </div>

                    <div className="space-y-6">
                        <div>
                            <h3 className="text-sm font-semibold text-emerald-500 mb-2 uppercase tracking-wider">{t('menu_about')}</h3>
                            <p className="text-sm text-neutral-400 leading-relaxed mb-4">
                                {t('menu_app_desc')}
                            </p>
                            <div className="text-xs text-neutral-500 space-y-1">
                                <p>{t('menu_client_side')}</p>
                                <p>Version 1.0.0</p>
                            </div>
                        </div>

                        <div className="pt-6 border-t border-white/10">
                            <h3 className="text-sm font-semibold text-neutral-300 mb-4">{t('menu_related') || "Related"}</h3>
                            <a href="https://iro-awase.vercel.app" target="_blank" rel="noreferrer" className="block mb-3 p-3 rounded-lg bg-white/5 hover:bg-white/10 transition-colors group">
                                <div className="flex items-center justify-between mb-1">
                                    <span className="font-medium text-white">iroAwase</span>
                                    <ArrowUpRight size={14} className="opacity-0 group-hover:opacity-100 transition-opacity text-emerald-400" />
                                </div>
                                <p className="text-xs text-neutral-500">Color Grading Tool</p>
                            </a>
                            <a href="https://karuku-suru.vercel.app" target="_blank" rel="noreferrer" className="block p-3 rounded-lg bg-white/5 hover:bg-white/10 transition-colors group">
                                <div className="flex items-center justify-between mb-1">
                                    <span className="font-medium text-white">karukuSuru</span>
                                    <ArrowUpRight size={14} className="opacity-0 group-hover:opacity-100 transition-opacity text-emerald-400" />
                                </div>
                                <p className="text-xs text-neutral-500">Image Compression</p>
                            </a>
                        </div>
                    </div>
                </div>
            </div>
        </header>
    );
}
