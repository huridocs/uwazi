import React from 'react';
import { Translate } from '#app/I18N/index.js';

export interface EntityCounterProps {
  selectedEntitiesCount: number;
  entityListCount: number;
  entityTotal: number;
  totalConnectionsCount?: number;
  hitsTotalRelation: string;
}

export const DocumentCounter = (props: EntityCounterProps) => {
  const {
    totalConnectionsCount,
    selectedEntitiesCount,
    entityListCount,
    entityTotal,
    hitsTotalRelation,
  } = props;
  const totalEntities = `${entityTotal}${hitsTotalRelation === 'gte' ? '+' : ''}`;
  const entityCounter =
    selectedEntitiesCount > 0 ? (
      <Translate
        params={{ selected: selectedEntitiesCount, shown: entityListCount, total: totalEntities }}
      >
        {'**{{selected}}** selected of **{{shown}}** shown of **{{total}}** entities'}
      </Translate>
    ) : (
      <Translate params={{ shown: entityListCount, total: totalEntities }}>
        {'**{{shown}}** shown of **{{total}}** entities'}
      </Translate>
    );
  const connectionsCounter = (
    <Translate params={{ relationships: totalConnectionsCount, entities: totalEntities }}>
      {'**{{relationships}}** relationships, **{{entities}}** entities'}
    </Translate>
  );

  return <span>{totalConnectionsCount === undefined ? entityCounter : connectionsCounter}</span>;
};
