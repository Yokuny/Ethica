import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@fielddesk/ui/components/table';
import { useNavigate } from '@tanstack/react-router';
import type { OnChangeFn, PaginationState } from '@tanstack/react-table';
import { flexRender, getCoreRowModel, useReactTable } from '@tanstack/react-table';
import { useState } from 'react';
import { TablePagination } from '@/components/table-pagination.js';
import type { ExpertItem } from '@/query/prospecting.js';
import { expertColumns } from '../@utils/expert-columns.js';

type ExpertTableProps = {
  data: ExpertItem[];
  pageCount: number;
  pageIndex: number;
  pageSize: number;
  onPaginationChange: OnChangeFn<PaginationState>;
  onRegister?: (item: ExpertItem) => void;
};

const seenKey = (id: string) => `prospecting:seen:${id}`;

// "Vi" stays in this browser (ruling of the plan): no storage, nothing marked.
function readSeen(id: string) {
  try {
    return localStorage.getItem(seenKey(id)) === '1';
  } catch {
    return false;
  }
}

// Server-driven table; the row opens the process page, a publication marked "Vi" fades.
export function ExpertTable({
  data,
  pageCount,
  pageIndex,
  pageSize,
  onPaginationChange,
  onRegister,
}: ExpertTableProps) {
  const navigate = useNavigate();
  const [seen, setSeen] = useState<Record<string, boolean>>({});
  const isSeen = (id: string) => seen[id] ?? readSeen(id);

  function toggleSeen(id: string) {
    const next = !isSeen(id);
    setSeen((prev) => ({ ...prev, [id]: next }));
    try {
      if (next) localStorage.setItem(seenKey(id), '1');
      else localStorage.removeItem(seenKey(id));
    } catch {
      // No storage (private mode / cleared site data): the mark lasts while the page is open.
    }
  }

  const table = useReactTable({
    data,
    columns: expertColumns,
    meta: { isSeen, toggleSeen, onRegister },
    pageCount,
    state: { pagination: { pageIndex, pageSize } },
    onPaginationChange,
    manualPagination: true,
    getCoreRowModel: getCoreRowModel(),
  });

  return (
    <>
      <Table>
        <TableHeader>
          {table.getHeaderGroups().map((headerGroup) => (
            <TableRow key={headerGroup.id}>
              {headerGroup.headers.map((header) => (
                <TableHead key={header.id}>
                  {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
                </TableHead>
              ))}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody>
          {table.getRowModel().rows.map((row) => (
            <TableRow
              key={row.id}
              data-seen={isSeen(row.original.id) || undefined}
              onClick={() =>
                navigate({ to: '/prospecting/details', search: { processNumber: row.original.processNumber } })
              }
              className="cursor-pointer align-top data-seen:opacity-50"
            >
              {row.getVisibleCells().map((cell) => (
                <TableCell key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <TablePagination
        pageIndex={pageIndex}
        pageSize={pageSize}
        pageCount={pageCount}
        onPaginationChange={onPaginationChange}
      />
    </>
  );
}
