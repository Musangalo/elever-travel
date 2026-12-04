// Renders tools/art/invoice-banner.html to assets/photos/large/invoice-holiday.jpg (1200x630)
// and the PDF header strip assets/invoice-pdf-header.jpg. Run: node tools/art/render-invoice-banner.js
const path = require('path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..', '..');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.goto('file://' + path.join(root, 'tools/art/invoice-banner.html'), { waitUntil: 'networkidle' }).catch(() => {});
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(root, 'assets/photos/large/invoice-holiday.jpg'), type: 'jpeg', quality: 82 });
  // Wide strip for the top of the PDF invoice
  const wide = await browser.newPage({ viewport: { width: 1200, height: 340 }, deviceScaleFactor: 1.5 });
  await wide.goto('file://' + path.join(root, 'tools/art/invoice-banner.html#wide'), { waitUntil: 'networkidle' }).catch(() => {});
  await wide.waitForTimeout(500);
  await wide.screenshot({ path: path.join(root, 'assets/invoice-pdf-header.jpg'), type: 'jpeg', quality: 80 });
  await browser.close();
})();
