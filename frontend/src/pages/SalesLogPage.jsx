import { useCallback, useEffect, useState } from 'react';
import {
  ShoppingCart,
  Download,
  XCircle,
  DollarSign,
  Filter,
  ToggleLeft,
  ToggleRight,
} from 'lucide-react';
import Papa from 'papaparse';
import { api } from '../lib/api';
import { useToast } from '../components/ToastProvider';
import Pagination from '../components/Pagination';
import StatusBadge from '../components/StatusBadge';
import LoadingSkeleton from '../components/LoadingSkeleton';
import ConfirmDialog from '../components/ConfirmDialog';

const formatCurrency = (v) => {
  const n = Number(v);
  return isNaN(n) ? '-' : `$${n.toFixed(2)}`;
};

const formatDateTime = (iso) => {
  if (!iso) return '-';
  try {
    const d = new Date(iso);
    return d.toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
};

export default function SalesLogPage() {
  const { showToast } = useToast();

  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalRevenue, setTotalRevenue] = useState(0);

  // Filters
  const [shops, setShops] = useState([]);
  const [filters, setFilters] = useState({
    shop_id: '',
    currency: '',
    from: '',
    to: '',
    cancelled: false,
  });

  // Cancel dialog
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  // Fetch shops for filter dropdown
  useEffect(() => {
    api('/shops').then(setShops).catch(() => {});
  }, []);

  // Fetch sales
  const fetchSales = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filters.shop_id) params.set('shop_id', filters.shop_id);
      if (filters.currency) params.set('currency', filters.currency);
      if (filters.from) params.set('from', filters.from);
      if (filters.to) params.set('to', filters.to);
      if (!filters.cancelled) params.set('cancelled', '0');
      params.set('page', page);
      const data = await api(`/sales?${params.toString()}`);
      setSales(data.data || []);
      setTotalPages(data.totalPages || 1);
    } catch (err) {
      showToast(err.message || 'Failed to fetch sales', 'error');
    } finally {
      setLoading(false);
    }
  }, [filters, page, showToast]);

  useEffect(() => {
    fetchSales();
  }, [fetchSales]);

  // Calculate total revenue from non-cancelled sales (USD)
  useEffect(() => {
    const rev = sales
      .filter((s) => !s.cancelled)
      .reduce((sum, s) => sum + (Number(s.sale_price_usd) || 0), 0);
    setTotalRevenue(rev);
  }, [sales]);

  const updateFilter = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setPage(1);
  };

  // Cancel sale
  const handleCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      await api(`/sales/${cancelTarget.id}/cancel`, { method: 'PUT' });
      showToast('Sale cancelled', 'success');
      setCancelTarget(null);
      fetchSales();
    } catch (err) {
      showToast(err.message || 'Failed to cancel sale', 'error');
    } finally {
      setCancelling(false);
    }
  };

  // Export CSV
  const handleExport = () => {
    const rows = sales.map((s) => ({
      'Date/Time': formatDateTime(s.sold_at),
      Barcode: s.barcode || s.barkod || '',
      Model: s.model || '',
      Shop: s.shop_name || '',
      'Sold By': s.sold_by || '',
      'Sale Price': s.sale_price || '',
      Currency: s.sale_currency || '',
      'USD Price': s.sale_price_usd || '',
      Status: s.cancelled ? 'Cancelled' : 'Active',
    }));
    const csv = Papa.unparse(rows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sales_export_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('CSV exported', 'success');
  };

  return (
    <div className="p-4 md:p-6 space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <ShoppingCart size={24} className="text-accent" />
          <h1 className="text-xl font-bold text-text">Sales Log</h1>
        </div>
        <button
          onClick={handleExport}
          disabled={sales.length === 0}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-surface2 border border-border text-sm text-text2 hover:text-text hover:bg-surface3 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <Download size={16} />
          Export CSV
        </button>
      </div>

      {/* Revenue card */}
      <div className="bg-surface border border-border rounded-xl p-5 flex items-center gap-4">
        <div className="p-3 rounded-lg bg-accent2/10">
          <DollarSign size={24} className="text-accent2" />
        </div>
        <div>
          <p className="text-xs text-text2 mb-0.5">Total Revenue (USD)</p>
          <p className="text-2xl font-bold font-mono text-accent2">
            {formatCurrency(totalRevenue)}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 items-center">
        <Filter size={16} className="text-text3" />

        <select
          value={filters.shop_id}
          onChange={(e) => updateFilter('shop_id', e.target.value)}
          className="px-3 py-2 rounded-lg bg-surface2 border border-border text-text text-sm focus:outline-none focus:border-accent/50"
        >
          <option value="">All Shops</option>
          {shops.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>

        <select
          value={filters.currency}
          onChange={(e) => updateFilter('currency', e.target.value)}
          className="px-3 py-2 rounded-lg bg-surface2 border border-border text-text text-sm focus:outline-none focus:border-accent/50"
        >
          <option value="">All Currencies</option>
          <option value="USD">USD</option>
          <option value="EUR">EUR</option>
          <option value="TRY">TRY</option>
        </select>

        <input
          type="date"
          value={filters.from}
          onChange={(e) => updateFilter('from', e.target.value)}
          className="px-3 py-2 rounded-lg bg-surface2 border border-border text-text text-sm focus:outline-none focus:border-accent/50"
          placeholder="From"
        />

        <input
          type="date"
          value={filters.to}
          onChange={(e) => updateFilter('to', e.target.value)}
          className="px-3 py-2 rounded-lg bg-surface2 border border-border text-text text-sm focus:outline-none focus:border-accent/50"
          placeholder="To"
        />

        <button
          onClick={() => updateFilter('cancelled', !filters.cancelled)}
          className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-surface2 border border-border text-sm text-text2 hover:text-text transition-colors"
        >
          {filters.cancelled ? (
            <ToggleRight size={18} className="text-accent" />
          ) : (
            <ToggleLeft size={18} className="text-text3" />
          )}
          Show Cancelled
        </button>
      </div>

      {/* Table */}
      {loading ? (
        <LoadingSkeleton rows={8} columns={9} />
      ) : sales.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <ShoppingCart size={48} className="text-text3 mb-4" />
          <p className="text-text2 text-lg mb-1">No sales found</p>
          <p className="text-text3 text-sm">Sales will appear here once you start selling</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-surface2">
                <th className="px-3 py-3 text-left text-xs font-medium text-text2 whitespace-nowrap">Date/Time</th>
                <th className="px-3 py-3 text-left text-xs font-medium text-text2 whitespace-nowrap">Barcode</th>
                <th className="px-3 py-3 text-left text-xs font-medium text-text2 whitespace-nowrap">Model</th>
                <th className="px-3 py-3 text-left text-xs font-medium text-text2 whitespace-nowrap">Shop</th>
                <th className="px-3 py-3 text-left text-xs font-medium text-text2 whitespace-nowrap">Sold By</th>
                <th className="px-3 py-3 text-left text-xs font-medium text-text2 whitespace-nowrap">Sale Price</th>
                <th className="px-3 py-3 text-left text-xs font-medium text-text2 whitespace-nowrap">Currency</th>
                <th className="px-3 py-3 text-left text-xs font-medium text-text2 whitespace-nowrap">USD Price</th>
                <th className="px-3 py-3 text-left text-xs font-medium text-text2 whitespace-nowrap">Status</th>
                <th className="px-3 py-3 text-left text-xs font-medium text-text2 whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {sales.map((s) => (
                <tr
                  key={s.id}
                  className={`transition-colors hover:bg-surface2/50 ${
                    s.cancelled ? 'opacity-50' : ''
                  }`}
                >
                  <td className={`px-3 py-2.5 text-text2 whitespace-nowrap ${s.cancelled ? 'line-through' : ''}`}>
                    {formatDateTime(s.sold_at)}
                  </td>
                  <td className={`px-3 py-2.5 font-mono text-xs text-text whitespace-nowrap ${s.cancelled ? 'line-through' : ''}`}>
                    {s.barcode || s.barkod || '-'}
                  </td>
                  <td className={`px-3 py-2.5 text-text whitespace-nowrap ${s.cancelled ? 'line-through' : ''}`}>
                    {s.model || '-'}
                  </td>
                  <td className={`px-3 py-2.5 text-text2 whitespace-nowrap ${s.cancelled ? 'line-through' : ''}`}>
                    {s.shop_name || '-'}
                  </td>
                  <td className={`px-3 py-2.5 text-text2 whitespace-nowrap ${s.cancelled ? 'line-through' : ''}`}>
                    {s.sold_by || '-'}
                  </td>
                  <td className={`px-3 py-2.5 font-mono text-accent whitespace-nowrap ${s.cancelled ? 'line-through' : ''}`}>
                    {Number(s.sale_price).toFixed(2)}
                  </td>
                  <td className={`px-3 py-2.5 text-text2 whitespace-nowrap ${s.cancelled ? 'line-through' : ''}`}>
                    {s.sale_currency || '-'}
                  </td>
                  <td className={`px-3 py-2.5 font-mono text-accent2 whitespace-nowrap ${s.cancelled ? 'line-through' : ''}`}>
                    {formatCurrency(s.sale_price_usd)}
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    {s.cancelled ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-accent3/10 text-accent3">Cancelled</span>
                    ) : (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-accent2/10 text-accent2">Active</span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    {!s.cancelled && (
                      <button
                        onClick={() => setCancelTarget(s)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-accent3/10 text-accent3 text-xs font-medium hover:bg-accent3/20 transition-colors"
                      >
                        <XCircle size={12} />
                        Cancel
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
      )}

      {/* Cancel dialog */}
      <ConfirmDialog
        open={!!cancelTarget}
        title="Cancel Sale"
        message={`Are you sure you want to cancel the sale of ${cancelTarget?.barcode || cancelTarget?.barkod || 'this product'}? The product will be returned to available stock.`}
        confirmText={cancelling ? 'Cancelling...' : 'Cancel Sale'}
        danger
        onConfirm={handleCancel}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  );
}
