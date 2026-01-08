import piexif from "piexifjs";

export interface ImageConfig {
    targetWidth?: number; // If 0 or undefined, use original (or current canvas size)
    quality: number; // 0 to 1
    format: "image/jpeg" | "image/webp" | "image/png";
    maxKB?: number; // Target max file size in KB
    stripExif?: boolean; // If true (or undefined), strip EXIF. If false, try to keep.
}

export interface ImageResult {
    blob: Blob;
    width: number;
    height: number;
    quality: number;
}

// Extract EXIF from a File
export async function extractExif(file: File): Promise<string | null> {
    if (file.type !== "image/jpeg" && file.type !== "image/jpg") return null;
    try {
        const originalBinary = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (e) => resolve(e.target?.result as string);
            reader.onerror = reject;
            reader.readAsBinaryString(file);
        });
        return piexif.load(originalBinary);
    } catch (e) {
        console.warn("Failed to extract EXIF:", e);
        return null;
    }
}

// Process a Canvas (Resize + Compress + Exif)
export async function processCanvas(
    sourceCanvas: HTMLCanvasElement,
    config: ImageConfig,
    exifObj: any = null // extracted piexif object (or null)
): Promise<ImageResult> {

    let width = sourceCanvas.width;
    let height = sourceCanvas.height;

    // 1. Resize if needed
    // If targetWidth is specified and smaller than current width
    let finalCanvas = sourceCanvas;
    if (config.targetWidth && config.targetWidth > 0 && config.targetWidth < width) {
        const scale = config.targetWidth / width;
        width = config.targetWidth;
        height = Math.round(sourceCanvas.height * scale);

        const resizedCanvas = document.createElement("canvas");
        resizedCanvas.width = width;
        resizedCanvas.height = height;
        const ctx = resizedCanvas.getContext("2d");
        if (!ctx) throw new Error("Could not get canvas context for resizing");

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(sourceCanvas, 0, 0, width, height);
        finalCanvas = resizedCanvas;
    }

    // 2. Compress
    const compress = async (q: number): Promise<Blob> => {
        // If we need to inject EXIF and output is JPEG
        // config.stripExif being true (or undefined) is handled by NOT passing exifObj or by logic here.
        // If config.stripExif is false, caller should pass exifObj.
        // We check if exifObj exists and format is JPEG.
        const shouldInjectExif = exifObj && config.format === "image/jpeg" && config.stripExif === false;

        if (shouldInjectExif) {
            // Use toDataURL (synchronous usually)
            const dataURL = finalCanvas.toDataURL(config.format, q);
            // Insert EXIF
            try {
                const exifBytes = piexif.dump(exifObj);
                const newDetails = piexif.insert(exifBytes, dataURL);

                // Convert back to Blob
                const byteString = atob(newDetails.split(',')[1]);
                const ab = new ArrayBuffer(byteString.length);
                const ia = new Uint8Array(ab);
                for (let i = 0; i < byteString.length; i++) {
                    ia[i] = byteString.charCodeAt(i);
                }
                return new Blob([ab], { type: config.format });
            } catch (e) {
                console.error("EXIF injection failed", e);
                // Fallback to extraction from canvas directly (no exif)
                return new Promise<Blob>((res, rej) => {
                    finalCanvas.toBlob(blob => blob ? res(blob) : rej(new Error("Canvas toBlob failed")), config.format, q);
                });
            }
        } else {
            // Standard efficient way
            return new Promise((res, rej) => {
                finalCanvas.toBlob(
                    (blob) => {
                        if (blob) res(blob);
                        else rej(new Error("Canvas toBlob failed"));
                    },
                    config.format,
                    q
                );
            });
        }
    };

    let currentQuality = config.quality;
    let blob = await compress(currentQuality);

    // Iterative compression if maxKB is set using Binary Search
    if (config.maxKB && config.maxKB > 0) {
        const targetBytes = config.maxKB * 1024;

        if (blob.size > targetBytes) {
            let min = 0;
            let max = currentQuality;
            let bestBlob = blob;
            let bestQuality = 0;

            // Binary search for 7 iterations (gives ~1% precision)
            for (let i = 0; i < 7; i++) {
                const mid = (min + max) / 2;
                const resBlob = await compress(mid);

                if (resBlob.size <= targetBytes) {
                    bestBlob = resBlob;
                    bestQuality = mid;
                    min = mid;
                } else {
                    max = mid;
                }
            }

            // Select best result
            if (bestQuality > 0) {
                blob = bestBlob;
                currentQuality = bestQuality;
            } else {
                // If min was still too big, use best (smallest) found
                if (bestBlob.size <= targetBytes) {
                    blob = bestBlob;
                    currentQuality = bestQuality;
                } else {
                    // Try minimal quality if even best is too big?
                    if (currentQuality > 0.1) {
                        currentQuality = 0.1;
                        blob = await compress(currentQuality);
                    }
                }
            }
        }
    }

    return {
        blob,
        width,
        height,
        quality: currentQuality,
    };
}

// Helper to format bytes
export function formatBytes(bytes: number, decimals = 2) {
    if (bytes === 0) return '0 Bytes';

    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];

    const i = Math.floor(Math.log(bytes) / Math.log(k));

    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}
