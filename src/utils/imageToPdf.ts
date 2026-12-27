import { PDFDocument } from 'pdf-lib';

export type SupportedImageFormat = 'png' | 'jpeg' | 'webp';

export interface ImageQueueItem {
  id: string;
  file: File;
  name: string;
  size: number;
  signature: string;
  format: SupportedImageFormat | null;
  width: number;
  height: number;
  previewUrl: string | null;
  valid: boolean;
  error?: string;
}

export interface ImagePdfPageSummary {
  pageNumber: number;
  fileName: string;
  imageWidth: number;
  imageHeight: number;
  pageWidth: number;
  pageHeight: number;
}

export interface CombinedPdfResult {
  blob: Blob;
  pageCount: number;
  pagesSummary: ImagePdfPageSummary[];
}

export const A4_PORTRAIT_WIDTH = 595;
export const A4_PORTRAIT_HEIGHT = 842;
export const IMAGE_PAGE_MARGIN = 24;

export function getFileSignature(file: File): string {
  return `${file.name}::${file.size}::${file.lastModified}`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

/**
 * Inspects actual binary magic bytes rather than trusting filename extensions.
 */
export function detectImageFormatFromBytes(
  bytes: Uint8Array,
  fileName: string
): { format: SupportedImageFormat | null; error?: string } {
  if (bytes.length === 0) {
    return {
      format: null,
      error: `"${fileName}" is empty (0 bytes) and cannot be converted.`
    };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { format: 'png' };
  }

  // JPEG: FF D8 FF
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { format: 'jpeg' };
  }

  // WebP: RIFF....WEBP
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { format: 'webp' };
  }

  // GIF: GIF87a / GIF89a
  if (
    bytes.length >= 4 &&
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38
  ) {
    return {
      format: null,
      error: `"${fileName}" is a GIF image, which is not supported. Supported formats: PNG, JPEG, and WebP.`
    };
  }

  // BMP: BM
  if (bytes.length >= 2 && bytes[0] === 0x42 && bytes[1] === 0x4d) {
    return {
      format: null,
      error: `"${fileName}" is a BMP image, which is not supported. Supported formats: PNG, JPEG, and WebP.`
    };
  }

  // TIFF: II* or MM*
  if (
    bytes.length >= 4 &&
    ((bytes[0] === 0x49 && bytes[1] === 0x49 && bytes[2] === 0x2a && bytes[3] === 0x00) ||
      (bytes[0] === 0x4d && bytes[1] === 0x4d && bytes[2] === 0x00 && bytes[3] === 0x2a))
  ) {
    return {
      format: null,
      error: `"${fileName}" is a TIFF image, which is not supported. Supported formats: PNG, JPEG, and WebP.`
    };
  }

  // ISO BMFF (HEIC / HEIF / AVIF)
  if (
    bytes.length >= 12 &&
    bytes[4] === 0x66 &&
    bytes[5] === 0x74 &&
    bytes[6] === 0x79 &&
    bytes[7] === 0x70
  ) {
    return {
      format: null,
      error: `"${fileName}" uses an unsupported container format (HEIC/AVIF). Please convert it to PNG, JPEG, or WebP first.`
    };
  }

  // Text / SVG check
  const headText = new TextDecoder('ascii', { fatal: false }).decode(bytes.slice(0, 32)).trimStart().toLowerCase();
  if (headText.startsWith('<svg') || headText.startsWith('<?xml')) {
    return {
      format: null,
      error: `"${fileName}" is an SVG vector graphic, which is not supported. Supported formats: PNG, JPEG, and WebP.`
    };
  }

  // Check if filename claims to be PNG/JPEG/WebP but header bytes do not match -> corrupted or misnamed
  if (/\.(png|jpe?g|webp)$/i.test(fileName)) {
    return {
      format: null,
      error: `"${fileName}" appears corrupted or has invalid image header data. Please remove or replace this file.`
    };
  }

  return {
    format: null,
    error: `"${fileName}" is not a supported image format. Supported formats: PNG, JPEG, and WebP.`
  };
}

/**
 * Decodes an image in the browser via ObjectURL to confirm readability and natural dimensions.
 * Caller owns the returned previewUrl when resolved and must revoke it when no longer needed.
 */
function loadImageMetadata(file: File): Promise<{ width: number; height: number; previewUrl: string }> {
  return new Promise((resolve, reject) => {
    const previewUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      const width = img.naturalWidth;
      const height = img.naturalHeight;
      if (!width || !height) {
        URL.revokeObjectURL(previewUrl);
        reject(new Error(`"${file.name}" has invalid dimensions and may be corrupted.`));
        return;
      }
      resolve({ width, height, previewUrl });
    };

    img.onerror = () => {
      URL.revokeObjectURL(previewUrl);
      reject(new Error(`"${file.name}" is corrupted or unreadable and cannot be decoded. Please remove or replace this file.`));
    };

    img.src = previewUrl;
  });
}

/**
 * Validates a selected file for multi-image PDF conversion.
 */
export async function validateImageFile(file: File, uniqueId: string): Promise<ImageQueueItem> {
  const signature = getFileSignature(file);

  if (file.size === 0) {
    return {
      id: uniqueId,
      file,
      name: file.name,
      size: file.size,
      signature,
      format: null,
      width: 0,
      height: 0,
      previewUrl: null,
      valid: false,
      error: `"${file.name}" is empty (0 bytes). Please remove or replace this file.`
    };
  }

  let headerBytes: Uint8Array;
  try {
    const headerBuffer = await file.slice(0, 32).arrayBuffer();
    headerBytes = new Uint8Array(headerBuffer);
  } catch {
    return {
      id: uniqueId,
      file,
      name: file.name,
      size: file.size,
      signature,
      format: null,
      width: 0,
      height: 0,
      previewUrl: null,
      valid: false,
      error: `Unable to read "${file.name}". Please remove or replace this file.`
    };
  }

  const detected = detectImageFormatFromBytes(headerBytes, file.name);
  if (!detected.format) {
    return {
      id: uniqueId,
      file,
      name: file.name,
      size: file.size,
      signature,
      format: null,
      width: 0,
      height: 0,
      previewUrl: null,
      valid: false,
      error: detected.error || `Unsupported format in "${file.name}".`
    };
  }

  try {
    const meta = await loadImageMetadata(file);
    return {
      id: uniqueId,
      file,
      name: file.name,
      size: file.size,
      signature,
      format: detected.format,
      width: meta.width,
      height: meta.height,
      previewUrl: meta.previewUrl,
      valid: true
    };
  } catch (err: any) {
    return {
      id: uniqueId,
      file,
      name: file.name,
      size: file.size,
      signature,
      format: detected.format,
      width: 0,
      height: 0,
      previewUrl: null,
      valid: false,
      error: err?.message || `"${file.name}" is corrupted or unreadable.`
    };
  }
}

/**
 * Computes A4 page dimensions (auto-oriented portrait/landscape) and centered aspect-preserving bounds.
 */
export function computeImagePageLayout(
  imageWidth: number,
  imageHeight: number,
  margin: number = IMAGE_PAGE_MARGIN
): {
  pageWidth: number;
  pageHeight: number;
  x: number;
  y: number;
  drawWidth: number;
  drawHeight: number;
} {
  const isLandscape = imageWidth > imageHeight;
  const pageWidth = isLandscape ? A4_PORTRAIT_HEIGHT : A4_PORTRAIT_WIDTH;
  const pageHeight = isLandscape ? A4_PORTRAIT_WIDTH : A4_PORTRAIT_HEIGHT;

  const availableWidth = Math.max(1, pageWidth - margin * 2);
  const availableHeight = Math.max(1, pageHeight - margin * 2);

  const scale = Math.min(availableWidth / imageWidth, availableHeight / imageHeight);
  const drawWidth = imageWidth * scale;
  const drawHeight = imageHeight * scale;

  const x = (pageWidth - drawWidth) / 2;
  const y = (pageHeight - drawHeight) / 2;

  return { pageWidth, pageHeight, x, y, drawWidth, drawHeight };
}

/**
 * Decodes a WebP image to lossless PNG bytes sequentially and releases canvas memory immediately.
 */
async function convertWebpFileToPngBytes(file: File): Promise<Uint8Array> {
  const canvas = document.createElement('canvas');
  let bitmap: ImageBitmap | null = null;
  let fallbackUrl: string | null = null;

  try {
    if (typeof createImageBitmap === 'function') {
      bitmap = await createImageBitmap(file);
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Unable to initialize canvas context for WebP conversion.');
      ctx.drawImage(bitmap, 0, 0);
    } else {
      const meta = await loadImageMetadata(file);
      fallbackUrl = meta.previewUrl;
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error(`Failed to decode WebP image "${file.name}".`));
        img.src = meta.previewUrl;
      });
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Unable to initialize canvas context for WebP conversion.');
      ctx.drawImage(img, 0, 0);
    }

    const pngBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error(`Failed to encode "${file.name}" as PNG for PDF embedding.`));
      }, 'image/png');
    });

    const buffer = await pngBlob.arrayBuffer();
    return new Uint8Array(buffer);
  } finally {
    if (bitmap) bitmap.close();
    if (fallbackUrl) URL.revokeObjectURL(fallbackUrl);
    canvas.width = 0;
    canvas.height = 0;
  }
}

/**
 * Combines one or more validated images into a single PDF document (one image per page),
 * processing sequentially to keep memory footprint low on constrained devices.
 */
export async function generateCombinedPdfFromImages(
  items: ImageQueueItem[],
  onProgress?: (processed: number, total: number) => void
): Promise<CombinedPdfResult> {
  if (items.length === 0) {
    throw new Error('No images selected for PDF conversion.');
  }

  const invalidItem = items.find((item) => !item.valid || !item.format);
  if (invalidItem) {
    throw new Error(
      invalidItem.error || `"${invalidItem.name}" is invalid and must be removed before converting.`
    );
  }

  const pdfDoc = await PDFDocument.create();
  const pagesSummary: ImagePdfPageSummary[] = [];

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    onProgress?.(i + 1, items.length);

    let embeddedImg;
    try {
      if (item.format === 'jpeg') {
        const bytes = await item.file.arrayBuffer();
        embeddedImg = await pdfDoc.embedJpg(bytes);
      } else if (item.format === 'png') {
        const bytes = await item.file.arrayBuffer();
        embeddedImg = await pdfDoc.embedPng(bytes);
      } else if (item.format === 'webp') {
        const pngBytes = await convertWebpFileToPngBytes(item.file);
        embeddedImg = await pdfDoc.embedPng(pngBytes);
      } else {
        throw new Error(`Unsupported format for "${item.name}".`);
      }
    } catch (err: any) {
      throw new Error(
        `Failed to embed "${item.name}": image data may be corrupted or unsupported (${err?.message || 'decode error'}). Please remove or replace this file.`
      );
    }

    const { width: imgWidth, height: imgHeight } = embeddedImg.scale(1);
    if (!imgWidth || !imgHeight) {
      throw new Error(`"${item.name}" has zero dimensions and cannot be placed in PDF.`);
    }

    const layout = computeImagePageLayout(imgWidth, imgHeight);
    const page = pdfDoc.addPage([layout.pageWidth, layout.pageHeight]);
    page.drawImage(embeddedImg, {
      x: layout.x,
      y: layout.y,
      width: layout.drawWidth,
      height: layout.drawHeight
    });

    pagesSummary.push({
      pageNumber: i + 1,
      fileName: item.name,
      imageWidth: Math.round(imgWidth),
      imageHeight: Math.round(imgHeight),
      pageWidth: layout.pageWidth,
      pageHeight: layout.pageHeight
    });

    // Yield briefly to keep UI responsive during larger multi-image batches
    if (i < items.length - 1) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  }

  const pdfBytes = await pdfDoc.save();
  const blob = new Blob([pdfBytes as unknown as BlobPart], { type: 'application/pdf' });

  return {
    blob,
    pageCount: items.length,
    pagesSummary
  };
}
