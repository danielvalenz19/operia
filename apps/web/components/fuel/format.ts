const currency = new Intl.NumberFormat("es-GT", { style: "currency", currency: "GTQ" });
const volume = new Intl.NumberFormat("es-GT", { maximumFractionDigits: 3 });
const date = new Intl.DateTimeFormat("es-GT", { dateStyle: "medium", timeZone: "UTC" });
const paymentDate = new Intl.DateTimeFormat("es-GT", { dateStyle: "medium", timeZone: "America/Guatemala" });

export const money = (cents: number) => currency.format(cents / 100);
export const gallons = (milli: number) => volume.format(milli / 1000);
export const dateLabel = (iso: string) => date.format(new Date(iso));
export const paymentDateLabel = (iso: string) => paymentDate.format(new Date(iso));
