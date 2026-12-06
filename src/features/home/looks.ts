/**
 * Fotos "de ambiente" para las tarjetas de producto de la home (Novedades / Lo más vendido).
 *
 * Pedido del dueño: en la home sólo fotos con fondo de color (gente usando la ropa, exteriores, el local);
 * las fotos con fondo blanco quedan para la ficha del producto y los listados de cada deporte.
 * Por eso la home muestra sólo los productos de esta lista, con estas fotos (la 1.ª es la principal y la 2.ª
 * aparece al pasar el mouse). El orden de cada carrusel sale de la base (fecha de carga / ventas).
 *
 * Para sumar un producto: agregar su slug con 1 o 2 fotos (en /public/home/looks o las propias del producto).
 */
export const HOME_LOOKS: Record<string, string[]> = {
  // Golf y accesorios (fotos nuevas en el local y con fondo de color)
  'chomba-deportiva-hombre-uv-secado-rapido-130g3': ['/home/looks/chomba-azul.webp', '/home/looks/chomba-negra.webp'],
  'gorra-cerrada-elastizada-verde-sm9kl': ['/home/looks/gorra-verde.webp'],
  'gorra-cerrada-elastizada-caqui-hyi21': ['/home/looks/gorra-caqui.webp'],
  'gorra-cerrada-elastizada-bordo-cb9a1': ['/home/looks/gorra-bordo.webp'],
  // Niños (playa)
  'remera-upf-nino-manga-larga-proteccion-uv-y-secado-rapido-nbsl0': ['/home/looks/remera-uv-nino.webp'],
  'remera-upf-nina-manga-larga-proteccion-uv-y-secado-rapido-llkq8': ['/home/looks/remera-uv-nina.webp'],
  // Running: sesión en la costanera
  'crop-top-deportivo-nature': ['/home/looks/conjunto-rojo.webp', '/products/tn/crop-top-deportivo-nature-1.webp'],
  'crop-top-deportivo-luxe': ['/home/looks/conjunto-rosa.webp', '/products/tn/crop-top-deportivo-luxe-1.webp'],
  'crop-top-deportivo-turquesa': ['/home/looks/top-turquesa.webp'],
  'crop-top-deportivo-spirit': ['/products/tn/crop-top-deportivo-spirit-1.webp', '/products/tn/crop-top-deportivo-spirit-2.webp'],
  'crop-top-deportivo-street': ['/products/tn/crop-top-deportivo-street-1.webp', '/products/tn/crop-top-deportivo-street-2.webp'],
  'calza-corta-deportiva-nature': ['/products/tn/calza-corta-deportiva-nature-1.webp', '/products/tn/calza-corta-deportiva-nature-2.webp'],
  'calza-corta-deportiva-street': ['/products/tn/calza-corta-deportiva-street-1.webp'],
  'calza-deportiva-biker-luxe': ['/products/tn/calza-deportiva-biker-luxe-1.webp'],
  'calza-deportiva-biker-spirit': ['/products/tn/calza-deportiva-biker-spirit-1.webp', '/products/tn/calza-deportiva-biker-spirit-2.webp'],
  'calza-deportiva-biker-street': ['/products/tn/calza-deportiva-biker-street-1.webp'],
  'calza-larga-deportiva-tiro-alto-luxe': ['/products/tn/calza-larga-deportiva-tiro-alto-luxe-1.webp', '/products/tn/calza-larga-deportiva-tiro-alto-luxe-2.webp'],
  'calza-larga-deportiva-tiro-alto-spirit': ['/products/tn/calza-larga-deportiva-tiro-alto-spirit-1.webp'],
  'calza-larga-deportiva-tiro-alto-street': ['/products/tn/calza-larga-deportiva-tiro-alto-street-1.webp'],
}
