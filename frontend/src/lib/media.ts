/**
 * Media and image URL resolver
 * Converts relative Cloudinary asset IDs (e.g. properties/.../images/...) into full CDN URLs.
 */
export function getMediaUrl(assetIdOrUrl?: string | null): string {
  if (!assetIdOrUrl) return '';
  if (assetIdOrUrl.startsWith('http://') || assetIdOrUrl.startsWith('https://')) {
    return assetIdOrUrl;
  }
  const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME || 'rbxeal7i';
  return `https://res.cloudinary.com/${cloudName}/image/upload/${assetIdOrUrl}`;
}
