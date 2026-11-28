// Usage: node promo/render.js <format> <out.mp4> [fps] [still times...]
//   formats: 169 = horizontal landscapes, 916L = vertical landscapes, 916 / 45 = all-cards version
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const path = require('path');

(async () => {
  const fmt = process.argv[2] || '916';
  const out = process.argv[3] || 'out.mp4';
  const fps = +(process.argv[4] || 30);
  const stills = process.argv.slice(5).map(Number);
  // 916 / 45 = all-cards page (promo.html); 169 = landscape page; 916L = landscape page, vertical
  const land = fmt === '169' || fmt === '916L';
  const W = fmt === '169' ? 1920 : 1080, H = fmt === '45' ? 1350 : fmt === '169' ? 1080 : 1920;
  const browser = await chromium.launch({ args: ['--allow-file-access-from-files'] });
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  page.on('pageerror', e => console.log('PAGEERR', e.message));
  await page.goto('file://' + path.join(__dirname, land ? 'landscape.html' : 'cards.html') + '?fmt=' + fmt.replace('L', ''));
  await page.evaluate(() => window.ready);
  await page.waitForTimeout(500);

  if (stills.length) {
    for (const t of stills) {
      await page.evaluate(t => setTime(t), t);
      await page.screenshot({ path: `${out}-${t}.png` });
    }
    await browser.close();
    return;
  }

  const total = await page.evaluate(() => window.TOTAL);
  const frames = Math.round(total * fps);
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-i', '-',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out],
    { stdio: ['pipe', 'inherit', 'inherit'] });
  for (let f = 0; f < frames; f++) {
    await page.evaluate(t => setTime(t), f / fps);
    const buf = await page.screenshot({ type: 'jpeg', quality: 95 });
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    if (f % 90 === 0) console.log(`${fmt}: frame ${f}/${frames}`);
  }
  ff.stdin.end();
  await new Promise(r => ff.on('close', r));
  await browser.close();
  console.log('done', out);
})();
