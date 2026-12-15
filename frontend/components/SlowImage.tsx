"use client";

import { useEffect, useState } from "react";

// The free image service allows one image every 45 seconds per network,
// so a refused image is asked for again after a pause.
const RETRY_MS = 47_000;
// Each pause lets about one image through, so this must exceed the number of
// images queued at once (portraits plus moodboards).
const MAX_TRIES = 20;

type Props = {
  src: string;
  alt: string;
  className?: string;
  onLoaded?: (url: string) => void;
};

export default function SlowImage({ src, alt, className = "", onLoaded }: Props) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<"loading" | "loaded" | "waiting">("loading");

  useEffect(() => {
    if (state !== "waiting" || attempt >= MAX_TRIES - 1) return;
    const timer = setTimeout(() => {
      setAttempt((a) => a + 1);
      setState("loading");
    }, RETRY_MS + Math.random() * 8_000);
    return () => clearTimeout(timer);
  }, [state, attempt]);

  const url = attempt ? `${src}&try=${attempt}` : src;
  const gaveUp = !src || (state === "waiting" && attempt >= MAX_TRIES - 1);

  return (
    <>
      {state !== "loaded" && (
        <div className="absolute inset-0 flex items-center justify-center bg-bg-elevated px-4 text-center">
          <span className="font-ui text-[10px] uppercase tracking-widest text-text-muted">
            {gaveUp ? "Visual unavailable" : "Generating image, can take a minute or two"}
          </span>
        </div>
      )}
      {!gaveUp && state !== "waiting" && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={attempt}
          src={url}
          alt={alt}
          className={`${className} ${state === "loaded" ? "opacity-100" : "opacity-0"}`}
          onLoad={() => {
            setState("loaded");
            onLoaded?.(url);
          }}
          onError={() => setState("waiting")}
        />
      )}
    </>
  );
}
