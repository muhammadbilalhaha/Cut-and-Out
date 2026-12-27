import '@fontsource/poppins/latin-400.css';
import '@fontsource/poppins/latin-600.css';
import '@fontsource/poppins/latin-700.css';
import '@fontsource/poppins/latin-800.css';
import Header from '../shared/components/Header';
import './globals.css';

export const metadata = {
  title: 'Cut & Out',
  description: 'A secret-pick, cross-out game with friends. From Bilal’s Register to the Web.',
};
export default function RootLayout({ children }) {
  return <html lang="en" suppressHydrationWarning><body><Header/><main className="shell">{children}</main>
    <footer className="site-footer">Cut & Out <span>·</span> From Bilal’s Register to the Web.</footer>
  </body></html>;
}
