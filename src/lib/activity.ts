import { supabaseAdmin } from "@/lib/supabase";
import { randomUUID } from "crypto";

// Activity logging must never block the operation it describes, but a dropped
// event is a hole in the audit trail — and for stock and money movements that
// trail is the thing people trust. supabase-js resolves with { error } instead
// of throwing, so the previous try/catch never fired and every failure was
// discarded silently. Failures are now reported to the server log.
export async function logActivity(params: {
  organizationId: string;
  actorId: string;
  eventType: string;
  entityType: string;
  entityId: string;
  metadata?: Record<string, any>;
}): Promise<void> {
  try {
    const { error } = await supabaseAdmin.from("activity_events").insert({
      id: randomUUID(),
      organizationId: params.organizationId,
      actorId: params.actorId,
      eventType: params.eventType,
      entityType: params.entityType,
      entityId: params.entityId,
      metadata: params.metadata ?? null,
    });

    if (error) {
      console.error(
        `[activity] dropped ${params.eventType} for ${params.entityType}:${params.entityId}`,
        error.message
      );
    }
  } catch (err) {
    console.error(
      `[activity] dropped ${params.eventType} for ${params.entityType}:${params.entityId}`,
      err
    );
  }
}