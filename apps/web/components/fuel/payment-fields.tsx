"use client";

import { useState } from "react";
import { fuelPaymentLabels, fuelPaymentMethods, type FuelPaymentMethod, type RegisterChoice } from "@operia/contracts";

export function FuelPaymentFields({ registers, tracked }: { registers: RegisterChoice[]; tracked: boolean }) {
  const [method, setMethod] = useState<FuelPaymentMethod>("CASH");
  const opened = registers.filter((register) => register.openShiftId);

  return <div className="field-pair">
    <label>Medio de cobro<select className="op-input" name="paymentMethod" value={method} onChange={(event) => setMethod(event.target.value as FuelPaymentMethod)}>
      {fuelPaymentMethods.map((option) => <option key={option} value={option}>{fuelPaymentLabels[option]}</option>)}
    </select></label>
    {method === "CASH" && tracked && <label>Turno de efectivo<select className="op-input" name="cashShiftId" required>
      <option value="">{opened.length ? "Elegí una caja abierta" : "Abrí una caja de la estación"}</option>
      {opened.map((register) => <option key={register.id} value={register.openShiftId ?? ""}>{register.name}</option>)}
    </select></label>}
  </div>;
}
