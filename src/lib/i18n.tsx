import { useEffect, useState, useSyncExternalStore } from "react";

export type Lang = "en" | "ms";
const KEY = "maqamy-lang";

let current: Lang = "en";
const listeners = new Set<() => void>();

function emit() { listeners.forEach((fn) => fn()); }
function subscribe(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }

/**
 * Use the visitor's saved choice, or else their device language (Malay → BM,
 * anything else → English). There is no language pop-up; the EN/BM switch in
 * the header changes it at any time.
 */
export function initLang() {
  if (typeof window === "undefined") return;
  let saved: string | null = null;
  try { saved = window.localStorage.getItem(KEY); } catch { /* storage unavailable */ }
  if (saved === "en" || saved === "ms") current = saved;
  else current = (navigator.languages ?? [navigator.language]).some((l) => /^ms\b|^ms-/i.test(l)) ? "ms" : "en";
  document.documentElement.lang = current;
  emit();
}

export function setLang(lang: Lang) {
  current = lang;
  try { window.localStorage.setItem(KEY, lang); } catch { /* ignore */ }
  document.documentElement.lang = lang;
  emit();
}

/** Translate outside React (toasts, validation). */
export function tr(en: string, ms: string) { return current === "ms" ? ms : en; }

export function useLang() {
  const lang = useSyncExternalStore(subscribe, () => current, () => "en" as Lang);
  const t = (en: string, ms: string) => (lang === "ms" ? ms : en);
  return { lang, t, setLang };
}


/** Malay copy for the fixed collections. */
export const msCollections: Record<string, { subtitle: string; quote: string; story: string; details: string[]; collection: string[] }> = {
  Noor: {
    subtitle: "Harmoni dalam Setiap Garisan",
    quote: "Di mana setiap garisan menemui tempatnya.",
    story: "Niizam bermaksud keteraturan. Diilhamkan oleh harmoni geometri Islam, koleksi ini menyatukan garisan yang bersih, corak yang tepat dan cahaya hangat yang tenang, mencipta ruang solat di mana segalanya berada di tempatnya dan hati dapat tenang.",
    details: [
      "Corak Islamik CNC dengan geometri rumit yang dihasilkan secara tepat.",
      "Lampu LED putih hangat 3000K yang boleh dimalapkan.",
      "Kaligrafi 3D akrilik atau kemasan logam.",
      "Kemasan MDF dan HPL premium dengan cat bertekstur.",
    ],
    collection: [
      "Mihrab: 4ka (L) x 8ka (T), reka bentuk tersuai, bahan premium, lampu LED pilihan.",
      "Sejadah: 120cm x 70cm, berketumpatan tinggi, lembut disentuh, reka bentuk sepadan.",
      "Meja sisi: Ø40cm x T50cm, kemasan logam berus dan kayu.",
      "Aksesori: rehal Al-Quran, tasbih dan set wangian.",
    ],
  },
  Janna: {
    subtitle: "Sinar yang Mekar",
    quote: "Ruang yang mekar dengan cahaya.",
    story: "Zahraa bermaksud yang bersinar, yang mekar. Arabes bunga, cahaya berlapis dan tekstur semula jadi bergabung dalam ruang solat yang bercahaya lembut dan terasa hidup, sebuah taman ketenangan di dalam rumah anda.",
    details: [
      "Motif bunga dan arabes semula jadi yang diilhamkan oleh taman Islam.",
      "Profil 3D berlapis dengan lampu latar LED yang hangat.",
      "Kaligrafi 3D kemasan logam dalam emas matte.",
      "Bahan semula jadi: kayu, cat bertekstur dan kemasan batu.",
      "Kemasan halus di mana setiap butiran menjadi peringatan tentang syurga.",
    ],
    collection: [
      "Mihrab: 4ka (L) x 8ka (T), reka bentuk tersuai, bahan premium, lampu LED pilihan.",
      "Sejadah: 120cm x 70cm, tenunan premium, lembut disentuh, reka bentuk sepadan.",
      "Meja sisi: Ø40cm x T50cm, kemasan kayu padu dan venir.",
      "Aksesori: rehal Al-Quran, tasbih dan set wangian.",
    ],
  },
};

const msWords: Record<string, string> = {
  "Prayer Rug": "Sejadah", "Side Table": "Meja Sisi", "Quran Stand": "Rehal Al-Quran", Packaging: "Pembungkusan",
  "Custom design": "Reka bentuk tersuai", "Wall panels": "Panel dinding", "Full installation": "Pemasangan penuh",
  "Most popular": "Paling popular",
};
export function trWord(word: string, lang: Lang) { return lang === "ms" ? (msWords[word] ?? word) : word; }

export const ORDER_LABELS_MS: Record<string, string> = {
  pending: "Menunggu kelulusan", approved: "Diluluskan", preparing: "Sedang disediakan",
  shipped: "Dalam perjalanan", delivered: "Telah dihantar", rejected: "Ditolak",
};
