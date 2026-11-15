import React, { useState, useMemo } from 'react';
import {
  FileSpreadsheet,
  Upload,
  Download,
  Search,
  Plus,
  Trash2,
  Sparkles,
  ArrowUpDown,
  FileJson,
  Check,
  Copy,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Loader2
} from 'lucide-react';
import * as XLSX from 'xlsx';
import Papa from 'papaparse';

interface SpreadsheetRow {
  _rowId: string;
  [key: string]: any;
}

const attachRowIds = (rows: any[]): SpreadsheetRow[] => {
  return rows.map((r, i) => ({
    _rowId: `row_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 8)}`,
    ...r
  }));
};

const cleanForExport = (rows: SpreadsheetRow[]): any[] => {
  return rows.map(({ _rowId, ...rest }) => rest);
};

export const SpreadsheetConverter: React.FC = () => {
  const [data, setData] = useState<SpreadsheetRow[]>(() => attachRowIds([
    { ID: '101', Name: 'Alice Johnson', Role: 'Product Lead', Department: 'Design', Performance: '98%', Status: 'Active' },
    { ID: '102', Name: 'Bob Smith', Role: 'Full Stack Engineer', Department: 'Engineering', Performance: '94%', Status: 'Active' },
    { ID: '103', Name: 'Carol Williams', Role: 'Data Scientist', Department: 'AI / Research', Performance: '99%', Status: 'Active' },
    { ID: '104', Name: 'David Brown', Role: 'DevOps Specialist', Department: 'Infrastructure', Performance: '91%', Status: 'On Leave' },
    { ID: '105', Name: 'Emma Davis', Role: 'Security Analyst', Department: 'SecOps', Performance: '96%', Status: 'Active' },
  ]));

  const [fileName, setFileName] = useState<string>('team-directory.csv');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [sortField, setSortField] = useState<string | null>(null);
  const [sortAsc, setSortAsc] = useState<boolean>(true);
  const [copied, setCopied] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  // Pagination states for extreme DOM performance on 3GB RAM devices
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(25);

  const columns = useMemo(() => {
    return data.length > 0 ? Object.keys(data[0]).filter(k => k !== '_rowId') : [];
  }, [data]);

  const loadSampleDataset = () => {
    const sample = attachRowIds([
      { OrderID: 'ORD-8821', Customer: 'Quantum Innovations', Product: 'Enterprise Cloud Suite', Units: 45, Revenue: '$36,000', Region: 'North America' },
      { OrderID: 'ORD-8822', Customer: 'Apex Logistics', Product: 'API Gateway License', Units: 12, Revenue: '$9,600', Region: 'Europe' },
      { OrderID: 'ORD-8823', Customer: 'Starlight Media', Product: 'Video Rendering Cluster', Units: 8, Revenue: '$18,400', Region: 'Asia Pacific' },
      { OrderID: 'ORD-8824', Customer: 'CyberVault Security', Product: 'Zero Trust Firewall', Units: 20, Revenue: '$24,000', Region: 'North America' },
      { OrderID: 'ORD-8825', Customer: 'Nova FinTech', Product: 'Analytics Dashboard', Units: 35, Revenue: '$14,000', Region: 'Europe' },
      { OrderID: 'ORD-8826', Customer: 'BioSynthetics', Product: 'Distributed Database', Units: 16, Revenue: '$22,500', Region: 'Latin America' },
    ]);
    setData(sample);
    setFileName('q4-enterprise-sales.csv');
    setSearchTerm('');
    setSortField(null);
    setCurrentPage(1);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setIsLoading(true);

    if (file.name.endsWith('.csv')) {
      // Use Web Worker to avoid freezing the main thread on large CSV files
      Papa.parse(file, {
        header: true,
        dynamicTyping: true,
        skipEmptyLines: true,
        worker: true,
        complete: (results) => {
          if (results.data && results.data.length > 0) {
            setData(attachRowIds(results.data));
            setSearchTerm('');
            setSortField(null);
            setCurrentPage(1);
          }
          setIsLoading(false);
        },
        error: (err) => {
          console.error(err);
          alert('Could not parse CSV file.');
          setIsLoading(false);
        }
      });
    } else {
      const reader = new FileReader();
      reader.onload = (evt) => {
        try {
          const bstr = evt.target?.result;
          const wb = XLSX.read(bstr, { type: 'binary' });
          const wsname = wb.SheetNames[0];
          const ws = wb.Sheets[wsname];
          const parsed = XLSX.utils.sheet_to_json(ws);
          if (parsed.length > 0) {
            setData(attachRowIds(parsed));
            setSearchTerm('');
            setSortField(null);
            setCurrentPage(1);
          }
        } catch (err) {
          console.error(err);
          alert('Could not read Excel spreadsheet. Please ensure it is a valid .xlsx or .xls file.');
        } finally {
          setIsLoading(false);
        }
      };
      reader.onerror = () => {
        alert('File reading failed.');
        setIsLoading(false);
      };
      reader.readAsBinaryString(file);
    }
  };

  // Uses stable row identity to guarantee no data corruption during filtered/sorted edits
  const handleCellEdit = (rowId: string, col: string, newVal: any) => {
    setData((prevData) =>
      prevData.map((row) => (row._rowId === rowId ? { ...row, [col]: newVal } : row))
    );
  };

  const handleAddRow = () => {
    if (columns.length === 0) return;
    const newRow: SpreadsheetRow = {
      _rowId: `row_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    };
    columns.forEach((c) => {
      newRow[c] = '—';
    });
    setData([newRow, ...data]);
    setCurrentPage(1);
  };

  const handleDeleteRow = (rowId: string) => {
    setData((prevData) => prevData.filter((row) => row._rowId !== rowId));
  };

  const handleSort = (col: string) => {
    if (sortField === col) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(col);
      setSortAsc(true);
    }
    setCurrentPage(1);
  };

  // Memoized filter and sort across entire dataset
  const displayedData = useMemo(() => {
    return [...data]
      .filter((row) => {
        if (!searchTerm.trim()) return true;
        const term = searchTerm.toLowerCase();
        return columns.some((col) =>
          String(row[col] ?? '').toLowerCase().includes(term)
        );
      })
      .sort((a, b) => {
        if (!sortField) return 0;
        const valA = a[sortField];
        const valB = b[sortField];
        if (valA === valB) return 0;
        if (valA === null || valA === undefined) return 1;
        if (valB === null || valB === undefined) return -1;

        // Numerical or alphanumeric sorting
        const numA = Number(valA);
        const numB = Number(valB);
        if (!isNaN(numA) && !isNaN(numB)) {
          return sortAsc ? numA - numB : numB - numA;
        }

        return sortAsc
          ? String(valA).localeCompare(String(valB))
          : String(valB).localeCompare(String(valA));
      });
  }, [data, searchTerm, sortField, sortAsc, columns]);

  // Pagination calculation
  const totalPages = Math.max(1, Math.ceil(displayedData.length / pageSize));
  const validPage = Math.min(Math.max(1, currentPage), totalPages);
  const startIndex = (validPage - 1) * pageSize;
  const endIndex = Math.min(displayedData.length, startIndex + pageSize);
  const paginatedRows = useMemo(() => {
    return displayedData.slice(startIndex, endIndex);
  }, [displayedData, startIndex, endIndex]);

  const exportToExcel = () => {
    const cleanRows = cleanForExport(data);
    const ws = XLSX.utils.json_to_sheet(cleanRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
    const base = fileName.replace(/\.[^/.]+$/, '');
    XLSX.writeFile(wb, `${base}.xlsx`);
  };

  const exportToCsv = () => {
    const cleanRows = cleanForExport(data);
    const csv = Papa.unparse(cleanRows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const base = fileName.replace(/\.[^/.]+$/, '');
    a.download = `${base}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  const exportToJson = () => {
    const cleanRows = cleanForExport(data);
    const jsonStr = JSON.stringify(cleanRows, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const base = fileName.replace(/\.[^/.]+$/, '');
    a.download = `${base}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  const copyAsMarkdownTable = () => {
    if (columns.length === 0) return;
    let md = `| ${columns.join(' | ')} |\n`;
    md += `| ${columns.map(() => '---').join(' | ')} |\n`;
    data.forEach((row) => {
      md += `| ${columns.map((c) => row[c] ?? '').join(' | ')} |\n`;
    });
    navigator.clipboard.writeText(md);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900/60 p-5 rounded-2xl border border-slate-800">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2.5">
            <FileSpreadsheet className="w-5 h-5 text-indigo-400" />
            Spreadsheet Studio & Converter
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Convert CSV, Excel (XLSX), JSON, and Markdown tables with virtualized pagination, real-time editing, and instant format export.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={loadSampleDataset}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium border border-slate-700 transition-all cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            Load Sales Data
          </button>

          <label className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer shadow-md shadow-indigo-600/20">
            {isLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
            {isLoading ? 'Parsing...' : 'Upload CSV / Excel'}
            <input
              type="file"
              accept=".csv,.xlsx,.xls"
              className="hidden"
              onChange={handleFileUpload}
              disabled={isLoading}
            />
          </label>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-slate-900/40 p-4 rounded-2xl border border-slate-800/80">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search records across all fields..."
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setCurrentPage(1);
            }}
            className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-1.5 text-xs text-white focus:outline-none focus:border-indigo-500"
          />
        </div>

        <div className="flex items-center flex-wrap gap-2 text-xs text-slate-400 font-mono">
          <span>Total: <strong className="text-white">{data.length}</strong></span>
          <span>•</span>
          <span>Filtered: <strong className="text-indigo-300">{displayedData.length}</strong></span>
          <span>•</span>
          <span>Cols: <strong className="text-white">{columns.length}</strong></span>
          <button
            onClick={handleAddRow}
            aria-label="Add new row to spreadsheet"
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs ml-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-emerald-400" /> Add Row
          </button>
        </div>

        <div className="flex items-center flex-wrap gap-2">
          <button
            onClick={exportToExcel}
            aria-label="Export spreadsheet to Excel (.xlsx)"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer shadow-sm"
          >
            <Download className="w-3.5 h-3.5" />
            Excel
          </button>

          <button
            onClick={exportToCsv}
            aria-label="Export spreadsheet to CSV (.csv)"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer shadow-sm"
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </button>

          <button
            onClick={exportToJson}
            aria-label="Export spreadsheet to JSON (.json)"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 cursor-pointer"
          >
            <FileJson className="w-3.5 h-3.5 text-amber-400" />
            JSON
          </button>

          <button
            onClick={copyAsMarkdownTable}
            aria-label="Copy spreadsheet as Markdown table"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied MD' : 'MD Table'}
          </button>
        </div>
      </div>

      {/* Spreadsheet Table with High-Performance Pagination */}
      <div className="bg-slate-900/60 rounded-2xl border border-slate-800 overflow-hidden shadow-xl flex flex-col">
        <div className="overflow-x-auto touch-scroll max-h-[500px]">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="sticky top-0 bg-slate-950/95 backdrop-blur-sm z-10 border-b border-slate-800">
              <tr>
                <th className="p-3 w-12 text-slate-400 font-mono text-center">#</th>
                {columns.map((col) => (
                  <th
                    key={col}
                    onClick={() => handleSort(col)}
                    className="p-3 font-semibold text-slate-300 uppercase tracking-wider cursor-pointer hover:text-white transition-all select-none"
                  >
                    <div className="flex items-center gap-1.5">
                      <span>{col}</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>
                ))}
                <th className="p-3 w-12 text-center text-slate-400">Action</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-800/60">
              {paginatedRows.length > 0 ? (
                paginatedRows.map((row, rIdx) => (
                  <tr key={row._rowId} className="hover:bg-slate-800/30 transition-all group">
                    <td className="p-3 text-center text-[10px] font-mono text-slate-400">
                      {startIndex + rIdx + 1}
                    </td>
                    {columns.map((col) => (
                      <td key={col} className="p-2">
                        <input
                          type="text"
                          value={row[col] ?? ''}
                          onChange={(e) => handleCellEdit(row._rowId, col, e.target.value)}
                          aria-label={`Cell at row ${startIndex + rIdx + 1}, column ${col}`}
                          className="w-full bg-transparent hover:bg-slate-800/60 focus:bg-slate-900 px-2 py-1 rounded text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500 font-mono text-xs transition-all"
                        />
                      </td>
                    ))}
                    <td className="p-2 text-center">
                      <button
                        onClick={() => handleDeleteRow(row._rowId)}
                        className="p-1 rounded opacity-0 group-hover:opacity-100 hover:bg-rose-500/20 text-rose-400 transition-all cursor-pointer"
                        title="Delete Row"
                        aria-label={`Delete row ${startIndex + rIdx + 1}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={columns.length + 2} className="py-12 text-center text-slate-400 text-xs">
                    {searchTerm ? 'No matching records found.' : 'No data in spreadsheet.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* High Performance Pagination Bar */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 bg-slate-950/80 border-t border-slate-800/80 text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <span>
              Showing <strong className="text-white">{displayedData.length > 0 ? startIndex + 1 : 0}</strong> to{' '}
              <strong className="text-white">{endIndex}</strong> of{' '}
              <strong className="text-white">{displayedData.length}</strong> records
            </span>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-slate-400">Per page:</span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setCurrentPage(1);
                }}
                aria-label="Select rows per page"
                className="bg-slate-900 border border-slate-800 rounded-lg px-2 py-1 text-xs text-white focus:outline-none focus:border-indigo-500 cursor-pointer"
              >
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
                <option value={250}>250</option>
              </select>
            </div>

            <div className="flex items-center gap-1">
              <button
                onClick={() => setCurrentPage(1)}
                disabled={validPage <= 1}
                title="First Page"
                aria-label="Go to first page"
                className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer border border-slate-800"
              >
                <ChevronsLeft className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={validPage <= 1}
                title="Previous Page"
                aria-label="Go to previous page"
                className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer border border-slate-800"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>

              <span className="px-3 py-1 text-xs font-mono text-slate-200">
                Page <strong className="text-indigo-400">{validPage}</strong> of {totalPages}
              </span>

              <button
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={validPage >= totalPages}
                title="Next Page"
                aria-label="Go to next page"
                className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer border border-slate-800"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setCurrentPage(totalPages)}
                disabled={validPage >= totalPages}
                title="Last Page"
                aria-label="Go to last page"
                className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer border border-slate-800"
              >
                <ChevronsRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
