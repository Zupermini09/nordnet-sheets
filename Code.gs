/**
 * nordnet-sheets
 * Live Nordnet prices in Google Sheets: no login, no API key.
 *
 * https://github.com/Zupermini09/nordnet-sheets
 * MIT License. Uses the same public endpoints as luimu64/nordnet-sdk (MIT).
 *
 * Unofficial: not affiliated with Nordnet. Nordnet can change or block
 * these endpoints at any time.
 */

// ---- Settings -------------------------------------------------------------
const NN_BASE = 'https://www.nordnet.no';   // or https://www.nordnet.se / .dk / .fi
const NN_CACHE_SECONDS = 300;               // reuse results for 5 minutes
const NN_REFRESH_SHEET = '_nordnet';        // hidden sheet holding the refresh stamp

const NN_HEADERS = {
  'client-id': 'NEXT',
  'ntag': 'NO_NTAG_RECEIVED_YET',
  'accept': 'application/json',
  'referer': NN_BASE + '/',
  'x-nn-href': NN_BASE + '/',
  'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36'
};

// ---- Custom functions -----------------------------------------------------

/**
 * Get live data for a Nordnet stock, fund or ETF.
 *
 * @param {string} query   Ticker or name, e.g. "EQNR", "2020", "2020 Bulkers".
 * @param {string} field   price | close | change_pct | change_1y | name | symbol |
 *                         currency | id | status | volume | turnover | link
 *                         (default: price)
 * @param {any}    refresh Optional: point at '_nordnet'!A1 so the menu/auto-refresh updates the cell.
 * @return The requested value.
 * @customfunction
 */
function NORDNET(query, field, refresh) {
  if (query === '' || query === null || query === undefined) return '';
  const hit = nnFindInstrument_(String(query).trim(), refresh);
  const f = String(field || 'price').toLowerCase().trim();

  switch (f) {
    case 'price':      return nnNum_(hit.last_price);
    case 'close':      return nnNum_(hit.close_price);
    case 'change_pct': return hit.diff_pct_one_day != null ? hit.diff_pct_one_day / 100 : '';
    case 'change_1y':  return hit.diff_pct_one_year != null ? hit.diff_pct_one_year / 100 : '';
    case 'name':       return hit.display_name || '';
    case 'symbol':     return hit.display_symbol || '';
    case 'currency':   return hit.currency || '';
    case 'id':         return hit.instrument_id || '';
    case 'status':     return (hit.status_info && hit.status_info.translated_trading_status) || '';
    case 'volume':     return hit.turnover_volume != null ? hit.turnover_volume : '';
    case 'turnover':   return hit.turnover != null ? hit.turnover : '';
    case 'link':       return hit.display_slug ? NN_BASE + '/aksjer/kurser/' + hit.display_slug : '';
    default:
      throw new Error('Unknown field "' + field + '". Use price, close, change_pct, change_1y, name, symbol, currency, id, status, volume, turnover or link.');
  }
}

/**
 * Search Nordnet and list matching instruments (name, symbol, id, price, currency, type).
 *
 * @param {string} query Text to search for, e.g. "Kongsberg".
 * @return A table of matches.
 * @customfunction
 */
function NORDNET_SEARCH(query) {
  if (!query) return 'Enter a search text';
  const hits = nnSearch_(String(query).trim());
  if (!hits.length) return 'No matches';
  const rows = [['Name', 'Symbol', 'ID', 'Price', 'Currency', 'Type']];
  hits.forEach(function (r) {
    rows.push([
      r.display_name || '',
      r.display_symbol || '',
      r.instrument_id || '',
      nnNum_(r.last_price),
      r.currency || '',
      r.instrument_type_display_name || ''
    ]);
  });
  return rows;
}

// ---- Menu & refresh -------------------------------------------------------

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Nordnet')
    .addItem('Refresh prices now', 'nordnetRefresh')
    .addItem('Auto-refresh every 15 min', 'nordnetEnableAutoRefresh')
    .addItem('Stop auto-refresh', 'nordnetDisableAutoRefresh')
    .addToUi();
}

/** Writes a new timestamp to '_nordnet'!A1, which makes every NORDNET(..., '_nordnet'!A1) cell recalculate. */
function nordnetRefresh() {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(NN_REFRESH_SHEET);
  if (!sh) {
    sh = ss.insertSheet(NN_REFRESH_SHEET);
    sh.hideSheet();
  }
  sh.getRange('A1').setValue(new Date());
}

function nordnetEnableAutoRefresh() {
  nordnetDisableAutoRefresh();
  ScriptApp.newTrigger('nordnetRefresh').timeBased().everyMinutes(15).create();
  nordnetRefresh();
  SpreadsheetApp.getActive().toast('Prices will refresh every 15 minutes.', 'Nordnet');
}

function nordnetDisableAutoRefresh() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'nordnetRefresh') ScriptApp.deleteTrigger(t);
  });
}

// ---- Internals ------------------------------------------------------------

function nnNum_(p) {
  return p && p.price != null ? p.price : '';
}

function nnFetchJson_(path, params) {
  const qs = Object.keys(params || {})
    .map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(params[k]); })
    .join('&');
  const url = NN_BASE + path + (qs ? '?' + qs : '');
  const res = UrlFetchApp.fetch(url, { method: 'get', headers: NN_HEADERS, muteHttpExceptions: true });
  const code = res.getResponseCode();
  if (code !== 200) throw new Error('Nordnet answered HTTP ' + code + ' (the API may have changed or blocked the request).');
  return JSON.parse(res.getContentText());
}

function nnSearch_(query) {
  const groups = nnFetchJson_('/api/2/main_search', { query: query, search_space: 'ALL', limit: 10 });
  const hits = [];
  (groups || []).forEach(function (g) {
    (g.results || []).forEach(function (r) {
      if (r && r.instrument_id) hits.push(r);
    });
  });
  return hits;
}

function nnFindInstrument_(query, refresh) {
  const cache = CacheService.getScriptCache();
  const key = 'nn:' + query.toUpperCase() + ':' + (refresh instanceof Date ? refresh.getTime() : String(refresh || ''));
  const cached = cache.get(key);
  if (cached) return JSON.parse(cached);

  const hits = nnSearch_(query);
  if (!hits.length) throw new Error('No Nordnet instrument found for "' + query + '".');

  const up = query.toUpperCase();
  const hit =
    hits.find(function (r) { return String(r.display_symbol || '').toUpperCase() === up; }) ||
    hits.find(function (r) { return String(r.instrument_id) === query; }) ||
    hits.find(function (r) { return String(r.display_name || '').toUpperCase() === up; }) ||
    hits[0];

  const slim = {
    instrument_id: hit.instrument_id,
    display_name: hit.display_name,
    display_symbol: hit.display_symbol,
    display_slug: hit.display_slug,
    instrument_type_display_name: hit.instrument_type_display_name,
    currency: hit.currency,
    last_price: hit.last_price,
    close_price: hit.close_price,
    diff_pct_one_day: hit.diff_pct_one_day,
    diff_pct_one_year: hit.diff_pct_one_year,
    turnover: hit.turnover,
    turnover_volume: hit.turnover_volume,
    status_info: hit.status_info
  };
  cache.put(key, JSON.stringify(slim), NN_CACHE_SECONDS);
  return slim;
}
