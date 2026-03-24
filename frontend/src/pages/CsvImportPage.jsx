import { useCallback, useState } from 'react';
import {
  Upload,
  FileText,
  ArrowRight,
  ArrowLeft,
  CheckCircle,
  AlertCircle,
  AlertTriangle,
  RotateCcw,
} from 'lucide-react';
import Papa from 'papaparse';
import { api } from '../lib/api';
import { useToast } from '../components/ToastProvider';

const APP_FIELDS = [
  { key: 'barcode', label: 'Barcode', required: true },
  { key: 'model', label: 'Model', required: false },
  { key: 'tipi', label: 'Tipi', required: false },
  { key: 'cinsi', label: 'Cinsi', required: false },
  { key: 'uretici', label: 'Uretici', required: false },
  { key: 'satis_fiyati', label: 'Satis Fiyati', required: false },
  { key: 'sa_fiyati', label: 'SA Fiyati', required: false },
  { key: 'satin_alma_tipi', label: 'Satin Alma Tipi', required: false },
  { key: 'tarih', label: 'Tarih', required: false },
];

const STEPS = ['Upload', 'Map Columns', 'Preview', 'Import', 'Summary'];

export default function CsvImportPage() {
  const { showToast } = useToast();

  const [step, setStep] = useState(0); // 0=upload, 1=map, 2=preview, 3=importing, 4=summary
  const [file, setFile] = useState(null);
  const [csvData, setCsvData] = useState([]); // parsed rows
  const [csvColumns, setCsvColumns] = useState([]); // CSV header names
  const [mapping, setMapping] = useState({}); // { appField: csvColumn }
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState(null); // { inserted, skipped, errors }

  // File handling
  const handleFile = useCallback(
    (f) => {
      if (!f) return;
      const ext = f.name.split('.').pop().toLowerCase();
      if (!['csv', 'txt'].includes(ext)) {
        showToast('Please upload a CSV or TXT file', 'warning');
        return;
      }

      setFile(f);

      Papa.parse(f, {
        header: true,
        skipEmptyLines: true,
        complete: (results) => {
          if (results.data.length === 0) {
            showToast('File is empty or could not be parsed', 'error');
            return;
          }

          const columns = results.meta.fields || [];
          setCsvColumns(columns);
          setCsvData(results.data);

          // Auto-map columns
          const autoMap = {};
          APP_FIELDS.forEach((field) => {
            const match = columns.find(
              (col) => col.trim().toLowerCase() === field.key.toLowerCase()
            );
            if (match) autoMap[field.key] = match;
          });
          setMapping(autoMap);
          setStep(1);
          showToast(`Parsed ${results.data.length} rows from ${f.name}`, 'success');
        },
        error: (err) => {
          showToast(`Parse error: ${err.message}`, 'error');
        },
      });
    },
    [showToast]
  );

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) handleFile(files[0]);
  };

  const handleFileInput = (e) => {
    if (e.target.files.length > 0) handleFile(e.target.files[0]);
    e.target.value = '';
  };

  // Column mapping
  const updateMapping = (appField, csvCol) => {
    setMapping((prev) => {
      const next = { ...prev };
      if (csvCol) {
        next[appField] = csvCol;
      } else {
        delete next[appField];
      }
      return next;
    });
  };

  const canProceedToPreview = !!mapping.barcode;

  // Build mapped data
  const getMappedData = () => {
    return csvData.map((row) => {
      const mapped = {};
      APP_FIELDS.forEach((field) => {
        const csvCol = mapping[field.key];
        if (csvCol && row[csvCol] !== undefined) {
          mapped[field.key] = row[csvCol];
        }
      });
      return mapped;
    });
  };

  // Import
  const handleImport = async () => {
    setImporting(true);
    setStep(3);
    try {
      const products = getMappedData();
      const res = await api('/products/bulk', {
        method: 'POST',
        body: { products },
      });
      setResult(res);
      setStep(4);
      showToast('Import complete!', 'success');
    } catch (err) {
      showToast(err.message || 'Import failed', 'error');
      setStep(2); // go back to preview
    } finally {
      setImporting(false);
    }
  };

  // Reset
  const handleReset = () => {
    setStep(0);
    setFile(null);
    setCsvData([]);
    setCsvColumns([]);
    setMapping({});
    setResult(null);
  };

  const previewData = step >= 2 ? getMappedData().slice(0, 5) : [];

  return (
    <div className="p-4 md:p-6 space-y-5">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Upload size={24} className="text-accent" />
        <h1 className="text-xl font-bold text-text">CSV Import</h1>
      </div>

      {/* Step indicator */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2">
        {STEPS.map((s, i) => (
          <div key={s} className="flex items-center gap-2 shrink-0">
            <div
              className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                i < step
                  ? 'bg-accent2/20 text-accent2'
                  : i === step
                  ? 'bg-accent text-black'
                  : 'bg-surface2 text-text3'
              }`}
            >
              {i < step ? <CheckCircle size={14} /> : i + 1}
            </div>
            <span
              className={`text-xs ${
                i === step ? 'text-text font-medium' : 'text-text3'
              }`}
            >
              {s}
            </span>
            {i < STEPS.length - 1 && (
              <div className="w-6 h-px bg-border" />
            )}
          </div>
        ))}
      </div>

      {/* Step 0: Upload */}
      {step === 0 && (
        <div
          onDragOver={handleDragOver}
          onDrop={handleDrop}
          className="bg-surface border-2 border-dashed border-border rounded-xl p-16 text-center transition-colors hover:border-text3 cursor-pointer"
          onClick={() => document.getElementById('csv-file-input')?.click()}
        >
          <Upload size={48} className="text-text3 mx-auto mb-4" />
          <p className="text-text text-lg mb-2">Drop your CSV file here</p>
          <p className="text-text3 text-sm mb-4">or click to browse</p>
          <p className="text-text3 text-xs">Supports .csv and .txt files</p>
          <input
            id="csv-file-input"
            type="file"
            accept=".csv,.txt"
            onChange={handleFileInput}
            className="hidden"
          />
        </div>
      )}

      {/* File info bar */}
      {file && step >= 1 && step < 4 && (
        <div className="bg-surface2 border border-border rounded-lg px-4 py-3 flex items-center gap-3 text-sm">
          <FileText size={16} className="text-accent shrink-0" />
          <span className="text-text">{file.name}</span>
          <span className="text-text3">({csvData.length} rows)</span>
        </div>
      )}

      {/* Step 1: Column Mapping */}
      {step === 1 && (
        <div className="space-y-4">
          <div className="bg-surface border border-border rounded-xl p-5">
            <h3 className="text-sm font-bold text-text mb-4">Map CSV Columns to App Fields</h3>
            <div className="space-y-3">
              {APP_FIELDS.map((field) => {
                const sampleValue = csvData[0] && mapping[field.key]
                  ? csvData[0][mapping[field.key]]
                  : null;
                return (
                  <div
                    key={field.key}
                    className="flex flex-wrap items-center gap-3 py-2 border-b border-border last:border-0"
                  >
                    <div className="w-36 shrink-0">
                      <span className="text-sm text-text">
                        {field.label}
                        {field.required && <span className="text-accent3 ml-1">*</span>}
                      </span>
                    </div>
                    <ArrowRight size={14} className="text-text3 shrink-0" />
                    <select
                      value={mapping[field.key] || ''}
                      onChange={(e) => updateMapping(field.key, e.target.value)}
                      className={`flex-1 min-w-[180px] px-3 py-2 rounded-lg bg-surface2 border text-sm focus:outline-none focus:border-accent/50 ${
                        field.required && !mapping[field.key]
                          ? 'border-accent3/50 text-accent3'
                          : 'border-border text-text'
                      }`}
                    >
                      <option value="">-- Skip --</option>
                      {csvColumns.map((col) => (
                        <option key={col} value={col}>
                          {col}
                        </option>
                      ))}
                    </select>
                    {sampleValue !== null && sampleValue !== undefined && (
                      <span className="text-xs text-text3 truncate max-w-[200px]">
                        e.g. &quot;{String(sampleValue)}&quot;
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end gap-3">
            <button
              onClick={handleReset}
              className="px-4 py-2 rounded-lg bg-surface2 border border-border text-sm text-text2 hover:text-text hover:bg-surface3 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={() => setStep(2)}
              disabled={!canProceedToPreview}
              className="px-5 py-2 rounded-lg bg-accent text-black text-sm font-medium hover:bg-accent/80 transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-2"
            >
              Preview
              <ArrowRight size={16} />
            </button>
          </div>
        </div>
      )}

      {/* Step 2: Preview */}
      {step === 2 && (
        <div className="space-y-4">
          <div className="bg-surface border border-border rounded-xl p-5">
            <h3 className="text-sm font-bold text-text mb-4">
              Preview (first 5 rows of {csvData.length})
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-surface2">
                    {APP_FIELDS.filter((f) => mapping[f.key]).map((f) => (
                      <th
                        key={f.key}
                        className="px-3 py-2 text-left text-xs font-medium text-text2 whitespace-nowrap"
                      >
                        {f.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {previewData.map((row, i) => (
                    <tr key={i} className="hover:bg-surface2/50">
                      {APP_FIELDS.filter((f) => mapping[f.key]).map((f) => (
                        <td
                          key={f.key}
                          className="px-3 py-2 text-text2 whitespace-nowrap text-xs"
                        >
                          {row[f.key] || '-'}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex justify-between">
            <button
              onClick={() => setStep(1)}
              className="px-4 py-2 rounded-lg bg-surface2 border border-border text-sm text-text2 hover:text-text hover:bg-surface3 transition-colors flex items-center gap-2"
            >
              <ArrowLeft size={16} />
              Back to Mapping
            </button>
            <button
              onClick={handleImport}
              className="px-5 py-2 rounded-lg bg-accent text-black text-sm font-medium hover:bg-accent/80 transition-colors flex items-center gap-2"
            >
              Import {csvData.length} Products
              <ArrowRight size={16} />
            </button>
          </div>
        </div>
      )}

      {/* Step 3: Importing */}
      {step === 3 && (
        <div className="bg-surface border border-border rounded-xl p-10 text-center">
          <div className="w-10 h-10 border-2 border-accent border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-text text-lg mb-1">Importing...</p>
          <p className="text-text3 text-sm">
            Processing {csvData.length} products
          </p>
        </div>
      )}

      {/* Step 4: Summary */}
      {step === 4 && result && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="bg-surface border border-accent2/30 rounded-xl p-5 flex items-center gap-4">
              <div className="p-3 rounded-lg bg-accent2/10">
                <CheckCircle size={24} className="text-accent2" />
              </div>
              <div>
                <p className="text-xs text-text2">Imported</p>
                <p className="text-2xl font-bold font-mono text-accent2">
                  {result.inserted || 0}
                </p>
              </div>
            </div>

            <div className="bg-surface border border-amber-400/30 rounded-xl p-5 flex items-center gap-4">
              <div className="p-3 rounded-lg bg-amber-400/10">
                <AlertTriangle size={24} className="text-amber-400" />
              </div>
              <div>
                <p className="text-xs text-text2">Skipped (duplicates)</p>
                <p className="text-2xl font-bold font-mono text-amber-400">
                  {result.skipped || 0}
                </p>
              </div>
            </div>

            <div className="bg-surface border border-accent3/30 rounded-xl p-5 flex items-center gap-4">
              <div className="p-3 rounded-lg bg-accent3/10">
                <AlertCircle size={24} className="text-accent3" />
              </div>
              <div>
                <p className="text-xs text-text2">Errors</p>
                <p className="text-2xl font-bold font-mono text-accent3">
                  {result.errors?.length || 0}
                </p>
              </div>
            </div>
          </div>

          {/* Error details */}
          {result.errors && result.errors.length > 0 && (
            <div className="bg-surface border border-accent3/30 rounded-xl p-5">
              <h3 className="text-sm font-bold text-accent3 mb-3">Error Details</h3>
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {result.errors.map((err, i) => (
                  <div
                    key={i}
                    className="flex items-start gap-2 text-sm px-3 py-2 bg-surface2 rounded-lg"
                  >
                    <AlertCircle size={14} className="text-accent3 shrink-0 mt-0.5" />
                    <span className="text-text2">
                      Row {err.row}: <span className="text-text">{err.error}</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-center">
            <button
              onClick={handleReset}
              className="px-5 py-2.5 rounded-lg bg-accent text-black text-sm font-medium hover:bg-accent/80 transition-colors flex items-center gap-2"
            >
              <RotateCcw size={16} />
              Import Another
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
