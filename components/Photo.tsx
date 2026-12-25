"use client";
import { useEffect, useRef, useState } from "react";
import { SHOW_IMPORTED_PHOTOS } from "@/lib/config";

/** A recipe photo, or an enamel plate bearing its initial when there is none. */
export function Photo({ src, title, eager }: { src: string | null; title: string; eager?: boolean }) {
  const [failed, setFailed] = useState(false);
  const img = useRef<HTMLImageElement>(null);
  // An image can fail before React attaches its error handler.
  useEffect(() => { if (img.current?.complete && !img.current.naturalWidth) setFailed(true); }, []);
  if (!src || failed || !SHOW_IMPORTED_PHOTOS) {
    return <div className="plate" role="img" aria-label={title}><span>{title.replace(/[^A-Za-z]/g, "").charAt(0).toUpperCase()}</span></div>;
  }
  // The image address is signed, so it must be used exactly as supplied.
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img ref={img} src={src} alt={title} loading={eager ? "eager" : "lazy"} onError={() => setFailed(true)} />
  );
}
