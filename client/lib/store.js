'use client';
import { createContext, useContext, useEffect, useMemo, useState } from 'react';

const Store = createContext(null);
export const useStore = () => useContext(Store);

const EMPTY = { restaurantId: '', restaurantName: '', items: [] };
const read = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
};

/** Cart, favourites and the header search box. Cart and favourites survive reloads. */
export function StoreProvider({ children }) {
  const [cart, setCart] = useState(EMPTY);
  const [favourites, setFavourites] = useState([]);
  const [query, setQuery] = useState('');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setCart(read('cart', EMPTY));
    setFavourites(read('favourites', []));
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    localStorage.setItem('cart', JSON.stringify(cart));
    localStorage.setItem('favourites', JSON.stringify(favourites));
  }, [cart, favourites, ready]);

  const value = useMemo(() => {
    const setQuantity = (id, quantity) =>
      setCart((c) => {
        const items = c.items
          .map((i) => (i.id === id ? { ...i, quantity: Math.min(50, quantity) } : i))
          .filter((i) => i.quantity > 0);
        return items.length ? { ...c, items } : EMPTY;
      });

    return {
      ready,
      cart,
      query,
      setQuery,
      favourites,
      count: cart.items.reduce((n, i) => n + i.quantity, 0),
      subtotal: cart.items.reduce((n, i) => n + i.price * i.quantity, 0),
      setQuantity,
      remove: (id) => setQuantity(id, 0),
      clear: () => setCart(EMPTY),
      // One order goes to one restaurant, so switching restaurants starts a new cart.
      add(product, restaurant) {
        const switching = cart.items.length > 0 && cart.restaurantId !== restaurant._id;
        if (switching && !window.confirm(`Your cart has items from ${cart.restaurantName}. Start a new cart?`)) return;
        setCart((c) => {
          const items = c.restaurantId === restaurant._id ? c.items : [];
          const existing = items.find((i) => i.id === product._id);
          return {
            restaurantId: restaurant._id,
            restaurantName: restaurant.name,
            items: existing
              ? items.map((i) => (i === existing ? { ...i, quantity: Math.min(50, i.quantity + 1) } : i))
              : [...items, { id: product._id, name: product.name, price: product.price, image: product.image, category: product.category, quantity: 1 }],
          };
        });
      },
      toggleFavourite: (id) =>
        setFavourites((f) => (f.includes(id) ? f.filter((x) => x !== id) : [...f, id])),
    };
  }, [cart, favourites, query, ready]);

  return <Store.Provider value={value}>{children}</Store.Provider>;
}
