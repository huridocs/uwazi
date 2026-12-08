import type { EntityChangesProps } from '#api/core/domain/entity/EntityChanges.js';
import { UwaziJobParams } from './UwaziJobHandler.js';

type DenormalizeThesaurusEntitiesParams = {
  kind: 'thesaurus';
  thesaurusId: string;
  valueIds: string[];
} & UwaziJobParams;

type DenormalizeThesaurusEntitiesChunkParams = {
  kind: 'thesaurus';
  thesaurusId: string;
  sharedIds: string[];
} & UwaziJobParams;

type DenormalizeRelationshipsParams = {
  kind: 'relationships';
  sharedIds: string[];
  /** Absent on jobs queued before changes were recorded: every sharedId is then denormalized. */
  changes?: EntityChangesProps[];
} & UwaziJobParams;

export type {
  DenormalizeThesaurusEntitiesParams,
  DenormalizeThesaurusEntitiesChunkParams,
  DenormalizeRelationshipsParams,
};
