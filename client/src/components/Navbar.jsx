import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Sprout,
  ShoppingBag,
  PackageCheck,
  Tractor,
  ShieldCheck,
  LogOut,
  LogIn,
  Menu,
  X,
  CreditCard,
} from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const { totalItems, setIsCartOpen } = useCart();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLogout = () => {
    logout();
    showToast('Signed out successfully.', 'info');
    setMobileMenuOpen(false);
    navigate('/');
  };

  const navLinkClass = ({ isActive }) =>
    `flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
      isActive
        ? 'bg-[#D8F3DC] text-[#1B4332]'
        : 'text-[#344E41] hover:bg-[#EFE9DA] hover:text-[#1B4332]'
    }`;

  return (
    <header className="sticky top-0 z-30 bg-[#FAF7F0]/95 backdrop-blur-md border-b border-[#E6E0D0]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="h-16 flex items-center justify-between gap-4">
          {/* Brand Logo */}
          <Link to="/" className="flex items-center gap-2.5 group shrink-0">
            <div className="w-10 h-10 rounded-xl bg-[#1B4332] text-[#FAF7F0] flex items-center justify-center shadow-sm group-hover:bg-[#2D6A4F] transition-colors">
              <Sprout className="w-5 h-5" />
            </div>
            <div>
              <span className="font-display text-lg sm:text-xl font-bold text-[#1B4332] tracking-tight block leading-none">
                Farmers Own Market
              </span>
              <span className="text-[11px] text-[#52796F] font-medium tracking-wide hidden sm:block">
                Direct Farm-to-Kitchen
              </span>
            </div>
          </Link>

          {/* Desktop Nav */}
          <nav className="hidden md:flex items-center gap-1">
            <NavLink to="/" end className={navLinkClass}>
              Marketplace
            </NavLink>

            {user && (
              <>
                <NavLink to="/orders" className={navLinkClass}>
                  <PackageCheck className="w-4 h-4" />
                  My Orders
                </NavLink>
                <NavLink to="/payment-methods" className={navLinkClass}>
                  <CreditCard className="w-4 h-4" />
                  Payment Methods
                </NavLink>
              </>
            )}

            {user?.role === 'farmer' && (
              <NavLink to="/farmer" className={navLinkClass}>
                <Tractor className="w-4 h-4" />
                Farmer Dashboard
              </NavLink>
            )}

            {user?.role === 'admin' && (
              <NavLink to="/admin" className={navLinkClass}>
                <ShieldCheck className="w-4 h-4" />
                Admin Panel
              </NavLink>
            )}
          </nav>

          {/* Right Actions */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              className="relative flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#EFE9DA] hover:bg-[#E4DCC8] text-[#1B4332] font-semibold text-sm transition-colors cursor-pointer"
              aria-label="Open shopping cart"
            >
              <ShoppingBag className="w-4 h-4" />
              <span className="hidden sm:inline">Cart</span>
              {totalItems > 0 && (
                <span className="inline-flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full bg-[#1B4332] text-white text-xs font-bold">
                  {totalItems}
                </span>
              )}
            </button>

            {user ? (
              <div className="hidden md:flex items-center gap-2 pl-2 border-l border-[#E6E0D0]">
                <div className="text-right">
                  <div className="text-xs font-semibold text-[#1B4332] leading-tight">
                    {user.name}
                  </div>
                  <div className="text-[10px] uppercase tracking-wider font-bold text-[#40916C]">
                    {user.role}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="p-2 rounded-lg text-[#52796F] hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                  title="Sign out"
                  aria-label="Sign out"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <Link
                to="/login"
                className="hidden md:inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] text-white text-sm font-semibold transition-colors shadow-sm"
              >
                <LogIn className="w-4 h-4" />
                Login / Demo
              </Link>
            )}

            {/* Mobile Hamburger */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="md:hidden p-2 rounded-lg text-[#1B4332] hover:bg-[#EFE9DA] cursor-pointer"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden pb-4 pt-2 border-t border-[#E6E0D0] flex flex-col gap-1">
            <NavLink to="/" end className={navLinkClass} onClick={() => setMobileMenuOpen(false)}>
              Marketplace
            </NavLink>
            {user && (
              <>
                <NavLink to="/orders" className={navLinkClass} onClick={() => setMobileMenuOpen(false)}>
                  <PackageCheck className="w-4 h-4" />
                  My Orders
                </NavLink>
                <NavLink to="/payment-methods" className={navLinkClass} onClick={() => setMobileMenuOpen(false)}>
                  <CreditCard className="w-4 h-4" />
                  Payment Methods
                </NavLink>
              </>
            )}
            {user?.role === 'farmer' && (
              <NavLink to="/farmer" className={navLinkClass} onClick={() => setMobileMenuOpen(false)}>
                <Tractor className="w-4 h-4" />
                Farmer Dashboard
              </NavLink>
            )}
            {user?.role === 'admin' && (
              <NavLink to="/admin" className={navLinkClass} onClick={() => setMobileMenuOpen(false)}>
                <ShieldCheck className="w-4 h-4" />
                Admin Panel
              </NavLink>
            )}
            {user ? (
              <div className="mt-2 pt-2 border-t border-[#E6E0D0] flex items-center justify-between px-3">
                <div>
                  <div className="text-sm font-semibold text-[#1B4332]">{user.name}</div>
                  <div className="text-xs uppercase font-bold text-[#40916C]">{user.role}</div>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-50 text-red-700 text-xs font-semibold cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </button>
              </div>
            ) : (
              <Link
                to="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="mt-2 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#1B4332] text-white text-sm font-semibold"
              >
                <LogIn className="w-4 h-4" />
                Login / 1-Click Demo
              </Link>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
