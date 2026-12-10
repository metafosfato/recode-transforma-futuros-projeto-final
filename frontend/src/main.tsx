import '@fontsource/bricolage-grotesque/400.css';
import '@fontsource/bricolage-grotesque/600.css';
import '@fontsource/bricolage-grotesque/700.css';
import '@fontsource/dm-sans/400.css';
import '@fontsource/dm-sans/500.css';
import '@fontsource/dm-sans/700.css';
import './app/styles/tokens.css';
import './app/styles/base.css';
import './shared/ui/destaque.css';
import './features/erros/pagina-404.css';
import './shared/ui/cartoes.css';
import './features/catalogo/catalogo.css';
import './shared/ui/painel.css';
import './features/gestao/gestao.css';
import './features/auth/auth.css';

import { createRoot } from 'react-dom/client';
import { App } from './app/App';

const raiz = document.getElementById('root');
if (raiz) {
  createRoot(raiz).render(<App />);
}
