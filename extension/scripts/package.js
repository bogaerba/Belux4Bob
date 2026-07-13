/**
 * Packages the built extension dist/ directory into extension.zip
 * ready for Chrome Web Store submission.
 */
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const dist = path.join(__dirname, '..', 'dist');
const out = path.join(__dirname, '..', 'extension.zip');

if (!fs.existsSync(dist)) {
  console.error('dist/ not found — run npm run build first');
  process.exit(1);
}

if (fs.existsSync(out)) fs.rmSync(out);

// Use PowerShell Compress-Archive on Windows, zip on Unix
if (process.platform === 'win32') {
  execSync(
    `powershell Compress-Archive -Path "${dist}\\*" -DestinationPath "${out}"`,
    { stdio: 'inherit' },
  );
} else {
  execSync(`cd "${dist}" && zip -r "${out}" .`, { stdio: 'inherit' });
}

console.log(`Packaged → ${out}`);
