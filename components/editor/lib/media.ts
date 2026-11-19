import type { FigureAttrs, GalleryImage } from "@/lib/content/types";
import type { MediaItem } from "@/lib/media/service";

/** Maps a media library item onto figure / gallery attributes (the stored contract). */

export function figureFromMedia(item: MediaItem, align: FigureAttrs["align"] = "center"): FigureAttrs {
  return {
    mediaId: item.id,
    src: item.url,
    alt: item.alt ?? "",
    caption: item.caption ?? "",
    credit: item.credit ?? "",
    align,
    width: item.width ?? null,
    height: item.height ?? null,
  };
}

export function galleryImageFromMedia(item: MediaItem): GalleryImage {
  return { mediaId: item.id, src: item.url, alt: item.alt ?? "", width: item.width ?? null, height: item.height ?? null };
}
