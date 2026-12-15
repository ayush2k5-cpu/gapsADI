"use client";

import { useEffect, useRef, useState } from "react";

// The free image service allows one image every 45 seconds per network. A
// refusal comes with its own "limit reached" picture, so the status is checked
// with fetch before anything is shown, and the image is asked for again later.
const RETRY_MS = 47_000;
// Each pause lets about one image through, so this must exceed the number of
// images queued at once (portraits plus moodboards).
const MAX_TRIES = 20;

// Images already fetched, so switching tabs does not ask the service again.
const loadedImages = new Map<string, string>();

type Props = {
  src: string;
  alt: string;
  className?: string;
  onLoaded?: (url: string) => void;
};

export default function SlowImage({ src, alt, className = "", onLoaded }: Props) {
  const [url, setUrl] = useState<string | undefined>(() => loadedImages.get(src));
  const [failed, setFailed] = useState(false);
  const onLoadedRef = useRef(onLoaded);

  useEffect(() => {
    onLoadedRef.current = onLoaded;
  });

  useEffect(() => {
    if (!src) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;

    const attempt = async (n: number) => {
      let objectUrl = loadedImages.get(src);
      if (!objectUrl) {
        try {
          const res = await fetch(src);
          if (res.ok) {
            objectUrl = URL.createObjectURL(await res.blob());
            loadedImages.set(src, objectUrl);
          }
        } catch {
          // Treated like a refusal
        }
      }
      if (cancelled) return;
      if (objectUrl) {
        setUrl(objectUrl);
        onLoadedRef.current?.(objectUrl);
      } else if (n + 1 < MAX_TRIES) {
        timer = setTimeout(() => attempt(n + 1), RETRY_MS + Math.random() * 8_000);
      } else {
        setFailed(true);
      }
    };

    attempt(0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [src]);

  if (url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt={alt} className={className} />;
  }

  return (
    <div className="absolute inset-0 flex items-center justify-center bg-bg-elevated px-4 text-center">
      <span className="font-ui text-[10px] uppercase tracking-widest text-text-muted">
        {failed || !src ? "Visual unavailable" : "Generating image, can take a minute or two"}
      </span>
    </div>
  );
}
