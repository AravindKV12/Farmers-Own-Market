import { createContext, useContext, useEffect, useState } from 'react';

const CART_STORAGE_KEY = 'fom_cart';
const CartContext = createContext(null);

export function CartProvider({ children }) {
  const [items, setItems] = useState(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [isCartOpen, setIsCartOpen] = useState(false);

  useEffect(() => {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
  }, [items]);

  const addItem = (product, qty = 1) => {
    setItems((prev) => {
      const existing = prev.find((item) => item.id === product.id);
      if (existing) {
        const nextQty = Math.min(product.stock_kg, existing.quantity + qty);
        return prev.map((item) =>
          item.id === product.id
            ? { ...item, quantity: nextQty, stock_kg: product.stock_kg, price_per_kg: product.price_per_kg }
            : item
        );
      }
      return [
        ...prev,
        {
          id: product.id,
          name: product.name,
          category: product.category,
          price_per_kg: product.price_per_kg,
          stock_kg: product.stock_kg,
          image_url: product.image_url,
          farmer_id: product.farmer_id,
          farmer_name: product.farmer_name,
          farm_name: product.farm_name,
          quantity: Math.min(product.stock_kg, qty),
        },
      ];
    });
  };

  const updateQuantity = (productId, delta) => {
    setItems((prev) =>
      prev
        .map((item) => {
          if (item.id !== productId) return item;
          const nextQty = Math.round((item.quantity + delta) * 10) / 10;
          if (nextQty <= 0) return null;
          return { ...item, quantity: Math.min(item.stock_kg, nextQty) };
        })
        .filter(Boolean)
    );
  };

  const removeItem = (productId) => {
    setItems((prev) => prev.filter((item) => item.id !== productId));
  };

  const clearCart = () => setItems([]);

  const totalItems = items.length;
  const totalWeight = items.reduce((sum, item) => sum + item.quantity, 0);
  const totalAmount = items.reduce((sum, item) => sum + item.quantity * item.price_per_kg, 0);

  return (
    <CartContext.Provider
      value={{
        items,
        isCartOpen,
        setIsCartOpen,
        addItem,
        updateQuantity,
        removeItem,
        clearCart,
        totalItems,
        totalWeight,
        totalAmount,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}
