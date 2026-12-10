import { MotionConfig } from 'motion/react';
import { BrowserRouter } from 'react-router-dom';
import { PortalSessionProvider } from '../context/PortalSessionContext';
import { AppRoutes } from './routes';

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <PortalSessionProvider>
          <AppRoutes />
        </PortalSessionProvider>
      </BrowserRouter>
    </MotionConfig>
  );
}
