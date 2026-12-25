import { Link } from 'react-router';
import { formatPrice } from '../api';
import { useCart } from '../cart';
import { Quantity } from '../components/Quantity';

export function CartPage() {
  const cart = useCart();

  if (cart.items.length === 0) {
    return (
      <div className="status">
        <h1>Your cart is empty</h1>
        <Link className="button" to="/">
          See all products
        </Link>
      </div>
    );
  }

  return (
    <div className="narrow">
      <h1>Your cart</h1>
      <ul className="lines">
        {cart.items.map(({ product, quantity }) => (
          <li key={product.id}>
            <span className={`picture tiny ${product.category.toLowerCase()}`} aria-hidden="true">
              {product.emoji}
            </span>
            <div className="line-name">
              <Link to={`/products/${product.id}`}>{product.name}</Link>
              <button className="link" aria-label={`Remove ${product.name}`} onClick={() => cart.remove(product.id)}>
                Remove
              </button>
            </div>
            <Quantity label={product.name} value={quantity} onChange={(n) => cart.setQuantity(product.id, n)} />
            <span className="price">{formatPrice(product.priceCents * quantity)}</span>
          </li>
        ))}
      </ul>
      <p className="total">
        <span>Total</span>
        <span className="price large">{formatPrice(cart.totalCents)}</span>
      </p>
      <Link className="button wide" to="/checkout">
        Go to checkout
      </Link>
    </div>
  );
}
