'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useStore } from '../lib/store';
import Logo from './Logo';

export default function Header() {
  const { query, setQuery, count } = useStore();
  const pathname = usePathname();
  const router = useRouter();

  function search(value) {
    setQuery(value);
    if (pathname !== '/') router.push('/');
  }

  return (
    <header className="header">
      <div className="wrap">
        <Logo />
        <input type="search" className="search" placeholder="Search for items..." aria-label="Search for items" value={query} onChange={(e) => search(e.target.value)} />
        <Link href="/cart" className="cart-link" aria-label={`Cart, ${count} items`}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <path d="M3 4h2l2.4 11h11l2-8H6.2" />
            <circle cx="9.5" cy="19.5" r="1.4" />
            <circle cx="17" cy="19.5" r="1.4" />
          </svg>
          {count > 0 && <span>{count}</span>}
        </Link>
        <Link href="/orders" className="btn small">My orders</Link>
      </div>
    </header>
  );
}
