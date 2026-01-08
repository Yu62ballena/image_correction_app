"use client";

import React, { createContext, useContext, useState, ReactNode, useEffect } from 'react';

type Lang = 'ja' | 'en';

type Translations = {
    [key in Lang]: {
        [key: string]: string;
    };
};

const translations: Translations = {
    ja: {
        // --- Shared / Header ---
        app_title: "Photo Processor",
        header_subtitle: "写真の「色調補正」と「軽量化」をこれひとつで。",
        menu_app_desc: "色調補正＆画像圧縮の統合ツール",
        menu_about: "このアプリについて",
        menu_privacy: "プライバシーポリシー",
        menu_client_side: "・画像はサーバーに送信されず、ブラウザ内で安全に処理されます",

        // --- Upload Area ---
        refTitle: "① お手本画像 (色調コピー元)",
        targetTitle: "② 補正する画像 (複数可)",
        targetCount: "枚選択中",
        changeRef: "変更する",
        dropRef: "ここにドロップ\nまたはクリックしてアップロード",
        dropRefSub: "クリックしてアップロード",
        dropTarget: "ここに画像をドロップ\nまたはクリックしてアップロード",
        dropTargetSub: "クリックしてアップロード",

        // --- Global Settings ---
        global_settings: "一括設定",
        processing_start: "処理開始",

        // Color Settings
        sett_color_title: "色調補正",
        sett_color_enable: "有効にする",
        sett_intensity: "補正の強さ",
        sett_shadow: "シャドウ引き締め",

        // Resize Settings
        sett_resize_title: "リサイズ設定",
        resize_label: "長辺サイズ",
        resize_original: "元のサイズ",
        resize_custom: "カスタム数値",

        // Compress Settings
        sett_compress_title: "圧縮・出力設定",
        max_size_label: "最大容量(KB)",
        max_size_unlimited: "制限なし",
        format_label: "出力形式",
        sett_exif: "EXIF情報を削除",

        // --- Results ---
        resultsTitle: "処理結果",
        btnDownloadZip: "まとめてダウンロード (.zip) 📦",
        btnReset: "最初に戻る ↺",
        statusAnalyzing: "解析中...",
        statusProcessing: "処理中...",
        statusDone: "完了!",
        statusGenZip: "ZIP作成中...",

        // Card
        card_original: "Before",
        card_converted: "After",
        card_quality: "品質",
        label_size_diff: "サイズ変化",

        // Messages
        msgInvalidExt: "対応していないファイル形式です: ",
        msgTooLarge: "ファイルサイズが大きすぎます",
        msgLoadFail: "読み込み失敗",
        msgNoValid: "有効な画像がありません",
        modal_reset_title: "リセットしますか？",
        modal_reset_desc: "アップロードした画像と設定がすべて消去されます。",
        modal_cancel: "キャンセル",
        modal_confirm: "リセットする"
    },
    en: {
        // --- Shared / Header ---
        app_title: "Photo Processor",
        header_subtitle: "Color Correction & Compression in one tool.",
        menu_app_desc: "Unified Color Grading & Image Compression Tool",
        menu_about: "About",
        menu_privacy: "Privacy Policy",
        menu_client_side: "• Images are processed locally in your browser and never sent to a server.",

        // --- Upload Area ---
        refTitle: "① Reference Image (Source)",
        targetTitle: "② Target Images (Dest)",
        targetCount: "selected",
        changeRef: "Change",
        dropRef: "Drop reference here\nor click to upload",
        dropRefSub: "or click to upload",
        dropTarget: "Drop images here\nor click to upload",
        dropTargetSub: "or click to upload",

        // --- Global Settings ---
        global_settings: "Global Settings",
        processing_start: "Start Processing",

        // Color Settings
        sett_color_title: "Color Correction",
        sett_color_enable: "Enable",
        sett_intensity: "Intensity",
        sett_shadow: "Shadow Crush",

        // Resize Settings
        sett_resize_title: "Resize",
        resize_label: "Long Edge",
        resize_original: "Original Size",
        resize_custom: "Custom",

        // Compress Settings
        sett_compress_title: "Compression",
        max_size_label: "Max Size (KB)",
        max_size_unlimited: "Unlimited",
        format_label: "Format",
        sett_exif: "Remove EXIF",

        // --- Results ---
        resultsTitle: "Results",
        btnDownloadZip: "Download All (.zip) 📦",
        btnReset: "Reset All ↺",
        statusAnalyzing: "Analyzing...",
        statusProcessing: "Processing...",
        statusDone: "Done!",
        statusGenZip: "Creating ZIP...",

        // Card
        card_original: "Before",
        card_converted: "After",
        card_quality: "Quality",
        label_size_diff: "Size Diff",

        // Messages
        msgInvalidExt: "Unsupported format: ",
        msgTooLarge: "File too large",
        msgLoadFail: "Load failed",
        msgNoValid: "No valid images",
        modal_reset_title: "Reset All?",
        modal_reset_desc: "This will clear all images and settings.",
        modal_cancel: "Cancel",
        modal_confirm: "Reset"
    }
};

interface LanguageContextType {
    lang: Lang;
    setLang: (lang: Lang) => void;
    t: (key: string) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export function LanguageProvider({ children }: { children: ReactNode }) {
    const [lang, setLang] = useState<Lang>('ja');

    useEffect(() => {
        const browserLang = navigator.language || navigator.languages[0];
        if (browserLang && !browserLang.toLowerCase().startsWith('ja')) {
            setLang('en');
        }
    }, []);

    const t = (key: string) => {
        return translations[lang][key] || key;
    };

    return (
        <LanguageContext.Provider value={{ lang, setLang, t }}>
            {children}
        </LanguageContext.Provider>
    );
}

export function useLanguage() {
    const context = useContext(LanguageContext);
    if (!context) {
        throw new Error("useLanguage must be used within a LanguageProvider");
    }
    return context;
}
