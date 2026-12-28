import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, ShoppingBag } from "lucide-react";
import { useState } from "react";

import { ProductGallery } from "@/components/maqamy/product-gallery";
import { SiteFooter, SiteHeader } from "@/components/maqamy/site-chrome";
import { Button } from "@/components/ui/button";
import { collectionDisplayName, collections, formatRM, type ProductCollection } from "@/lib/maqamy-products";
import { useSiteAsset } from "@/lib/site-assets";
import { ambientPhoto, productPhotos } from "@/lib/product-gallery";
import { useCart } from "@/lib/use-cart";
import { useProducts, type CatalogueProduct } from "@/lib/use-products";
import { msCollections, trWord, useLang } from "@/lib/i18n";

/** Product "Details" and "The collection" lists are hidden until final specs are ready; set to true to show them again. */
const SHOW_PRODUCT_DETAILS = false;

/** The six sold-out Niizam and Zahraa launch editions are hidden; set to true to show them again. */
const SHOW_LAUNCH_EDITIONS = false;

export const Route = createFileRoute("/collections")({
  head: () => ({ meta: [
    { title: "Niizam & Zahraa Collections — MAQAMY" },
    { name: "description", content: "Explore the Niizam and Zahraa premium Islamic prayer-space collections and their Essential, Signature, and Bespoke editions." },
    { property: "og:title", content: "Niizam & Zahraa Collections — MAQAMY" },
    { property: "og:description", content: "Two complete prayer spaces, presented in full with every detail and package." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: CollectionsPage,
});

type GridItem = {
  key: string;
  collection: string;
  /** Collection name shown to customers. */
  label: string;
  packageName: string;
  name: string;
  price: number;
  image: string | null;
  imageAlt: string;
  stock: number;
  availability: "available" | "preorder" | "out_of_stock";
  collectionData?: ProductCollection;
  product?: CatalogueProduct | undefined;
};

function CollectionsPage() {
  const { itemCount, userEmail, addToCart, signOut } = useCart();
  const { products } = useProducts();
  const { t } = useLang();
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const noorImage = useSiteAsset("noor");
  const jannaImage = useSiteAsset("janna");
  const statusOf = (product: CatalogueProduct | undefined): GridItem["availability"] => {
    if (!product) return "out_of_stock";
    const a = product.availability as GridItem["availability"];
    return a === "available" && product.stock < 1 ? "out_of_stock" : a;
  };

  const items: GridItem[] = collections.flatMap((collection) =>
    collection.packages.map((pkg) => {
      const product = products.find((item) => item.collection === collection.name && item.package === pkg.name);
      return {
        key: `${collection.name}-${pkg.name}`,
        collection: collection.name,
        packageName: pkg.name,
        label: collection.displayName,
        name: `${collection.displayName} ${pkg.name}`,
        price: product?.price ?? pkg.price,
        image: collection.name === "Noor" ? noorImage : collection.name === "Janna" ? jannaImage : collection.image,
        imageAlt: collection.imageAlt,
        stock: product?.stock ?? 0,
        availability: statusOf(product),
        collectionData: collection,
        product,
      };
    }),
  );
  const extras = products
    .filter((product) => !collections.some((collection) => collection.name === product.collection))
    .map((product) => ({
      key: `extra-${product.id}`,
      collection: product.collection,
      label: collectionDisplayName(product.collection),
      packageName: product.package,
      name: product.name,
      price: product.price,
      image: product.image_url,
      imageAlt: product.name,
      stock: product.stock,
      availability: statusOf(product),
      product,
    }));

  const all = SHOW_LAUNCH_EDITIONS ? [...items, ...extras] : extras;
  const selected = all.find((item) => item.key === selectedKey) ?? null;

  return (
    <main className="bg-brand-cream text-brand-forest">
      <SiteHeader itemCount={itemCount} userEmail={userEmail} onSignOut={signOut} tone="dark" />

      {selected ? (
        <ProductDetail key={selected.key} item={selected} signedIn={Boolean(userEmail)} onAdd={addToCart} onBack={() => setSelectedKey(null)} />
      ) : (
        <>
          <section className="px-5 pb-10 pt-10 sm:px-8 lg:px-12 lg:pb-14 lg:pt-14">
            <div className="mx-auto max-w-3xl text-center">
              <p className="type-label text-[10px] font-semibold uppercase tracking-[0.5em] text-brand-gold">Niizam · Zahraa</p>
              <h1 className="type-heading mt-4 font-display text-3xl font-light italic leading-[1.1] sm:text-4xl">{t("Order and Radiance", "Keteraturan dan Sinar")}</h1>
              <p className="type-body mx-auto mt-4 max-w-md text-xs leading-6 text-muted-foreground">
                {t("Two prayer spaces for the home. One composed in quiet harmony, one blooming with light.", "Dua ruang solat untuk rumah. Satu tersusun dalam harmoni yang tenang, satu mekar dengan cahaya.")}
              </p>
            </div>
          </section>

          <section className="px-5 pb-16 sm:px-8 lg:px-12 lg:pb-24">
            <div className="mx-auto grid max-w-[1600px] grid-cols-1 gap-6 sm:grid-cols-2 sm:gap-8 xl:grid-cols-3 xl:gap-10">
              {all.map((item) => (
                <ProductCard key={item.key} item={item} onOpen={() => setSelectedKey(item.key)} />
              ))}
            </div>
          </section>
        </>
      )}

      <SiteFooter />
    </main>
  );
}

function ProductCard({ item, onOpen }: { item: GridItem; onOpen: () => void }) {
  const { t, lang } = useLang();
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group flex flex-col border border-brand-forest/10 bg-card text-left transition-all duration-300 hover:-translate-y-1 hover:border-brand-forest/30 hover:shadow-maqamy"
    >
      <div className="maqamy-product-image relative isolate flex aspect-square items-center justify-center overflow-hidden bg-brand-forest p-6 sm:p-10">
        <Ambient src={ambientPhoto(item.image, item.product?.id)} />
        {item.image ? (
          <img src={item.image} alt={item.imageAlt} className="relative h-full w-full object-contain drop-shadow-[0_18px_30px_rgba(0,0,0,0.45)] transition-transform duration-700 ease-out group-hover:scale-[1.03]" loading="lazy" />
        ) : (
          <span className="type-body relative font-display text-3xl italic text-brand-cream/70">{item.label}</span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-5 sm:p-7">
        <p className="type-label text-[11px] font-semibold uppercase tracking-[0.3em] text-brand-gold">{item.label}</p>
        <h3 className="type-productCard font-display text-2xl font-light leading-snug sm:text-3xl">{trWord(item.packageName, lang)}</h3>
        <div className="mt-auto flex items-end justify-between gap-2 pt-2">
          <p className="font-display text-xl sm:text-2xl type-price">{formatRM(item.price)}{item.packageName === "Bespoke" ? "+" : ""}</p>
          <span className={`text-[11px] font-semibold uppercase tracking-[0.2em] ${item.availability === "out_of_stock" ? "text-destructive" : item.availability === "preorder" ? "text-brand-gold" : "text-muted-foreground"}`}>
            {item.availability === "preorder" ? t("Pre-order", "Pra-tempahan") : item.availability === "available" ? t(`${item.stock} left`, `${item.stock} lagi`) : t("Sold out", "Habis")}
          </span>
        </div>
      </div>
    </button>
  );
}

function ProductDetail({ item, signedIn, onAdd, onBack }: {
  item: GridItem;
  signedIn: boolean;
  onAdd: ReturnType<typeof useCart>["addToCart"];
  onBack: () => void;
}) {
  const { t, lang } = useLang();
  const photos = productPhotos(item.image, item.product?.id);
  const collection = item.collectionData;
  const ms = collection ? (lang === "ms" ? msCollections[collection.name] : undefined) : undefined;
  const includes = item.product?.specifications?.length
    ? item.product.specifications
    : collection?.packages.find((pkg) => pkg.name === item.packageName)?.includes ?? [];

  return (
    <section className="animate-page-in px-5 py-8 sm:px-8 lg:px-12 lg:py-12">
      <div className="mx-auto max-w-[1600px]">
        <Button variant="ghost" size="sm" onClick={onBack} className="mb-6 -ml-2 text-brand-forest">
          <ArrowLeft /> {t("Back to collections", "Kembali ke koleksi")}
        </Button>

        <div className="grid gap-8 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:gap-16">
          <figure className="maqamy-product-image relative isolate min-w-0 self-start overflow-hidden bg-brand-forest p-4 sm:p-8">
            <Ambient src={ambientPhoto(item.image, item.product?.id)} />
            {photos.length ? (
              <ProductGallery photos={photos} alt={item.imageAlt} />
            ) : (
              <span className="type-body grid aspect-square place-items-center font-display text-4xl italic text-brand-forest/20">{item.label}</span>
            )}
          </figure>

          <div className="min-w-0 lg:sticky lg:top-6 lg:self-start">
            <p className="type-label text-[10px] font-semibold uppercase tracking-[0.45em] text-brand-gold">
              {collection ? (ms?.subtitle ?? collection.subtitle) : item.label}
            </p>
            <h1 className="type-productDetail mt-3 font-display text-3xl font-light uppercase leading-tight sm:text-4xl">{item.name}</h1>
            {collection ? <p className="type-body mt-4 font-display text-lg font-light italic leading-snug sm:text-xl">“{ms?.quote ?? collection.quote}”</p> : null}
            <p className="type-body mt-4 text-xs leading-6 text-muted-foreground">
              {collection ? (ms?.story ?? collection.story) : item.product?.description}
            </p>

            {item.product?.features?.length ? (
              <ul className="type-body mt-4 space-y-1 text-xs leading-6 text-muted-foreground">
                {item.product.features.map((feature) => <li key={feature}>— {feature}</li>)}
              </ul>
            ) : null}
            {item.product?.colours?.length ? (
              <p className="type-body mt-3 text-xs text-muted-foreground"><span className="type-label font-semibold uppercase tracking-[0.2em] text-brand-forest">{t("Colours", "Warna")}</span> · {item.product.colours.join(", ")}</p>
            ) : null}
            {item.product?.varieties?.length ? (
              <p className="type-body mt-2 text-xs text-muted-foreground"><span className="type-label font-semibold uppercase tracking-[0.2em] text-brand-forest">{t("Varieties", "Variasi")}</span> · {item.product.varieties.join(", ")}</p>
            ) : null}

            <div className="mt-8 border-t border-brand-forest/15 pt-6">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-4">
                <p className="type-label text-[10px] font-semibold uppercase tracking-[0.45em] text-brand-gold">{t("Edition", "Edisi")}</p>
                <p className="font-display text-2xl font-light type-price">{formatRM(item.price)}{item.packageName === "Bespoke" ? "+" : ""}</p>
              </div>
              {includes.length ? (
                <ul className="type-body mt-4 space-y-2 text-xs leading-6 text-muted-foreground">
                  {includes.map((include) => <li key={include} className="border-b border-brand-forest/5 pb-2 last:border-0">{trWord(include, lang)}</li>)}
                </ul>
              ) : null}
              <p className={`mt-4 text-[10px] font-semibold uppercase tracking-[0.3em] ${item.availability === "out_of_stock" ? "text-destructive" : item.availability === "preorder" ? "text-brand-gold" : "text-muted-foreground"}`}>
                {item.availability === "preorder" ? t("Pre-order — pay now, we prepare it for you", "Pra-tempahan — bayar sekarang, kami sediakan untuk anda") : item.availability === "available" ? t(`${item.stock} available`, `${item.stock} tersedia`) : t("Currently unavailable", "Tiada stok buat masa ini")}
              </p>

              <div className="mt-6 grid gap-2">
                {signedIn ? (
                  <Button variant="maqamy" size="lg" className="w-full" disabled={item.availability === "out_of_stock"} onClick={() => void onAdd(item.collection, item.packageName)}>
                    <ShoppingBag /> {item.availability === "preorder" ? t("Pre-order now", "Pra-tempah sekarang") : item.availability === "available" ? t("Add to cart", "Tambah ke troli") : t("Out of stock", "Kehabisan stok")}
                  </Button>
                ) : (
                  <Button asChild variant="maqamy" size="lg" className="w-full">
                    <Link to="/auth" search={{ redirect: "/collections" }}>{t("Sign in to add", "Log masuk untuk menambah")}</Link>
                  </Button>
                )}
                <Button asChild variant="link" className="w-full text-brand-forest">
                  <Link to="/cart">{t("View cart", "Lihat troli")} <ArrowRight /></Link>
                </Button>
              </div>
            </div>
          </div>
        </div>

        {SHOW_PRODUCT_DETAILS && collection ? (
          <div className="mx-auto mt-14 grid max-w-4xl gap-10 md:grid-cols-2">
            <DetailList title={t("Details", "Butiran")} items={ms?.details ?? collection.details} />
            <DetailList title={t("The collection", "Koleksi")} items={ms?.collection ?? collection.collection} />
          </div>
        ) : null}
      </div>
    </section>
  );
}

function DetailList({ title, items }: { title: string; items: string[] }) {
  return (
    <div>
      <p className="type-label border-b border-brand-forest/15 pb-3 text-[10px] font-semibold uppercase tracking-[0.45em] text-brand-gold">{title}</p>
      <ul className="type-body mt-4 space-y-3 text-xs leading-6 text-muted-foreground">
        {items.map((item) => <li key={item} className="border-b border-brand-forest/5 pb-3 last:border-0">{item}</li>)}
      </ul>
    </div>
  );
}

/** Softly blurred interior render behind a product, cropped above the photo's name band. */
function Ambient({ src }: { src: string | null }) {
  if (!src) return null;
  return <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
    <img src={src} alt="" loading="lazy" className="absolute left-0 top-0 h-[140%] w-full origin-top scale-110 object-cover object-top blur-[16px] brightness-[0.7] saturate-[1.1] transition-transform duration-[1200ms] ease-out group-hover:scale-[1.16]" />
    <div className="absolute inset-0 bg-gradient-to-b from-black/10 via-transparent to-black/35" />
  </div>;
}
