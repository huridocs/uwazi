/* eslint-disable react/no-multi-comp */
import React from 'react';
import { Link } from 'react-router';
import { CellContext } from '@tanstack/react-table';
import type { TableFeatures } from '#V2/Components/UI/Table/tableFeatures.js';
import { Translate } from '#app/I18N/index.js';
import { Button, Pill } from '#V2/Components/UI/index.js';
import { TranslationContext } from '../TranslationsList.js';

const LabelHeader = () => <Translate>Name</Translate>;
const TypeHeader = () => <Translate>Type</Translate>;
const ActionHeader = () => <Translate className="sr-only">Action</Translate>;

const RenderButton = ({ cell }: CellContext<TableFeatures, TranslationContext, any>) => (
  <Link to={`edit/${cell.row.original.id}`}>
    <Button variant="ghost" className="leading-4">
      <Translate>Translate</Translate>
    </Button>
  </Link>
);

const ContextPill = ({ cell }: CellContext<TableFeatures, TranslationContext, any>) => (
  <div className="whitespace-nowrap">
    <Pill color="gray">
      <Translate>{cell.renderValue()}</Translate>
    </Pill>
  </div>
);

export { RenderButton, ContextPill, LabelHeader, TypeHeader, ActionHeader };
