/**
 * Vision Service
 * Handles image processing for Gemini Vision API
 * - Validates file types
 * - Resizes images to max dimensions (to save tokens)
 * - Converts to Base64
 */

export const MAX_IMAGE_DIMENSION = 1024;
export const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/**
 * Process a file for Gemini Vision API
 * Resizes if necessary and returns base64 string (without prefix)
 */
export async function processImage(file: File): Promise<string> {
    if (!ALLOWED_TYPES.includes(file.type)) {
        throw new Error(`Invalid file type. Allowed: ${ALLOWED_TYPES.join(', ')}`);
    }

    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            const img = new Image();
            img.onload = () => {
                // Resize logic
                let width = img.width;
                let height = img.height;

                if (width > MAX_IMAGE_DIMENSION || height > MAX_IMAGE_DIMENSION) {
                    if (width > height) {
                        height = Math.round(height * (MAX_IMAGE_DIMENSION / width));
                        width = MAX_IMAGE_DIMENSION;
                    } else {
                        width = Math.round(width * (MAX_IMAGE_DIMENSION / height));
                        height = MAX_IMAGE_DIMENSION;
                    }
                }

                const canvas = document.createElement('canvas');
                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');

                if (!ctx) {
                    reject(new Error('Could not get canvas context'));
                    return;
                }

                ctx.drawImage(img, 0, 0, width, height);

                // Get base64 string
                // JPEG at 0.8 quality offers good balance for vision
                const dataUrl = canvas.toDataURL('image/jpeg', 0.8);

                // Remove prefix (data:image/jpeg;base64,)
                const base64 = dataUrl.split(',')[1];
                resolve(base64);
            };
            img.onerror = () => reject(new Error('Failed to load image'));
            img.src = e.target?.result as string;
        };
        reader.onerror = () => reject(new Error('Failed to read file'));
        reader.readAsDataURL(file);
    });
}

/**
 * Handle Paste Event
 */
export function handlePaste(
    e: React.ClipboardEvent,
    onImage: (file: File) => void
): void {
    const items = e.clipboardData.items;
    for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.type.startsWith('image/')) {
            const file = item.getAsFile();
            if (file) {
                onImage(file);
                e.preventDefault(); // Prevent default paste behavior
                return;
            }
        }
    }
}
