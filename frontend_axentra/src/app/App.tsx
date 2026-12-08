import { BrowserRouter } from 'react-router-dom';
import { PortalSessionProvider } from '../context/PortalSessionContext';
import { AppRoutes } from './routes';

export function App() {
  return (
    <BrowserRouter>
      <PortalSessionProvider>
        <AppRoutes />
      </PortalSessionProvider>
    </BrowserRouter>
  );
}
