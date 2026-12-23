const fs = require('fs');
const { consola } = require('consola');

const manifestPaths = [
  './build/chrome-mv3-prod/manifest.json',
  './build/chrome-mv3-dev/manifest.json',
  './build/firefox-mv3-prod/manifest.json',
  './build/firefox-mv3-dev/manifest.json',
];

for (const manifestPath of manifestPaths) {
  if (!fs.existsSync(manifestPath)) {
    consola.info(`File not found, skipping: ${manifestPath}`);
    continue;
  }
  const manifestData = fs.readFileSync(manifestPath);
  const manifestObj = JSON.parse(manifestData);
  delete manifestObj.web_accessible_resources;
  if (manifestPath === './build/firefox-mv3-prod/manifest.json') {
    manifestObj.content_scripts?.sort((a, b) =>
      (a.js?.[0] ?? '').localeCompare(b.js?.[0] ?? '', 'en')
    );
  }
  fs.writeFileSync(manifestPath, JSON.stringify(manifestObj, null, 2));
  consola.success(`Removed web_accessible_resources from ${manifestPath} `);
}
