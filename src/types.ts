export interface UnifiedImageItem {
    id: string;
    file: File;
    originalUrl: string;
    name: string;

    // Color correction specific
    colorAdjustment?: {
        enabled: boolean;
        intensity: number; // 0-100
        shadow: number; // 0-100
    };

    // Resize/Compress specific
    processing: {
        targetWidth?: number; // undefined = original
        quality: number; // 0.1-1.0
        format: "image/jpeg" | "image/webp" | "image/png";
        maxKB?: number; // undefined = unlimited
        stripExif: boolean;
    };

    // State
    status: 'pending' | 'processing' | 'done' | 'error';
    errorMessage?: string;

    // Results
    resultUrl: string | null;
    resultBlob: Blob | null;
    resultSize: number | null; // bytes
    originalSize: number; // bytes
    width: number;
    height: number;
    resultWidth?: number;
    resultHeight?: number;
}

export type GlobalSettings = {
    color: {
        enabled: boolean;
        intensity: number;
        shadow: number;
    };
    resize: {
        width: number; // 0 = original
    };
    compress: {
        maxKB: number; // 0 = unlimited
        quality: number; // 0.8
        format: "image/jpeg" | "image/webp" | "image/png";
        stripExif: boolean;
    };
};
