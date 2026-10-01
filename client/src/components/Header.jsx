import Navigation from './Navigation';

/** Получает имя и отдаёт его дальше, сам на экран не выводит. */
export default function Header({ userName }) {
  return (
    <header className="site-header">
      <Navigation userName={userName} />
    </header>
  );
}
