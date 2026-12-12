import { Link, useNavigate } from 'react-router-dom';
import {
  X,
  ShoppingBag,
  Plus,
  Minus,
  Trash2,
  ArrowRight,
  ShieldCheck,
  CreditCard,
} from 'lucide-react';
import { formatINR } from '../api';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import ProduceImage from './ProduceImage';

export default function CartDrawer() {
  const {
    items,
    isCartOpen,
    setIsCartOpen,
    updateQuantity,
    removeItem,
    totalAmount,
  } = useCart();
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  if (!isCartOpen) return null;

  const handleProceedToCheckout = () => {
    setIsCartOpen(false);
    if (!user) {
      showToast('Please sign in or use 1-Click Demo Login to proceed to checkout.', 'info');
      navigate('/login');
      return;
    }
    navigate('/checkout');
  };

  return (
    <div
      className="fixed inset-0 z-40 bg-black/45 backdrop-blur-xs flex justify-end"
      onClick={() => setIsCartOpen(false)}
    >
      <aside
        className="w-full max-w-md bg-[#FAF7F0] h-full shadow-2xl border-l border-[#E6E0D0] flex flex-col animate-slide-in-right"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 bg-[#1B4332] text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-[#B7E4C7]" />
            <h2 className="text-lg font-bold">Your Harvest Basket</h2>
          </div>
          <button
            type="button"
            onClick={() => setIsCartOpen(false)}
            className="p-1.5 rounded-lg hover:bg-white/15 transition-colors cursor-pointer"
            aria-label="Close cart"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Cart Content */}
        {items.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <div className="w-16 h-16 rounded-2xl bg-[#EFE9DA] text-[#2D6A4F] flex items-center justify-center mb-4">
              <ShoppingBag className="w-8 h-8" />
            </div>
            <h3 className="font-display text-lg font-bold text-[#1B4332]">
              Your basket is empty
            </h3>
            <p className="text-sm text-[#52796F] mt-1 max-w-xs">
              Browse fresh vegetables, fruits, grains, and dairy straight from local farms.
            </p>
            <button
              type="button"
              onClick={() => setIsCartOpen(false)}
              className="mt-5 px-5 py-2.5 rounded-xl bg-[#1B4332] text-white text-sm font-semibold hover:bg-[#2D6A4F] transition-colors cursor-pointer"
            >
              Explore Marketplace
            </button>
          </div>
        ) : (
          <div className="flex-1 flex flex-col overflow-hidden">
            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="bg-white border border-[#E6E0D0] rounded-xl p-3 flex gap-3"
                >
                  <ProduceImage
                    src={item.image_url}
                    alt={item.name}
                    category={item.category}
                    className="w-16 h-16 rounded-lg object-cover shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="font-semibold text-sm text-[#1B4332] truncate">
                          {item.name}
                        </h4>
                        <p className="text-xs text-[#52796F] truncate">
                          {item.farm_name || item.farmer_name} · {formatINR(item.price_per_kg)}/kg
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        className="text-gray-400 hover:text-red-600 transition-colors cursor-pointer"
                        aria-label={`Remove ${item.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between mt-2.5">
                      <div className="inline-flex items-center rounded-lg border border-[#E6E0D0] bg-[#FAF7F0]">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, -0.5)}
                          className="p-1.5 hover:bg-[#EFE9DA] rounded-l-lg text-[#1B4332] cursor-pointer"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="px-2.5 text-xs font-bold text-[#1B4332]">
                          {item.quantity} kg
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, 0.5)}
                          disabled={item.quantity >= item.stock_kg}
                          className="p-1.5 hover:bg-[#EFE9DA] disabled:opacity-40 rounded-r-lg text-[#1B4332] cursor-pointer"
                          aria-label="Increase quantity"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="text-right">
                        <span className="text-[10px] text-[#52796F] block leading-none">
                          Full Price
                        </span>
                        <span className="font-bold text-sm text-[#1B4332]">
                          {formatINR(item.quantity * item.price_per_kg)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Footer Checkout CTA */}
            <div className="p-5 bg-white border-t border-[#E6E0D0] space-y-3">
              <div className="flex items-center justify-between text-xs text-[#2D6A4F] bg-[#E8F5E9] px-3 py-2 rounded-xl font-medium">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  Supports UPI, Debit/Credit Cards & COD
                </span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-[#52796F]">Middleman Fee</span>
                <span className="font-semibold text-[#2D6A4F]">₹0 (Direct from Farm)</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-base font-bold text-[#1B4332]">Total Payable</span>
                <span className="text-xl font-bold text-[#1B4332]">{formatINR(totalAmount)}</span>
              </div>
              <button
                type="button"
                onClick={handleProceedToCheckout}
                className="w-full py-3 px-4 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
              >
                {user ? 'Proceed to Secure Checkout' : 'Sign In to Checkout'}
                <ArrowRight className="w-4 h-4" />
              </button>
              {user && (
                <Link
                  to="/payment-methods"
                  onClick={() => setIsCartOpen(false)}
                  className="w-full py-2 px-3 rounded-xl border border-[#DCD4C0] hover:bg-[#FAF7F0] text-[#1B4332] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  Manage Saved Payment Methods
                </Link>
              )}
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
