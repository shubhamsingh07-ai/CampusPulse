/* Clean responsive SVG Charts (no external CDN chart libraries needed) */
(function () {
  function pctColor(pct, threshold = 75) {
    if (pct >= threshold + 7) return '#16A34A';
    if (pct >= threshold) return '#0284C7';
    if (pct >= threshold - 7) return '#D97706';
    return '#DC2626';
  }

  function donutRing(pct, { size = 104, stroke = 10, label = 'Presenty', threshold = 75 } = {}) {
    const r = (size - stroke) / 2;
    const c = 2 * Math.PI * r;
    const clamped = Math.max(0, Math.min(100, pct));
    const offset = c - (clamped / 100) * c;
    const color = pctColor(pct, threshold);
    return `
      <div class="ring-wrap" style="width:${size}px;height:${size}px;">
        <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" style="transform:rotate(-90deg);">
          <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--bg-muted)" stroke-width="${stroke}" />
          <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="${stroke}"
            stroke-linecap="round" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}"
            style="transition:stroke-dashoffset 0.5s ease;" />
        </svg>
        <div class="ring-center">
          <div class="ring-value" style="font-size:${size < 90 ? 16 : 21}px;color:${color};">${pct}%</div>
          ${label ? `<div class="ring-label">${label}</div>` : ''}
        </div>
      </div>
    `;
  }

  // Bar chart for subject averages or weekly trend
  function barChart(items, { height = 210, threshold = 75, valueSuffix = '%', showThreshold = true } = {}) {
    if (!items || !items.length) {
      return '<div class="empty-state">No chart data available yet.</div>';
    }
    const w = 520;
    const padL = 38, padR = 14, padT = 22, padB = 38;
    const chartW = w - padL - padR;
    const chartH = height - padT - padB;
    const step = chartW / items.length;
    const barW = Math.min(44, step * 0.56);

    const gridLines = [0, 25, 50, 75, 100].map((v) => {
      const y = padT + chartH - (v / 100) * chartH;
      return `
        <line x1="${padL}" y1="${y}" x2="${w - padR}" y2="${y}" stroke="var(--border)" stroke-dasharray="${v === threshold ? '4 4' : ''}" stroke-width="1"/>
        <text x="${padL - 8}" y="${y + 4}" text-anchor="end" font-size="10.5" fill="var(--text-muted)">${v}</text>
      `;
    }).join('');

    const thY = padT + chartH - (threshold / 100) * chartH;
    const thresholdLine = showThreshold ? `
      <line x1="${padL}" y1="${thY}" x2="${w - padR}" y2="${thY}" stroke="#DC2626" stroke-width="1.3" stroke-dasharray="5 4" opacity="0.7"/>
      <text x="${w - padR}" y="${thY - 4}" text-anchor="end" font-size="10" font-weight="600" fill="#DC2626">${threshold}% min</text>
    ` : '';

    const bars = items.map((item, i) => {
      const x = padL + i * step + (step - barW) / 2;
      const val = Math.max(0, Math.min(100, item.value));
      const bh = (val / 100) * chartH;
      const y = padT + chartH - bh;
      const fill = item.color || pctColor(val, threshold);
      return `
        <g>
          <rect x="${x}" y="${y}" width="${barW}" height="${Math.max(2, bh)}" rx="6" fill="${fill}" opacity="0.9">
            <title>${item.label}: ${item.value}${valueSuffix}</title>
          </rect>
          <text x="${x + barW / 2}" y="${Math.max(12, y - 6)}" text-anchor="middle" font-size="11" font-weight="700" fill="var(--text-primary)">${item.value}${valueSuffix}</text>
          <text x="${x + barW / 2}" y="${height - 14}" text-anchor="middle" font-size="11" fill="var(--text-secondary)">${item.label}</text>
        </g>
      `;
    }).join('');

    return `
      <svg viewBox="0 0 ${w} ${height}" width="100%" style="display:block;max-height:${height}px;" role="img" aria-label="Bar chart">
        ${gridLines}
        ${bars}
        ${thresholdLine}
      </svg>
    `;
  }

  // Smooth SVG area/line trend chart
  function trendChart(points, { height = 200, threshold = 75 } = {}) {
    if (!points || points.length < 2) {
      return '<div class="empty-state">Not enough data for trend.</div>';
    }
    const w = 520;
    const padL = 38, padR = 20, padT = 20, padB = 34;
    const chartW = w - padL - padR;
    const chartH = height - padT - padB;
    const minY = 40, maxY = 100;

    const toX = (i) => padL + (i / (points.length - 1)) * chartW;
    const toY = (v) => padT + chartH - ((Math.max(minY, Math.min(maxY, v)) - minY) / (maxY - minY)) * chartH;

    const coords = points.map((p, i) => ({ x: toX(i), y: toY(p.pct), ...p }));
    const linePath = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');
    const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${padT + chartH} L ${coords[0].x.toFixed(1)} ${padT + chartH} Z`;

    const grid = [40, 60, 75, 90, 100].map((v) => {
      const y = toY(v);
      return `
        <line x1="${padL}" y1="${y}" x2="${w - padR}" y2="${y}" stroke="${v === threshold ? '#DC2626' : 'var(--border)'}"
          stroke-dasharray="${v === threshold ? '5 4' : ''}" opacity="${v === threshold ? '0.65' : '1'}" />
        <text x="${padL - 8}" y="${y + 4}" text-anchor="end" font-size="10.5" fill="${v === threshold ? '#DC2626' : 'var(--text-muted)'}">${v}%</text>
      `;
    }).join('');

    const dots = coords.map((c) => `
      <g>
        <circle cx="${c.x}" cy="${c.y}" r="5" fill="var(--bg-surface)" stroke="var(--accent)" stroke-width="2.5">
          <title>${c.label}: ${c.pct}% (${c.attended}/${c.total})</title>
        </circle>
        <text x="${c.x}" y="${c.y - 10}" text-anchor="middle" font-size="10.5" font-weight="700" fill="var(--text-primary)">${c.pct}%</text>
        <text x="${c.x}" y="${height - 10}" text-anchor="middle" font-size="11" fill="var(--text-secondary)">${c.label}</text>
      </g>
    `).join('');

    return `
      <svg viewBox="0 0 ${w} ${height}" width="100%" style="display:block;max-height:${height}px;" role="img" aria-label="Weekly attendance trend chart">
        <defs>
          <linearGradient id="trendGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="var(--accent)" stop-opacity="0.22" />
            <stop offset="100%" stop-color="var(--accent)" stop-opacity="0.01" />
          </linearGradient>
        </defs>
        ${grid}
        <path d="${areaPath}" fill="url(#trendGrad)" />
        <path d="${linePath}" fill="none" stroke="var(--accent)" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" />
        ${dots}
      </svg>
    `;
  }

  window.CHARTS = {
    pctColor,
    donutRing,
    barChart,
    trendChart
  };
})();
