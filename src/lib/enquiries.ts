/** Partner types on the Collaborate page; keys match the enquiries table check. */
export const PARTNER_TYPES = {
  designer: { en: "Interior designers & architects", ms: "Pereka dalaman & arkitek", text: ["Specify MAQAMY in homes and projects, with trade pricing and samples.", "Gunakan MAQAMY dalam projek kediaman, dengan harga dagangan dan sampel."], cta: ["For trade", "Untuk dagangan"] },
  mosque: { en: "Mosques & surau", ms: "Masjid & surau", text: ["Prayer spaces and furnishings for communities, waqf and endowment projects.", "Ruang solat dan kelengkapan untuk komuniti, projek wakaf dan infak."], cta: ["For communities", "Untuk komuniti"] },
  corporate: { en: "Corporate & hospitality", ms: "Korporat & hospitaliti", text: ["Musolla for offices, hotels, hospitals and malls, designed to your space.", "Musolla untuk pejabat, hotel, hospital dan pusat beli-belah, direka mengikut ruang anda."], cta: ["For business", "Untuk perniagaan"] },
  gifting: { en: "Gifting & bulk orders", ms: "Hadiah & tempahan pukal", text: ["Meaningful gifts for staff, clients and family occasions, in quantity.", "Hadiah bermakna untuk kakitangan, pelanggan dan majlis keluarga, secara pukal."], cta: ["For gifting", "Untuk hadiah"] },
} as const;
export type PartnerType = keyof typeof PARTNER_TYPES;
export const PARTNER_KEYS = Object.keys(PARTNER_TYPES) as PartnerType[];
