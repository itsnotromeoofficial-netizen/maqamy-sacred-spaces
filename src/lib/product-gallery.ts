/**
 * Extra photos shown after a product's main image, keyed by the product's database id
 * so renaming a product or its edition in admin never breaks its gallery.
 * The first photo always comes from Admin → Products → "Product image link".
 */
const extraPhotos: Record<string, string[]> = {
  // Mehrab
  "1113d680-b4a5-4320-b452-ca1a417a1dca": [
    "/product-photos/mehrab-heritage.jpg",
    "/product-photos/mehrab-art-deco.jpg",
    "/product-photos/mehrab-japandi.jpg",
  ],
  // Mehrab Grande
  "75d9ab5d-2a97-4af7-ad06-27a66e9d1615": [
    "/product-photos/mehrab-grande-heritage.jpg",
    "/product-photos/mehrab-grande-art-deco.jpg",
    "/product-photos/mehrab-grande-japandi.jpg",
  ],
  // Sutrah
  "c96221c2-9207-4e2e-8c2c-1f0865116645": [
    "/product-photos/sutrah-heritage.jpg",
    "/product-photos/sutrah-art-deco.jpg",
    "/product-photos/sutrah-japandi.jpg",
  ],
};

export function productPhotos(mainImage: string | null, productId: string | undefined): string[] {
  const extras = productId ? (extraPhotos[productId] ?? []) : [];
  return mainImage ? [mainImage, ...extras] : extras;
}

/** The room render shown, softly blurred, behind a product: its first interior photo, else its main image. */
export function ambientPhoto(mainImage: string | null, productId: string | undefined): string | null {
  return (productId ? extraPhotos[productId]?.[0] : undefined) ?? mainImage;
}
