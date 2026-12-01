import './styles.css';

export const metadata = {
  title: 'Northstar | Commerce dashboard',
  description: 'A customizable commerce analytics starter dashboard.',
};

export default function Layout({ children }) {
  return <html lang="en"><body>{children}</body></html>;
}
