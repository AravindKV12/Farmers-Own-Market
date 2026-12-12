import { useCallback, useEffect, useState } from 'react';
import {
  Search,
  Leaf,
  Calendar,
  Plus,
  Minus,
  BadgeCheck,
  Sparkles,
  Sprout,
  Loader2,
  MapPin,
  RefreshCw,
} from 'lucide-react';
import { apiRequest, formatDate, formatINR, subscribeCatalogUpdates } from '../api';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import ProduceImage from '../components/ProduceImage';
import FarmerProfileModal from '../components/FarmerProfileModal';

const CATEGORIES = ['All', 'Vegetables', 'Fruits', 'Grains', 'Dairy'];

export default function MarketplacePage({ refreshTrigger }) {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [organicOnly, setOrganicOnly] = useState(false);
  const [selectedFarmerId, setSelectedFarmerId] = useState(null);
  const [quantities, setQuantities] = useState({});

  const { user } = useAuth();
  const { addItem } = useCart();
  const { showToast } = useToast();

  const fetchProducts = useCallback(
    async ({ silent = false } = {}) => {
      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      try {
        const params = new URLSearchParams();
        if (search.trim()) params.set('search', search.trim());
        if (category !== 'All') params.set('category', category);
        if (organicOnly) params.set('organic', 'true');

        const query = params.toString();
        const data = await apiRequest(`/products${query ? `?${query}` : ''}`);
        setProducts(data.products || []);
      } catch (err) {
        if (!silent) showToast(err.message, 'error');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [search, category, organicOnly, showToast]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchProducts();
    }, 180);
    return () => clearTimeout(timer);
  }, [fetchProducts, refreshTrigger]);

  useEffect(() => {
    const unsubscribe = subscribeCatalogUpdates(() => {
      fetchProducts({ silent: true });
    });

    const handleFocus = () => {
      fetchProducts({ silent: true });
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        fetchProducts({ silent: true });
      }
    };

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);

    const intervalId = setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchProducts({ silent: true });
      }
    }, 10000);

    return () => {
      unsubscribe();
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
      clearInterval(intervalId);
    };
  }, [fetchProducts]);

  const getQty = (product) => {
    if (product.stock_kg <= 0) return 0;
    const saved = quantities[product.id];
    const base = saved ?? Math.min(1, product.stock_kg);
    return Math.min(product.stock_kg, Math.max(0.5, base));
  };

  const adjustQty = (product, delta) => {
    const current = getQty(product);
    const next = Math.round((current + delta) * 10) / 10;
    if (next < 0.5 || next > product.stock_kg) return;
    setQuantities((prev) => ({ ...prev, [product.id]: next }));
  };

  const handleAddToCart = (product) => {
    const qty = getQty(product);
    if (qty <= 0) return;
    addItem(product, qty);
    const fullPrice = formatINR(qty * product.price_per_kg);
    showToast(`Added ${qty} kg of ${product.name} (${fullPrice}) to your basket.`);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#1B4332] via-[#24553F] to-[#2D6A4F] text-white p-7 sm:p-10 shadow-lg">
        <div className="relative z-10 max-w-2xl space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur-xs text-[#D8F3DC] text-xs font-semibold tracking-wide">
            <Sparkles className="w-3.5 h-3.5" />
            {user?.role === 'customer'
              ? `Welcome, ${user.name} · Fresh Farm Marketplace`
              : '100% Direct From Local Farmers · Zero Middlemen'}
          </div>
          <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-bold leading-tight">
            Fresh Harvests, Straight From the Soil to Your Kitchen.
          </h1>
          <p className="text-[#E8F5E9]/90 text-sm sm:text-base leading-relaxed">
            Every rupee goes directly to verified local growers. Browse morning-picked vegetables,
            tree-ripened fruits, heritage grains, and farm-fresh A2 dairy.
          </p>
          <div className="flex flex-wrap gap-3 pt-1 text-xs font-semibold text-[#D8F3DC]">
            <span className="px-3 py-1.5 rounded-lg bg-white/10">Harvested Within 24–48 hrs</span>
            <span className="px-3 py-1.5 rounded-lg bg-white/10">Transparent ₹/kg Pricing</span>
            <span className="px-3 py-1.5 rounded-lg bg-white/10">UPI & Cash on Delivery</span>
          </div>
        </div>
        <Sprout className="hidden lg:block absolute -right-8 -bottom-10 w-64 h-64 text-white/10 rotate-12 pointer-events-none" />
      </section>

      {/* Search & Filter Controls */}
      <section className="space-y-4">
        <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          {/* Search Input */}
          <div className="relative flex-1 max-w-lg">
            <Search className="w-4 h-4 text-[#52796F] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tomatoes, mangoes, millets, or farm name..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-[#DCD4C0] text-sm text-[#1F2D24] placeholder:text-[#8C9990] focus:outline-none focus:border-[#2D6A4F] shadow-xs"
            />
          </div>

          <div className="flex items-center gap-2.5">
            {/* Organic Filter Toggle */}
            <button
              type="button"
              onClick={() => setOrganicOnly((v) => !v)}
              className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-semibold transition-all cursor-pointer ${
                organicOnly
                  ? 'bg-[#1B4332] border-[#1B4332] text-white shadow-xs'
                  : 'bg-white border-[#DCD4C0] text-[#344E41] hover:bg-[#EFE9DA]'
              }`}
            >
              <Leaf className="w-4 h-4" />
              Organic Only
            </button>

            <button
              type="button"
              onClick={() => fetchProducts({ silent: true })}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white border border-[#DCD4C0] text-sm font-semibold text-[#1B4332] hover:bg-[#EFE9DA] transition-colors cursor-pointer"
              title="Refresh latest farm listings"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex flex-wrap items-center gap-2">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-4 py-2 rounded-full text-sm font-semibold transition-all cursor-pointer ${
                category === cat
                  ? 'bg-[#1B4332] text-white shadow-xs'
                  : 'bg-white border border-[#E6E0D0] text-[#344E41] hover:bg-[#EFE9DA]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </section>

      {/* Produce Grid */}
      {loading ? (
        <div className="py-16 flex items-center justify-center gap-2.5 text-[#2D6A4F]">
          <Loader2 className="w-6 h-6 animate-spin" />
          <span className="text-sm font-medium">Loading fresh farm produce...</span>
        </div>
      ) : products.length === 0 ? (
        <div className="bg-white border border-[#E6E0D0] rounded-2xl p-12 text-center space-y-2">
          <Sprout className="w-10 h-10 text-[#52796F] mx-auto opacity-70" />
          <h3 className="font-display text-lg font-bold text-[#1B4332]">No matching produce found</h3>
          <p className="text-sm text-[#52796F]">
            Try clearing your search query or switching category filters.
          </p>
        </div>
      ) : (
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {products.map((product) => {
            const outOfStock = product.stock_kg <= 0;
            return (
              <article
                key={product.id}
                className="bg-white border border-[#E6E0D0] rounded-2xl overflow-hidden shadow-xs hover:shadow-md transition-shadow flex flex-col"
              >
                <div className="relative">
                  <ProduceImage
                    src={product.image_url}
                    alt={product.name}
                    category={product.category}
                    className="w-full h-48 object-cover"
                  />
                  <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                    <span className="px-2.5 py-1 rounded-full bg-[#FAF7F0]/95 text-[#1B4332] text-[11px] font-bold shadow-xs">
                      {product.category}
                    </span>
                    {product.is_organic === 1 && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#1B4332]/95 text-[#D8F3DC] text-[11px] font-bold shadow-xs">
                        <Leaf className="w-3 h-3" />
                        Organic
                      </span>
                    )}
                  </div>
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-bold text-base text-[#1B4332] leading-snug">
                        {product.name}
                      </h3>
                      <span className="font-bold text-base text-[#1B4332] shrink-0">
                        {formatINR(product.price_per_kg)}
                        <span className="text-xs font-medium text-[#52796F]">/kg</span>
                      </span>
                    </div>

                    {product.description && (
                      <p className="text-xs text-[#52796F] line-clamp-2 leading-relaxed">
                        {product.description}
                      </p>
                    )}

                    {/* Clickable Farmer Link */}
                    <button
                      type="button"
                      onClick={() => setSelectedFarmerId(product.farmer_id)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2D6A4F] hover:text-[#1B4332] hover:underline pt-1 cursor-pointer text-left"
                    >
                      <span>{product.farmer_name}</span>
                      {product.farmer_verified === 1 && (
                        <BadgeCheck className="w-3.5 h-3.5 text-[#2D6A4F] shrink-0" title="Verified Farmer" />
                      )}
                      <span className="text-[#8C9990] font-normal inline-flex items-center gap-0.5">
                        · <MapPin className="w-3 h-3" /> {product.farmer_location?.split(',')[0]}
                      </span>
                    </button>
                  </div>

                  <div className="pt-2 border-t border-[#F2ECE0] space-y-3">
                    <div className="flex items-center justify-between text-xs text-[#52796F]">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" />
                        {formatDate(product.harvest_date)}
                      </span>
                      <span
                        className={`font-semibold ${
                          outOfStock ? 'text-red-600' : 'text-[#2D6A4F]'
                        }`}
                      >
                        {outOfStock ? 'Sold Out' : `${product.stock_kg} kg left`}
                      </span>
                    </div>

                    {!outOfStock && (() => {
                      const selectedQty = getQty(product);
                      const fullItemPrice = selectedQty * product.price_per_kg;
                      return (
                        <div className="flex items-center justify-between gap-2 bg-[#FAF7F0] border border-[#E6E0D0] rounded-xl px-2.5 py-1.5">
                          <div className="inline-flex items-center rounded-lg border border-[#DCD4C0] bg-white">
                            <button
                              type="button"
                              onClick={() => adjustQty(product, -0.5)}
                              disabled={selectedQty <= 0.5}
                              className="p-1.5 hover:bg-[#EFE9DA] disabled:opacity-40 rounded-l-lg text-[#1B4332] cursor-pointer"
                              aria-label={`Decrease ${product.name} quantity`}
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="px-2 text-xs font-bold text-[#1B4332]">
                              {selectedQty} kg
                            </span>
                            <button
                              type="button"
                              onClick={() => adjustQty(product, 0.5)}
                              disabled={selectedQty >= product.stock_kg}
                              className="p-1.5 hover:bg-[#EFE9DA] disabled:opacity-40 rounded-r-lg text-[#1B4332] cursor-pointer"
                              aria-label={`Increase ${product.name} quantity`}
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                          <div className="text-right">
                            <span className="text-[10px] text-[#52796F] block leading-none">
                              Full Price
                            </span>
                            <span className="text-sm font-bold text-[#1B4332]">
                              {formatINR(fullItemPrice)}
                            </span>
                          </div>
                        </div>
                      );
                    })()}

                    <button
                      type="button"
                      disabled={outOfStock}
                      onClick={() => handleAddToCart(product)}
                      className="w-full py-2.5 px-4 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] disabled:bg-gray-200 disabled:text-gray-500 text-white text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:cursor-not-allowed"
                    >
                      <Plus className="w-4 h-4" />
                      {outOfStock
                        ? 'Out of Stock'
                        : `Add to Cart · ${formatINR(getQty(product) * product.price_per_kg)}`}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {/* Farmer Profile Modal */}
      <FarmerProfileModal
        farmerId={selectedFarmerId}
        onClose={() => setSelectedFarmerId(null)}
      />
    </div>
  );
}
