// GitHubの活動データは、ほかのポートフォリオ情報とは独立して読み込む。
document.addEventListener('DOMContentLoaded', async () => {
  const section = document.getElementById('github-activity');
  if (!section) return;

  const API_URL = 'https://github-contributions-api.jogruber.de/v4/duck-ahiru-Z?y=all';
  const DAY_MS = 86400000;
  const CALENDAR_DAYS = 365;
  const status = document.getElementById('github-activity-status');
  const content = document.getElementById('github-activity-content');
  const calendar = document.getElementById('github-calendar');
  const chart = document.getElementById('github-chart');
  const period = document.getElementById('github-period');

  function dateKey(date) {
    return date.toISOString().slice(0, 10);
  }

  // 公開プロフィールの活動データを日付ごとに整理する。
  async function loadContributions(end) {
    const response = await fetch(API_URL, {
      signal: AbortSignal.timeout(10000)
    });
    if (!response.ok) throw new Error('GitHub activity unavailable');

    const data = await response.json();
    if (!Array.isArray(data.contributions)) {
      throw new Error('Invalid contribution data');
    }

    const days = new Map();
    for (const item of data.contributions) {
      const validDate = /^\d{4}-\d{2}-\d{2}$/.test(item.date);
      const validCount = Number.isSafeInteger(item.count) && item.count >= 0;
      const validLevel = Number.isInteger(item.level) && item.level >= 0 && item.level <= 4;
      if (validDate && validCount && validLevel && item.date <= dateKey(end)) {
        days.set(item.date, item);
      }
    }

    if (!days.size) throw new Error('No contribution data');
    return days;
  }

  // 直近365日を週単位で並べ、活動合計を返す。
  function renderCalendar(days, end) {
    const start = new Date(end.getTime() - (CALENDAR_DAYS - 1) * DAY_MS);
    const firstWeekday = start.getUTCDay();
    let total = 0;

    for (let offset = 0; offset < CALENDAR_DAYS; offset++) {
      const date = new Date(start.getTime() + offset * DAY_MS);
      const key = dateKey(date);
      const item = days.get(key);
      const cell = document.createElement('span');

      cell.className = 'github-calendar-day';
      cell.style.gridRow = String(date.getUTCDay() + 1);
      cell.style.gridColumn = String(Math.floor((offset + firstWeekday) / 7) + 1);
      // 未取得の日付は活動0件の日付と区別する。
      cell.dataset.level = item ? String(item.level) : 'unknown';
      cell.title = item ? `${key}: ${item.count} contributions` : `${key}: データなし`;
      cell.setAttribute('aria-label', cell.title);

      calendar.appendChild(cell);
      total += item?.count ?? 0;
    }
    return total;
  }

  // 月別は直近12か月、年別は取得できた全期間を集計する。
  function aggregateContributions(days, end, monthly) {
    const totals = new Map();

    if (monthly) {
      for (let i = 11; i >= 0; i--) {
        const month = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() - i, 1));
        totals.set(dateKey(month).slice(0, 7), 0);
      }
    }

    for (const [date, item] of days) {
      const key = date.slice(0, monthly ? 7 : 4);
      if (!monthly || totals.has(key)) {
        totals.set(key, (totals.get(key) ?? 0) + item.count);
      }
    }
    return totals;
  }

  function renderChart(totals) {
    const max = Math.max(1, ...totals.values());
    const sortedTotals = [...totals].sort(([a], [b]) => a.localeCompare(b));
    chart.replaceChildren();

    for (const [label, count] of sortedTotals) {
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

  // 初期表示と集計期間の切り替え。
  try {
    const today = new Date();
    const end = new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()));
    const days = await loadContributions(end);
    const total = renderCalendar(days, end);

    function updateChart() {
      const totals = aggregateContributions(days, end, period.value === 'month');
      renderChart(totals);
    }

    status.textContent = `直近365日：${total.toLocaleString('ja-JP')} contributions`;
    period.addEventListener('change', updateChart);
    updateChart();
    content.hidden = false;
  } catch (error) {
    status.textContent = '活動データを取得できませんでした。GitHubプロフィールで確認できます。';
  }
});
