import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

const raiz = path.resolve(import.meta.dirname, '..');
const css = fs.readFileSync(path.join(raiz, 'frontend/src/estilos.css'), 'utf8');
const html = fs.readFileSync(path.join(raiz, 'frontend/index.html'), 'utf8');
const catalogo = fs.readFileSync(path.join(raiz, 'frontend/src/Catalogo.jsx'), 'utf8');
const apiFonte = fs.readFileSync(path.join(raiz, 'frontend/src/api.js'), 'utf8');
const authFonte = fs.readFileSync(path.join(raiz, 'frontend/src/Auth.jsx'), 'utf8');
const gestaoFonte = fs.readFileSync(path.join(raiz, 'frontend/src/Gestao.jsx'), 'utf8');

test('regras de CSS mobile-native, movimento e proteção contra overflow', () => {
  const inicioHoverMedia = css.indexOf('@media (hover: hover) and (pointer: fine)');
  assert.ok(inicioHoverMedia > -1, 'Deve existir bloco @media (hover: hover) and (pointer: fine)');

  const antesDoMediaHover = css.slice(0, inicioHoverMedia);
  assert.equal(/:hover\b/.test(antesDoMediaHover), false, 'Nenhuma regra :hover pode ficar fora de @media (hover: hover)');

  assert.equal(/transition-duration:\s*0\.01ms\s*!important/.test(css), false, 'Evitar kill global 0.01ms em reduced-motion');
  assert.match(css, /\.grade-ofertas\s*\{[^}]*repeat\(auto-fill,/s);
  assert.match(css, /\.cartao\s*\{[^}]*overflow-wrap:\s*anywhere;/s);
  assert.match(css, /td\s*\{[^}]*overflow-wrap:\s*anywhere;/s);
  assert.match(css, /th\s*\{[^}]*white-space:\s*nowrap;/s);
  assert.match(css, /border-start-start-radius:\s*4\.5rem;/);
  assert.match(css, /touch-action:\s*manipulation;/);
  assert.match(css, /transform:\s*scale\(0\.97\);/);
});

test('HTML viewport, color-scheme e theme-color duplo sem bloqueio de zoom', () => {
  assert.match(html, /viewport-fit=cover/);
  assert.match(html, /interactive-widget=resizes-content/);
  assert.equal(/user-scalable=no|maximum-scale=1/.test(html), false, 'Nunca bloquear zoom do usuário');
  assert.match(html, /name="theme-color"[^>]*prefers-color-scheme:\s*light/);
  assert.match(html, /name="theme-color"[^>]*prefers-color-scheme:\s*dark/);
  assert.match(html, /name="color-scheme"\s+content="light dark"/);
});

test('Catálogo usa Intl.Segmenter para grafemas e Intl.NumberFormat pt-BR', () => {
  assert.match(catalogo, /Intl\.Segmenter/);
  assert.match(catalogo, /Intl\.NumberFormat\('pt-BR'\)/);
});

test('build de produção exclui toggle e fixtures dev-only', () => {
  const assetsDir = path.join(raiz, 'frontend/dist/assets');
  if (!fs.existsSync(assetsDir)) return;
  const jsFiles = fs.readdirSync(assetsDir).filter(nome => nome.endsWith('.js'));
  assert.ok(jsFiles.length > 0, 'Deve existir bundle JS compilado em frontend/dist/assets');
  for (const arquivo of jsFiles) {
    const conteudo = fs.readFileSync(path.join(assetsDir, arquivo), 'utf8');
    assert.equal(conteudo.includes('Dataset de teste dev'), false, 'Bundle de produção não pode incluir toggle dev');
    assert.equal(conteudo.includes('Worst case'), false, 'Bundle de produção não pode incluir fixtures dev');
  }
});

test('alinhamento do frontend com Retry-After, 401, SUSPENSA somente leitura e fuso America/Sao_Paulo', () => {
  assert.match(apiFonte, /retry-after/);
  assert.match(apiFonte, /erro\.retryAfter/);
  assert.match(apiFonte, /registrarTratadorSessaoExpirada/);
  assert.match(apiFonte, /recurso !== 'auth\/login'/);

  assert.match(authFonte, /falha\.status === 429 && falha\.retryAfter/);
  assert.match(authFonte, /contagem-regressiva/);
  assert.match(css, /\.contagem-regressiva\s*\{[^}]*font-variant-numeric:\s*tabular-nums;/s);

  assert.match(gestaoFonte, /somenteLeitura/);
  assert.match(gestaoFonte, /errosServidor/);
  assert.match(gestaoFonte, /hojeSaoPaulo/);

  assert.match(catalogo, /timeZone:\s*'America\/Sao_Paulo'/);
});
