import { Link } from 'react-router';
import { formatPrice, useApi, type OrderSummary } from '../api';
import { LoadError, Loading } from '../components/Status';

export function OrdersPage() {
  const { data: orders, error, retry } = useApi<OrderSummary[]>('/orders');

  if (error) return <LoadError message={error} onRetry={retry} />;
  if (!orders) return <Loading />;

  return (
    <div className="narrow">
      <h1>My orders</h1>
      {orders.length === 0 && <p>You have no orders yet.</p>}
      <ul className="lines">
        {orders.map((order) => (
          <li key={order.id}>
            <Link className="line-name" to={`/orders/${order.id}`}>
              {new Date(order.createdAt).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}
            </Link>
            <span className="price">{formatPrice(order.totalCents)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
