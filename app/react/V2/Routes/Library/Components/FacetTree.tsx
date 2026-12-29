import React from 'react';
import { Translate } from '#app/I18N/index.js';
import { EntityIcon } from '#V2/Components/CustomIcons/EntityIcon.js';
import type { LibraryFacetBucket } from '#shared/types/librarySearch.js';
import { facetValueLabel } from '../missingFacetLabel.js';
import { FacetRow } from './FacetRow.js';
import { TreeChildren } from './TreeChildren.js';
import { useNestedGroupExpansion } from './useNestedGroupExpansion.js';

type FacetTreeProps = {
  buckets: LibraryFacetBucket[];
  catalog?: LibraryFacetBucket[];
  selected: string[];
  onToggle: (id: string) => void;
  valueContext?: string;
  defaultExpanded?: boolean;
  forceExpanded?: boolean;
};

const bucketIcon = (bucket: LibraryFacetBucket) =>
  bucket.icon ? <EntityIcon data={bucket.icon} className="shrink-0" /> : undefined;

const selectedGroupIds = (source: LibraryFacetBucket[], selected: string[]) =>
  source
    .filter(bucket => bucket.values?.some(child => selected.includes(child.id)))
    .map(bucket => bucket.id);

const FacetTree = ({
  buckets,
  catalog,
  selected,
  onToggle,
  valueContext,
  defaultExpanded = false,
  forceExpanded = false,
}: FacetTreeProps) => {
  const reserveGutter = buckets.some(
    bucket => bucket.id !== 'any' && Boolean(bucket.values?.length)
  );
  const rows = reserveGutter ? buckets : buckets.filter(bucket => bucket.id !== 'any');
  const expandableIds = rows.filter(bucket => bucket.values?.length).map(bucket => bucket.id);
  const revealIds = selectedGroupIds(catalog?.length ? catalog : rows, selected);
  const { expanded, toggleExpanded } = useNestedGroupExpansion(
    expandableIds,
    defaultExpanded ? expandableIds : [],
    revealIds
  );

  return (
    <>
      {rows.map(bucket => {
        if (bucket.id === 'any') {
          return (
            <FacetRow
              key={bucket.id}
              checked={selected.includes(bucket.id)}
              onToggle={() => onToggle(bucket.id)}
              label={<Translate>Any</Translate>}
              count={bucket.count}
              bold
              reserveGutter={reserveGutter}
            />
          );
        }
        const hasChildren = Boolean(bucket.values?.length);
        const isExpanded = forceExpanded || Boolean(expanded[bucket.id]);
        return (
          <React.Fragment key={bucket.id}>
            <FacetRow
              checked={selected.includes(bucket.id)}
              onToggle={() => onToggle(bucket.id)}
              label={facetValueLabel(bucket.id, bucket.label || bucket.id, valueContext)}
              count={bucket.count}
              icon={bucketIcon(bucket)}
              bold
              expandable={hasChildren}
              expanded={isExpanded}
              reserveGutter={reserveGutter}
              onExpand={forceExpanded ? undefined : () => toggleExpanded(bucket.id)}
            />
            {hasChildren && isExpanded && (
              <TreeChildren>
                {bucket.values!.map(child => (
                  <FacetRow
                    key={child.id}
                    child
                    checked={selected.includes(child.id)}
                    onToggle={() => onToggle(child.id)}
                    label={facetValueLabel(child.id, child.label || child.id, valueContext)}
                    count={child.count}
                    icon={bucketIcon(child)}
                  />
                ))}
              </TreeChildren>
            )}
          </React.Fragment>
        );
      })}
    </>
  );
};

export type { FacetTreeProps };
export { FacetTree };
