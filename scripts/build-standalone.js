#!/usr/bin/env node
/* Builds dist/geode-warden.html: the whole game in one file, handy for sharing or offline play. */
const fs = require('fs');
const path = require('path');

const rootDir = path.join(__dirname, '..');

function buildStandalone() {
  let html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  const css = fs.readFileSync(path.join(rootDir, 'style.css'), 'utf8');
  html = html.replace(/<link rel="stylesheet" href="style\.css">/, () => `<style>\n${css}</style>`);
  html = html.replace(/<script src="(src\/[a-z]+\.js)"><\/script>/g, (_, file) => {
    const code = fs.readFileSync(path.join(rootDir, file), 'utf8').replace(/<\/script/gi, '<\\/script');
    return `<script>\n/* ${file} */\n${code}</script>`;
  });
  return html;
}

if (require.main === module) {
  const out = path.join(rootDir, 'dist', 'geode-warden.html');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, buildStandalone());
  console.log(`Wrote ${path.relative(rootDir, out)}`);
}

module.exports = { buildStandalone };
