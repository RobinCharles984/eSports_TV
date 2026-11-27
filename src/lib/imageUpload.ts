import { supabase } from './supabase';

async function convertToWebp(
  file: File,
  maxDimension: number,
  quality = 0.88
): Promise<Blob> {
  const objectUrl = URL.createObjectURL(file);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new window.Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error('Não foi possível ler a imagem selecionada.'));
      element.src = objectUrl;
    });

    const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
    const targetWidth = Math.max(1, Math.round(img.width * scale));
    const targetHeight = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) return file;

    ctx.clearRect(0, 0, targetWidth, targetHeight);
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/webp', quality)
    );

    return blob ?? file;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function uploadPlayerAvatar(
  discordId: string,
  file: File
): Promise<string> {
  const webpBlob = await convertToWebp(file, 960, 0.9);
  const filePath = `${discordId}.webp`;

  const { error } = await supabase.storage
    .from('avatars')
    .upload(filePath, webpBlob, {
      upsert: true,
      contentType: 'image/webp',
      cacheControl: '3600',
    });

  if (error) {
    throw new Error(`Falha ao enviar avatar: ${error.message}`);
  }

  const { data } = supabase.storage.from('avatars').getPublicUrl(filePath);
  return `${data.publicUrl}?t=${Date.now()}`;
}

export async function uploadTournamentBanner(
  fileId: string,
  file: File
): Promise<string> {
  const webpBlob = await convertToWebp(file, 1920, 0.88);
  const filePath = `${fileId}.webp`;

  const { error } = await supabase.storage
    .from('banners')
    .upload(filePath, webpBlob, {
      upsert: true,
      contentType: 'image/webp',
      cacheControl: '3600',
    });

  if (error) {
    throw new Error(`Falha ao enviar banner: ${error.message}`);
  }

  const { data } = supabase.storage.from('banners').getPublicUrl(filePath);
  return `${data.publicUrl}?t=${Date.now()}`;
}