import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import CatalogLayout from './components/CatalogLayout';
import PrivateRoute from './components/PrivateRoute';
import Home from './pages/Home';
import Catalog from './pages/Catalog';
import Doctor from './pages/Doctor';
import About from './pages/About';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Add from './pages/Add';
import NotFound from './pages/NotFound';

/**
 * Маршруты собраны в одном месте.
 * CatalogLayout держит вложенные /catalog и /catalog/:id и рисует их через Outlet.
 * Кабинет и форма /add закрыты PrivateRoute: без записи в localStorage произойдёт переход на /login.
 */
export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="catalog" element={<CatalogLayout />}>
          <Route index element={<Catalog />} />
          <Route path=":id" element={<Doctor />} />
        </Route>
        <Route path="about" element={<About />} />
        <Route path="login" element={<Login />} />
        <Route
          path="dashboard"
          element={(
            <PrivateRoute>
              <Dashboard />
            </PrivateRoute>
          )}
        />
        <Route
          path="add"
          element={(
            <PrivateRoute>
              <Add />
            </PrivateRoute>
          )}
        />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
