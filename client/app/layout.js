import Footer from '../components/Footer';
import Header from '../components/Header';
import { StoreProvider } from '../lib/store';
import './globals.css';

export const metadata = { title: 'Quickbite · Hot & Spicy' };

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <StoreProvider>
          <Header />
          <main>{children}</main>
          <Footer />
        </StoreProvider>
      </body>
    </html>
  );
}
