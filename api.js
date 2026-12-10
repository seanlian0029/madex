/* Google Sheets API client — uses the existing OAuth token flow and browser API key. */
window.MADExAPI = (() => {
  'use strict';
  const c = window.MADEX_CONFIG;
  let accessToken = '', expiresAt = 0;

  function setToken(token, seconds) {
    accessToken = token;
    expiresAt = Date.now() + Math.max(0, (Number(seconds) || 3600) - 60) * 1000;
  }
  function clearToken() { accessToken = ''; expiresAt = 0; }
  function quote(name) { return "'" + String(name).replace(/'/g, "''") + "'"; }
  function qrange(name, range) { return quote(name) + '!' + range; }

  async function call(path, opts = {}) {
    if (!accessToken || Date.now() >= expiresAt) throw Error('Google authorization expired. Disconnect and connect again.');
    if (!c.spreadsheetId || c.spreadsheetId.includes('PASTE_')) throw Error('Please add your Google Spreadsheet ID in config.js.');
    const url = 'https://sheets.googleapis.com/v4/spreadsheets/' +
      encodeURIComponent(c.spreadsheetId) + path +
      (path.includes('?') ? '&' : '?') + 'key=' + encodeURIComponent(c.apiKey);
    const response = await fetch(url, {
      method: opts.method || 'GET',
      headers: { Authorization: 'Bearer ' + accessToken, 'Content-Type': 'application/json' },
      body: opts.body ? JSON.stringify(opts.body) : undefined
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw Error(data.error?.message || 'Google Sheets request failed (HTTP ' + response.status + ').');
    return data;
  }

  async function read(tab, range) {
    const data = await call('/values/' + encodeURIComponent(qrange(tab, range)) + '?valueRenderOption=FORMATTED_VALUE');
    return data.values || [];
  }
  async function write(tab, range, values) {
    return call('/values/' + encodeURIComponent(qrange(tab, range)) + '?valueInputOption=RAW', {
      method: 'PUT', body: { values }
    });
  }
  async function append(tab, range, values) {
    return call('/values/' + encodeURIComponent(qrange(tab, range)) +
      ':append?valueInputOption=RAW&insertDataOption=INSERT_ROWS', {
        method: 'POST', body: { values }
      });
  }
  async function batchWrite(updates) {
    const data = updates.map(item => ({
      range: qrange(item.tab, item.range),
      values: item.values
    }));
    return call('/values:batchUpdate', {
      method: 'POST',
      body: { valueInputOption: 'RAW', data }
    });
  }
  async function getAuthEmail() {
    if (!accessToken) throw Error('Connect Google first.');
    const response = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: 'Bearer ' + accessToken }
    });
    const data = await response.json();
    if (!response.ok) throw Error(data.error_description || 'Unable to verify Google account.');
    return String(data.email || '').trim().toLowerCase();
  }
  function norm(value) { return String(value ?? '').replace(/\s+/g, ' ').trim().toLowerCase(); }

  return { setToken, clearToken, read, write, append, batchWrite, getAuthEmail, norm };
})();
