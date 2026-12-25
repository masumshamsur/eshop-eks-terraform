import { Link, useParams } from 'react-router';
import { formatPrice, useApi, type Order } from '../api';
import { LoadError, Loading } from '../components/Status';

export function OrderPage() {
  const { id = '' } = useParams();
  const { data: order, error, retry } = useApi<Order>(`/orders/${encodeURIComponent(id)}`);

  if (error) return <LoadError message={error} onRetry={retry} />;
  if (!order) return <Loading />;

  return (
    <div className="narrow">
      <h1>Thank you, {order.customerName}</h1>
      <p>
        Your order is saved. Order number: <code>{order.id}</code>
      </p>
      <ul className="lines">
        {order.items.map((item) => (
          <li key={item.productId}>
            <span className="emoji" aria-hidden="true">
              {item.emoji}
            </span>
            <span className="line-name">
              {item.quantity} × {item.name}
            </span>
            <span className="price">{formatPrice(item.unitPriceCents * item.quantity)}</span>
          </li>
        ))}
      </ul>
      <p className="total">
        <span>Total</span>
        <span className="price large">{formatPrice(order.totalCents)}</span>
      </p>
      <Link className="button" to="/">
        Continue shopping
      </Link>
    </div>
  );
}
