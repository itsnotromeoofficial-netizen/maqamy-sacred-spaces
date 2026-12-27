import { malaysiaDate } from "./affiliate";
import { collectionDisplayName, formatRM } from "./maqamy-products";

type VoucherLike = { offer_type: string; offer_value: number; applies_to: string; active: boolean; starts_on: string | null; ends_on: string | null; max_uses: number | null };

/** "15% off every collection" / "RM 300 off Zahraa". */
export function offerText(v: Pick<VoucherLike, "offer_type" | "offer_value" | "applies_to">): string {
  const off = v.offer_type === "percent" ? `${v.offer_value}% off` : `${formatRM(v.offer_value)} off`;
  return `${off} ${v.applies_to === "all" ? "every collection" : collectionDisplayName(v.applies_to)}`;
}

export type VoucherStatus = "Live" | "Scheduled" | "Ended" | "Used up" | "Off";

/** Status shown on the admin card, using the Malaysia date. */
export function voucherStatus(v: VoucherLike, used: number, now = Date.now()): VoucherStatus {
  const today = malaysiaDate(now);
  if (!v.active) return "Off";
  if (v.ends_on && today > v.ends_on) return "Ended";
  if (v.max_uses && used >= v.max_uses) return "Used up";
  if (v.starts_on && today < v.starts_on) return "Scheduled";
  return "Live";
}
