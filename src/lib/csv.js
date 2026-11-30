export function downloadCsv(filename, rows, columns) {
  if (!rows?.length) return false;
  const header = columns.map((column) => `"${column.label}"`).join(",");
  const body = rows
    .map((row) =>
      columns
        .map((column) => {
          const value = column.value ? column.value(row) : row[column.key];
          return `"${String(value ?? "").replace(/"/g, '""')}"`;
        })
        .join(","),
    )
    .join("\n");
  const blob = new Blob([`${header}\n${body}`], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  return true;
}
