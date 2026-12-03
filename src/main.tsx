import { createRoot } from 'react-dom/client';
import App from './App';
import { LocalStorageAdapter } from './storage';
import { GameProvider } from './ui/store';
import { NotifyProvider } from './ui/notify';
import './ui/app.css';

createRoot(document.getElementById('root')!).render(
  <GameProvider storage={new LocalStorageAdapter()}>
    <NotifyProvider>
      <App />
    </NotifyProvider>
  </GameProvider>,
);
