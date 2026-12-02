import '@fontsource/bricolage-grotesque/400.css';
import '@fontsource/bricolage-grotesque/600.css';
import '@fontsource/bricolage-grotesque/700.css';
import '@fontsource/dm-sans/400.css';
import '@fontsource/dm-sans/500.css';
import '@fontsource/dm-sans/700.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/catalogo.css';
import './styles/gestao.css';
import './styles/auth.css';

import { createRoot } from 'react-dom/client';
import { App } from './App';

const raiz = document.getElementById('root');
if (raiz) {
  createRoot(raiz).render(<App />);
}
