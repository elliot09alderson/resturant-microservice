'use client';
import { useStore } from '../lib/store';
import { money } from '../lib/money';

export default function ProductCard({ product, restaurant }) {
  const { add, cart, favourites, toggleFavourite } = useStore();
  const liked = favourites.includes(product._id);
  const inCart = cart.items.find((i) => i.id === product._id)?.quantity;

  return (
    <li className="product">
      <div className="photo">
        {product.image && <img src={product.image} alt="" loading="lazy" />}
        <button type="button" className="heart" aria-pressed={liked} aria-label={`Favourite ${product.name}`} onClick={() => toggleFavourite(product._id)}>
          {liked ? '♥' : '♡'}
        </button>
      </div>
      <div className="product-info">
        <div>
          <h3>{product.name}</h3>
          <small>{product.category}</small>
        </div>
        <strong>{money(product.price)}</strong>
      </div>
      <button type="button" className="add" aria-label={`Add ${product.name} to cart`} disabled={!product.available} onClick={() => add(product, restaurant)}>
        {!product.available ? 'Unavailable' : inCart ? `+ Add to Cart (${inCart})` : '+ Add to Cart'}
      </button>
    </li>
  );
}
