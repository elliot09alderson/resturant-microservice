import Link from 'next/link';
import Logo from './Logo';

const columns = {
  Shop: [['Menu', '/'], ['Cart', '/cart'], ['Checkout', '/checkout']],
  'Your orders': [['Track orders', '/orders'], ['Notifications', '/notifications']],
};

export default function Footer() {
  return (
    <footer className="footer">
      <div className="wrap">
        <div>
          <Logo />
          <p>Fresh food, cooked to order and brought to your door.</p>
        </div>
        {Object.entries(columns).map(([title, links]) => (
          <nav key={title} aria-label={title}>
            <h3>{title}</h3>
            {links.map(([label, href]) => (
              <Link key={href} href={href}>{label}</Link>
            ))}
          </nav>
        ))}
      </div>
      <p className="wrap copyright">© 2026 Quickbite. All rights reserved.</p>
    </footer>
  );
}
