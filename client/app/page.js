'use client';
import { useEffect, useState } from 'react';
import Banner from '../components/Banner';
import ProductCard from '../components/ProductCard';
import { api } from '../lib/api';
import { useStore } from '../lib/store';

const CATEGORY_ORDER = ['APPETIZER', 'MAIN_COURSE', 'DESSERT', 'BEVERAGE'];

export default function HomePage() {
  const { query } = useStore();
  const [restaurants, setRestaurants] = useState(null);
  const [restaurantId, setRestaurantId] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    api('/restaurants')
      .then(async (list) => {
        const withMenus = await Promise.all(
          list.map(async (r) => ({ ...r, menu: await api(`/restaurants/${r._id}/menu`) })),
        );
        // Largest menu first, so the main kitchen is the default.
        withMenus.sort((a, b) => b.menu.length - a.menu.length);
        setRestaurants(withMenus);
        setRestaurantId(withMenus[0]?._id || '');
      })
      .catch((err) => setError(err.message));
  }, []);

  const restaurant = restaurants?.find((r) => r._id === restaurantId);
  const search = query.trim().toLowerCase();
  // Searching looks across every restaurant; otherwise show the selected one.
  const products = (search ? restaurants || [] : restaurant ? [restaurant] : [])
    .flatMap((r) =>
      r.menu
        .filter((p) => !search || `${p.name} ${p.category} ${r.name}`.toLowerCase().includes(search))
        .map((product) => ({ product, restaurant: r })),
    )
    .sort((a, b) => CATEGORY_ORDER.indexOf(a.product.category) - CATEGORY_ORDER.indexOf(b.product.category));

  return (
    <div className="wrap home">
      <Banner />
      <div className="section-head" id="products">
        <h2>{search ? `Results for “${query.trim()}”` : 'Popular Products'}</h2>
        {!search && restaurants?.length > 1 && (
          <div className="tabs">
            {restaurants.map((r) => (
              <button key={r._id} type="button" aria-pressed={r._id === restaurantId} onClick={() => setRestaurantId(r._id)}>
                {r.name}
              </button>
            ))}
          </div>
        )}
      </div>
      {error && <p role="alert" className="error">{error}</p>}
      {!error && restaurants === null && <p>Loading menu…</p>}
      {restaurants && products.length === 0 && <p>No items found.</p>}
      <ul className="grid">
        {products.map(({ product, restaurant: r }) => (
          <ProductCard key={product._id} product={product} restaurant={r} />
        ))}
      </ul>
    </div>
  );
}
