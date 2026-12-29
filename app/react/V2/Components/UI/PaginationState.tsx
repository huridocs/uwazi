import React from 'react';
import { Translate } from '#app/I18N/index.js';

interface PaginationStateProps {
  page: number;
  size: number;
  total: number;
  currentLength: number;
}

const PaginationState = ({ page = 1, size, currentLength, total }: PaginationStateProps) => {
  const from = (page - 1) * size + 1;
  return (
    <div className="text-sm font-light text-center text-ink-muted [&_strong]:font-semibold [&_strong]:text-ink">
      <Translate params={{ from, to: from + currentLength - 1, total }}>
        {'Showing **{{from}}-{{to}}** of **{{total}}**'}
      </Translate>
    </div>
  );
};

export { PaginationState };
