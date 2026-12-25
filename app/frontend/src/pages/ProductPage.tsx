import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { formatPrice, useApi, type Product } from '../api';
import { useCart } from '../cart';
import { Quantity } from '../components/Quantity';
import { LoadError, Loading } from '../components/Status';

export function ProductPage() {
  const { id = '' } = useParams();
  const { data: product, error, retry } = useApi<Product>(`/products/${encodeURIComponent(id)}`);
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const cart = useCart();

  if (error) return <LoadError message={error} onRetry={retry} />;
  if (!product) return <Loading />;

  return (
    <article className="product">
      <span className={`picture ${product.category.toLowerCase()}`} aria-hidden="true">
        {product.emoji}
      </span>
      <div>
        <Link to="/">← All products</Link>
        <h1>{product.name}</h1>
        <p className="price large">{formatPrice(product.priceCents)}</p>
        <p>{product.description}</p>
        {product.inStock ? (
          <div className="actions">
            <Quantity label={product.name} value={quantity} onChange={setQuantity} />
            <button
              className="button"
              onClick={() => {
                cart.add(product, quantity);
                setAdded(true);
              }}
            >
              Add to cart
            </button>
          </div>
        ) : (
          <p>Sold out</p>
        )}
        <p role="status">{added && <Link to="/cart">Added. View your cart →</Link>}</p>
      </div>
    </article>
  );
}
