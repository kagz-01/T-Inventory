export type ClientCompanyMetricInput = {
  id: string;
  isRepeatCustomer?: boolean | null;
};

export type ClientProjectMetricInput = {
  companyId: string;
  referenceEnabled?: boolean | null;
  workCompletedAt?: string | null;
};

export type ClientFollowUpMetricInput = {
  status?: string | null;
};

export function computeRepeatCustomer(projectCount: number, referenceCount = 0): boolean {
  return projectCount >= 2 || referenceCount >= 2;
}

export function summarizeClientMetrics({
  companies = [],
  projects = [],
  followUps = [],
}: {
  companies?: ClientCompanyMetricInput[];
  projects?: ClientProjectMetricInput[];
  followUps?: ClientFollowUpMetricInput[];
}) {
  const totalCustomers = companies.length;
  const projectCountByCompany = new Map<string, number>();
  const referenceCountByCompany = new Map<string, number>();

  for (const project of projects) {
    const key = project.companyId;
    projectCountByCompany.set(key, (projectCountByCompany.get(key) ?? 0) + 1);
    if (project.referenceEnabled) {
      referenceCountByCompany.set(key, (referenceCountByCompany.get(key) ?? 0) + 1);
    }
  }

  const repeatCustomers = companies.filter((company) => {
    const projectTotal = projectCountByCompany.get(company.id) ?? 0;
    const referenceTotal = referenceCountByCompany.get(company.id) ?? 0;
    return Boolean(company.isRepeatCustomer) || computeRepeatCustomer(projectTotal, referenceTotal);
  }).length;

  const totalProjects = projects.length;
  const referenceProjects = projects.filter((project) => Boolean(project.referenceEnabled)).length;
  const openFollowUps = followUps.filter((followUp) => {
    const status = (followUp.status ?? "").toUpperCase();
    return !["DONE", "COMPLETED", "CLOSED"].includes(status);
  }).length;

  const currentYear = new Date().getFullYear();
  const thisYearProjects = projects.filter((project) => {
    const when = project.workCompletedAt ? new Date(project.workCompletedAt) : null;
    return Boolean(when && !Number.isNaN(when.getTime()) && when.getFullYear() === currentYear);
  }).length;

  const repeatRate = totalCustomers === 0 ? 0 : Number(((repeatCustomers / totalCustomers) * 100).toFixed(2));

  return {
    totalCustomers,
    repeatCustomers,
    repeatRate,
    totalProjects,
    referenceProjects,
    openFollowUps,
    thisYearProjects,
  };
}
