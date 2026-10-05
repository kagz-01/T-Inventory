export type RelationshipStage = "LEAD" | "ACTIVE" | "REPEAT" | "VIP" | "INACTIVE";
export type ReminderPriority = "HIGH" | "MEDIUM" | "LOW";

export type LifecycleInput = {
  projectCount: number;
  referenceProjects: number;
  openFollowUps: number;
  daysSinceLastProject: number;
  hasRecentFollowUp?: boolean;
};

export function deriveRelationshipStage(input: LifecycleInput): RelationshipStage {
  const { projectCount, referenceProjects, openFollowUps, daysSinceLastProject, hasRecentFollowUp } = input;

  if (projectCount >= 3 && referenceProjects >= 2 && openFollowUps === 0) return "VIP";
  if (projectCount >= 2 || referenceProjects >= 2) return "REPEAT";
  if (projectCount >= 1 && daysSinceLastProject <= 120) return "ACTIVE";
  if (projectCount === 0 || openFollowUps > 0) return "LEAD";
  if (daysSinceLastProject > 365 || (hasRecentFollowUp === false && daysSinceLastProject > 180)) return "INACTIVE";

  return "ACTIVE";
}

export function buildClientPortfolioSummary(input: LifecycleInput & { lastProjectTitle?: string | null }) {
  const stage = deriveRelationshipStage(input);
  const base = 50 + (input.projectCount * 12) + (input.referenceProjects * 15) - Math.min(input.openFollowUps * 10, 30);
  const recencyBonus = input.daysSinceLastProject <= 30 ? 18 : input.daysSinceLastProject <= 120 ? 10 : 0;
  const healthScore = Math.max(25, Math.min(100, base + recencyBonus));

  const nextActionMap: Record<RelationshipStage, string> = {
    LEAD: "Schedule a discovery call and request a first sample or site visit.",
    ACTIVE: "Follow up with a warm check-in and ask for the next project opportunity.",
    REPEAT: "Use recent sample work to reconnect and propose a new collaboration.",
    VIP: "Send a strategic relationship update and confirm the next follow-up timeline.",
    INACTIVE: "Re-engage with a simple check-in and offer a refreshed portfolio summary.",
  };

  return {
    relationshipStage: stage,
    healthScore: Math.round(healthScore),
    nextAction: nextActionMap[stage],
    lastProjectTitle: input.lastProjectTitle ?? "No project recorded yet",
  };
}

export function buildPortfolioRecommendation(input: {
  companyName?: string | null;
  industry?: string | null;
  projectCount: number;
  referenceProjects: number;
  openFollowUps: number;
  daysSinceLastProject: number;
  lastProjectTitle?: string | null;
}) {
  const stage = deriveRelationshipStage(input);
  const priority: ReminderPriority = stage === "VIP" || stage === "REPEAT" ? "HIGH" : stage === "ACTIVE" ? "MEDIUM" : "LOW";

  const proofPoints = [
    `${input.projectCount} project record${input.projectCount === 1 ? "" : "s"} on file`,
    `${input.referenceProjects} reference-ready sample${input.referenceProjects === 1 ? "" : "s"}`,
    input.lastProjectTitle ? `Latest work: ${input.lastProjectTitle}` : "No recent project recorded yet",
  ];

  const salesAngle = [
    input.companyName ? `${input.companyName}` : "This client",
    `has a ${stage.toLowerCase()} relationship and a strong repeat-work story`,
    input.industry ? `in the ${input.industry} space` : "across your business portfolio",
    "that can be used as a warm reference and sales proof point.",
  ].join(" ");

  const nextStep =
    priority === "HIGH"
      ? `Send a portfolio brief and reconnect with a focused proposal for the next phase of work.`
      : "Prepare a short re-engagement note and a refreshed project sample to reopen the conversation.";

  return {
    priority,
    salesAngle,
    proofPoints,
    nextStep,
  };
}

export function buildClientPortfolioPack(input: {
  companyName?: string | null;
  industry?: string | null;
  projectCount: number;
  referenceProjects: number;
  openFollowUps: number;
  daysSinceLastProject: number;
  lastProjectTitle?: string | null;
  notes?: string[] | null;
  highlightProjects?: string[] | null;
}) {
  const stage = deriveRelationshipStage(input);
  const priority: ReminderPriority = stage === "VIP" || stage === "REPEAT" ? "HIGH" : stage === "ACTIVE" ? "MEDIUM" : "LOW";

  const keyProofPoints = [
    `${input.projectCount} project record${input.projectCount === 1 ? "" : "s"} completed`,
    `${input.referenceProjects} reference-ready sample${input.referenceProjects === 1 ? "" : "s"} available`,
    input.lastProjectTitle ? `Latest project: ${input.lastProjectTitle}` : "No recent project title recorded",
    input.notes?.[0] ? `Client note: ${input.notes[0]}` : "Client notes available for follow-up context",
  ];

  const highlightProjects = (input.highlightProjects?.length ? input.highlightProjects : [input.lastProjectTitle ?? "Recent work"]).slice(0, 3);

  const summary = [
    input.companyName ? `${input.companyName}` : "This client",
    input.industry ? `is active in ${input.industry}` : "is active in your portfolio",
    `with a ${stage.toLowerCase()} relationship and ${input.referenceProjects} demonstrable reference work${input.referenceProjects === 1 ? "" : "s"}.`,
    input.lastProjectTitle ? `Most recent proof point: ${input.lastProjectTitle}.` : "Recent work is captured for future sales conversations.",
  ].join(" ");

  const recommendedMessage = [
    `Hi ${input.companyName ?? "there"},`,
    `I wanted to reconnect on the work we completed together for ${input.lastProjectTitle ?? "your recent project"}.`,
    "The project gave us a strong working example and a positive proof point for future collaboration.",
    "I would be glad to share a quick portfolio summary and discuss the next opportunity if it is useful.",
  ].join(" ");

  return {
    priority,
    summary,
    keyProofPoints,
    highlightProjects,
    recommendedMessage,
  };
}

export function buildPortfolioExport(input: {
  companyName?: string | null;
  industry?: string | null;
  projectCount: number;
  referenceProjects: number;
  openFollowUps: number;
  daysSinceLastProject: number;
  lastProjectTitle?: string | null;
  notes?: string[] | null;
  highlightProjects?: string[] | null;
  keyProofPoints?: string[] | null;
  recommendedMessage?: string | null;
}) {
  const pack = buildClientPortfolioPack(input);
  const summary = [
    `${input.companyName ?? "This client"} has a ${deriveRelationshipStage(input).toLowerCase()} relationship`,
    `with ${input.projectCount} total project record${input.projectCount === 1 ? "" : "s"}`,
    `and ${input.referenceProjects} reference-ready sample${input.referenceProjects === 1 ? "" : "s"}.`,
  ].join(" ");

  const title = input.companyName ? `${input.companyName} portfolio brief` : "Client portfolio brief";

  return {
    title,
    generatedAt: new Date().toISOString(),
    relationshipStage: deriveRelationshipStage(input),
    priority: pack.priority,
    summary,
    sections: [
      {
        heading: "Overview",
        body: pack.summary,
      },
      {
        heading: "Key proof points",
        items: (input.keyProofPoints?.length ? input.keyProofPoints : pack.keyProofPoints).slice(0, 5),
      },
      {
        heading: "Sample work",
        items: (input.highlightProjects?.length ? input.highlightProjects : pack.highlightProjects).slice(0, 4),
      },
      {
        heading: "Recommended outreach",
        body: input.recommendedMessage ?? pack.recommendedMessage,
      },
    ],
    signature: [
      "Prepared for sales and follow-up conversation",
      `Priority: ${pack.priority}`,
      `Relationship stage: ${deriveRelationshipStage(input)}`,
    ].join(" • "),
  };
}

export function buildReminderPlan(input: {
  companyName?: string | null;
  relationshipStage: RelationshipStage;
  daysSinceLastProject: number;
  openFollowUps: number;
  referenceProjects: number;
  lastProjectTitle?: string | null;
}) {
  const priority: ReminderPriority = input.relationshipStage === "VIP" || input.relationshipStage === "REPEAT" || input.openFollowUps > 0
    ? "HIGH"
    : input.daysSinceLastProject > 90
      ? "MEDIUM"
      : "LOW";

  const subject = input.companyName
    ? `${input.companyName} follow-up and reconnect opportunity`
    : "Client follow-up and reconnect opportunity";

  const message = [
    input.companyName ? `${input.companyName}` : "This client",
    `has a ${input.relationshipStage.toLowerCase()} relationship and recent work on record`,
    input.lastProjectTitle ? `including ${input.lastProjectTitle}` : "with a strong project history",
    input.referenceProjects > 0 ? `and ${input.referenceProjects} ready-to-share reference sample${input.referenceProjects === 1 ? "" : "s"}.` : ".",
    "A short follow-up and portfolio update would be a strong next step.",
  ].join(" ");

  const actions = [
    "Review the latest project summary and sample photos.",
    "Send a short re-engagement message referencing the previous work.",
    "Attach a portfolio snapshot and confirm the best follow-up date.",
  ];

  return {
    priority,
    subject,
    message,
    actions,
  };
}

export function buildReminderQueue(input: Array<{
  companyName?: string | null;
  relationshipStage: RelationshipStage;
  daysSinceLastProject: number;
  openFollowUps: number;
  referenceProjects: number;
  lastProjectTitle?: string | null;
  dueAt?: string | null;
}>) {
  return input
    .map((item) => {
      const plan = buildReminderPlan(item);
      const priority: ReminderPriority = item.relationshipStage === "VIP" || item.relationshipStage === "REPEAT" || item.openFollowUps > 0
        ? "HIGH"
        : item.daysSinceLastProject > 90
          ? "MEDIUM"
          : "LOW";

      return {
        companyName: item.companyName ?? "Client",
        title: `${item.companyName ?? "Client"} reminder: ${item.lastProjectTitle ?? "project follow-up"}`,
        priority,
        dueAt: item.dueAt ?? new Date(Date.now() + 1000 * 60 * 60 * 24 * 14).toISOString(),
        relationshipStage: item.relationshipStage,
        actions: plan.actions,
        summary: plan.message,
      };
    })
    .sort((a, b) => {
      const order: Record<ReminderPriority, number> = { HIGH: 0, MEDIUM: 1, LOW: 2 };
      return order[a.priority] - order[b.priority];
    });
}

export function buildSalesOpportunityScore(input: {
  companyName?: string | null;
  relationshipStage: RelationshipStage;
  projectCount: number;
  referenceProjects: number;
  openFollowUps: number;
  daysSinceLastProject: number;
  score?: number;
}) {
  const baseScore = typeof input.score === "number" ? input.score : 50;
  const relationshipLift = input.relationshipStage === "VIP" ? 20 : input.relationshipStage === "REPEAT" ? 15 : input.relationshipStage === "ACTIVE" ? 8 : 3;
  const projectLift = Math.min(input.projectCount * 6, 18);
  const referenceLift = Math.min(input.referenceProjects * 10, 20);
  const followUpPenalty = Math.min(input.openFollowUps * 4, 10);
  const recencyLift = input.daysSinceLastProject <= 90 ? 10 : input.daysSinceLastProject <= 180 ? 5 : 0;
  const total = Math.max(0, Math.min(100, baseScore + relationshipLift + projectLift + referenceLift - followUpPenalty + recencyLift));

  const bestChannel = total >= 80 ? "direct email + call" : total >= 60 ? "warm call with portfolio brief" : "friendly check-in message";
  const reason = [
    input.companyName ? `${input.companyName}` : "This client",
    `has a ${input.relationshipStage.toLowerCase()} relationship`,
    `with ${input.projectCount} project record${input.projectCount === 1 ? "" : "s"}`,
    `and ${input.referenceProjects} reference-ready sample${input.referenceProjects === 1 ? "" : "s"}.`,
    "This makes them a strong sales opportunity for a follow-up proposal.",
  ].join(" ");

  return {
    score: Math.round(total),
    bestChannel,
    reason,
  };
}
