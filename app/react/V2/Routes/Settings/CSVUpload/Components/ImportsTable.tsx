/* eslint-disable max-lines */
/* eslint-disable react/no-multi-comp */
import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLoaderData, useRevalidator } from 'react-router';
import { CellContext, createColumnHelper } from '@tanstack/react-table';
import type { TableFeatures } from '#V2/Components/UI/Table/tableFeatures.js';
import { useAtomValue } from 'jotai';
import throttle from 'lodash/throttle.js';
import { DocumentIcon } from '@heroicons/react/24/outline';
import { t, Translate } from '#app/I18N/index.js';
import { socket } from '#app/socket.js';
import { Table, Button, BlankState } from '#V2/Components/UI/index.js';
import { csvImportEvents } from '#V2/api/csv/events.js';
import { templatesAtom } from '#V2/atoms/templatesAtom.js';
import { CsvImportStatus } from '#V2/api/csv/index.js';
import type { CsvImportListRow } from '#V2/api/csv/index.js';
import type { CsvImportEventPayloads } from '#V2/api/csv/events.js';
import type { csvLoaderResponse } from '../Loaders/csvListLoader';
import { statusMessages } from './statusMessages.js';
import { DateDisplay } from './DateDisplay.js';
import { Progress } from './Progress.js';

type TableData = CsvImportListRow & { rowId: string; templateName: string };

enum ConsolidatedStatus {
  Processing = 'processing',
  Completed = 'completed',
  Failed = 'failed',
  Other = 'other',
}

const consolidateStatus = (status: CsvImportStatus): ConsolidatedStatus => {
  switch (status) {
    case CsvImportStatus.Queued:
    case CsvImportStatus.Validating:
    case CsvImportStatus.ExtractingFiles:
    case CsvImportStatus.ExtractingFilesDone:
    case CsvImportStatus.PreflightScan:
    case CsvImportStatus.PreflightScanDone:
    case CsvImportStatus.PreflightThesauriCreate:
    case CsvImportStatus.PreflightThesauriCreateDone:
    case CsvImportStatus.PreflightRelationshipsCreate:
    case CsvImportStatus.PreflightRelationshipsCreateDone:
    case CsvImportStatus.ImportEntities:
    case CsvImportStatus.Processing:
    case CsvImportStatus.Retrying:
      return ConsolidatedStatus.Processing;
    case CsvImportStatus.ImportEntitiesDone:
    case CsvImportStatus.Completed:
      return ConsolidatedStatus.Completed;
    case CsvImportStatus.Failed:
    case CsvImportStatus.Cancelled:
      return ConsolidatedStatus.Failed;
    default:
      return ConsolidatedStatus.Other;
  }
};

const columnHelper = createColumnHelper<TableFeatures, TableData>();

const StatusHeader = () => <Translate>Status</Translate>;
const FileHeader = () => <Translate>File</Translate>;
const TemplateHeader = () => <Translate>Template</Translate>;
const ProgressHeader = () => <Translate>Progress</Translate>;
const EntitiesCreatedHeader = () => <Translate>Entities created</Translate>;
const EntitiesUpdatedHeader = () => <Translate>Entities updated</Translate>;
const FailedHeader = () => <Translate>Failed</Translate>;
const DateHeader = () => <Translate>Date</Translate>;
const ActionHeader = () => <Translate>Action</Translate>;

const StatusCell = ({ cell }: CellContext<TableFeatures, TableData, TableData['status']>) => {
  const status = cell.getValue();
  const hasFailed = Boolean(cell.row.original.stats?.rowsFailed);

  if (status === CsvImportStatus.ImportEntitiesDone && hasFailed) {
    return <span>{statusMessages.completedWithErrors.title}</span>;
  }

  return <span>{statusMessages[status].title}</span>;
};

const FileCell = ({ cell }: CellContext<TableFeatures, TableData, TableData['file']>) =>
  cell.getValue().originalName;

const ProgressCell = ({ cell }: CellContext<TableFeatures, TableData, TableData['progress']>) => {
  const { totalRows, processedRows } = cell.getValue() || {
    totalRows: 0,
    processedRows: 0,
  };

  return (
    <Progress
      current={processedRows}
      total={totalRows}
      status={cell.row.original.status}
      stats={cell.row.original.stats}
    />
  );
};

const DateCell = ({ cell }: CellContext<TableFeatures, TableData, TableData['createdAt']>) => {
  const createdAt = cell.getValue();
  return <DateDisplay value={createdAt} />;
};

const ActionCell = ({ cell }: CellContext<TableFeatures, TableData, TableData['id']>) => (
  <Link to={cell.getValue()}>
    <Button variant="ghost">
      <Translate>View</Translate>
    </Button>
  </Link>
);

const NumericValueCell = ({ cell }: CellContext<TableFeatures, TableData, number>) =>
  cell.getValue() || 0;

const TemplateCell = ({ cell }: CellContext<TableFeatures, TableData, TableData['templateName']>) =>
  t(cell.row.original.templateId, cell.getValue(), null, false);

const columns = [
  columnHelper.accessor('status', {
    header: StatusHeader,
    cell: StatusCell,
  }),
  columnHelper.accessor('file', {
    header: FileHeader,
    cell: FileCell,
    enableSorting: false,
  }),
  columnHelper.accessor('templateName', {
    header: TemplateHeader,
    cell: TemplateCell,
  }),
  columnHelper.accessor('progress', {
    header: ProgressHeader,
    cell: ProgressCell,
    enableSorting: false,
  }),
  columnHelper.accessor(row => row.stats?.entitiesCreated, {
    id: 'stats.entitiesCreated',
    enableSorting: false,
    header: EntitiesCreatedHeader,
    cell: NumericValueCell,
  }),
  columnHelper.accessor(row => row.stats?.entitiesUpdated, {
    id: 'stats.entitiesUpdated',
    enableSorting: false,
    header: EntitiesUpdatedHeader,
    cell: NumericValueCell,
  }),
  columnHelper.accessor(row => row.stats?.rowsFailed, {
    id: 'stats.rowsFailed',
    enableSorting: false,
    header: FailedHeader,
    cell: NumericValueCell,
  }),
  columnHelper.accessor('createdAt', {
    header: DateHeader,
    cell: DateCell,
  }),
  columnHelper.accessor('id', { enableSorting: false, header: ActionHeader, cell: ActionCell }),
];

const toTableRow = (entry: CsvImportListRow, templatesById: Map<string, string>): TableData => ({
  ...entry,
  rowId: entry.id,
  templateName: templatesById.get(entry.templateId) || entry.templateId,
});

const ImportsTable = () => {
  const { list: csvUploads } = useLoaderData() as csvLoaderResponse;
  const templates = useAtomValue(templatesAtom);
  const revalidator = useRevalidator();
  const [tableData, setTableData] = useState<TableData[]>([]);

  const templatesById = useMemo(
    () => new Map(templates.map(template => [template._id as string, template.name])),
    [templates]
  );

  const { completed, processing, failed } = useMemo(() => {
    let entriesInProcessing = 0;
    let entriesCompleted = 0;
    let entriesFailed = 0;

    tableData.forEach(entry => {
      switch (consolidateStatus(entry.status)) {
        case ConsolidatedStatus.Completed:
          entriesCompleted += 1;
          break;
        case ConsolidatedStatus.Processing:
          entriesInProcessing += 1;
          break;
        case ConsolidatedStatus.Failed:
          entriesFailed += 1;
          break;
        default:
          break;
      }
    });

    return {
      completed: entriesCompleted,
      processing: entriesInProcessing,
      failed: entriesFailed,
    };
  }, [tableData]);

  useEffect(() => {
    setTableData(csvUploads.map(entry => toTableRow(entry, templatesById)));
  }, [csvUploads, templatesById]);

  useEffect(() => {
    const onStart = async () => {
      await revalidator.revalidate();
    };

    const doRevalidation = throttle(async () => {
      await revalidator.revalidate();
    }, 3000);

    const onImportProgress = throttle(
      (payload: CsvImportEventPayloads['csvImport:import:progress']) => {
        setTableData(prev =>
          prev.map(row => {
            if (row.id !== payload.importId) {
              return row;
            }

            return {
              ...row,
              progress: {
                totalRows: payload.totalRows,
                processedRows: payload.processedRows,
                lastProcessedRow: row.progress?.lastProcessedRow ?? 0,
                batchSize: row.progress?.batchSize ?? 0,
              },
            };
          })
        );
      },
      3000
    );

    const startEvents = [csvImportEvents.importStart, csvImportEvents.extractStart] as const;

    const terminalEvents = [
      csvImportEvents.extractSuccess,
      csvImportEvents.extractError,
      csvImportEvents.preflightScanSuccess,
      csvImportEvents.preflightScanError,
      csvImportEvents.preflightThesauriCreateSuccess,
      csvImportEvents.preflightThesauriCreateError,
      csvImportEvents.preflightRelationshipsCreateSuccess,
      csvImportEvents.preflightRelationshipsCreateError,
      csvImportEvents.importSuccess,
      csvImportEvents.importError,
    ] as const;

    startEvents.forEach(event => {
      socket.on(event, onStart);
    });

    socket.on(csvImportEvents.importProgress, onImportProgress);

    terminalEvents.forEach(event => {
      socket.on(event, doRevalidation);
    });

    return () => {
      startEvents.forEach(event => {
        socket.off(event, onStart);
      });
      socket.off(csvImportEvents.importProgress, onImportProgress);
      terminalEvents.forEach(event => {
        socket.off(event, doRevalidation);
      });
    };
  }, [revalidator]);

  if (!tableData.length) {
    return (
      <div className="max-w-80 m-auto">
        <BlankState
          icon={
            <div
              className="rounded-full border p-4"
              style={{
                backgroundColor: 'var(--color-theme-surface-warm)',
                borderColor:
                  'color-mix(in srgb, var(--color-theme-border-default) 60%, transparent)',
              }}
            >
              <DocumentIcon className="h-6 w-6 text-ink" />
            </div>
          }
          title={<Translate>No CSVs yet</Translate>}
          description={
            <Translate translationKey="csv blank state message">
              Import CSV or ZIP files to create entities in bulk. Select **+ Import CSV** to get
              started.
            </Translate>
          }
        />
      </div>
    );
  }

  return (
    <Table
      defaultSorting={[{ id: 'createdAt', desc: true }]}
      header={
        <div className="flex flex-col gap-4">
          <div>
            <span className="float-left text-xl font-semibold" no-translate="true">
              CSVs
            </span>
          </div>
          <div className="flex flex-row gap-8 items-center">
            <div className="flex flex-row gap-2 items-center">
              <span className="text-lg font-semibold text-ink">{tableData.length}</span>
              <Translate>Total imports</Translate>
            </div>
            <span
              className="min-h-5 border-l"
              style={{
                borderColor:
                  'color-mix(in srgb, var(--color-theme-border-default) 40%, transparent)',
              }}
            />
            <div className="flex flex-row gap-2 items-center">
              <span className="text-lg font-semibold text-(--color-theme-action-primary)">
                {processing}
              </span>
              <Translate>Processing</Translate>
            </div>
            <span
              className="min-h-5 border-l"
              style={{
                borderColor:
                  'color-mix(in srgb, var(--color-theme-border-default) 40%, transparent)',
              }}
            />
            <div className="flex flex-row gap-2 items-center">
              <span className="text-lg font-semibold text-(--color-theme-feedback-success)">
                {completed}
              </span>
              <Translate>Completed</Translate>
            </div>
            <span
              className="min-h-5 border-l"
              style={{
                borderColor:
                  'color-mix(in srgb, var(--color-theme-border-default) 40%, transparent)',
              }}
            />
            <div className="flex flex-row gap-2 items-center">
              <span className="text-lg font-semibold text-(--color-theme-feedback-danger)">
                {failed}
              </span>
              <Translate>Failed</Translate>
            </div>
          </div>
        </div>
      }
      columns={columns}
      data={tableData}
    />
  );
};

export { ImportsTable };
