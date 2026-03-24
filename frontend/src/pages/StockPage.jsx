import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Package,
  Search,
  ShoppingCart,
  Upload,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Trash2,
} from 'lucide-react';
import { api } from '../lib/api';
import { useToast } from '../components/ToastProvider';
import Pagination from '../components/Pagination';
import StatusBadge from '../components/StatusBadge';
import LoadingSkeleton from '../components/LoadingSkeleton';
import SaleModal from '../components/SaleModal';
import ConfirmDialog from '../components/ConfirmDialog';

const formatCurrency = (v) => {
  const n = Number(v);
  return isNaN(n) ? '-' : `$${n.toFixed(2)}`;
};

const formatDate = (iso) => {
  if (!iso) return '-';
  return iso.split('T')[0];
};

export default function StockPage() {
  const { showToast } = useToast();

  // Stats
  const [stats, setStats] = useState({ total: 0, available: 0, sold: 0, returned: 0 });

  // Filters
  const [filters, setFilters] = useState({
    status: '',
    tipi: '',
    cinsi: '',
    uretici: '',
  });
  const [filterOptions, setFilterOptions] = useState({ tipi: [], cinsi: [], uretici: [] });
  const [searchTerm, setSearchTerm] = useState('');

  // Data
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  // Sort
  const [sortCol, setSortCol] = useState(null);
  const [sortDir, setSortDir] = useState('asc');

  // Sale modal
  const [saleProduct, setSaleProduct] = useState(null);

  // Delete dialog
  const [deleteProduct, setDeleteProduct] = useState(null);

  // Fetch stats
  const fetchStats = useCallback(async () => {
    try {
      const data = await api('/products/stats');
      const map = { total: data.total, available: 0, sold: 0, returned: 0 };
      if (data.stats) {
        data.stats.forEach((s) => {
          if (map.hasOwnProperty(s.status)) map[s.status] = s.count;
        });
      }
      setStats(map);
    } catch {
      // silent
    }
  }, []);

  // Fetch filter options
  useEffect(() => {
    api('/products/filters')
      .then(setFilterOptions)
      .catch(() => {});
  }, []);

  // Fetch stats on mount
  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  // Fetch products when filters or page changes
  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filters.status) params.set('status', filters.status);
      if (filters.tipi) params.set('tipi', filters.tipi);
      if (filters.cinsi) params.set('cinsi', filters.cinsi);
      if (filters.uretici) params.set('uretici', filters.uretici);
      params.set('page', page);
      params.set('limit', 50);
      const data = await api(`/products?${params.toString()}`);
      setProducts(data.data || []);
      setTotal(data.total || 0);
      setTotalPages(data.totalPages || 1);
    } catch (err) {
      showToast(err.message || 'Failed to fetch products', 'error');
    } finally {
      setLoading(false);
    }
  }, [filters, page, showToast]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  // Reset page when filters change
  const updateFilter = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setPage(1);
  };

  // Client-side search
  const filtered = useMemo(() => {
    if (!searchTerm.trim()) return products;
    const term = searchTerm.toLowerCase();
    return products.filter(
      (p) =>
        (p.barkod && p.barkod.toLowerCase().includes(term)) ||
        (p.barcode && p.barcode.toLowerCase().includes(term)) ||
        (p.model && p.model.toLowerCase().includes(term))
    );
  }, [products, searchTerm]);

  // Client-side sort
  const sorted = useMemo(() => {
    if (!sortCol) return filtered;
    return [...filtered].sort((a, b) => {
      let aVal = a[sortCol] ?? '';
      let bVal = b[sortCol] ?? '';
      if (typeof aVal === 'number' && typeof bVal === 'number') {
        return sortDir === 'asc' ? aVal - bVal : bVal - aVal;
      }
      aVal = String(aVal).toLowerCase();
      bVal = String(bVal).toLowerCase();
      if (aVal < bVal) return sortDir === 'asc' ? -1 : 1;
      if (aVal > bVal) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });
  }, [filtered, sortCol, sortDir]);

  const toggleSort = (col) => {
    if (sortCol === col) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortCol(col);
      setSortDir('asc');
    }
  };

  const SortIcon = ({ col }) => {
    if (sortCol !== col) return <ArrowUpDown size={12} className="text-text3" />;
    return sortDir === 'asc' ? (
      <ArrowUp size={12} className="text-accent" />
    ) : (
      <ArrowDown size={12} className="text-accent" />
    );
  };

  const handleSold = () => {
    setSaleProduct(null);
    fetchProducts();
    fetchStats();
  };

  const handleDelete = async () => {
    if (!deleteProduct) return;
    try {
      await api(`/products/${deleteProduct.id}`, { method: 'DELETE' });
      showToast('Product deleted', 'success');
      setDeleteProduct(null);
      fetchProducts();
      fetchStats();
    } catch (err) {
      showToast(err.message || 'Failed to delete product', 'error');
    }
  };

  const statCards = [
    { label: 'Total', value: stats.total, color: 'text-text' },
    { label: 'Available', value: stats.available, color: 'text-accent2' },
    { label: 'Sold', value: stats.sold, color: 'text-accent3' },
    { label: 'Returned', value: stats.returned, color: 'text-amber-400' },
  ];

  const columns = [
    { key: 'barkod', label: 'Barcode' },
    { key: 'model', label: 'Model' },
    { key: 'tipi', label: 'Tipi' },
    { key: 'cinsi', label: 'Cinsi' },
    { key: 'uretici', label: 'Uretici' },
    { key: 'sa_fiyati', label: 'SA Fiyati' },
    { key: 'satis_fiyati', label: 'Satis Fiyati' },
    { key: 'satin_alma_tipi', label: 'SA Tipi' },
    { key: 'tarih', label: 'Tarih' },
    { key: 'status', label: 'Status' },
  ];

  return (
    <div className="p-4 md:p-6 space-y-5">
      {/* Page header */}
      <div className="flex items-center gap-3">
        <Package size={24} className="text-accent" />
        <h1 className="text-xl font-bold text-text">Stock</h1>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {statCards.map((card) => (
          <div
            key={card.label}
            className="bg-surface border border-border rounded-xl p-4"
          >
            <p className="text-xs text-text2 mb-1">{card.label}</p>
            <p className={`text-2xl font-bold font-mono ${card.color}`}>{card.value}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 items-center">
        <select
          value={filters.status}
          onChange={(e) => updateFilter('status', e.target.value)}
          className="px-3 py-2 rounded-lg bg-surface2 border border-border text-text text-sm focus:outline-none focus:border-accent/50"
        >
          <option value="">All Status</option>
          <option value="available">Available</option>
          <option value="sold">Sold</option>
          <option value="returned">Returned</option>
        </select>

        <select
          value={filters.tipi}
          onChange={(e) => updateFilter('tipi', e.target.value)}
          className="px-3 py-2 rounded-lg bg-surface2 border border-border text-text text-sm focus:outline-none focus:border-accent/50"
        >
          <option value="">All Tipi</option>
          {filterOptions.tipi.map((v) => (
            <option key={v} value={v}>{v}</option>
          ))}
        </select>

        <select
          value={filters.cinsi}
          onChange={(e) => updateFilter('cinsi', e.target.value)}
          className="px-3 py-2 rounded-lg bg-surface2 border border-border text-text text-sm focus:outline-none focus:border-accent/50"
        >
          <option value="">All Cinsi</option>
          {filterOptions.cinsi.map((v) => (
            <option key={v} value={v}>{v}</option>
          ))}
        </select>

        <select
          value={filters.uretici}
          onChange={(e) => updateFilter('uretici', e.target.value)}
          className="px-3 py-2 rounded-lg bg-surface2 border border-border text-text text-sm focus:outline-none focus:border-accent/50"
        >
          <option value="">All Uretici</option>
          {filterOptions.uretici.map((v) => (
            <option key={v} value={v}>{v}</option>
          ))}
        </select>

        <div className="relative flex-1 min-w-[200px]">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-text3" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search barcode or model..."
            className="w-full pl-9 pr-3 py-2 rounded-lg bg-surface2 border border-border text-text text-sm placeholder:text-text3 focus:outline-none focus:border-accent/50"
          />
        </div>
      </div>

      {/* Table */}
      {loading ? (
        <LoadingSkeleton rows={8} columns={10} />
      ) : sorted.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <Upload size={48} className="text-text3 mb-4" />
          <p className="text-text2 text-lg mb-1">No products found</p>
          <p className="text-text3 text-sm">
            Import products via CSV to get started
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-surface2">
                {columns.map((col) => (
                  <th
                    key={col.key}
                    onClick={() => toggleSort(col.key)}
                    className="px-3 py-3 text-left text-xs font-medium text-text2 cursor-pointer hover:text-text select-none whitespace-nowrap"
                  >
                    <span className="inline-flex items-center gap-1">
                      {col.label}
                      <SortIcon col={col.key} />
                    </span>
                  </th>
                ))}
                <th className="px-3 py-3 text-left text-xs font-medium text-text2 whitespace-nowrap">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {sorted.map((p) => (
                <tr
                  key={p.id}
                  className="hover:bg-surface2/50 transition-colors"
                >
                  <td className="px-3 py-2.5 font-mono text-xs text-text whitespace-nowrap">
                    {p.barkod || p.barcode}
                  </td>
                  <td className="px-3 py-2.5 text-text whitespace-nowrap">{p.model || '-'}</td>
                  <td className="px-3 py-2.5 text-text2 whitespace-nowrap">{p.tipi || '-'}</td>
                  <td className="px-3 py-2.5 text-text2 whitespace-nowrap">{p.cinsi || '-'}</td>
                  <td className="px-3 py-2.5 text-text2 whitespace-nowrap">{p.uretici || '-'}</td>
                  <td className="px-3 py-2.5 text-text2 font-mono whitespace-nowrap">
                    {formatCurrency(p.sa_fiyati)}
                  </td>
                  <td className="px-3 py-2.5 text-accent font-mono whitespace-nowrap">
                    {formatCurrency(p.satis_fiyati)}
                  </td>
                  <td className="px-3 py-2.5 text-text2 whitespace-nowrap">
                    {p.satin_alma_tipi || '-'}
                  </td>
                  <td className="px-3 py-2.5 text-text2 whitespace-nowrap">
                    {formatDate(p.tarih)}
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <StatusBadge status={p.status} />
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <div className="flex items-center gap-1.5">
                      {(p.status === 'available' || p.status === 'returned') && (
                        <button
                          onClick={() => setSaleProduct(p)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-accent/10 text-accent text-xs font-medium hover:bg-accent/20 transition-colors"
                        >
                          <ShoppingCart size={12} />
                          Sell
                        </button>
                      )}
                      <button
                        onClick={() => setDeleteProduct(p)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-accent3/10 text-accent3 text-xs font-medium hover:bg-accent3/20 transition-colors"
                        title="Delete product"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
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

      {/* Info */}
      {!loading && total > 0 && (
        <p className="text-xs text-text3 text-center">
          Showing {sorted.length} of {total} products
        </p>
      )}

      {/* Sale Modal */}
      <SaleModal
        open={!!saleProduct}
        product={saleProduct}
        onClose={() => setSaleProduct(null)}
        onSold={handleSold}
      />

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={!!deleteProduct}
        title="Delete Product"
        message={`Are you sure you want to delete "${deleteProduct?.model || deleteProduct?.barcode || 'this product'}"? This cannot be undone.`}
        confirmText="Delete"
        danger
        onConfirm={handleDelete}
        onCancel={() => setDeleteProduct(null)}
      />
    </div>
  );
}
