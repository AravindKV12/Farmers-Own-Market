import { useState } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { ToastProvider } from './context/ToastContext';
import Navbar from './components/Navbar';
import CartDrawer from './components/CartDrawer';
import MarketplacePage from './pages/MarketplacePage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import MyOrdersPage from './pages/MyOrdersPage';
import FarmerDashboardPage from './pages/FarmerDashboardPage';
import AdminPanelPage from './pages/AdminPanelPage';
import PaymentMethodsPage from './pages/PaymentMethodsPage';
import CheckoutPage from './pages/CheckoutPage';

function AppShell() {
  const [marketplaceRefresh, setMarketplaceRefresh] = useState(0);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F0] text-[#1F2D24]">
      <Navbar />
      <main className="flex-1">
        <Routes>
          <Route
            path="/"
            element={<MarketplacePage refreshTrigger={marketplaceRefresh} />}
          />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/orders" element={<MyOrdersPage />} />
          <Route path="/payment-methods" element={<PaymentMethodsPage />} />
          <Route
            path="/checkout"
            element={
              <CheckoutPage onOrderSuccess={() => setMarketplaceRefresh((n) => n + 1)} />
            }
          />
          <Route
            path="/farmer"
            element={
              <FarmerDashboardPage
                onProductsChanged={() => setMarketplaceRefresh((n) => n + 1)}
              />
            }
          />
          <Route path="/admin" element={<AdminPanelPage />} />
        </Routes>
      </main>
      <footer className="border-t border-[#E6E0D0] bg-[#F4EFE2] py-6 text-center text-xs text-[#52796F]">
        <div className="max-w-7xl mx-auto px-4">
          <span className="font-semibold text-[#1B4332]">Farmers Own Market</span> · Direct
          Farm-to-Consumer Produce Marketplace · Supporting Local Indian Growers
        </div>
      </footer>
      <CartDrawer onOrderSuccess={() => setMarketplaceRefresh((n) => n + 1)} />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <CartProvider>
            <AppShell />
          </CartProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
