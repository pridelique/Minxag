import { useEffect } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { useAuth } from './store/auth';
import Layout from './components/Layout';
import Login from './pages/Login';

export default function App({ basename }: { basename?: string }) {
  const ready = useAuth((s) => s.ready);
  const currentId = useAuth((s) => s.currentId);

  useEffect(() => {
    useAuth.getState().boot();
  }, []);

  if (!ready) return null;
  if (!currentId) return <Login />;

  // All pages render together in one scroll (see Layout); the URL tracks the section in view.
  return (
    <BrowserRouter basename={basename}>
      <Routes>
        <Route path="*" element={<Layout />} />
      </Routes>
    </BrowserRouter>
  );
}
