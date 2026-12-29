import { useState } from 'react';
import { Link } from 'react-router';
import { formatPrice, useApi, type Product } from '../api';
import { useCart } from '../cart';
import { LoadError, Loading } from '../components/Status';

export function HomePage() {
  const { data: products, error, retry } = useApi<Product[]>('/products');
  const [category, setCategory] = useState('All');
  const cart = useCart();

  const categories = ['All', ...new Set(products?.map((p) => p.category))];
  const visible = products?.filter((p) => category === 'All' || p.category === category);

  return (
    <>
      <section className="intro">
        <h1>Good things, delivered by Argo CD</h1>
        <p>Headphones, backpacks, a plant for your desk. Pick what you like.</p>
      </section>

      {error && <LoadError message={error} onRetry={retry} />}
      {!products && !error && <Loading />}

      {visible && (
        <>
          <div className="filters" role="group" aria-label="Filter by category">
            {categories.map((name) => (
              <button key={name} aria-pressed={name === category} onClick={() => setCategory(name)}>
                {name}
              </button>
            ))}
          </div>
          <ul className="grid">
            {visible.map((product) => (
              <li key={product.id} className="card">
                <Link to={`/products/${product.id}`}>
                  <span className={`picture ${product.category.toLowerCase()}`} aria-hidden="true">
                    {product.emoji}
                  </span>
                  <span className="name">{product.name}</span>
                </Link>
                <div className="card-row">
                  <span className="price">{formatPrice(product.priceCents)}</span>
                  <button
                    className="button small"
                    disabled={!product.inStock}
                    aria-label={`Add ${product.name} to cart`}
                    onClick={() => cart.add(product)}
                  >
                    {product.inStock ? 'Add to cart' : 'Sold out'}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
