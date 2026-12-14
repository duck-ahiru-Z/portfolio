// Public GitHub contribution data, loaded independently of the portfolio data.
document.addEventListener('DOMContentLoaded', async () => {
  const section = document.getElementById('github-activity');
  if (!section) return;

  const status = document.getElementById('github-activity-status');
  const content = document.getElementById('github-activity-content');
  const calendar = document.getElementById('github-calendar');
  const chart = document.getElementById('github-chart');
  const period = document.getElementById('github-period');
  const dayMs = 86400000;
  const dateKey = date => date.toISOString().slice(0, 10);

  try {
    // This public, unauthenticated API mirrors the GitHub profile calendar.
    const response = await fetch('https://github-contributions-api.jogruber.de/v4/duck-ahiru-Z?y=all', {
      signal: AbortSignal.timeout(10000)
    });
    if (!response.ok) throw new Error('GitHub activity unavailable');
    const data = await response.json();
    if (!Array.isArray(data.contributions)) throw new Error('Invalid contribution data');

    const today = new Date();
    const end = new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()));
    const start = new Date(end.getTime() - 364 * dayMs);
    const days = new Map();
    for (const item of data.contributions) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(item.date) || !Number.isSafeInteger(item.count) || item.count < 0 || !Number.isInteger(item.level) || item.level < 0 || item.level > 4) continue;
      if (item.date <= dateKey(end)) days.set(item.date, item);
    }
    if (!days.size) throw new Error('No contribution data');

    // Keep unavailable days visually distinct from known zero-activity days.
    let total = 0;
    for (let time = start.getTime(); time <= end.getTime(); time += dayMs) {
      const date = new Date(time);
      const key = dateKey(date);
      const item = days.get(key);
      const cell = document.createElement('span');
      cell.className = 'github-calendar-day';
      cell.style.gridRow = String(date.getUTCDay() + 1);
      cell.style.gridColumn = String(Math.floor(((time - start.getTime()) / dayMs + start.getUTCDay()) / 7) + 1);
      cell.dataset.level = item ? String(item.level) : 'unknown';
      cell.title = item ? `${key}: ${item.count} contributions` : `${key}: データなし`;
      cell.setAttribute('aria-label', cell.title);
      calendar.appendChild(cell);
      total += item?.count ?? 0;
    }

    function renderChart() {
      const monthly = period.value === 'month';
      const totals = new Map();
      if (monthly) {
        for (let i = 11; i >= 0; i--) {
          const month = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() - i, 1));
          totals.set(dateKey(month).slice(0, 7), 0);
        }
      }
      for (const [date, item] of days) {
        const key = date.slice(0, monthly ? 7 : 4);
        if (!monthly || totals.has(key)) totals.set(key, (totals.get(key) ?? 0) + item.count);
      }
      const max = Math.max(1, ...totals.values());
      chart.replaceChildren();
      for (const [label, count] of [...totals].sort(([a], [b]) => a.localeCompare(b))) {
        const row = document.createElement('div');
        row.className = 'github-chart-row';
        const name = document.createElement('span');
        name.textContent = label;
        const track = document.createElement('span');
        track.className = 'github-chart-track';
        const bar = document.createElement('span');
        bar.style.width = `${count / max * 100}%`;
        track.appendChild(bar);
        const value = document.createElement('span');
        value.className = 'github-chart-value';
        value.textContent = count.toLocaleString('ja-JP');
        row.append(name, track, value);
        chart.appendChild(row);
      }
    }

    status.textContent = `直近365日：${total.toLocaleString('ja-JP')} contributions`;
    period.addEventListener('change', renderChart);
    renderChart();
    content.hidden = false;
  } catch (error) {
    status.textContent = '活動データを取得できませんでした。GitHubプロフィールで確認できます。';
  }
});
