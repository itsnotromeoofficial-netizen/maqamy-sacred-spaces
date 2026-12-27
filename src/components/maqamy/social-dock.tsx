import { Link } from "@tanstack/react-router";
import { AtSign, Check, Clock, Compass, Facebook, Instagram, Settings, Smartphone, X, Youtube, type LucideIcon } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type ComponentType } from "react";
import { createPortal } from "react-dom";

import { useLang } from "@/lib/i18n";
import { QIBLAH_ENABLED } from "@/lib/waktu-solat";

/* MAQAMY contact channels. */
const WHATSAPP_NUMBER = "60186693631";
const FACEBOOK_URL = "https://www.facebook.com/people/Maqamy-Living-Concepts/61596819247001/";
const INSTAGRAM_URL = "https://www.instagram.com/maqamylivingconcepts/";
const THREADS_URL = "https://www.threads.com/@maqamylivingconcepts";
const YOUTUBE_URL = "https://www.youtube.com/@MaqamyLC";

/** WhatsApp glyph (Simple Icons, CC0). */
function WhatsAppGlyph({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="currentColor">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
    </svg>
  );
}

type Channel = { key: string; label: string; href: string; icon: LucideIcon | ComponentType<{ className?: string }> };
type Pt = [number, number];

const GOLD = "#c9a24c";
const GOLD_SOFT = "#e8c879";
const TINT = "rgb(30 45 38 / 0.16)";

/**
 * Floating contact button. Opens Prayer times, Qiblah, the social links and a
 * settings icon, arranged as a star, a tasbih string or a mihrab arch; the
 * visitor picks the form from the settings icon.
 */
export function SocialDock() {
  const [open, setOpen] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const { t } = useLang();
  const { pos, drag, dragHandlers, consumeDragClick, viewportHeight } = useDraggableDock(() => { setOpen(false); setChoosing(false); });
  const [style, setStyle] = useDockStyle();
  // When open, glide the button just enough that every icon fits on screen; glide back on close.
  const button = useRef<HTMLButtonElement>(null);
  const [shift, setShift] = useState({ x: 0, y: 0 });
  const boundsRef = useRef({ minX: 0, maxX: 0, minY: 0, maxY: 0 });
  useEffect(() => {
    if (!open || !button.current) { setShift({ x: 0, y: 0 }); return; }
    const r = button.current.getBoundingClientRect();
    const cx = r.left + r.width / 2 - shift.x, cy = r.top + r.height / 2 - shift.y;
    const b = boundsRef.current;
    const fit = (c: number, lo: number, hi: number, size: number) => Math.min(Math.max(c, -lo), size - hi) - c;
    setShift({ x: Math.round(fit(cx, b.minX, b.maxX, window.innerWidth)), y: Math.round(fit(cy, b.minY, b.maxY, window.innerHeight)) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, style]);

  useEffect(() => {
    if (!open) { setChoosing(false); return; }
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setChoosing((c) => { if (!c) setOpen(false); return false; });
    };
    const onPointer = (e: PointerEvent) => {
      const target = e.target as Node;
      if (panel.current?.contains(target)) return;
      if (root.current && !root.current.contains(target)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => { document.removeEventListener("keydown", onKey); document.removeEventListener("pointerdown", onPointer); };
  }, [open]);

  const message = t("Hi MAQAMY, I'd like to know more about your collections.", "Hai MAQAMY, saya ingin tahu lebih lanjut tentang koleksi anda.");
  const channels: Channel[] = [
    { key: "whatsapp", label: "WhatsApp", href: `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`, icon: WhatsAppGlyph },
    { key: "facebook", label: "Facebook", href: FACEBOOK_URL, icon: Facebook },
    { key: "instagram", label: "Instagram", href: INSTAGRAM_URL, icon: Instagram },
    { key: "threads", label: "Threads", href: THREADS_URL, icon: AtSign },
    { key: "youtube", label: "YouTube", href: YOUTUBE_URL, icon: Youtube },
  ];
  const tools: { to: "/waktu-solat" | "/qiblah"; label: string; icon: LucideIcon }[] = [
    { to: "/waktu-solat", label: t("Prayer times", "Waktu solat"), icon: Clock },
    { to: "/qiblah", label: t("Qiblah", "Kiblat"), icon: Compass },
  ];

  // Where the dock sits: default bottom-right, or wherever the visitor dragged it (snapped to a side).
  const centerY = drag ? drag.y : pos?.cy;
  const opensDown = centerY != null && centerY < viewportHeight / 2;
  const onLeft = drag ? drag.x < (typeof window === "undefined" ? 400 : window.innerWidth / 2) : pos?.side === "left";
  const placement: { className: string; style: React.CSSProperties } = centerY == null
    ? { className: "bottom-5 right-5 sm:bottom-8 sm:right-8", style: {} }
    : {
        className: "",
        style: {
          top: centerY - BUTTON / 2,
          ...(drag ? { left: drag.x - BUTTON / 2 } : onLeft ? { left: EDGE } : { right: EDGE }),
          transition: drag ? "none" : "left 0.25s ease, right 0.25s ease, top 0.25s ease",
        },
      };

  // Eight icons: the two tools, five channels, then settings.
  type Item =
    | ({ kind: "tool" } & (typeof tools)[number])
    | ({ kind: "link" } & Channel)
    | { kind: "settings"; label: string; icon: LucideIcon };
  const items: Item[] = [
    ...tools.map((tool) => ({ kind: "tool" as const, ...tool })),
    ...channels.map((c) => ({ kind: "link" as const, ...c })),
    { kind: "settings", label: t("Change layout", "Tukar susunan"), icon: Settings },
  ];
  const hx: 1 | -1 = onLeft ? 1 : -1;
  const vy: 1 | -1 = opensDown ? 1 : -1;
  const tasbih = style === "tasbih" ? tasbihLayout(items.length, hx, vy) : null;
  const mihrab = style === "mihrab" ? mihrabLayout(items.length, vy) : null;
  const fan = tasbih ? tasbih.beads : mihrab ? mihrab.points : starOffsets(items.length);
  if (style === "star") {
    const m = STAR_DRAW + 6; // star tips + breathing room
    boundsRef.current = { minX: -m, maxX: m, minY: -m, maxY: m };
  } else {
    const all = tasbih ? [...tasbih.beads, tasbih.end] : mihrab!.outline;
    const xs = all.map((p) => p[0]), ys = all.map((p) => p[1]);
    const m = 34; // half an icon + breathing room
    boundsRef.current = { minX: Math.min(0, ...xs) - m, maxX: Math.max(0, ...xs) + m, minY: Math.min(0, ...ys) - m, maxY: Math.max(0, ...ys) + m };
  }
  const draw = { transition: "stroke-dashoffset 0.6s cubic-bezier(0.22,1,0.36,1)" };

  const forms: { key: DockStyle; label: string }[] = [
    { key: "star", label: t("Star", "Bintang") },
    { key: "tasbih", label: "Tasbih" },
    { key: "mihrab", label: "Mihrab" },
  ];

  return (
    <div
      ref={root}
      className={`fixed z-50 size-14 ${placement.className}`}
      style={{ ...placement.style, transform: `translate(${shift.x}px, ${shift.y}px)`, transition: `${placement.style.transition ? `${placement.style.transition}, ` : ""}transform 0.45s cubic-bezier(0.22,1,0.36,1)` }}
    >
      {tasbih ? (
        /* Tasbih: a gold thread with small spacer beads and a tassel at its end. */
        <svg aria-hidden="true" width="1" height="1" className="pointer-events-none absolute left-1/2 top-1/2 overflow-visible">
          <path d={tasbih.path} fill="none" stroke={TINT} strokeWidth="62" strokeLinecap="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={open ? 0 : 1} style={draw} />
          <path d={tasbih.path} fill="none" stroke={GOLD_SOFT} strokeWidth="1.5" pathLength={1} strokeDasharray="1 1" strokeDashoffset={open ? 0 : 1} style={draw} />
          <g className={`transition-opacity duration-500 ${open ? "opacity-100 delay-300" : "opacity-0"}`}>
            {tasbih.spacers.map(([x, y], k) => <circle key={k} cx={x} cy={y} r="3.5" fill={GOLD} stroke={GOLD_SOFT} strokeWidth="1" />)}
            <g transform={`translate(${tasbih.end[0]} ${tasbih.end[1]}) rotate(${tasbih.endAngle})`}>
              <ellipse cx="0" cy="0" rx="5" ry="9" fill={GOLD} stroke={GOLD_SOFT} />
              {[-4, 0, 4].map((x) => <path key={x} d={`M0 8 L${x} 26`} stroke={GOLD} strokeWidth="1.5" strokeLinecap="round" />)}
            </g>
          </g>
        </svg>
      ) : mihrab ? (
        /* Mihrab: a pointed arch rising from the button, with a small hanging lamp. */
        <svg aria-hidden="true" width="1" height="1" className="pointer-events-none absolute left-1/2 top-1/2 overflow-visible">
          <path d={mihrab.path + " Z"} fill={TINT} stroke="none" className={`transition-opacity duration-500 ${open ? "opacity-100" : "opacity-0"}`} />
          <path d={mihrab.path} fill="none" stroke={TINT} strokeWidth="60" strokeLinejoin="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={open ? 0 : 1} style={draw} />
          <path d={mihrab.path} fill="none" stroke={GOLD_SOFT} strokeWidth="1.5" pathLength={1} strokeDasharray="1 1" strokeDashoffset={open ? 0 : 1} style={draw} />
          <path d={mihrab.inner} fill="none" stroke={GOLD_SOFT} strokeOpacity="0.5" strokeWidth="1" className={`transition-opacity duration-500 ${open ? "opacity-100 delay-300" : "opacity-0"}`} />
          <g className={`transition-opacity duration-500 ${open ? "opacity-100 delay-500" : "opacity-0"}`}>
            <path d={`M0 ${mihrab.lamp[0]} L0 ${mihrab.lamp[1]}`} stroke={GOLD_SOFT} strokeWidth="1" />
            {mihrab.chain ? <path d={mihrab.chain} stroke={GOLD_SOFT} strokeWidth="1.5" strokeDasharray="2 3" /> : null}
            <path d={`M-7 ${mihrab.lamp[1]} h14 l-4 12 h-6 Z`} fill={GOLD} stroke={GOLD_SOFT} strokeLinejoin="round" />
          </g>
        </svg>
      ) : (
        <>
          {/* Soft frosted disc and a gold eight-point star (khatam) behind the icons. */}
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute left-1/2 top-1/2 rounded-full bg-brand-forest/20 backdrop-blur-[3px] transition-all duration-500 ease-out ${open ? "opacity-100" : "opacity-0"}`}
            style={{ width: STAR_DRAW * 2 + 40, height: STAR_DRAW * 2 + 40, transform: `translate(-50%, -50%) scale(${open ? 1 : 0.2})` }}
          />
          <svg
            aria-hidden="true"
            viewBox={`${-STAR_DRAW - 4} ${-STAR_DRAW - 4} ${STAR_DRAW * 2 + 8} ${STAR_DRAW * 2 + 8}`}
            className={`pointer-events-none absolute left-1/2 top-1/2 overflow-visible transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${open ? "opacity-100" : "opacity-0"}`}
            style={{ width: STAR_DRAW * 2 + 8, height: STAR_DRAW * 2 + 8, transform: `translate(-50%, -50%) rotate(${open ? 0 : -90}deg) scale(${open ? 1 : 0.3})` }}
          >
            <g fill={GOLD} fillOpacity="0.14" stroke={GOLD_SOFT} strokeWidth="1.5" strokeLinejoin="miter">
              <rect x={-STAR_DRAW / Math.SQRT2} y={-STAR_DRAW / Math.SQRT2} width={STAR_DRAW * Math.SQRT2} height={STAR_DRAW * Math.SQRT2} transform="rotate(45)" />
              <rect x={-STAR_DRAW / Math.SQRT2} y={-STAR_DRAW / Math.SQRT2} width={STAR_DRAW * Math.SQRT2} height={STAR_DRAW * Math.SQRT2} />
            </g>
            <circle r={STAR_R * 0.42} fill="none" stroke={GOLD_SOFT} strokeOpacity="0.55" />
          </svg>
        </>
      )}
      <ul id="maqamy-social-links" aria-hidden={!open} className="absolute left-1/2 top-1/2">
        {items.map((item, i) => {
          const Icon = item.icon;
          const disabled = item.kind === "tool" && item.to === "/qiblah" && !QIBLAH_ENABLED;
          const circle = disabled
            ? "bg-brand-forest text-brand-gold-soft/40"
            : item.kind === "tool"
              ? "bg-brand-gold text-brand-forest"
              : item.kind === "settings"
                ? "bg-brand-cream text-brand-forest"
                : "bg-brand-forest text-brand-gold-soft";
          const face = (
            <span className={`relative flex size-11 items-center justify-center rounded-full ${circle} ring-1 ring-brand-gold/50 shadow-[0_8px_24px_-8px_rgb(0_0_0/0.45)] ${disabled ? "" : "group-hover:scale-105"}`}>
              <Icon className={`size-5 ${item.kind === "settings" && choosing ? "rotate-90" : ""} transition-transform duration-300`} />
              {disabled ? <span aria-hidden="true" className="absolute h-0.5 w-8 rotate-45 rounded-full bg-brand-gold-soft/80" /> : null}
            </span>
          );
          const [dx, dy] = fan[i]!;
          return (
            <li
              key={item.kind === "tool" ? item.to : item.kind === "link" ? item.key : "settings"}
              style={{
                transform: open ? `translate(calc(${dx}px - 50%), calc(${dy}px - 50%)) scale(1)` : "translate(-50%, -50%) scale(0.4)",
                transitionDelay: open ? `${i * (style === "star" ? 35 : 55)}ms` : "0ms",
              }}
              className={`absolute left-0 top-0 transition-all duration-500 ease-[cubic-bezier(0.34,1.4,0.64,1)] ${open ? "opacity-100" : "pointer-events-none opacity-0"}`}
            >
              {disabled ? (
                <span role="img" aria-label={`${item.label} — ${t("coming soon", "akan datang")}`} title={t("Coming soon", "Akan datang")} className="flex cursor-not-allowed">{face}</span>
              ) : item.kind === "settings" ? (
                <button type="button" tabIndex={open ? 0 : -1} onClick={() => setChoosing((c) => !c)} aria-expanded={choosing} aria-controls="maqamy-dock-forms" aria-label={item.label} title={item.label} className="group flex rounded-full">{face}</button>
              ) : item.kind === "tool" ? (
                <Link to={item.to} tabIndex={open ? 0 : -1} onClick={() => setOpen(false)} aria-label={item.label} title={item.label} className="group flex">{face}</Link>
              ) : (
                <a href={item.href} target="_blank" rel="noopener noreferrer" tabIndex={open ? 0 : -1} onClick={() => setOpen(false)} aria-label={item.label} title={item.label} className="group flex">{face}</a>
              )}
            </li>
          );
        })}
      </ul>
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls="maqamy-social-links"
        aria-label={open ? t("Close contact links", "Tutup pautan hubungan") : t("Contact MAQAMY", "Hubungi MAQAMY")}
        onClick={() => { if (consumeDragClick()) return; setOpen((v) => !v); }}
        {...dragHandlers}
        title={t("Tap to open · drag to move", "Ketik untuk buka · seret untuk alih")}
        className="relative flex size-14 touch-none select-none items-center justify-center rounded-full bg-brand-forest text-brand-gold-soft ring-1 ring-brand-gold/50 shadow-[0_10px_30px_-8px_rgb(0_0_0/0.45)] hover:scale-105"
      >
        <span className={`transition-transform duration-300 ${open ? "rotate-90" : ""}`}>{open ? <X className="size-6" /> : <Smartphone className="size-6" />}</span>
      </button>
      {choosing && open && typeof document !== "undefined"
        ? createPortal(
            <div
              ref={panel}
              id="maqamy-dock-forms"
              role="dialog"
              aria-label={t("Choose a layout", "Pilih susunan")}
              className="fixed inset-x-4 top-1/2 z-[60] mx-auto max-w-xs -translate-y-1/2 rounded-2xl bg-brand-forest/95 p-4 text-brand-cream shadow-[0_20px_50px_-12px_rgb(0_0_0/0.6)] ring-1 ring-brand-gold/40 backdrop-blur-sm animate-in fade-in zoom-in-95"
            >
              <p className="text-center text-[11px] uppercase tracking-[0.25em] text-brand-gold-soft">{t("Choose a layout", "Pilih susunan")}</p>
              <div className="mt-3 grid grid-cols-3 gap-2">
                {forms.map((f) => {
                  const active = f.key === style;
                  return (
                    <button
                      key={f.key}
                      type="button"
                      aria-pressed={active}
                      onClick={() => { setStyle(f.key); setChoosing(false); }}
                      className={`relative flex min-h-11 flex-col items-center gap-2 rounded-xl px-2 py-3 text-sm transition-colors ${active ? "bg-brand-gold/20 ring-1 ring-brand-gold" : "ring-1 ring-brand-cream/15 hover:bg-brand-cream/10"}`}
                    >
                      <FormPreview form={f.key} />
                      <span>{f.label}</span>
                      {active ? <Check aria-hidden="true" className="absolute right-1.5 top-1.5 size-3.5 text-brand-gold-soft" /> : null}
                    </button>
                  );
                })}
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}

/** Small drawings of each layout for the chooser. */
function FormPreview({ form }: { form: DockStyle }) {
  const s = 14 * Math.SQRT2;
  return (
    <svg viewBox="-24 -24 48 48" className="size-10" aria-hidden="true" fill="none" stroke={GOLD_SOFT} strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round">
      {form === "star" ? (
        <g fill={GOLD} fillOpacity="0.2">
          <rect x={-s / 2} y={-s / 2} width={s} height={s} transform="rotate(45)" />
          <rect x={-s / 2} y={-s / 2} width={s} height={s} />
        </g>
      ) : form === "tasbih" ? (
        <>
          <path d="M14 20 Q14 -8 -12 -18" />
          {[[14, 14], [13, 4], [10, -4], [5, -10], [-2, -14], [-9, -17]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="2.6" fill={GOLD} />)}
          <path d="M-12 -18 l-5 -2 M-12 -18 l-4 2" />
        </>
      ) : (
        <>
          <path d="M-14 20 V0 C-14 -10 -6 -16 0 -22 C6 -16 14 -10 14 0 V20" fill={GOLD} fillOpacity="0.2" />
          <path d="M0 -22 V-12" strokeWidth="1" />
          <path d="M-3 -12 h6 l-1.5 4 h-3 Z" fill={GOLD} />
        </>
      )}
    </svg>
  );
}

/* ---------- Draggable dock ---------- */

const BUTTON = 56; // main button size (px)
const EDGE = 20; // gap from the screen edge once snapped (px)
const POS_KEY = "maqamy-dock-pos";
type DockPos = { side: "left" | "right"; cy: number };

/**
 * Lets the visitor drag the contact button up/down and to either side; on
 * release it snaps to the nearest edge and the position is remembered on this
 * device. A tap (no real movement) still opens the menu.
 */
function useDraggableDock(onDragStart: () => void) {
  const [pos, setPos] = useState<DockPos | null>(null);
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null);
  const [viewportHeight, setViewportHeight] = useState(800);
  const start = useRef<{ x: number; y: number; id: number } | null>(null);
  const moved = useRef(false);
  const suppressClick = useRef(false);

  const clampY = useCallback((y: number, vh: number) => Math.min(Math.max(y, EDGE + BUTTON / 2 + 8), vh - EDGE - BUTTON / 2 - 8), []);

  useEffect(() => {
    const update = () => setViewportHeight(window.innerHeight);
    update();
    try {
      const saved = JSON.parse(window.localStorage.getItem(POS_KEY) ?? "null") as DockPos | null;
      if (saved && (saved.side === "left" || saved.side === "right") && typeof saved.cy === "number") setPos({ side: saved.side, cy: clampY(saved.cy, window.innerHeight) });
    } catch { /* ignore */ }
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [clampY]);

  const dragHandlers = {
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      start.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
      moved.current = false;
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    },
    onPointerMove: (e: React.PointerEvent<HTMLButtonElement>) => {
      if (!start.current || start.current.id !== e.pointerId) return;
      if (!moved.current && Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) < 8) return;
      if (!moved.current) { moved.current = true; onDragStart(); }
      setDrag({ x: e.clientX, y: clampY(e.clientY, window.innerHeight) });
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      if (!start.current) return;
      if (moved.current) {
        const next: DockPos = { side: e.clientX < window.innerWidth / 2 ? "left" : "right", cy: clampY(e.clientY, window.innerHeight) };
        setPos(next);
        try { window.localStorage.setItem(POS_KEY, JSON.stringify(next)); } catch { /* ignore */ }
        suppressClick.current = true;
      }
      setDrag(null);
      start.current = null;
    },
    onPointerCancel: () => { setDrag(null); start.current = null; },
  };

  /** True (once) right after a drag, so the release doesn't also toggle the menu. */
  const consumeDragClick = () => { const was = suppressClick.current; suppressClick.current = false; return was; };

  return { pos, drag, dragHandlers, consumeDragClick, viewportHeight };
}

/** Radius of the eight-point star; icons sit on its points. */
const STAR_R = 104;
/** The drawn star is a little larger, so its tips show beyond the icons. */
const STAR_DRAW = STAR_R + 30;

/** Positions (dx, dy from the centre) on the 8 star points, clockwise from the top. */
function starOffsets(count: number): Pt[] {
  return Array.from({ length: Math.min(count, 8) }, (_, k) => {
    const a = (k * Math.PI) / 4;
    return [Math.round(STAR_R * Math.sin(a)), Math.round(-STAR_R * Math.cos(a))] as Pt;
  });
}

/* ---------- Layout choice ---------- */

export type DockStyle = "star" | "tasbih" | "mihrab";
const STYLE_KEY = "maqamy-dock-style";
const isStyle = (v: unknown): v is DockStyle => v === "star" || v === "tasbih" || v === "mihrab";

/** The visitor's chosen layout (from the settings icon, or `?dock=`), remembered on this device; star by default. */
function useDockStyle(): [DockStyle, (s: DockStyle) => void] {
  const [style, setStyle] = useState<DockStyle>("star");
  useEffect(() => {
    try {
      const q = new URLSearchParams(window.location.search).get("dock");
      if (isStyle(q)) { window.localStorage.setItem(STYLE_KEY, q); setStyle(q); return; }
      const saved = window.localStorage.getItem(STYLE_KEY);
      if (isStyle(saved)) setStyle(saved);
    } catch { /* ignore */ }
  }, []);
  const choose = useCallback((s: DockStyle) => {
    setStyle(s);
    try { window.localStorage.setItem(STYLE_KEY, s); } catch { /* ignore */ }
  }, []);
  return [style, choose];
}

/** Samples a curve (t from 0 to 1) so points can be placed by distance along it. */
function sampleCurve(at: (t: number) => Pt, steps = 600) {
  const pts: Pt[] = [];
  const len: number[] = [];
  for (let i = 0, total = 0; i <= steps; i++) {
    const p = at(i / steps);
    if (i) total += Math.hypot(p[0] - pts[i - 1]![0], p[1] - pts[i - 1]![1]);
    pts.push(p); len.push(total);
  }
  const total = len[len.length - 1]!;
  const point = (d: number): Pt => {
    const i = len.findIndex((l) => l >= d);
    const p = pts[i === -1 ? pts.length - 1 : i]!;
    return [Math.round(p[0]), Math.round(p[1])];
  };
  /** SVG path through the sampled points, up to distance `d`. */
  const path = (d = total) => {
    const out = [`M${pts[0]![0].toFixed(1)} ${pts[0]![1].toFixed(1)}`];
    for (let i = 6; i < pts.length && len[i]! <= d; i += 6) out.push(`L${pts[i]![0].toFixed(1)} ${pts[i]![1].toFixed(1)}`);
    return out.join(" ");
  };
  return { total, point, path };
}

/** Bead spacing along the tasbih string, and the gap before the first bead (px). */
const BEAD_GAP = 56;
const BEAD_START = 64;

/**
 * Tasbih: a gentle curve that rises (or drops) from the button along the screen
 * edge, then sweeps in towards the middle. `hx`/`vy` give the inward and the
 * open direction. Icons sit on it at equal spacing, small spacer beads between.
 */
function tasbihLayout(count: number, hx: 1 | -1, vy: 1 | -1) {
  const P1: Pt = [0, vy * 350];
  const P2: Pt = [hx * 220, vy * 450];
  const c = sampleCurve((t) => [2 * (1 - t) * t * P1[0] + t * t * P2[0], 2 * (1 - t) * t * P1[1] + t * t * P2[1]]);
  const beads = Array.from({ length: count }, (_, k) => c.point(BEAD_START + k * BEAD_GAP));
  const spacers = Array.from({ length: count - 1 }, (_, k) => c.point(BEAD_START + k * BEAD_GAP + BEAD_GAP / 2));
  const endD = Math.min(BEAD_START + (count - 1) * BEAD_GAP + 40, c.total);
  const end = c.point(endD);
  const before = c.point(endD - 6);
  const endAngle = (Math.atan2(end[1] - before[1], end[0] - before[0]) * 180) / Math.PI - 90;
  return { beads, spacers, end, endAngle, path: c.path(endD) };
}

/** Mihrab arch size: half-width, height of the straight sides, height of the apex (px). */
const ARCH_W = 98;
const ARCH_SIDE = 150;
const ARCH_TOP = 310;

/** Gap between the button and the apex when the arch hangs below it (px). */
const ARCH_HANG = 56;

/**
 * Mihrab: an upright pointed arch standing on the button, or hanging just below
 * it on a short chain when the dock sits near the top. Icons run up the left
 * side, over the apex and down the right side, evenly spaced.
 */
function mihrabLayout(count: number, vy: 1 | -1) {
  const off = vy === 1 ? ARCH_TOP + ARCH_HANG : 0;
  const arch = (w: number, side: number, top: number) => {
    const cubic = (a: Pt, b: Pt, c2: Pt, d: Pt, t: number): Pt => {
      const u = 1 - t;
      return [u * u * u * a[0] + 3 * u * u * t * b[0] + 3 * u * t * t * c2[0] + t * t * t * d[0], u * u * u * a[1] + 3 * u * u * t * b[1] + 3 * u * t * t * c2[1] + t * t * t * d[1]];
    };
    const L: Pt = [-w, -side], R: Pt = [w, -side], A: Pt = [0, -top];
    // Four pieces: left side, left curve, right curve, right side.
    return sampleCurve((t) => {
      const q = t * 4, k = Math.min(3, Math.floor(q)), f = q - k;
      let p: Pt;
      if (k === 0) p = [-w, -side * f];
      else if (k === 1) p = cubic(L, [-w, -side - 90], [-w * 0.32, -top + 46], A, f);
      else if (k === 2) p = cubic(A, [w * 0.32, -top + 46], [w, -side - 90], R, f);
      else p = [w, -side * (1 - f)];
      return [p[0], p[1] + off];
    }, 800);
  };
  const outer = arch(ARCH_W, ARCH_SIDE, ARCH_TOP);
  const inner = arch(ARCH_W - 14, ARCH_SIDE, ARCH_TOP - 22);
  const step = outer.total / (count - 1);
  const points = Array.from({ length: count }, (_, k) => outer.point(Math.min(k * step, outer.total)));
  const outline = Array.from({ length: 13 }, (_, k) => outer.point((k * outer.total) / 12));
  const lamp: Pt = [off - ARCH_TOP + 22, off - ARCH_TOP + 72];
  return { points, outline, path: outer.path(), inner: inner.path(), lamp, chain: vy === 1 ? `M0 ${BUTTON / 2} L0 ${ARCH_HANG}` : null };
}
