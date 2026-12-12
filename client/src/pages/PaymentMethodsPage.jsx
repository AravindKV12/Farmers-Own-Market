import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CreditCard,
  Smartphone,
  ShieldCheck,
  Trash2,
  Star,
  Plus,
  Loader2,
  ArrowRight,
  Lock,
} from 'lucide-react';
import { apiRequest } from '../api';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import PaymentMethodForm from '../components/PaymentMethodForm';

export default function PaymentMethodsPage() {
  const { user } = useAuth();
  const { totalItems } = useCart();
  const { showToast } = useToast();

  const [methods, setMethods] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadMethods = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const data = await apiRequest('/payments/methods');
      setMethods(data.methods || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [user, showToast]);

  useEffect(() => {
    loadMethods();
  }, [loadMethods]);

  if (!user) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <CreditCard className="w-12 h-12 text-[#2D6A4F] mx-auto" />
        <h1 className="font-display text-2xl font-bold text-[#1B4332]">
          Sign in to manage payment methods
        </h1>
        <p className="text-sm text-[#52796F]">
          Add and manage your UPI IDs, Debit Cards, and Credit Cards securely.
        </p>
        <Link
          to="/login"
          className="inline-flex px-5 py-2.5 rounded-xl bg-[#1B4332] text-white text-sm font-semibold"
        >
          Go to Login
        </Link>
      </div>
    );
  }

  const handleAddMethod = async (payload) => {
    setSaving(true);
    try {
      const data = await apiRequest('/payments/methods', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      await loadMethods();
      showToast(`Saved ${data.method.masked_identifier} securely.`);
    } finally {
      setSaving(false);
    }
  };

  const handleSetDefault = async (methodId) => {
    try {
      await apiRequest(`/payments/methods/${methodId}/default`, { method: 'PATCH' });
      setMethods((prev) =>
        prev.map((m) => ({ ...m, is_default: m.id === methodId ? 1 : 0 }))
      );
      showToast('Default payment method updated.');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDelete = async (method) => {
    if (!window.confirm(`Remove "${method.masked_identifier}"?`)) return;
    try {
      await apiRequest(`/payments/methods/${method.id}`, { method: 'DELETE' });
      await loadMethods();
      showToast('Payment method removed.', 'info');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#D8F3DC] text-[#1B4332] text-xs font-bold mb-2">
            <ShieldCheck className="w-3.5 h-3.5" />
            Tokenized Sandbox Vault
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1B4332]">
            Add & Manage Payment Methods
          </h1>
          <p className="text-sm text-[#52796F] mt-1">
            Securely save UPI IDs, Debit Cards, and Credit Cards. Raw card numbers, CVV, and UPI PINs are never stored.
          </p>
        </div>

        {totalItems > 0 && (
          <Link
            to="/checkout"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] text-white text-sm font-semibold shadow-sm transition-colors"
          >
            Proceed to Checkout ({totalItems})
            <ArrowRight className="w-4 h-4" />
          </Link>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Add Payment Method Form */}
        <section className="lg:col-span-7 bg-white border border-[#E6E0D0] rounded-3xl p-6 sm:p-8 shadow-xs space-y-5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#D8F3DC] text-[#1B4332] flex items-center justify-center">
              <Plus className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-[#1B4332]">
                Add Payment Method
              </h2>
              <p className="text-xs text-[#52796F]">
                Supports UPI, Debit Cards, and Credit Cards
              </p>
            </div>
          </div>

          <PaymentMethodForm
            submitting={saving}
            submitLabel="Tokenize & Save Method"
            onSubmit={handleAddMethod}
          />
        </section>

        {/* Saved Payment Methods List */}
        <section className="lg:col-span-5 space-y-4">
          <div className="bg-white border border-[#E6E0D0] rounded-3xl p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-[#1B4332]">
                Saved Methods ({methods.length})
              </h2>
              <Lock className="w-4 h-4 text-[#2D6A4F]" />
            </div>

            {loading ? (
              <div className="py-10 flex items-center justify-center gap-2 text-[#2D6A4F]">
                <Loader2 className="w-5 h-5 animate-spin" />
                <span className="text-sm font-medium">Loading saved methods...</span>
              </div>
            ) : methods.length === 0 ? (
              <div className="p-6 rounded-2xl bg-[#FAF7F0] border border-[#E6E0D0] text-center space-y-1">
                <p className="text-sm font-semibold text-[#1B4332]">No saved payment methods</p>
                <p className="text-xs text-[#52796F]">
                  Add a UPI ID or card on the left for faster direct-farm checkouts.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {methods.map((method) => {
                  const isUpi = method.method_type === 'UPI';
                  const Icon = isUpi ? Smartphone : CreditCard;
                  return (
                    <div
                      key={method.id}
                      className={`p-4 rounded-2xl border transition-colors ${
                        method.is_default === 1
                          ? 'bg-[#F2FBF4] border-[#40916C]'
                          : 'bg-[#FAF7F0] border-[#E6E0D0]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                          <div className="w-9 h-9 rounded-xl bg-white border border-[#E6E0D0] text-[#1B4332] flex items-center justify-center shrink-0">
                            <Icon className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-bold text-sm text-[#1B4332]">
                                {method.masked_identifier}
                              </span>
                              {method.is_default === 1 && (
                                <span className="px-2 py-0.5 rounded-full bg-[#1B4332] text-white text-[10px] font-bold">
                                  Default
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-[#52796F] mt-0.5">
                              {method.holder_name}
                              {method.expiry_month && method.expiry_year
                                ? ` · Exp ${String(method.expiry_month).padStart(2, '0')}/${String(
                                    method.expiry_year
                                  ).slice(-2)}`
                                : ''}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleDelete(method)}
                          className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                          title="Remove payment method"
                          aria-label={`Remove ${method.masked_identifier}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      {method.is_default !== 1 && (
                        <div className="mt-3 pt-2.5 border-t border-[#E6E0D0] flex justify-end">
                          <button
                            type="button"
                            onClick={() => handleSetDefault(method.id)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#2D6A4F] hover:text-[#1B4332] cursor-pointer"
                          >
                            <Star className="w-3.5 h-3.5" />
                            Set as Default
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
