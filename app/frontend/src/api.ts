import { useEffect, useState } from 'react';
import { getToken, setToken } from './auth';

export interface Product {
  id: number;
  name: string;
  description: string;
  category: string;
  emoji: string;
  priceCents: number;
  inStock: boolean;
}

export interface Order {
  id: string;
  customerName: string;
  totalCents: number;
  createdAt: string;
  items: { productId: number; name: string; emoji: string; quantity: number; unitPriceCents: number }[];
}

export type OrderSummary = Pick<Order, 'id' | 'totalCents' | 'createdAt'>;

export interface NewOrder {
  customer: { name: string; email: string; address: string };
  items: { productId: number; quantity: number }[];
}

// The address is only "/api/...", without a server name: the browser uses the server the
// page came from. So the same build works on localhost and behind any load balancer.
export async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  const token = getToken();
  if (token) headers.set('Authorization', `Bearer ${token}`); // tells the backend who we are

  let res: Response;
  try {
    res = await fetch(`/api${path}`, { ...init, headers });
  } catch {
    throw new Error('Cannot reach the shop. Check your connection and try again.');
  }
  // A load balancer error page is HTML, not JSON. Don't crash on it.
  const body = await res.json().catch(() => null);
  if (res.status === 401) setToken(null); // the login has ended: the page asks for a new one
  if (!res.ok) {
    const detail = body?.details?.[0]?.message ?? body?.error;
    throw new Error(detail ?? `The shop is not available right now (error ${res.status}).`);
  }
  return body as T;
}

export const createOrder = (order: NewOrder) =>
  call<Order>('/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(order),
  });

type State<T> = { path: string; data?: T; error?: string };

// Loads data for a page. While loading, both data and error are empty.
export function useApi<T>(path: string) {
  const [state, setState] = useState<State<T>>({ path });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true; // ignore answers that arrive after the user left the page
    call<T>(path).then(
      (data) => active && setState({ path, data }),
      (err: Error) => active && setState({ path, error: err.message }),
    );
    return () => {
      active = false;
    };
  }, [path, attempt]);

  const current = state.path === path ? state : { path };
  const retry = () => {
    setState({ path });
    setAttempt((n) => n + 1);
  };
  return { data: current.data, error: current.error, retry };
}

const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
export const formatPrice = (cents: number) => dollars.format(cents / 100);
