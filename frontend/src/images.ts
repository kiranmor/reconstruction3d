import { formats, maxFile, maxPixels, type Picture, type Point } from './project';

export async function loadImage(url: string) {
  const image = new Image();
  image.src = url;
  await image.decode().catch(() => { throw new Error('The image could not be decoded.'); });
  return image;
}

export async function importImage(file: File): Promise<Picture> {
  const type = file.type || ({ png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' } as Record<string, string>)[file.name.split('.').pop()!.toLowerCase()];
  if (!formats.includes(type) || !file.size || file.size > maxFile) {
    throw new Error('Choose a JPEG, PNG or WebP image up to 25 MB.');
  }
  const original = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('The file could not be read.'));
    reader.readAsDataURL(new Blob([file], { type }));
  });
  const { naturalWidth: width, naturalHeight: height } = await loadImage(original);
  if (width * height > maxPixels) throw new Error('Image exceeds the 16 megapixel limit.');
  return { id: crypto.randomUUID(), name: file.name, type, bytes: file.size, modified: file.lastModified, original, width, height };
}

export async function processImage(picture: Picture, operation: 'resize' | 'grayscale' | 'corners', edge = 0): Promise<Picture> {
  const image = await loadImage(picture.processed?.url ?? picture.original);
  const originalWidth = image.naturalWidth;
  const originalHeight = image.naturalHeight;
  if (originalWidth * originalHeight > maxPixels) throw new Error('Image exceeds the 16 megapixel limit.');
  const scale = operation === 'corners' ? Math.min(1, 1600 / Math.max(originalWidth, originalHeight)) : 1;
  const canvas = document.createElement('canvas');
  const width = canvas.width = Math.max(1, Math.round(originalWidth * scale));
  const height = canvas.height = Math.max(1, Math.round(originalHeight * scale));
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('Canvas is unavailable in this browser.');
  context.drawImage(image, 0, 0, width, height);
  const query = new URLSearchParams({ op: operation, width: String(width), height: String(height), edge: String(edge) });
  const response = await fetch('/api/image?' + query, {
    method: 'POST', headers: { 'Content-Type': 'application/octet-stream' },
    body: context.getImageData(0, 0, width, height).data.buffer as ArrayBuffer,
  }).catch(() => { throw new Error('Could not reach the local image engine.'); });
  if (!response.ok) throw new Error(await response.text());
  if (operation === 'corners') {
    const points: Point[] = await response.json();
    return { ...picture, points: points.map(([x, y]) => [x * originalWidth / width, y * originalHeight / height]) };
  }
  const buffer = await response.arrayBuffer();
  const header = new DataView(buffer);
  canvas.width = header.getUint32(0, true);
  canvas.height = header.getUint32(4, true);
  context.putImageData(new ImageData(new Uint8ClampedArray(buffer, 8), canvas.width, canvas.height), 0, 0);
  return { ...picture, processed: { url: canvas.toDataURL('image/png'), width: canvas.width, height: canvas.height }, points: undefined };
}
