import { Outlet } from 'react-router-dom';

/** Общая шапка раздела. Сами страницы списка и карточки рисует Outlet. */
export default function CatalogLayout() {
  return (
    <section>
      <Outlet />
    </section>
  );
}
