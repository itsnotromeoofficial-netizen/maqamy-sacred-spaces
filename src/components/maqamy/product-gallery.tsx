import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRef, useState } from "react";

import { useLang } from "@/lib/i18n";

const SWIPE_PX = 40;

/** Product photos with left/right arrows, dots, swipe and arrow keys. A single photo shows without controls. */
export function ProductGallery({ photos, alt }: { photos: string[]; alt: string }) {
  const { t } = useLang();
  const [index, setIndex] = useState(0);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const count = photos.length;

  if (count < 2) {
    return <img src={photos[0]} alt={alt} className="mx-auto block h-auto w-full object-contain" />;
  }

  const go = (step: number) => setIndex((value) => (value + step + count) % count);
  const arrow =
    "absolute top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-brand-cream/85 text-brand-forest shadow-md backdrop-blur transition-colors duration-300 hover:bg-brand-cream focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-gold";

  return (
    <div
      role="group"
      aria-roledescription="carousel"
      aria-label={alt}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") {
          e.preventDefault();
          go(-1);
        }
        if (e.key === "ArrowRight") {
          e.preventDefault();
          go(1);
        }
      }}
    >
      <div
        className="relative aspect-square touch-pan-y overflow-hidden"
        onTouchStart={(e) => {
          const touch = e.touches[0];
          touchStart.current =
            touch && e.touches.length === 1 ? { x: touch.clientX, y: touch.clientY } : null;
        }}
        onTouchEnd={(e) => {
          const start = touchStart.current;
          const touch = e.changedTouches[0];
          touchStart.current = null;
          if (!start || !touch) return;
          const dx = touch.clientX - start.x;
          if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(touch.clientY - start.y))
            go(dx < 0 ? 1 : -1);
        }}
      >
        <div
          className="flex h-full transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
          style={{ transform: `translateX(-${index * 100}%)` }}
        >
          {photos.map((photo, i) => (
            <img
              key={photo}
              src={photo}
              alt={`${alt} (${i + 1}/${count})`}
              aria-hidden={i !== index}
              draggable={false}
              className="h-full w-full shrink-0 object-contain"
            />
          ))}
        </div>
        <button
          type="button"
          aria-label={t("Previous photo", "Gambar sebelumnya")}
          onClick={() => go(-1)}
          className={`${arrow} left-2 sm:left-3`}
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <button
          type="button"
          aria-label={t("Next photo", "Gambar seterusnya")}
          onClick={() => go(1)}
          className={`${arrow} right-2 sm:right-3`}
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>
      <div className="mt-2 flex justify-center">
        {photos.map((photo, i) => (
          <button
            key={photo}
            type="button"
            aria-label={t(`Photo ${i + 1} of ${count}`, `Gambar ${i + 1} daripada ${count}`)}
            aria-current={i === index}
            onClick={() => setIndex(i)}
            className="flex h-8 w-8 items-center justify-center"
          >
            <span
              className={`block h-1.5 rounded-full transition-all duration-300 ${i === index ? "w-5 bg-brand-gold" : "w-1.5 bg-brand-forest/25"}`}
            />
          </button>
        ))}
      </div>
    </div>
  );
}
