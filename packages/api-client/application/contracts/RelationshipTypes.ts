import type { RelationshipType } from '#shared/contracts/RelationshipType.js';

/** GET /api/relationtypes */
type RelationshipTypesResponse = { rows: RelationshipType[] };

/** GET /api/references/count_by_relationtype — connections per relation type id, zeros included. */
type RelationshipCountsByTypeResponse = Record<string, number>;

export type { RelationshipTypesResponse, RelationshipCountsByTypeResponse };
