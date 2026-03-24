import { useEffect, useState } from 'react';
import {
  BarChart3,
  DollarSign,
  ShoppingCart,
  Package,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { api } from '../lib/api';
import LoadingSkeleton from '../components/LoadingSkeleton';

const CHART_COLORS = ['#e8ff47', '#47ffb8', '#ff6b47', '#8b5cf6', '#3b82f6'];

const formatCurrency = (v) => {
  const n = Number(v);
  return isNaN(n) ? '$0.00' : `$${n.toFixed(2)}`;
};

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload || !payload.length) return null;
  return (
    <div className="bg-surface2 border border-border rounded-lg px-3 py-2 shadow-lg">
      {label && <p className="text-xs text-text2 mb-1">{label}</p>}
      {payload.map((entry, i) => (
        <p key={i} className="text-sm font-medium" style={{ color: entry.color }}>
          {entry.name}: {typeof entry.value === 'number' ? formatCurrency(entry.value) : entry.value}
        </p>
      ))}
    </div>
  );
};

export default function DashboardPage() {
  const [salesStats, setSalesStats] = useState(null);
  const [productStats, setProductStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchAll = async () => {
      setLoading(true);
      try {
        const [sales, products] = await Promise.all([
          api('/sales/stats').catch(() => null),
          api('/products/stats').catch(() => null),
        ]);
        setSalesStats(sales);
        setProductStats(products);
      } finally {
        setLoading(false);
      }
    };
    fetchAll();
  }, []);

  if (loading) {
    return (
      <div className="p-4 md:p-6 space-y-5">
        <div className="flex items-center gap-3">
          <BarChart3 size={24} className="text-accent" />
          <h1 className="text-xl font-bold text-text">Dashboard</h1>
        </div>
        <LoadingSkeleton rows={6} columns={4} />
      </div>
    );
  }

  const totalRevenue = salesStats?.totalRevenue || 0;
  const totalSales = salesStats?.totalSales || 0;
  const availableStock =
    productStats?.stats?.find((s) => s.status === 'available')?.count || 0;
  const totalProducts = productStats?.total || 0;

  // Stock status data for donut chart
  const stockStatusData = (productStats?.stats || []).map((s) => ({
    name: s.status.charAt(0).toUpperCase() + s.status.slice(1),
    value: s.count,
  }));

  const byShop = salesStats?.byShop || [];
  const byCurrency = salesStats?.byCurrency || [];
  const byDay = salesStats?.byDay || [];
  const topModels = salesStats?.topModels || [];

  const summaryCards = [
    {
      label: 'Total Revenue',
      value: formatCurrency(totalRevenue),
      icon: DollarSign,
      color: 'text-accent2',
      bgColor: 'bg-accent2/10',
    },
    {
      label: 'Total Sales',
      value: totalSales,
      icon: ShoppingCart,
      color: 'text-accent',
      bgColor: 'bg-accent/10',
    },
    {
      label: 'Available Stock',
      value: availableStock,
      icon: Package,
      color: 'text-accent3',
      bgColor: 'bg-accent3/10',
    },
    {
      label: 'Total Products',
      value: totalProducts,
      icon: Package,
      color: 'text-[#8b5cf6]',
      bgColor: 'bg-[#8b5cf6]/10',
    },
  ];

  return (
    <div className="p-4 md:p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <BarChart3 size={24} className="text-accent" />
        <h1 className="text-xl font-bold text-text">Dashboard</h1>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {summaryCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="bg-surface border border-border rounded-xl p-4 flex items-start gap-3"
            >
              <div className={`p-2.5 rounded-lg ${card.bgColor}`}>
                <Icon size={20} className={card.color} />
              </div>
              <div>
                <p className="text-xs text-text2 mb-0.5">{card.label}</p>
                <p className={`text-xl font-bold font-mono ${card.color}`}>{card.value}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Charts grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Revenue by Shop */}
        <div className="bg-surface border border-border rounded-xl p-5">
          <h3 className="text-sm font-bold text-text mb-4">Revenue by Shop</h3>
          {byShop.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-text3 text-sm">
              No data available
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={byShop}>
                <CartesianGrid strokeDasharray="3 3" stroke="#2a2a35" />
                <XAxis
                  dataKey="shop_name"
                  tick={{ fill: '#5a5a70', fontSize: 11 }}
                  stroke="#2a2a35"
                />
                <YAxis
                  tick={{ fill: '#5a5a70', fontSize: 11 }}
                  stroke="#2a2a35"
                />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="revenue" fill="#e8ff47" radius={[4, 4, 0, 0]} name="Revenue" />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Revenue by Currency */}
        <div className="bg-surface border border-border rounded-xl p-5">
          <h3 className="text-sm font-bold text-text mb-4">Revenue by Currency</h3>
          {byCurrency.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-text3 text-sm">
              No data available
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie
                  data={byCurrency}
                  cx="50%"
                  cy="50%"
                  outerRadius={100}
                  dataKey="revenue"
                  nameKey="currency"
                  label={({ currency, percent }) =>
                    `${currency} ${(percent * 100).toFixed(0)}%`
                  }
                  labelLine={false}
                >
                  {byCurrency.map((_, i) => (
                    <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip content={<CustomTooltip />} />
                <Legend
                  wrapperStyle={{ fontSize: 12, color: '#9090a8' }}
                />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Stock Status Donut */}
        <div className="bg-surface border border-border rounded-xl p-5">
          <h3 className="text-sm font-bold text-text mb-4">Stock Status</h3>
          {stockStatusData.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-text3 text-sm">
              No data available
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie
                  data={stockStatusData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  dataKey="value"
                  nameKey="name"
                  label={({ name, value }) => `${name}: ${value}`}
                  labelLine={false}
                >
                  {stockStatusData.map((_, i) => (
                    <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip content={<CustomTooltip />} />
                <Legend
                  wrapperStyle={{ fontSize: 12, color: '#9090a8' }}
                />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Daily Sales */}
        <div className="bg-surface border border-border rounded-xl p-5">
          <h3 className="text-sm font-bold text-text mb-4">Daily Sales (Last 30 Days)</h3>
          {byDay.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-text3 text-sm">
              No data available
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <LineChart data={byDay}>
                <CartesianGrid strokeDasharray="3 3" stroke="#2a2a35" />
                <XAxis
                  dataKey="date"
                  tick={{ fill: '#5a5a70', fontSize: 10 }}
                  stroke="#2a2a35"
                />
                <YAxis
                  tick={{ fill: '#5a5a70', fontSize: 11 }}
                  stroke="#2a2a35"
                />
                <Tooltip content={<CustomTooltip />} />
                <Line
                  type="monotone"
                  dataKey="revenue"
                  stroke="#47ffb8"
                  strokeWidth={2}
                  dot={{ fill: '#47ffb8', r: 3 }}
                  name="Revenue"
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Top Models */}
      <div className="bg-surface border border-border rounded-xl p-5">
        <h3 className="text-sm font-bold text-text mb-4">Top 10 Models</h3>
        {topModels.length === 0 ? (
          <div className="py-8 text-center text-text3 text-sm">No sales data available</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="px-3 py-2 text-left text-xs font-medium text-text2">#</th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-text2">Model</th>
                  <th className="px-3 py-2 text-right text-xs font-medium text-text2">Sold</th>
                  <th className="px-3 py-2 text-right text-xs font-medium text-text2">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {topModels.slice(0, 10).map((m, i) => (
                  <tr key={i} className="hover:bg-surface2/50 transition-colors">
                    <td className="px-3 py-2.5 text-text3 font-mono text-xs">{i + 1}</td>
                    <td className="px-3 py-2.5 text-text">{m.model || '-'}</td>
                    <td className="px-3 py-2.5 text-right text-text2 font-mono">{m.count}</td>
                    <td className="px-3 py-2.5 text-right text-accent font-mono">
                      {formatCurrency(m.revenue)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
