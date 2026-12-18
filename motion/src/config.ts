export const colors = {
  bg: '#fff7f0',
  text: '#2c221d',
  dark: '#2d2925',
  brand: '#b63d0d',
  accent: '#ff9d65',
  rule: '#eaded6',
  muted: '#685c54',
  green: '#166534',
};
export const cuts = {
  Film: [5, 7, 15, 15, 13, 10, 5],
  Comercial: [2, 3, 8, 6, 5, 3, 3],
  Vertical: [2, 3, 8, 6, 5, 3, 3],
  Corto: [1.5, 1.5, 3, 3.5, 1.5, 1.5, 2.5],
  Logo: [0, 0, 0, 0, 0, 0, 5],
};
export type Edit = keyof typeof cuts;
export const industries = [
  ['Farmacias', 'Lotes y vencimientos', 'Gasa estéril', 'BR-101', '46 unidades', 'stock'],
  ['Gasolineras', 'Despachos', 'Diésel', '20 gal × Q 29', 'Q 580.00', 'fuel'],
  ['Tecnología', 'Catálogo', 'Teléfono Aurora', 'MOV-01', '3 disponibles', 'tech'],
  ['Distribuidoras', 'Compras', 'Orden OC-102', 'Cinta de papel', '30 unidades', 'orders'],
  ['Supermercados', 'Punto de venta', 'Agua pura', '6 × Q 5', 'Q 30.00', 'pos'],
  ['Ferreterías', 'Inventario', 'Cinta métrica', 'MT-02', '12 unidades', 'stock'],
  ['Tiendas', 'Catálogo', 'Camisa azul', 'Talla M', 'CAM-01', 'tech'],
];
export const daily = [
  1708, 2995, 2441, 3670, 4496, 3398, 2356, 3567, 4083, 4684, 3999, 3614, 4515, 4741, 3971, 3070, 5116,
  4759, 4609, 5642, 4496, 3595, 3971, 5041, 4496, 5041, 4130, 5482, 5548, 6216,
];
export const operations = [
  ['Vende.', 'Punto de venta', 'pos'],
  ['Administra.', 'Lotes y vencimientos', 'stock'],
  ['Controla.', 'Cuentas por cobrar', 'credit'],
  ['Crece.', 'Inicio', 'home'],
];
