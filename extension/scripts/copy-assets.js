/**
 * Post-build script: copies static assets (manifest.json, popup.html)
 * from src/ into dist/ so the extension is loadable as-is from dist/.
 */
const fs = require('fs');
const path = require('path');

const src = path.join(__dirname, '..', 'src');
const dist = path.join(__dirname, '..', 'dist');

if (!fs.existsSync(dist)) fs.mkdirSync(dist, { recursive: true });

const assets = ['manifest.json', 'popup.html'];
for (const asset of assets) {
  const srcPath = path.join(src, asset);
  const destPath = path.join(dist, asset);
  if (fs.existsSync(srcPath)) {
    fs.copyFileSync(srcPath, destPath);
    console.log(`Copied ${asset} → dist/`);
  }
}
