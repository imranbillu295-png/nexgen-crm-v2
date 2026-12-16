const MIGRATION_ORDER: Record<string, number> = {
  INTAKE: 1,
  DOCS_COLLECTION: 2,
  LODGED: 3,
  RFI: 4,
  GRANTED: 90,
  REFUSED: 95,
};

const ART_ORDER: Record<string, number> = {
  Lodged: 1,
  'Acknowledged by ART': 2,
  'Awaiting Hearing': 3,
  'Hearing Scheduled': 4,
  'Hearing Completed': 5,
  'Decision Reserved': 6,
  'Decision Received': 90,
  Withdrawn: 95,
  Closed: 99,
};

const JRP_ORDER: Record<string, number> = {
  PSA: 1,
  JRE: 2,
  EVR: 2,
  JRWA: 3,
  JRFA: 4,
  FSA: 4,
  COMPLETED: 90,
};

const SKILLS_ORDER: Record<string, number> = {
  Working: 1,
  'Docs Pending': 2,
  'Action Required': 3,
  'Ready to Lodge': 4,
  Lodged: 5,
  'Positive Outcome': 90,
  'Negative Outcome': 95,
  Withdrawn: 99,
};

export function sortCasesWorkingFirst<T>(
  items: T[],
  getStage: (item: T) => string,
  type: 'MIGRATION' | 'ART' | 'JRP' | 'SKILLS'
): T[] {
  const map =
    type === 'MIGRATION'
      ? MIGRATION_ORDER
      : type === 'ART'
      ? ART_ORDER
      : type === 'JRP'
      ? JRP_ORDER
      : SKILLS_ORDER;

  return [...items].sort((a, b) => {
    const rankA = map[getStage(a)] ?? 50;
    const rankB = map[getStage(b)] ?? 50;
    return rankA - rankB;
  });
}

export function isCompletedStage(
  stage: string,
  type: 'MIGRATION' | 'ART' | 'JRP' | 'SKILLS'
): boolean {
  const map =
    type === 'MIGRATION'
      ? MIGRATION_ORDER
      : type === 'ART'
      ? ART_ORDER
      : type === 'JRP'
      ? JRP_ORDER
      : SKILLS_ORDER;
  return (map[stage] ?? 0) >= 90;
}
