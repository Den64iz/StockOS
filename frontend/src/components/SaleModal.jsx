import { useEffect, useState } from 'react';
import { X, DollarSign, Tag } from 'lucide-react';
import { api } from '../lib/api';
import { useToast } from './ToastProvider';

const currencies = ['USD', 'EUR', 'TRY'];

export default function SaleModal({ product, open, onClose, onSold }) {
  const { showToast } = useToast();
  const [shops, setShops] = useState([]);
  const [rates, setRates] = useState(null);
  const [rateError, setRateError] = useState(false);
  const [manualRate, setManualRate] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    shop_id: '',
    sold_by: '',
    sale_price: '',
    currency: 'USD',
    notes: '',
  });

  // Reset form when modal opens with new product
  useEffect(() => {
    if (open && product) {
      setForm({
        shop_id: '',
        sold_by: '',
        sale_price: product.satis_fiyati || '',
        currency: 'USD',
        notes: '',
      });
      setManualRate('');
      setRateError(false);

      // Fetch shops
      api('/shops')
        .then((data) => setShops(data))
        .catch(() => setShops([]));

      // Fetch exchange rates
      api('/exchange/rates')
        .then((data) => {
          setRates(data);
          setRateError(false);
        })
        .catch(() => {
          setRates(null);
          setRateError(true);
        });
    }
  }, [open, product]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open || !product) return null;

  const getRate = () => {
    if (form.currency === 'USD') return 1;
    if (rates && rates[form.currency]) return rates[form.currency];
    if (manualRate && Number(manualRate) > 0) return Number(manualRate);
    return null;
  };

  const rate = getRate();
  const priceUsd =
    rate && form.sale_price ? (Number(form.sale_price) / rate).toFixed(2) : null;

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async () => {
    if (!form.shop_id) {
      showToast('Please select a shop', 'warning');
      return;
    }
    if (!form.sale_price || Number(form.sale_price) <= 0) {
      showToast('Please enter a valid sale price', 'warning');
      return;
    }
    if (form.currency !== 'USD' && !rate) {
      showToast('Please enter a valid exchange rate', 'warning');
      return;
    }

    setSubmitting(true);
    try {
      await api('/sales', {
        method: 'POST',
        body: {
          product_id: product.id,
          shop_id: Number(form.shop_id),
          sold_by: form.sold_by,
          sale_price: Number(form.sale_price),
          currency: form.currency,
          sale_price_usd: form.currency === 'USD' ? Number(form.sale_price) : Number(priceUsd),
          exchange_rate: rate,
          notes: form.notes,
        },
      });
      showToast('Sale recorded successfully', 'success');
      onSold();
    } catch (err) {
      showToast(err.message || 'Failed to record sale', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[9000] flex items-center justify-center bg-black/60 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="bg-surface border border-border rounded-xl shadow-2xl w-full max-w-lg mx-4 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <h2 className="text-lg font-bold text-text flex items-center gap-2">
            <Tag size={18} className="text-accent" />
            Record Sale
          </h2>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-text3 hover:text-text hover:bg-surface2 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Product info */}
        <div className="px-6 py-4 bg-surface2/50 border-b border-border">
          <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
            <div>
              <span className="text-text3">Barcode:</span>{' '}
              <span className="text-text font-mono">{product.barkod}</span>
            </div>
            <div>
              <span className="text-text3">Model:</span>{' '}
              <span className="text-text">{product.model}</span>
            </div>
            <div>
              <span className="text-text3">Tipi:</span>{' '}
              <span className="text-text">{product.tipi}</span>
            </div>
            <div>
              <span className="text-text3">Cinsi:</span>{' '}
              <span className="text-text">{product.cinsi}</span>
            </div>
            <div className="col-span-2">
              <span className="text-text3">Suggested Price:</span>{' '}
              <span className="text-accent font-medium">
                ${product.satis_fiyati}
              </span>
            </div>
          </div>
        </div>

        {/* Form */}
        <div className="px-6 py-4 space-y-4">
          {/* Shop */}
          <div>
            <label className="block text-xs text-text2 mb-1.5">Shop</label>
            <select
              value={form.shop_id}
              onChange={(e) => updateField('shop_id', e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-surface2 border border-border text-text text-sm focus:outline-none focus:border-accent/50 transition-colors"
            >
              <option value="">Select shop...</option>
              {shops.map((shop) => (
                <option key={shop.id} value={shop.id}>
                  {shop.name}
                </option>
              ))}
            </select>
          </div>

          {/* Sold by */}
          <div>
            <label className="block text-xs text-text2 mb-1.5">Sold by</label>
            <input
              type="text"
              value={form.sold_by}
              onChange={(e) => updateField('sold_by', e.target.value)}
              placeholder="Sales person name"
              className="w-full px-3 py-2 rounded-lg bg-surface2 border border-border text-text text-sm placeholder:text-text3 focus:outline-none focus:border-accent/50 transition-colors"
            />
          </div>

          {/* Sale price + currency */}
          <div>
            <label className="block text-xs text-text2 mb-1.5">Sale Price</label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <DollarSign
                  size={14}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-text3"
                />
                <input
                  type="number"
                  value={form.sale_price}
                  onChange={(e) => updateField('sale_price', e.target.value)}
                  placeholder="0.00"
                  className="w-full pl-8 pr-3 py-2 rounded-lg bg-surface2 border border-border text-text text-sm placeholder:text-text3 focus:outline-none focus:border-accent/50 transition-colors"
                />
              </div>
              <div className="flex rounded-lg overflow-hidden border border-border">
                {currencies.map((cur) => (
                  <button
                    key={cur}
                    onClick={() => updateField('currency', cur)}
                    className={`px-3 py-2 text-xs font-medium transition-colors ${
                      form.currency === cur
                        ? 'bg-accent text-black'
                        : 'bg-surface2 text-text2 hover:bg-surface3'
                    }`}
                  >
                    {cur}
                  </button>
                ))}
              </div>
            </div>

            {/* USD conversion */}
            {form.currency !== 'USD' && form.sale_price && (
              <div className="mt-2 text-xs text-text3">
                {priceUsd ? (
                  <span>
                    ≈ <span className="text-accent2 font-medium">${priceUsd} USD</span>{' '}
                    (rate: 1 USD = {rate} {form.currency})
                  </span>
                ) : (
                  <span className="text-accent3">Enter exchange rate below</span>
                )}
              </div>
            )}
          </div>

          {/* Manual exchange rate (if API failed) */}
          {rateError && form.currency !== 'USD' && (
            <div>
              <label className="block text-xs text-text2 mb-1.5">
                Exchange Rate (1 USD = ? {form.currency})
              </label>
              <input
                type="number"
                value={manualRate}
                onChange={(e) => setManualRate(e.target.value)}
                placeholder={`e.g. ${form.currency === 'EUR' ? '0.92' : '32.50'}`}
                className="w-full px-3 py-2 rounded-lg bg-surface2 border border-border text-text text-sm placeholder:text-text3 focus:outline-none focus:border-accent/50 transition-colors"
              />
            </div>
          )}

          {/* Notes */}
          <div>
            <label className="block text-xs text-text2 mb-1.5">Notes (optional)</label>
            <textarea
              value={form.notes}
              onChange={(e) => updateField('notes', e.target.value)}
              rows={2}
              placeholder="Additional notes..."
              className="w-full px-3 py-2 rounded-lg bg-surface2 border border-border text-text text-sm placeholder:text-text3 focus:outline-none focus:border-accent/50 transition-colors resize-none"
            />
          </div>
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-3 px-6 py-4 border-t border-border">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-sm text-text2 bg-surface2 hover:bg-surface3 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={submitting}
            className="px-5 py-2 rounded-lg text-sm font-medium bg-accent text-black hover:bg-accent/80 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {submitting ? 'Recording...' : 'Confirm Sale'}
          </button>
        </div>
      </div>
    </div>
  );
}
