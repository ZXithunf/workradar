// Renders docs/src/*.html to docs/*.pdf with the pre-installed Chromium.
// Usage: node scripts/build-docs.cjs
const { chromium } = require('playwright');
const fs = require('fs'); const path = require('path');
(async () => {
  const src = path.join(__dirname, '..', 'docs', 'src');
  const out = path.join(__dirname, '..', 'docs');
  const b = await chromium.launch();
  for (const f of fs.readdirSync(src).filter((f) => f.endsWith('.html'))) {
    const p = await b.newPage();
    await p.goto('file://' + path.join(src, f), { waitUntil: 'networkidle' });
    const pdf = path.join(out, f.replace('.html', '.pdf'));
    await p.pdf({ path: pdf, format: 'A4', printBackground: true, preferCSSPageSize: true,
      displayHeaderFooter: true, headerTemplate: '<span></span>',
      footerTemplate: '<div style="font-size:8px;color:#94a3b8;width:100%;text-align:center;">WorkRadar · <span class="pageNumber"></span>/<span class="totalPages"></span></div>' });
    console.log('wrote', pdf);
  }
  await b.close();
})();
