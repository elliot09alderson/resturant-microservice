import Link from 'next/link';

export default function Logo() {
  return (
    <Link href="/" className="logo" aria-label="Quickbite home">
      Quick<span>bite</span>
      <small>Hot &amp; Spicy</small>
    </Link>
  );
}
