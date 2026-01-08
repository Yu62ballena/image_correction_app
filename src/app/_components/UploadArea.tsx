"use client";

import React, { useRef } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { UploadCloud, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';

interface Props {
    onUpload: (files: File[]) => void;
    compact?: boolean; // If true, show smaller "Add more" style
}

export default function UploadArea({ onUpload, compact = false }: Props) {
    const { t } = useLanguage();
    const inputRef = useRef<HTMLInputElement>(null);

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
            onUpload(Array.from(e.dataTransfer.files));
        }
    };

    const handleDragOver = (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
    };

    const handleClick = () => {
        inputRef.current?.click();
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files.length > 0) {
            onUpload(Array.from(e.target.files));
        }
    };

    if (compact) {
        return (
            <div
                onClick={handleClick}
                onDrop={handleDrop}
                onDragOver={handleDragOver}
                className="w-full h-full min-h-[120px] rounded-xl border-2 border-dashed border-white/10 hover:border-emerald-500/50 bg-white/5 hover:bg-white/10 transition-all cursor-pointer flex flex-col items-center justify-center gap-2 group"
            >
                <div className="p-2 rounded-full bg-white/5 group-hover:bg-emerald-500/20 text-neutral-400 group-hover:text-emerald-400 transition-colors">
                    <Plus size={24} />
                </div>
                <p className="text-xs text-neutral-400 group-hover:text-white transition-colors">{t('dropTargetSub')}</p>
                <input
                    ref={inputRef}
                    type="file"
                    multiple
                    accept="image/*"
                    className="hidden"
                    onChange={handleFileChange}
                />
            </div>
        );
    }

    return (
        <div
            onClick={handleClick}
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            className={cn(
                "w-full rounded-xl border-2 border-dashed border-white/20",
                "bg-black/20 hover:bg-black/30 hover:border-emerald-500/50 hover:shadow-[0_0_30px_-5px_var(--color-emerald-500)]",
                "transition-all duration-300 cursor-pointer flex flex-col items-center justify-center text-center gap-4 py-12 px-4 group"
            )}
        >
            <div className="p-5 bg-gradient-to-br from-emerald-500/20 to-teal-500/10 rounded-full group-hover:scale-110 transition-transform duration-500 border border-white/5">
                <UploadCloud className="w-10 h-10 text-emerald-400 group-hover:text-white transition-colors" />
            </div>

            <div className="space-y-2">
                <h3 className="text-xl font-medium text-white group-hover:text-emerald-300 transition-colors">
                    {t('dropTarget').split('\n')[0]}
                </h3>
                <p className="text-sm text-neutral-400">
                    {t('dropTarget').split('\n')[1] || t('dropTargetSub')}
                </p>
            </div>

            <input
                ref={inputRef}
                type="file"
                multiple
                accept="image/*"
                className="hidden"
                onChange={handleFileChange}
            />
        </div>
    );
}
