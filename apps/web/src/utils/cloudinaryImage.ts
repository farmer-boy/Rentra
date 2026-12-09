type ImagePreset = 'card' | 'gallery' | 'thumbnail';

const transformations: Record<ImagePreset, string> = {
  card: 'f_auto,q_auto:good,c_limit,w_800',
  gallery: 'f_auto,q_auto:good,c_limit,w_1600',
  thumbnail: 'f_auto,q_auto:eco,c_fill,w_240,h_180',
};

export function cloudinaryImageUrl(
  url: string | null | undefined,
  preset: ImagePreset = 'card',
) {
  if (!url) return '';

  try {
    const parsed = new URL(url);
    if (parsed.hostname !== 'res.cloudinary.com') return url;

    const uploadMarker = '/image/upload/';
    const uploadIndex = parsed.pathname.indexOf(uploadMarker);
    if (uploadIndex < 0) return url;

    const afterUpload = parsed.pathname.slice(
      uploadIndex + uploadMarker.length,
    );
    const segments = afterUpload.split('/');
    const hasTransformations = /^(?:f_|q_|c_|w_|h_|ar_|dpr_|g_|e_|fl_|t_)/.test(
      segments[0] ?? '',
    );
    const transformedPath = hasTransformations
      ? `${segments[0]},${transformations[preset]}/${segments.slice(1).join('/')}`
      : `${transformations[preset]}/${afterUpload}`;

    parsed.pathname = `${parsed.pathname.slice(0, uploadIndex + uploadMarker.length)}${transformedPath}`;
    return parsed.toString();
  } catch {
    return url;
  }
}
