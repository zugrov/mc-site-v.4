/**
 * Варианты обложки статьи.
 *
 * Обложки лежат в public/images/blog как WebP: главный файл "<base>-<ширина>.webp"
 * (например, 1600) и варианты "<base>-400.webp" / "<base>-800.webp".
 * Путь обложки приходит из фронтматтера, поэтому варианты восстанавливаются из имени.
 */
export type CoverSource = { src: string; width: number };

const VARIANT_WIDTHS = [400, 800, 1200];
const COVER_NAME_RE = /^(.*)-(\d+)\.webp$/;

export function coverSources(coverImage: string): CoverSource[] {
  const match = COVER_NAME_RE.exec(coverImage);
  if (!match) return [{ src: coverImage, width: 0 }];
  const base = match[1];
  const master = Number(match[2]);
  const widths = new Set<number>([master]);
  for (const width of VARIANT_WIDTHS) {
    if (width < master) widths.add(width);
  }
  return [...widths]
    .sort((a, b) => a - b)
    .map((width) => ({ src: `${base}-${width}.webp`, width }));
}

export function coverSrcSet(coverImage: string): string {
  return coverSources(coverImage)
    .map((source) => `${source.src} ${source.width}w`)
    .join(", ");
}

/** Главный (самый широкий) вариант обложки — используется как src. */
export function coverFallback(coverImage: string): CoverSource {
  const sources = coverSources(coverImage);
  return sources[sources.length - 1];
}
