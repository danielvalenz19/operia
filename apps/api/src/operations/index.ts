import { Router } from "express";
import { administration } from "./administration";
import { reporting } from "./report";
import { assistant } from "./assistant";
import { events } from "./events";
import { integrations } from "./integrations";
import { orders } from "./orders";
import { cash } from "./cash";
import { catalog } from "./catalog";
import { checkout } from "./checkout";
import { purchase } from "./purchase";
import { stock } from "./stock";
import { liveBilling } from "./live-billing";
import { crm } from "./crm";

export const operationsRouter = Router({ mergeParams: true });
operationsRouter.use(catalog, purchase, orders, stock, cash, checkout, administration, reporting, integrations, events, assistant, crm, liveBilling);
