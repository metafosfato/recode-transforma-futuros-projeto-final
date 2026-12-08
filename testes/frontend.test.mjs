import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

const raiz = path.resolve(import.meta.dirname, '..');
const src = path.join(raiz, 'frontend/src');
const cssArquivos = [
  'app/styles/tokens.css',
  'app/styles/base.css',
  'app/styles/catalogo.css',
  'app/styles/gestao.css',
  'features/auth/auth.css',
];
const cssPorArquivo = Object.fromEntries(
  cssArquivos.map(nome => [nome, fs.readFileSync(path.join(src, nome), 'utf8')]),
);
const css = cssArquivos.map(nome => cssPorArquivo[nome]).join('\n');

const html = fs.readFileSync(path.join(raiz, 'frontend/index.html'), 'utf8');
const dockerfile = fs.readFileSync(path.join(raiz, 'frontend/Dockerfile'), 'utf8');
const nginxConf = fs.readFileSync(path.join(raiz, 'frontend/nginx.conf'), 'utf8');
const tsconfig = JSON.parse(fs.readFileSync(path.join(raiz, 'frontend/tsconfig.json'), 'utf8'));

const httpClientFonte = fs.readFileSync(path.join(raiz, 'frontend/src/shared/api/httpClient.ts'), 'utf8');
const textoFonte = fs.readFileSync(path.join(raiz, 'frontend/src/shared/formatadores/texto.ts'), 'utf8');
const catalogoFonte = fs.readFileSync(path.join(raiz, 'frontend/src/features/catalogo/Catalogo.tsx'), 'utf8');
const authFonte = fs.readFileSync(path.join(raiz, 'frontend/src/features/auth/Auth.tsx'), 'utf8');
const gestaoFonte = fs.readFileSync(path.join(raiz, 'frontend/src/features/gestao/Gestao.tsx'), 'utf8');
const gestaoReducerFonte = fs.readFileSync(path.join(raiz, 'frontend/src/features/gestao/gestaoReducer.ts'), 'utf8');
const estrategiasFonte = fs.readFileSync(path.join(raiz, 'frontend/src/features/gestao/estrategiasCampo.tsx'), 'utf8');
const appFonte = fs.readFileSync(path.join(src, 'app/App.tsx'), 'utf8');
const rotasFonte = fs.readFileSync(path.join(src, 'app/rotas.ts'), 'utf8');
const mainFonte = fs.readFileSync(path.join(raiz, 'frontend/src/main.tsx'), 'utf8');
const pagina404Fonte = fs.readFileSync(path.join(raiz, 'frontend/src/features/erros/PaginaNaoEncontrada.tsx'), 'utf8');

function listarArquivosTs(dir) {
  const resultado = [];
  for (const entrada of fs.readdirSync(dir, { withFileTypes: true })) {
    const completo = path.join(dir, entrada.name);
    if (entrada.isDirectory()) {
      resultado.push(...listarArquivosTs(completo));
    } else if (entrada.isFile() && /\.(ts|tsx)$/.test(entrada.name)) {
      resultado.push(completo);
    }
  }
  return resultado;
}

test('TypeScript estrito configurado e sem AbortSignal.any/AbortSignal.timeout no frontend', () => {
  assert.equal(tsconfig.compilerOptions.strict, true);
  assert.equal(tsconfig.compilerOptions.noUncheckedIndexedAccess, true);
  assert.equal(tsconfig.compilerOptions.noImplicitOverride, true);

  const arquivos = listarArquivosTs(path.join(raiz, 'frontend/src'));
  assert.ok(arquivos.length >= 10, 'Deve haver módulos TypeScript em frontend/src');
  for (const arquivo of arquivos) {
    if (arquivo.endsWith('.test.ts') || arquivo.endsWith('.test.tsx')) continue;
    const conteudo = fs.readFileSync(arquivo, 'utf8');
    assert.equal(/AbortSignal\.(any|timeout)/.test(conteudo), false, `${arquivo} não pode usar AbortSignal.any/timeout`);
  }
});

test('regras de CSS mobile-native, movimento, contraste e :hover estrito ao final de cada CSS', () => {
  for (const nome of cssArquivos) {
    const conteudo = cssPorArquivo[nome];
    const inicioHoverMedia = conteudo.indexOf('@media (hover: hover) and (pointer: fine)');
    if (/:hover\b/.test(conteudo)) {
      assert.ok(inicioHoverMedia > -1, `${nome}: :hover deve estar dentro de @media (hover: hover) and (pointer: fine)`);
      const antesDoMediaHover = conteudo.slice(0, inicioHoverMedia);
      assert.equal(/:hover\b/.test(antesDoMediaHover), false, `${nome}: nenhuma regra :hover pode ficar antes de @media (hover: hover)`);
      const depoisDoMediaHover = conteudo.slice(inicioHoverMedia);
      const fimBloco = depoisDoMediaHover.lastIndexOf('}');
      assert.equal(depoisDoMediaHover.slice(fimBloco + 1).trim(), '', `${nome}: @media (hover: hover) deve estar ao final do arquivo`);
    }
  }

  assert.equal(/transition-duration:\s*0\.01ms\s*!important/.test(css), false, 'Evitar kill global 0.01ms em reduced-motion');
  assert.match(css, /\.grade-ofertas\s*\{[^}]*repeat\(auto-fill,/s);
  assert.match(css, /\.cartao\s*\{[^}]*overflow-wrap:\s*anywhere;/s);
  assert.match(css, /td\s*\{[^}]*overflow-wrap:\s*anywhere;/s);
  assert.match(css, /th\s*\{[^}]*white-space:\s*nowrap;/s);
  assert.match(css, /border-start-start-radius:\s*4\.5rem;/);
  assert.match(css, /touch-action:\s*manipulation;/);
  assert.match(css, /transform:\s*scale\(0\.97\);/);
  assert.match(css, /--verde:\s*#1b4d3b;/);
  assert.match(css, /--primario-texto:\s*#fbfdfb;/);
  assert.match(css, /--verde:\s*#6ad0a6;/);
  assert.match(css, /--primario-texto:\s*#0c2018;/);
});

test('HTML viewport, color-scheme, theme-color duplo e fontes locais sem Google Fonts', () => {
  assert.match(html, /viewport-fit=cover/);
  assert.match(html, /interactive-widget=resizes-content/);
  assert.equal(/user-scalable=no|maximum-scale=1/.test(html), false, 'Nunca bloquear zoom do usuário');
  assert.match(html, /name="theme-color"[^>]*prefers-color-scheme:\s*light/);
  assert.match(html, /name="theme-color"[^>]*prefers-color-scheme:\s*dark/);
  assert.match(html, /name="color-scheme"\s+content="light dark"/);
  assert.equal(/fonts\.googleapis\.com|fonts\.gstatic\.com/.test(html), false, 'HTML não deve carregar Google Fonts externo');
  assert.match(html, /src="\/src\/main\.tsx"/);

  assert.match(mainFonte, /@fontsource\/bricolage-grotesque\/400\.css/);
  assert.match(mainFonte, /@fontsource\/bricolage-grotesque\/600\.css/);
  assert.match(mainFonte, /@fontsource\/bricolage-grotesque\/700\.css/);
  assert.match(mainFonte, /@fontsource\/dm-sans\/400\.css/);
  assert.match(mainFonte, /@fontsource\/dm-sans\/500\.css/);
  assert.match(mainFonte, /@fontsource\/dm-sans\/700\.css/);
});

test('Dockerfile unprivileged e Nginx com proxy, gzip, cache imutável e headers de segurança', () => {
  assert.match(dockerfile, /FROM nginxinc\/nginx-unprivileged:alpine/);
  assert.match(nginxConf, /gzip on;/);
  assert.match(nginxConf, /location \/assets\/[\s\S]*immutable/);
  assert.match(nginxConf, /proxy_set_header X-Forwarded-For \$remote_addr;/);
  assert.match(nginxConf, /proxy_set_header X-Forwarded-Proto \$scheme;/);
  assert.match(nginxConf, /Content-Security-Policy/);
  assert.match(nginxConf, /X-Content-Type-Options/);
  assert.match(nginxConf, /X-Frame-Options/);
  assert.match(nginxConf, /Referrer-Policy/);
});

test('Catálogo usa Intl.Segmenter para grafemas e Intl.NumberFormat pt-BR', () => {
  assert.match(textoFonte, /Intl\.Segmenter/);
  assert.match(textoFonte, /Intl\.NumberFormat\('pt-BR'\)/);
  assert.match(catalogoFonte, /resumirTexto/);
  assert.match(catalogoFonte, /numeroCurto/);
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

test('alinhamento do frontend com Retry-After, 401, SUSPENSA somente leitura, WAI-ARIA Tabs e P2/P3', () => {
  assert.match(httpClientFonte, /retry-after/);
  assert.match(httpClientFonte, /retryAfter/);
  assert.match(httpClientFonte, /registrarTratadorSessaoExpirada/);
  assert.match(httpClientFonte, /recurso !== 'auth\/login'/);

  assert.match(authFonte, /falha\.status === 429 && falha\.retryAfter/);
  assert.match(authFonte, /contagem-regressiva/);
  assert.match(css, /\.contagem-regressiva\s*\{[^}]*font-variant-numeric:\s*tabular-nums;/s);

  assert.match(gestaoFonte, /somenteLeitura/);
  assert.match(gestaoFonte, /errosServidor/);
  assert.match(gestaoFonte, /role="tablist"/);
  assert.match(gestaoFonte, /role="tab"/);
  assert.match(gestaoFonte, /role="tabpanel"/);
  assert.match(gestaoFonte, /Atualizar lista/);
  assert.match(gestaoReducerFonte, /SALVAMENTO_CONCLUIDO/);
  assert.match(gestaoReducerFonte, /EXCLUSAO_CONCLUIDA/);
  assert.match(estrategiasFonte, /new Map</);
  assert.match(estrategiasFonte, /Informe um número inteiro sem casas decimais\./);
  assert.match(estrategiasFonte, /hojeSaoPaulo/);

  assert.match(textoFonte, /timeZone:\s*'America\/Sao_Paulo'/);
});

test('página 404 personalizada respeita rota dedicada, reduced-motion e hierarquia sem eyebrow', () => {
  assert.ok(fs.existsSync(path.join(raiz, 'frontend/public/ponte-404.gif')), 'GIF animado 404 deve existir em public/');
  assert.ok(fs.existsSync(path.join(raiz, 'frontend/public/ponte-404.jpg')), 'Quadro estático 404 deve existir em public/');
  assert.match(rotasFonte, /pagina:\s*'naoEncontrada'/);
  assert.match(pagina404Fonte, /prefers-reduced-motion:\s*reduce/);
  assert.match(pagina404Fonte, /src="\/ponte-404\.gif"/);
  assert.match(pagina404Fonte, /Ops! Esta ponte não leva a lugar nenhum\./);
  assert.match(pagina404Fonte, /<div className="destaque-texto pagina-404-texto">\s*<h1/s);
});

test('home híbrida mantém h1 sem eyebrow, duas trilhas, chamada ODS 4 e pré-seleção de organização', () => {
  assert.match(catalogoFonte, /<div className="destaque-texto">\s*<h1 id="titulo-principal">/s);
  assert.match(catalogoFonte, /Como a Ponte funciona/);
  assert.match(catalogoFonte, /Para quem quer estudar/);
  assert.match(catalogoFonte, /Para organizações parceiras/);
  assert.match(catalogoFonte, /Sua organização oferece cursos gratuitos\?/);
  assert.match(catalogoFonte, /\/cadastro\?tipo=organizacao/);
  assert.match(appFonte, /tipoCadastro/);
  assert.match(authFonte, /tipoInicial === 'ORGANIZACAO'/);
});
