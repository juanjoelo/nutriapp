// Vercel accepts request bodies up to 4.5 MB. Preserve the 5 MB file picker limit
// by reducing large photos locally before sending each one to the existing API.
export async function prepareUpload(file) {
  if (!file || file.size > 5 * 1024 * 1024) throw new Error('Elegí una foto de hasta 5 MB.');
  if (file.size <= 3 * 1024 * 1024) return file;
  const bitmap = await createImageBitmap(file);
  try {
    if (bitmap.width * bitmap.height > 20000000)
      throw new Error('Usá una foto de hasta 20 megapíxeles.');
    const ratio = Math.min(1, 1600 / bitmap.width, 1600 / bitmap.height);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * ratio));
    canvas.height = Math.max(1, Math.round(bitmap.height * ratio));
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', 0.85));
    if (!blob || blob.size > 3 * 1024 * 1024)
      throw new Error('No pudimos reducir la foto. Probá con otra imagen.');
    return new File([blob], 'producto.webp', { type: blob.type });
  } finally {
    bitmap.close();
  }
}
