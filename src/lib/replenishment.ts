export type ReplenishmentInput = {
  stockOnHand: number;
  averageDailyUsage: number;
  leadTimeDays: number;
  safetyStock: number;
  reorderThreshold?: number;
  minOrderQuantity?: number;
};

export type ReplenishmentUrgency = "CRITICAL" | "SOON" | "MONITOR" | "OK";

export type ReplenishmentAdvice = {
  // Units of cover remaining at the current burn rate, i.e. how many days until
  // stock runs out. Infinity when usage is zero and stock is positive.
  daysOfCover: number;
  reorderPoint: number;
  suggestedQuantity: number;
  urgency: ReplenishmentUrgency;
  // True when the manual reorderThreshold overrides the computed point — worth
  // surfacing so a stale override is visible instead of silently wrong.
  usingManualThreshold: boolean;
};

function nonNegative(value: number | undefined | null): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return 0;
  return Math.max(0, value);
}

// Reorder point = expected consumption during supplier lead time + safety stock.
// Without a measured burn rate there is nothing to compute from, so the manual
// reorderThreshold stands and we say so rather than inventing a number.
export function computeReplenishment(
  input: ReplenishmentInput
): ReplenishmentAdvice {
  const stockOnHand = nonNegative(input.stockOnHand);
  const averageDailyUsage = nonNegative(input.averageDailyUsage);
  const leadTimeDays = nonNegative(input.leadTimeDays);
  const safetyStock = nonNegative(input.safetyStock);
  const minOrderQuantity = nonNegative(input.minOrderQuantity);

  const daysOfCover =
    averageDailyUsage > 0
      ? stockOnHand / averageDailyUsage
      : stockOnHand > 0
        ? Number.POSITIVE_INFINITY
        : 0;

  const hasBurnRate = averageDailyUsage > 0 && leadTimeDays > 0;
  const computedReorderPoint = averageDailyUsage * leadTimeDays + safetyStock;
  const manualThreshold = nonNegative(input.reorderThreshold);
  const usingManualThreshold = !hasBurnRate && manualThreshold > 0;

  const reorderPoint = hasBurnRate ? computedReorderPoint : manualThreshold;

  const suggestedQuantity = Math.max(
    reorderPoint - stockOnHand,
    0
  );

  const ordered = Math.max(suggestedQuantity, minOrderQuantity);

  let urgency: ReplenishmentUrgency;
  if (stockOnHand <= 0) {
    urgency = "CRITICAL";
  } else if (hasBurnRate && daysOfCover <= leadTimeDays) {
    urgency = "CRITICAL";
  } else if (hasBurnRate && daysOfCover <= leadTimeDays * 1.5) {
    urgency = "SOON";
  } else if (reorderPoint > 0 && stockOnHand < reorderPoint) {
    urgency = "SOON";
  } else if (reorderPoint > 0 && stockOnHand < reorderPoint * 1.25) {
    urgency = "MONITOR";
  } else {
    urgency = "OK";
  }

  return {
    daysOfCover,
    reorderPoint,
    suggestedQuantity: ordered,
    urgency,
    usingManualThreshold,
  };
}

// Rolling average daily usage over a window, ignoring non-positive entries so a
// single bad movement can't drag the rate to zero.
export function averageDailyUsage(
  movements: { quantity: number; createdAt: string }[],
  windowDays = 30,
  asOf = new Date()
): number {
  if (windowDays <= 0) return 0;

  const cutoff = asOf.getTime() - windowDays * 24 * 60 * 60 * 1000;
  const issued = movements.filter(
    (m) => {
      const time = new Date(m.createdAt).getTime();
      return Number.isFinite(time) && time >= cutoff && nonNegative(m.quantity) > 0;
    }
  );

  if (issued.length === 0) return 0;

  const total = issued.reduce((sum, m) => sum + m.quantity, 0);
  return total / windowDays;
}