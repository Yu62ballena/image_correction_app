import {
    ColorStats,
    processImageBuffer,
    computeStats,
    RESIZE_LONG_EDGE
} from './color-transfer';
import {
    processCanvas,
    ImageConfig,
    extractExif,
    ImageResult
} from './image-processing';
import { loadImage } from './utils';
// Configuration interface combining both aspects
export interface UnifiedProcessingConfig {
    colorAdjustment?: {
        enabled: boolean;
        referenceStats: ColorStats | null;
        intensity: number; // 0-100
        shadow: number;    // 0-100
    };
    output: ImageConfig;
}

export type ProcessedImageResult = ImageResult;

// Utility to ensure we have a loadable accessible image source (handling HEIC etc)
async function prepareImageSource(file: File): Promise<{ url: string; originalFile: File }> {
    const isHeic = file.name.toLowerCase().endsWith('.heic') || file.name.toLowerCase().endsWith('.heif');
    if (isHeic) {
        try {
            const heic2any = (await import('heic2any')).default;
            const convertedBlob = await heic2any({
                blob: file,
                toType: "image/jpeg",
                quality: 0.9
            });
            const blob = Array.isArray(convertedBlob) ? convertedBlob[0] : convertedBlob;
            const newFile = new File([blob], file.name.replace(/\.(heic|heif)$/i, '.jpg'), { type: 'image/jpeg' });
            return { url: URL.createObjectURL(newFile), originalFile: newFile };
        } catch (err) {
            console.error("HEIC conversion failed", err);
            throw new Error("HEIC conversion failed");
        }
    }
    return { url: URL.createObjectURL(file), originalFile: file };
}

export async function processImageUnified(
    file: File,
    config: UnifiedProcessingConfig
): Promise<ProcessedImageResult> {

    // 1. Prepare Source (HEIC -> JPG if needed)
    const { url, originalFile } = await prepareImageSource(file);

    // 2. Load EXIF (from original file, or converted one if HEIC - HEIC conversion usually loses EXIF unless handled, 
    // but here we might extract from original if it was JPEG, else we might lose it for HEIC which is expected/acceptable for now).
    // If original was JPEG, we try to keep EXIF if requested.
    let exifData: any = null;
    if (config.output.stripExif === false) { // extract only if we plan to keep it
        exifData = await extractExif(originalFile);
    }

    try {
        const img = await loadImage(url);

        // 3. Create Canvas
        // We use the original resolution for processing to maximize quality, 
        // unless it's absurdly large for browser (e.g. > 10000?). 
        // iroAwase used 3000 cap. karukuSuru allows original.
        // We will respect "Full Resolution" as creating a canvas of the image size.
        const width = img.width;
        const height = img.height;

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) throw new Error("Canvas context failed");

        // Draw original
        ctx.drawImage(img, 0, 0);

        // 4. Color Transfer (Step 1)
        if (config.colorAdjustment && config.colorAdjustment.enabled && config.colorAdjustment.referenceStats) {
            try {
                // Get image data
                const imgData = ctx.getImageData(0, 0, width, height);

                // Color stats of TARGET
                // We must calculate stats for the target to facilitate transfer
                const tgtStats = computeStats(ctx, width, height);

                // Apply Transform
                const processedData = processImageBuffer(
                    imgData,
                    config.colorAdjustment.referenceStats,
                    tgtStats,
                    config.colorAdjustment.intensity,
                    config.colorAdjustment.shadow
                );

                // Put back to canvas
                ctx.putImageData(processedData, 0, 0);

            } catch (colorErr) {
                console.error("Color transfer error:", colorErr);
                // Continue without color transfer if fail? Or throw?
                // Usually better to fail or warn.
                throw colorErr;
            }
        }

        // 5. Optimization & Resize (Step 3)
        // Pass the canvas (which now potentially has corrected colors) to image-processing
        // We don't convert to Blob here. We pass the canvas instance.

        const result = await processCanvas(
            canvas,
            config.output,
            exifData
        );

        return result;

    } finally {
        URL.revokeObjectURL(url);
    }
}
