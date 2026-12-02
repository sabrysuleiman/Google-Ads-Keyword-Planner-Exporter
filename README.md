# Google Ads Keyword Planner Exporter (GAKPE)

[![Chrome Extension](https://img.shields.io/badge/Chrome-Extension-4285F4?style=flat-square&logo=googlechrome&logoColor=white)](https://developer.chrome.com/docs/extensions/)
[![Manifest V3](https://img.shields.io/badge/Manifest-V3-green?style=flat-square)](https://developer.chrome.com/docs/extensions/mv3/intro/)
[![License](https://img.shields.io/badge/License-Apache%202.0-blue?style=flat-square)](./LICENSE)
[![Version](https://img.shields.io/badge/version-1.0.0-orange?style=flat-square)](./manifest.json)

Export keyword ideas from Google Ads Keyword Planner to CSV in one click — no copy-paste, no manual scrolling.

GAKPE reads the Keyword Planner results table directly in your browser, auto-scrolls to load every row, and downloads a clean, Excel-ready CSV with keyword, average monthly searches, and competition.

---

## ✨ Features

- **One-click export** — scrape and download in a single action
- **Auto-scroll loader** — automatically scrolls the virtualized results table until all rows are loaded
- **Clean CSV output** — UTF-8 with BOM, so Microsoft Excel opens it correctly out of the box
- **Live progress UI** — dark-themed popup with progress bar and real-time terminal-style log
- **Re-export anytime** — re-download the last scrape without re-running it
- **Private by design** — everything runs locally in your browser; no servers, no tracking, no data leaves your machine
- **Lightweight** — no dependencies, no build step, just 3 files (Manifest V3)

## 📦 Exported Columns

| CSV Header | Source in Keyword Planner | Example |
|---|---|---|
| `keyword` | Keyword idea text | `running shoes` |
| `Avg. monthly searches` | Avg. monthly searches range | `10K – 100K` |
| `Competition` | Competition level | `Low` |

Example output (`keyword_planner_2024-01-15T10-30-00.csv`):

```csv
keyword,Avg. monthly searches,Competition
running shoes,10K – 100K,Low
best running shoes for men,1K – 10K,Medium
trail running shoes,1K – 10K,Low
```

## 🚀 Installation

### Option 1: Load unpacked (recommended for now)

1. Download or clone this repository:
   ```bash
   git clone https://github.com/sabrysuleiman/Google-Ads-Keyword-Planner-Exporter.git
   ```
2. Open Chrome and go to `chrome://extensions`
3. Enable **Developer mode** (toggle in the top-right corner)
4. Click **Load unpacked**
5. Select the `gakpe` folder from this repo
6. Pin the extension to your toolbar for quick access

### Option 2: Chrome Web Store

> Coming soon. Star this repo to get notified on release.

## 🧭 Usage

1. Go to [ads.google.com](https://ads.google.com) → **Tools → Keyword Planner → Discover new keywords**
2. Enter seed keywords, set location/language, and click **Get Results**
3. Wait until the results table (`div.particle-table-row`) is visible
4. Open the **Keyword Planner Export** extension popup
5. Click **▶ Start Export**
   - The extension scrolls the table to load all rows
   - Watch progress in the popup terminal log
   - The CSV downloads automatically when scraping finishes
6. Click **💾 Export CSV** anytime to re-download the same data

## 🛠️ Project Structure

```text
gakpe/
├── manifest.json   # MV3 manifest (permissions, host access, popup entry)
├── popup.html      # Extension popup UI (dark theme + terminal log)
├── popup.js        # Popup logic + in-page scraper (scrapeKeywordsOnPage)
├── LICENSE         # Apache 2.0
└── README.md       # You are here
```

### How it works

1. `popup.js` injects `scrapeKeywordsOnPage()` into the active tab via `chrome.scripting.executeScript`
2. The in-page function locates `div.particle-table-row[role="row"]` rows and extracts:
   - `ess-cell[essfield="keyword"]`
   - `ess-cell[essfield="stats.search_volume"]`
   - `ess-cell[essfield="competition"]`
3. It scrolls the table container (up to 30 rounds) until the row count stabilizes
4. Rows stream back to the popup via `SCRAPE_UPDATE` messages
5. The popup builds a properly escaped CSV (`data:text/csv` URL) and saves it with `chrome.downloads`

## 🔐 Permissions Explained

| Permission | Why it's needed |
|---|---|
| `activeTab` | Access the currently open Keyword Planner tab to read the table |
| `scripting` | Inject the table parser into the Keyword Planner page |
| `downloads` | Save the generated CSV file to your computer |
| `https://ads.google.com/*` | Run only on Google Ads pages — nowhere else |

No analytics, no remote code, no external requests. All processing happens locally.

## ✅ Requirements

- Google Chrome 88+ (or any Chromium browser: Edge, Brave, Arc)
- Access to Google Ads Keyword Planner (free Google Ads account required)
- Keyword Planner results table loaded and visible before starting

## 🧩 Troubleshooting

| Problem | Fix |
|---|---|
| `Finished with 0 rows` | Make sure the results table is fully loaded and visible. Scroll once manually, then retry. |
| Warning about non-Ads tab | Navigate to `ads.google.com` Keyword Planner results before clicking Start. |
| CSV looks garbled in Excel | It shouldn't — the file includes a UTF-8 BOM. Open with Excel → Data → From Text/CSV if needed. |
| Row count stops growing | Google lazy-loads rows; the scraper waits ~700ms per scroll for up to 30 rounds. Very large result sets may need a second run. |
| Google changes the page DOM | If `particle-table-row` / `ess-cell` selectors change, the parser in `scrapeKeywordsOnPage()` needs updating — PRs welcome. |

## 🤝 Contributing

Contributions are welcome! If Google changes the Keyword Planner markup or you want to add columns (e.g. top-of-page bid, YoY change):

1. Fork the repo
2. Create a feature branch: `git checkout -b feature/my-improvement`
3. Commit your changes: `git commit -m "Add my improvement"`
4. Push and open a Pull Request

Please keep PRs focused and describe the Planner UI version you tested against.

## 📄 License

This project is licensed under the **Apache License 2.0** — see the [LICENSE](./LICENSE) file for details.

## ⚠️ Disclaimer

This is an unofficial community tool. It is not affiliated with, endorsed, or sponsored by Google. Google Ads and Keyword Planner are trademarks of Google LLC. Use in accordance with Google's Terms of Service. The authors accept no responsibility for changes to Google's page structure that may break scraping.

---

If this saves you time, please ⭐ star the repo — it helps others find it.
