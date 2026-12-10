// Builds the registry from the source files in src/.
//
//   node build.mjs          -> dist/app.html and demo.html (demo: synthetic data, no backend)
//                              and index.html (what GitHub Pages serves: live if
//                              config.json has url + anonKey, otherwise the demo)
//   node build.mjs --mock   -> dist-mock/index.html with an in-memory fake backend, for tests
//
// The page is assembled from src/index.html (the shell), every file in src/css/
// (in name order, inside the <style> tag) and every file in src/js/ (in name
// order, inside one <script> tag). All JavaScript shares one scope, so a file
// can use anything defined in a file with a lower number.
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';

const read = f => readFileSync(f, 'utf8');
const dir = d => readdirSync(d).filter(f => !f.startsWith('.')).sort().map(f => read(`${d}/${f}`)).join('');

export function assemble(){
  const shell = read('src/index.html');
  if (!shell.includes('<!-- @styles -->\n') || !shell.includes('<!-- @scripts -->\n')) {
    throw new Error('src/index.html must contain the @styles and @scripts markers');
  }
  return shell.replace('<!-- @styles -->\n', () => dir('src/css'))
              .replace('<!-- @scripts -->\n', () => dir('src/js'));
}

function withBackend(app, cfg, libFile){
  const lib = read(libFile).replace(/<\/script/gi, '<\\/script');
  const inject = `<script>window.GSASG_CONFIG=${JSON.stringify({url:cfg.url, anonKey:cfg.anonKey})};</script>\n<script>${lib}</script>\n`;
  const i = app.lastIndexOf('<script>\n');
  return (app.slice(0, i) + inject + app.slice(i)).replace(/<title>[^<]*<\/title>/, '<title>GSASG Registry</title>');
}

const kb = s => (s.length/1024).toFixed(0)+' KB';
const app = assemble();

if (process.argv.includes('--mock')) {
  mkdirSync('dist-mock', {recursive:true});
  writeFileSync('dist-mock/index.html', withBackend(app, {url:'https://mock.local', anonKey:'mock'}, 'test/mock-supabase.js'));
  console.log('dist-mock/index.html: LIVE against the mock backend');
} else {
  mkdirSync('dist', {recursive:true});
  writeFileSync('dist/app.html', app);
  writeFileSync('demo.html', app);   // served by GitHub Pages next to index.html
  console.log(`dist/app.html and demo.html: DEMO (synthetic data, no backend) — ${kb(app)}`);
  const cfg = existsSync('config.json') ? JSON.parse(read('config.json')) : null;
  const live = !!(cfg && cfg.url && cfg.anonKey);
  const page = live ? withBackend(app, cfg, 'vendor/supabase.bundle.js') : app;
  writeFileSync('index.html', page);
  console.log(`index.html: ${live ? 'LIVE (Supabase '+cfg.url+')' : 'DEMO'} — ${kb(page)}`);
}
