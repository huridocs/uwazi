type CopySummary = {
  copied: number;
  alreadyPresent: number;
};

type CutoverToPostgresInput = {
  force?: boolean;
  settleSeconds?: number;
  settleTimeout?: number;
};

type CutoverToPostgresOutput = {
  sessions: CopySummary;
  jobs: CopySummary;
  tenants: CopySummary;
  archivedTenants: CopySummary;
  migrated: { name: string; collectionsMigrated: number }[];
  failed: { name: string; error: string }[];
};

export type { CopySummary, CutoverToPostgresInput, CutoverToPostgresOutput };
