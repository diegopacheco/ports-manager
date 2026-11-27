import { tableFeatures, useTable, type ColumnHelper, type RowData } from "@tanstack/react-table";
import { PixelShip } from "./PixelShip";

export const features = tableFeatures({});

export type Columns<T extends RowData> = ReturnType<ColumnHelper<typeof features, T>["columns"]>;

type DataTableProps<T extends RowData> = {
  readonly columns: Columns<T>;
  readonly data: readonly T[];
  readonly rowKey: (row: T) => string;
  readonly empty: string;
  readonly onRowClick?: (row: T) => void;
};

export function DataTable<T extends RowData>({ columns, data, rowKey, empty, onRowClick }: DataTableProps<T>) {
  const table = useTable({ features, columns, data: [...data], getRowId: rowKey });
  if (data.length === 0)
    return (
      <div className="empty">
        <PixelShip />
        <p>{empty}</p>
      </div>
    );
  return (
    <div className="table-wrap">
      <table className="grid">
        <thead>
          {table.getHeaderGroups().map((g) => (
            <tr key={g.id}>
              {g.headers.map((h) => (
                <th key={h.id} data-col={h.column.id}>{h.isPlaceholder ? null : <table.FlexRender header={h} />}</th>
              ))}
            </tr>
          ))}
        </thead>
        <tbody>
          {table.getRowModel().rows.map((row) => (
            <tr key={row.id} className={onRowClick ? "clickable" : ""} onClick={() => onRowClick?.(row.original)}>
              {row.getAllCells().map((cell) => (
                <td key={cell.id} data-col={cell.column.id}>
                  <table.FlexRender cell={cell} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
