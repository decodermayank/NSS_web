/**
 * RFC-4180 compliant CSV parser (supports quoted fields with commas/newlines)
 * and UTF-8 BOM CSV generator for seamless Microsoft Excel compatibility.
 */

export function parseCsvRows(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ""
  let inQuotes = false
  const clean = text.replace(/^\uFEFF/, "") // strip UTF-8 BOM

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i]
    const next = clean[i + 1]

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"'
        i++
      } else if (ch === '"') {
        inQuotes = false
      } else {
        field += ch
      }
    } else {
      if (ch === '"') {
        inQuotes = true
      } else if (ch === ",") {
        row.push(field.trim())
        field = ""
      } else if (ch === "\r" && next === "\n") {
        row.push(field.trim())
        if (row.some((c) => c.length > 0)) rows.push(row)
        row = []
        field = ""
        i++
      } else if (ch === "\n" || ch === "\r") {
        row.push(field.trim())
        if (row.some((c) => c.length > 0)) rows.push(row)
        row = []
        field = ""
      } else {
        field += ch
      }
    }
  }

  row.push(field.trim())
  if (row.some((c) => c.length > 0)) rows.push(row)
  return rows
}

export function escapeCsvCell(val: unknown): string {
  const str = val === null || val === undefined ? "" : String(val)
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

export function buildExcelCsv(headers: string[], rows: unknown[][]): string {
  const lines = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((r) => r.map(escapeCsvCell).join(",")),
  ]
  // UTF-8 BOM ensures Excel opens Hindi/Devanagari characters cleanly
  return "\uFEFF" + lines.join("\r\n")
}
