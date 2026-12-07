"use client";

import { useState } from "react";
import { fuelAmounts, fuelDispatchInput, fuelLabels, scaledInput, type FuelOverview, type FuelType } from "@operia/contracts";
import { request } from "../../lib/api";
import { ActionForm as FuelForm } from "../ui/action-form";
import { FuelPaymentFields } from "./payment-fields";
import { money } from "./format";

export function DispatchForm({ base, data, onSaved, onConflict }: {
  base: string;
  data: FuelOverview;
  onSaved: () => void;
  onConflict: () => void;
}) {
  const [fuel, setFuel] = useState<FuelType>();
  const [quantity, setQuantity] = useState("");
  const [rebate, setRebate] = useState("");
  const [credit, setCredit] = useState(false);
  const price = data.prices.find((item) => item.fuel === fuel) ?? data.prices[0];
  const canCredit = !!(data.settings?.creditEnabled && data.customers.length);
  const milliGallons = scaledInput(quantity, 3);
  const discount = rebate.trim() ? scaledInput(rebate, 2) : 0;
  const total = price && milliGallons > 0 ? fuelAmounts(price.priceCents, milliGallons, discount).total : NaN;

  return <FuelForm label="Registrar despacho" disabled={!price} onConflict={onConflict} onSaved={() => {
    setQuantity("");
    setRebate("");
    setCredit(false);
    onSaved();
  }} onSave={async (values, id) => {
    const input = fuelDispatchInput.safeParse({
      id, branchId: data.branchId, fuel: price?.fuel, expectedPriceId: price?.id, milliGallons,
      discountPerGallonCents: discount, type: credit ? "CREDIT" : "CASH",
      customerId: credit ? values.get("customerId") : undefined,
      paymentMethod: values.get("paymentMethod") ?? undefined, cashShiftId: values.get("cashShiftId") || undefined,
      plate: values.get("plate"), voucher: values.get("voucher"),
    });
    if (!input.success || !(total > 0)) throw new Error("Revisá los galones, el descuento y el cliente.");
    return request(`${base}/dispatches`, input.data);
  }} form={<>
    <div className="field-pair">
      <label>Combustible<select className="op-input" value={price?.fuel ?? ""} onChange={(event) => setFuel(event.target.value as FuelType)}>
        {data.prices.map((item) => <option key={item.fuel} value={item.fuel}>{fuelLabels[item.fuel]}</option>)}
      </select></label>
      <label>Galones<input className="op-input" name="gallons" inputMode="decimal" maxLength={12} value={quantity} onChange={(event) => setQuantity(event.target.value)} required /></label>
    </div>
    <label>Descuento por galón (Q)<input className="op-input" name="rebate" inputMode="decimal" maxLength={9} value={rebate} onChange={(event) => setRebate(event.target.value)} placeholder="0.00" /></label>
    {canCredit && <label>Tipo de venta<select className="op-input" value={credit ? "credit" : "cash"} onChange={(event) => setCredit(event.target.value === "credit")}>
      <option value="cash">Contado</option><option value="credit">Crédito</option>
    </select></label>}
    {canCredit && credit && <label>Cliente<select className="op-input" name="customerId" required>
      <option value="">Seleccioná un cliente</option>
      {data.customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.name}</option>)}
    </select></label>}
    {!credit && <FuelPaymentFields registers={data.cashRegisters} tracked={data.shiftTracking} />}
    <div className="field-pair">
      <label>Placa (opcional)<input className="op-input" name="plate" maxLength={20} spellCheck={false} /></label>
      <label>Vale (opcional)<input className="op-input" name="voucher" maxLength={60} spellCheck={false} /></label>
    </div>
    <div className="fuel-quote" aria-live="polite">
      <span>Precio por galón<strong>{price ? money(price.priceCents) : "—"}</strong></span>
      <span>Total del despacho<strong>{Number.isFinite(total) && total >= 0 ? money(total) : "—"}</strong></span>
    </div>
  </>} />;
}
