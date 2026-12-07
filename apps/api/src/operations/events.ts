import { Router } from "express";
import { lotIdInput } from "@operia/contracts";
import type { Transaction } from "@operia/database";
import { ApiError } from "../workspace";
import { scoped, validate } from "./context";

export const events = Router({ mergeParams: true });

export function queueEvent(tx: Transaction, data: {
  organizationId: string; kind: string; referenceId: string; title: string; description?: string;
}) {
  return tx.workspaceEvent.createMany({ data, skipDuplicates: true });
}

events.get<"/activity", { slug: string }>("/activity", async (req, res) => {
  const activity = await scoped(res, req.params.slug, async (tx, organizationId, actorId) => {
    const records = await tx.workspaceEvent.findMany({
      where: { organizationId, kind: { not: "AI_QUERY" } }, take: 100, orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      select: { id: true, kind: true, title: true, description: true, createdAt: true, acknowledgments: {
        where: { userId: actorId }, select: { eventId: true },
      } },
    });
    return records.map(({ acknowledgments, ...record }) => ({ ...record, read: acknowledgments.length > 0 }));
  });
  res.json({ activity });
});

events.post<"/activity/:id/read", { slug: string; id: string }>("/activity/:id/read", async (req, res) => {
  const id = validate(lotIdInput, req.params.id, "Notificación inválida.");
  await scoped(res, req.params.slug, async (tx, organizationId, actorId) => {
    if (!await tx.workspaceEvent.findUnique({ where: { organizationId_id: { organizationId, id } } })) {
      throw new ApiError(404, "Notificación no encontrada.");
    }
    await tx.workspaceEventRead.createMany({ data: { organizationId, eventId: id, userId: actorId }, skipDuplicates: true });
  }, { write: true, acknowledgment: true });
  res.json({ read: true });
});
