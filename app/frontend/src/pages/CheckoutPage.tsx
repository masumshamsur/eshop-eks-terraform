import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { createOrder, formatPrice } from '../api';
import { useCart } from '../cart';

export function CheckoutPage() {
  const cart = useCart();
  const navigate = useNavigate();
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  if (cart.items.length === 0 && !sending) return <Navigate to="/cart" replace />;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const field = (name: string) => String(form.get(name) ?? '');
    setSending(true);
    setError('');
    try {
      // Only ids and quantities. The backend looks up the prices itself.
      const order = await createOrder({
        customer: { name: field('name'), email: field('email'), address: field('address') },
        items: cart.items.map((item) => ({ productId: item.product.id, quantity: item.quantity })),
      });
      await navigate(`/orders/${order.id}`, { replace: true });
      cart.clear();
    } catch (err) {
      setError((err as Error).message);
      setSending(false);
    }
  }

  return (
    <form className="narrow" onSubmit={submit}>
      <h1>Checkout</h1>
      <p>This is a demo shop: nothing is charged and nothing is shipped.</p>
      <label>
        Name
        <input name="name" autoComplete="name" required maxLength={100} />
      </label>
      <label>
        Email
        <input name="email" type="email" autoComplete="email" required maxLength={200} />
      </label>
      <label>
        Address
        <textarea name="address" autoComplete="street-address" rows={3} required minLength={5} maxLength={500} />
      </label>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button className="button wide" disabled={sending}>
        {sending ? 'Placing order…' : `Place order · ${formatPrice(cart.totalCents)}`}
      </button>
    </form>
  );
}
