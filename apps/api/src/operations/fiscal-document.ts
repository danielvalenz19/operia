import { ApiError } from "../workspace";

type Issuer = {
  taxId: string; legalName: string; tradeName: string; establishment: string;
  address: string; postalCode: string; municipality: string; department: string;
};
type Recipient = {
  recipientId: string; recipient: string; recipientAddress: string;
  postalCode: string; municipality: string; department: string;
};
type Sale = { totalCents: number; discountCents: number; items: { productName: string; unitName: string; quantity: number; unitPriceCents: number }[] };

const round = (numerator: bigint, denominator: bigint) => (numerator * 2n + denominator) / (denominator * 2n);
const decimal = (micros: bigint) => `${micros / 1_000_000n}.${(micros % 1_000_000n).toString().padStart(6, "0")}`;
const address = (street: string, postalCode: string, district: string, state: string) =>
  ({ Address: street, City: postalCode, District: district, State: state, Country: "GT" });

export function makeFiscalSnapshot(issuer: Issuer, recipient: Recipient, sale: Sale, reference: string, date: Date) {
  const gross = sale.items.reduce((sum, line) => sum + BigInt(line.quantity) * BigInt(line.unitPriceCents), 0n);
  const discount = BigInt(sale.discountCents);
  if (gross <= 0n || discount < 0n || gross - discount !== BigInt(sale.totalCents) || sale.totalCents <= 0) {
    throw new ApiError(409, "El total de la venta requiere revisión fiscal.");
  }
  let accumulated = 0n;
  let discountApplied = 0n;
  let taxableTotal = 0n;
  const lines = sale.items.map((line, index) => {
    const subtotal = BigInt(line.unitPriceCents) * BigInt(line.quantity);
    accumulated += subtotal;
    const targetDiscount = round(accumulated * discount, gross);
    const lineDiscount = targetDiscount - discountApplied;
    discountApplied = targetDiscount;
    const net = (subtotal - lineDiscount) * 10_000n;
    const iva = round(net * 12n, 112n);
    taxableTotal += iva;
    return {
      Number: String(index + 1), Type: "Bien", Description: `${line.productName} · ${line.unitName}`.slice(0, 200),
      Qty: `${line.quantity}.000000`, UnitOfMeasure: "UNI", Price: decimal(BigInt(line.unitPriceCents) * 10_000n),
      Discounts: lineDiscount ? { Discount: [{ Amount: decimal(lineDiscount * 10_000n) }] } : null,
      Taxes: { Tax: [{ Code: "1", Description: "IVA", TaxableAmount: decimal(net - iva), Amount: decimal(iva) }] },
      Totals: { TotalItem: decimal(net) },
    };
  });
  return {
    Version: "1.00", CountryCode: "GT",
    Header: { DocType: "FACT", IssuedDateTime: new Date(date.getTime() - 6 * 3600_000).toISOString().slice(0, 19) + "-06:00", Currency: "GTQ" },
    Seller: {
      TaxID: issuer.taxId, Name: issuer.legalName,
      TaxIDAdditionalInfo: [{ Name: "AfiliacionIVA", Data: null, Value: "GEN" }],
      AdditionlInfo: [{ Name: "TipoFrase", Data: "1", Value: "1" }, { Name: "Escenario", Data: "1", Value: "1" }],
      BranchInfo: { Code: issuer.establishment, Name: issuer.tradeName,
        AddressInfo: address(issuer.address, issuer.postalCode, issuer.municipality, issuer.department) },
    },
    Buyer: { TaxID: recipient.recipientId, Name: recipient.recipient,
      AddressInfo: address(recipient.recipientAddress, recipient.postalCode, recipient.municipality, recipient.department) },
    Items: lines,
    Totals: { TotalTaxes: { TotalTax: [{ Description: "IVA", Amount: decimal(taxableTotal) }] },
      GrandTotal: { InvoiceTotal: decimal(BigInt(sale.totalCents) * 10_000n) } },
    AdditionalDocumentInfo: { AdditionalInfo: [{ Code: reference.toUpperCase(), Type: "ADENDA" }] },
  };
}
