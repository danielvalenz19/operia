import { marca } from "../../lib/marca";

export function Logo({ inverted = false }: { inverted?: boolean }) {
  return <img className="brand-logo" src={inverted ? marca.logoInvertido : marca.logo} alt={marca.nombre} width={154} height={36} />;
}

export function AccessBrand() {
  return <div className="access-brand">
    <Logo inverted />
    <img className="storefront" src="/brand/cuadrevo/tienda.svg" width="340" height="242" alt="" />
    <p>{marca.descripcion}</p>
  </div>;
}
