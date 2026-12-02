document.addEventListener('DOMContentLoaded', () => {
  const startBtn = document.getElementById('startBtn');
  const exportBtn = document.getElementById('exportBtn');
  const progressBar = document.getElementById('progressBar');
  const progressText = document.getElementById('progressText');
  const terminalLog = document.getElementById('terminalLog');

  let scrapedRows = [];
  let isScraping = false;

  function formatTime() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  }

  function escapeHtml(str) {
    if (typeof str !== 'string') return String(str || '');
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function appendLog(message, level = 'info') {
    const line = document.createElement('div');
    line.className = 'log-line';
    const tag = level.toUpperCase();
    line.innerHTML = `<span class="log-time">[${formatTime()}]</span> <span class="log-${level}">[${tag}]</span> ${escapeHtml(message)}`;
    terminalLog.appendChild(line);
    terminalLog.scrollTop = terminalLog.scrollHeight;
  }

  function updateProgress(current) {
    progressText.innerText = `${current} keyword${current === 1 ? '' : 's'}`;
    progressBar.style.width = current > 0 ? '100%' : '0%';
  }

  function escapeCsvCell(value) {
    const s = value === null || value === undefined ? '' : String(value);
    if (/[",\n\r]/.test(s)) {
      return '"' + s.replace(/"/g, '""') + '"';
    }
    return s;
  }

  function triggerCsvExport(data) {
    if (!data || data.length === 0) {
      appendLog('No keywords available to export.', 'warn');
      return;
    }

    appendLog(`Exporting ${data.length} keywords to CSV...`, 'info');

    const header = ['keyword', 'Avg. monthly searches', 'Competition'];
    const lines = [header.map(escapeCsvCell).join(',')];
    for (const row of data) {
      lines.push([
        escapeCsvCell(row.keyword),
        escapeCsvCell(row.avg_monthly_searches),
        escapeCsvCell(row.competition)
      ].join(','));
    }

    const csvStr = '﻿' + lines.join('\r\n');
    const dataUrl = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csvStr);

    const dateStr = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const filename = `keyword_planner_${dateStr}.csv`;

    chrome.downloads.download({
      url: dataUrl,
      filename: filename,
      saveAs: false
    }, (downloadId) => {
      if (chrome.runtime.lastError) {
        appendLog('Export error: ' + chrome.runtime.lastError.message, 'error');
      } else {
        appendLog(`CSV exported successfully as '${filename}'`, 'success');
      }
    });
  }

  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request && request.action === 'SCRAPE_UPDATE') {
      if (request.message) {
        appendLog(request.message, request.level || 'info');
      }
      if (typeof request.current === 'number') {
        updateProgress(request.current);
      }
      if (Array.isArray(request.rowsData) && request.rowsData.length > 0) {
        scrapedRows = request.rowsData;
        exportBtn.disabled = false;
      }
    }
  });

  exportBtn.addEventListener('click', () => {
    triggerCsvExport(scrapedRows);
  });

  startBtn.addEventListener('click', async () => {
    if (isScraping) return;

    scrapedRows = [];
    isScraping = true;
    startBtn.disabled = true;
    exportBtn.disabled = true;

    terminalLog.innerHTML = '';
    updateProgress(0);

    appendLog('Initializing Keyword Planner export...', 'info');

    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    if (!tab || !tab.id) {
      appendLog('Error: Could not find active Chrome tab.', 'error');
      startBtn.disabled = false;
      isScraping = false;
      return;
    }

    if (!tab.url || !tab.url.includes('ads.google.com')) {
      appendLog('Warning: Active tab does not look like Google Ads. Open Keyword Planner results first.', 'warn');
    }

    try {
      appendLog('Reading Keyword Planner table rows...', 'info');
      const results = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: scrapeKeywordsOnPage
      });

      if (results && results[0] && results[0].result !== undefined) {
        scrapedRows = results[0].result;

        if (scrapedRows.length === 0) {
          appendLog('Finished with 0 rows. Make sure the Keyword Planner results table is loaded and visible.', 'warn');
        } else {
          updateProgress(scrapedRows.length);
          appendLog(`Done! Found ${scrapedRows.length} keywords.`, 'success');
          exportBtn.disabled = false;
          triggerCsvExport(scrapedRows);
        }
      } else {
        appendLog('Failed to retrieve results from tab.', 'error');
      }
    } catch (err) {
      console.error('Export execution error:', err);
      appendLog('Execution error: ' + err.message, 'error');
    } finally {
      startBtn.disabled = false;
      isScraping = false;
    }
  });

  appendLog("Ready. Open Keyword Planner results, then click 'Start Export'.", 'info');
});

// Runs inside the Keyword Planner page.
async function scrapeKeywordsOnPage() {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const clean = (s) => (s || '').replace(/\s+/g, ' ').trim();

  function notifyPopup(level, message, rows) {
    try {
      chrome.runtime.sendMessage({
        action: 'SCRAPE_UPDATE',
        level,
        message,
        current: Array.isArray(rows) ? rows.length : 0,
        rowsData: Array.isArray(rows) ? rows : []
      });
    } catch (e) {
      // popup closed — ignore
    }
  }

  function extractRows() {
    const all = Array.from(document.querySelectorAll('div.particle-table-row[role="row"]'));
    const out = [];
    for (const row of all) {
      const kwCell = row.querySelector('ess-cell[essfield="keyword"]');
      if (!kwCell) continue; // skip header / non-data rows

      const kwEl =
        row.querySelector('ess-cell[essfield="keyword"] .keyword') ||
        row.querySelector('ess-cell[essfield="keyword"] keyword-text') ||
        kwCell;
      const volEl =
        row.querySelector('ess-cell[essfield="stats.search_volume"] .value-text') ||
        row.querySelector('ess-cell[essfield="stats.search_volume"]');
      const compCell = row.querySelector('ess-cell[essfield="competition"] text-field') ||
        row.querySelector('ess-cell[essfield="competition"]');

      const keyword = clean(kwEl ? kwEl.innerText : '');
      if (!keyword) continue;
      const lowered = keyword.toLowerCase();
      if (lowered === 'keyword' || lowered === 'keyword ideas') continue;

      out.push({
        keyword,
        avg_monthly_searches: clean(volEl ? volEl.innerText : ''),
        competition: clean(compCell ? compCell.innerText : '')
      });
    }
    return out;
  }

  function findScrollContainer() {
    const firstRow = document.querySelector('div.particle-table-row[role="row"]');
    let el = firstRow ? firstRow.parentElement : document.scrollingElement;
    while (el && el !== document.body && el !== document.documentElement) {
      try {
        if (el.scrollHeight > el.clientHeight + 50) return el;
      } catch (e) { /* ignore */ }
      el = el.parentElement;
    }
    return document.scrollingElement || document.documentElement;
  }

  notifyPopup('info', 'Scrolling table to load all rows...', []);

  try {
    const scroller = findScrollContainer();
    let stableRounds = 0;
    let lastCount = -1;
    for (let i = 0; i < 30; i++) {
      const rows = extractRows();
      if (rows.length === lastCount) {
        stableRounds++;
      } else {
        stableRounds = 0;
        lastCount = rows.length;
      }
      notifyPopup('scrape', `Loaded ${rows.length} rows so far...`, rows);
      if (stableRounds >= 4) break;
      try {
        if (scroller === document.scrollingElement || scroller === document.documentElement) {
          window.scrollTo(0, document.body.scrollHeight);
        } else {
          scroller.scrollTop = scroller.scrollHeight;
        }
      } catch (e) { /* ignore */ }
      await sleep(700);
    }
  } catch (e) {
    notifyPopup('warn', 'Auto-scroll skipped: ' + e.message, extractRows());
  }

  const finalRows = extractRows();
  notifyPopup('success', `Table read complete with ${finalRows.length} rows.`, finalRows);
  return finalRows;
}
