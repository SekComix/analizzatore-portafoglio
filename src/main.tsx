import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import { ThemeProvider } from './ThemeContext.tsx';
import { RegiaShell } from './regia/RegiaShell.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <ThemeProvider>
    <RegiaShell>
      <App />
    </RegiaShell>
  </ThemeProvider>
);
