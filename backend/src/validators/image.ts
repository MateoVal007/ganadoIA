/** Solo imágenes de mapa de bits en data URL: un SVG puede incluir scripts. */
export const isRasterImage = (value: string) =>
  /^data:image\/(png|jpe?g|webp|gif|heic|heif|avif|bmp);base64,/i.test(value);
