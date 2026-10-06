// Metro resuelve las imágenes importadas a un identificador numérico de recurso.
declare module '*.png' {
  const source: number;
  export default source;
}
declare module '*.jpg' {
  const source: number;
  export default source;
}
