import { useEffect, useState } from 'react';
import { X, MapPin, BadgeCheck, Clock, Phone, Leaf, Plus, Loader2 } from 'lucide-react';
import { apiRequest, formatDate, formatINR } from '../api';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import ProduceImage from './ProduceImage';

export default function FarmerProfileModal({ farmerId, onClose }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const { addItem } = useCart();
  const { showToast } = useToast();

  useEffect(() => {
    if (!farmerId) return;
    let active = true;
    setLoading(true);
    setError('');

    apiRequest(`/farmers/${farmerId}`)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [farmerId]);

  if (!farmerId) return null;

  const handleAdd = (product) => {
    addItem(product, 1);
    showToast(`Added 1 kg of ${product.name} to cart.`);
  };

  return (
    <div
      className="fixed inset-0 z-40 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-[#FAF7F0] border border-[#E6E0D0] rounded-2xl max-w-3xl w-full max-h-[88vh] overflow-hidden shadow-2xl flex flex-col animate-fade-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 bg-[#1B4332] text-white flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-wider text-[#B7E4C7] font-semibold">
              Farm Profile
            </p>
            <h2 className="text-xl font-bold">
              {data?.farmer?.farm_name || 'Loading Farm...'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-white/15 transition-colors cursor-pointer"
            aria-label="Close farmer profile"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-6">
          {loading ? (
            <div className="py-14 flex items-center justify-center gap-2 text-[#2D6A4F]">
              <Loader2 className="w-5 h-5 animate-spin" />
              <span className="text-sm font-medium">Loading farmer profile...</span>
            </div>
          ) : error ? (
            <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
              {error}
            </div>
          ) : (
            <>
              {/* Farmer Bio Card */}
              <div className="bg-white rounded-2xl border border-[#E6E0D0] p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-lg font-bold text-[#1B4332]">
                        {data.farmer.name}
                      </h3>
                      {data.farmer.verified ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#D8F3DC] text-[#1B4332]">
                          <BadgeCheck className="w-3.5 h-3.5" />
                          Verified Farm
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800">
                          <Clock className="w-3.5 h-3.5" />
                          Pending Verification
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-4 mt-1.5 text-xs text-[#52796F] font-medium">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5" />
                        {data.farmer.location}
                      </span>
                      {data.farmer.phone && (
                        <span className="inline-flex items-center gap-1">
                          <Phone className="w-3.5 h-3.5" />
                          {data.farmer.phone}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <p className="text-sm text-[#344E41] leading-relaxed">
                  {data.farmer.bio || 'Local grower committed to fresh, direct-to-table harvests.'}
                </p>
              </div>

              {/* Farmer Produce List */}
              <div>
                <h4 className="text-sm font-bold uppercase tracking-wider text-[#52796F] mb-3">
                  Available Harvest ({data.products.length})
                </h4>
                {data.products.length === 0 ? (
                  <p className="text-sm text-[#52796F] bg-white border border-[#E6E0D0] rounded-xl p-6 text-center">
                    No produce listed by this farmer right now.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {data.products.map((product) => (
                      <div
                        key={product.id}
                        className="bg-white border border-[#E6E0D0] rounded-xl overflow-hidden flex gap-3 p-3"
                      >
                        <ProduceImage
                          src={product.image_url}
                          alt={product.name}
                          category={product.category}
                          className="w-24 h-24 rounded-lg object-cover shrink-0"
                        />
                        <div className="flex-1 min-w-0 flex flex-col justify-between">
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <h5 className="font-semibold text-sm text-[#1B4332] truncate">
                                {product.name}
                              </h5>
                              {product.is_organic === 1 && (
                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#D8F3DC] text-[#1B4332] text-[10px] font-bold shrink-0">
                                  <Leaf className="w-2.5 h-2.5" />
                                  Organic
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-[#52796F] mt-0.5">
                              Harvested {formatDate(product.harvest_date)} · {product.stock_kg} kg left
                            </p>
                          </div>

                          <div className="flex items-center justify-between mt-2">
                            <span className="font-bold text-sm text-[#1B4332]">
                              {formatINR(product.price_per_kg)}/kg
                            </span>
                            <button
                              type="button"
                              disabled={product.stock_kg <= 0}
                              onClick={() => handleAdd(product)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#1B4332] hover:bg-[#2D6A4F] disabled:bg-gray-300 text-white text-xs font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              Add
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
