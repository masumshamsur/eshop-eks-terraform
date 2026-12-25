import { createContext, use, useEffect, useState, type ReactNode } from 'react';
import type { Product } from './api';

export const MAX_QUANTITY = 20; // the backend refuses more
const STORAGE_KEY = 'eshop-cart';

export interface CartItem {
  product: Product;
  quantity: number;
}

interface Cart {
  items: CartItem[];
  count: number;
  totalCents: number;
  add: (product: Product, quantity?: number) => void;
  setQuantity: (productId: number, quantity: number) => void;
  remove: (productId: number) => void;
  clear: () => void;
}

const CartContext = createContext<Cart | null>(null);

function load(): CartItem[] {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

const clamp = (n: number) => Math.min(MAX_QUANTITY, Math.max(1, Math.trunc(n) || 1));

// The cart lives in the browser (localStorage), so it survives a page reload.
// The server only hears about it when an order is placed.
export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState(load);

  useEffect(() => localStorage.setItem(STORAGE_KEY, JSON.stringify(items)), [items]);

  const cart: Cart = {
    items,
    count: items.reduce((n, item) => n + item.quantity, 0),
    totalCents: items.reduce((sum, item) => sum + item.product.priceCents * item.quantity, 0),
    add: (product, quantity = 1) =>
      setItems((old) =>
        old.some((i) => i.product.id === product.id)
          ? old.map((i) => (i.product.id === product.id ? { product, quantity: clamp(i.quantity + quantity) } : i))
          : [...old, { product, quantity: clamp(quantity) }],
      ),
    setQuantity: (id, quantity) =>
      setItems((old) => old.map((i) => (i.product.id === id ? { ...i, quantity: clamp(quantity) } : i))),
    remove: (id) => setItems((old) => old.filter((i) => i.product.id !== id)),
    clear: () => setItems([]),
  };
  return <CartContext value={cart}>{children}</CartContext>;
}

export function useCart(): Cart {
  const cart = use(CartContext);
  if (!cart) throw new Error('useCart needs a CartProvider around it');
  return cart;
}
