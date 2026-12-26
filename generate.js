const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

// Question IDs
const QUESTIONS = ['q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'q7', 'q8', 'q9', 'q10', 'q11', 'q12', 'q13', 'q14'];

// Synthetic graph data
const GRAPH_DATA = {
  q1: { labels: ['Reuse or pass on', 'Repair and keep using', 'Recycle at a collection point', 'Store in a drawer', 'General rubbish'], counts: [42, 28, 18, 8, 4], shares: ['42%', '28%', '18%', '8%', '4%'] },
  q2: { labels: ['Reuse or pass on', 'Repair and keep using', 'Recycle at a collection point', 'Store in a drawer', 'General rubbish'], counts: [35, 25, 20, 12, 8], shares: ['35%', '25%', '20%', '12%', '8%'] },
  q3: { labels: ['Reuse or pass on', 'Repair and keep using', 'Recycle at a collection point', 'Store in a drawer', 'General rubbish'], counts: [50, 30, 15, 5, 0], shares: ['50%', '30%', '15%', '5%', '0%'] },
  q4: { labels: ['Reuse or pass on', 'Repair and keep using', 'Recycle at a collection point', 'Store in a drawer', 'General rubbish'], counts: [20, 30, 25, 15, 10], shares: ['20%', '30%', '25%', '15%', '10%'] },
  q5: { labels: ['Reuse or pass on', 'Repair and keep using', 'Recycle at a collection point', 'Store in a drawer', 'General rubbish'], counts: [40, 27, 19, 8, 6], shares: ['40%', '27%', '19%', '8%', '6%'] },
  q6: { labels: ['Reuse or pass on', 'Repair and keep using', 'Recycle at a collection point', 'Store in a drawer', 'General rubbish'], counts: [30, 28, 22, 12, 8], shares: ['30%', '28%', '22%', '12%', '8%'] },
  q7: { labels: ['Reuse or pass on', 'Repair and keep using', 'Recycle at a collection point', 'Store in a drawer', 'General rubbish'], counts: [45, 25, 18, 7, 5], shares: ['45%', '25%', '18%', '7%', '5%'] },
  q8: { labels: ['Reuse or pass on', 'Repair and keep using', 'Recycle at a collection point', 'Store in a drawer', 'General rubbish'], counts: [38, 26, 20, 11, 5], shares: ['38%', '26%', '20%', '11%', '5%'] },
  q9: { labels: ['Reuse or pass on', 'Repair and keep using', 'Recycle at a collection point', 'Store in a drawer', 'General rubbish'], counts: [48, 29, 17, 4, 2], shares: ['48%', '29%', '17%', '4%', '2%'] },
  q10: { labels: ['Reuse or pass on', 'Repair and keep using', 'Recycle at a collection point', 'Store in a drawer', 'General rubbish'], counts: [32, 27, 23, 13, 5], shares: ['32%', '27%', '23%', '13%', '5%'] },
  q11: { labels: ['Reuse or pass on', 'Repair and keep using', 'Recycle at a collection point', 'Store in a drawer', 'General rubbish'], counts: [44, 26, 19, 6, 5], shares: ['44%', '26%', '19%', '6%', '5%'] },
  q12: { labels: ['Reuse or pass on', 'Repair and keep using', 'Recycle at a collection point', 'Store in a drawer', 'General rubbish'], counts: [36, 29, 21, 9, 5], shares: ['36%', '29%', '21%', '9%', '5%'] },
  q13: { labels: ['Reuse or pass on', 'Repair and keep using', 'Recycle at a collection point', 'Store in a drawer', 'General rubbish'], counts: [46, 24, 20, 6, 4], shares: ['46%', '24%', '20%', '6%', '4%'] },
  q14: { labels: ['Reuse or pass on', 'Repair and keep using', 'Recycle at a collection point', 'Store in a drawer', 'General rubbish'], counts: [33, 31, 19, 11, 4], shares: ['33%', '31%', '19%', '11%', '4%'] }
};

// Bar chart logic (from survey-chart.js)
const WIDTH = 760;
const BAR_AREA = WIDTH - 170;
const rowHeight = 54;

function escapeXml(value) {
  return String(value).replace(/[<>&"']/g, (char) => {
    if (char === '<') return '&lt;';
    if (char === '>') return '&gt;';
    if (char === '&') return '&amp;';
    if (char === '"') return '&quot;';
    if (char === "'") return '&apos;';
    return char;
  });
}

function svgOpen(title, description, height) {
  return [
    `<svg viewBox="0 0 ${WIDTH} ${height}" width="100%" height="100%" role="img" aria-label="${escapeXml(title)}" xmlns="http://www.w3.org/2000/svg" style="background: transparent; font-family: inherit;">`,
    `<title>${escapeXml(title)}</title>`,
    `<desc>${escapeXml(description)}</desc>`,
  ];
}

function barChart({ title, description = '', groups = [], suppressed = false }) {
  if (suppressed) return '';
  const visible = groups.filter((group) => !group.suppressed);
  const hidden = groups.filter((group) => group.suppressed).length;
  const max = Math.max(1, ...visible.map((group) => group.count ?? 0));
  const height = 24 + visible.length * rowHeight + (hidden ? 26 : 0);

  const parts = svgOpen(title, description, height);
  visible.forEach((group, index) => {
    const y = 22 + index * rowHeight;
    const width = Math.round(((group.count ?? 0) / max) * BAR_AREA);
    parts.push(
      `<text x="0" y="${y}" font-size="13" style="fill:currentColor">${escapeXml(group.label)}</text>`,
      `<rect x="0" y="${y + 10}" width="${width}" height="14" rx="2" style="fill:var(--bb-accent)" />`,
      `<text x="${width + 10}" y="${y + 21}" font-size="13" style="fill:currentColor">${group.count} · ${group.share}%</text>`,
    );
  });
  if (hidden) {
    const y = 22 + visible.length * rowHeight;
    parts.push(
      `<text x="0" y="${y + 12}" font-size="12" style="fill:var(--bb-text-muted)">${hidden} option(s) suppressed: fewer than five responses.</text>`,
    );
  }
  parts.push('</svg>');
  return parts.join('');
}

async function generateGraphPNG(questionId, data) {
  const title = `How do you usually deal with devices you no longer use? - ${questionId}`;
  const description = `Synthetic survey data for ByteBack graph ${questionId}`;
  
  const groups = data.labels.map((label, i) => ({
    label,
    count: data.counts[i],
    share: data.shares[i],
    suppressed: data.counts[i] < 5,
  }));
  
  const svgString = barChart({ title, description, groups, suppressed: false });
  const svgMatch = svgString.match(/<svg[^>]*>([\s\S]*?)<\/svg>/);
  const innerSVG = svgMatch ? svgMatch[1] : svgString;
  
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  
  // Set viewport to 1200x630 BEFORE loading content
  await page.setViewportSize({ width: 1200, height: 630 });
  
  // Set content with SVG - the SVG has viewBox 0 0 760 470, we render at 1200x630
  await page.setContent(`
    <svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 760 470">
      ${innerSVG}
    </svg>
  `, { waitUntil: 'load' });
  
  // Take screenshot at 1200x630
  const pngBuffer = await page.screenshot({
    type: 'png',
    omitBackground: true,
  });
  
  await browser.close();
  
  const outputPath = path.join(__dirname, 'dist', 'graphs', `graph-${questionId}.png`);
  fs.writeFileSync(outputPath, pngBuffer);
  
  return { success: true, size: pngBuffer.length, path: outputPath };
}

async function main() {
  const OUTPUT_DIR = path.join(__dirname, 'dist', 'graphs');
  if (!fs.existsSync(OUTPUT_DIR)) fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  
  const results = [];
  
  for (const q of QUESTIONS) {
    const data = GRAPH_DATA[q];
    try {
      const result = await generateGraphPNG(q, data);
      results.push({ question: q, success: true, path: result.path, size: result.size });
      console.log(`✅ ${q} → ${result.path} (${result.size} bytes)`);
    } catch (error) {
      console.log(`❌ ${q} → ${error.message}`);
      results.push({ question: q, success: false, error: error.message });
    }
  }
  
  // Generate index page with correct relative paths (from index.html to dist/graphs/)
  let html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>ByteBack Graph Previews</title>
  <style>
    body { font-family: system-ui, sans-serif; max-width: 800px; margin: 2rem auto; padding: 0 1rem; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 1rem; }
    .card { border: 1px solid #e2e8f0; border-radius: 6px; padding: 1rem; text-align: center; }
    .card img { max-width: 100%; height: auto; }
    .card h3 { margin: 0.5rem 0 0.2rem 0; font-size: 0.85rem; }
    .card .url { font-size: 0.75rem; color: #64748b; word-break: break-all; }
  </style>
</head>
<body>
  <h1>ByteBack — Graph Previews</h1>
  <p>Automatically generated PNG previews from synthetic survey data.</p>
  <div class="grid">`;
  
  QUESTIONS.forEach(q => {
    const result = results.find(r => r.question === q);
    const imgFilename = result.success ? `graph-${q}.png` : 'unavailable.png';
    // Relative path from index.html (project root) to dist/graphs/: go up one level then into dist/graphs/
    html += `
    <div class="card">
      <h3>Question ${q}</h3>
      <img src="../dist/graphs/${imgFilename}" alt="Graph preview for question ${q}" />
      <div class="url">${imgFilename}</div>
    </div>`;
  });
  
  html += `</div></body></html>`;
  
  fs.writeFileSync(path.join(__dirname, 'index.html'), html);
  console.log('Index page written');
  
  const successful = results.filter(r => r.success).length;
  const failed = results.filter(r => !r.success).length;
  console.log(`\n${successful} of 14 questions processed successfully`);
  console.log(`${failed} of 14 questions failed`);
  
  if (failed > 0) {
    console.log('\nFailed questions:');
    results.filter(r => !r.success).forEach(r => console.log(`  - ${r.question}: ${r.error}`));
  }
  
  console.log('\nDone. PNG files are in dist/graphs/');
  console.log('Index page is at index.html');
}

main();