/* Google Identity Services OAuth token flow retained from the original project. */
window.MADExAuth = (() => {
  'use strict';
  function connect() {
    const c = window.MADEX_CONFIG;
    if (!window.google?.accounts?.oauth2) throw Error('Google sign-in is still loading. Please try again.');
    if (!c.apiKey || !c.clientId) throw Error('Google API key or OAuth Client ID is missing in config.js.');
    if (!c.spreadsheetId || c.spreadsheetId.includes('PASTE_')) throw Error('Please add your Google Spreadsheet ID in config.js.');
    return new Promise((resolve, reject) => {
      const client = google.accounts.oauth2.initTokenClient({
        client_id: c.clientId,
        scope: 'https://www.googleapis.com/auth/spreadsheets https://www.googleapis.com/auth/userinfo.email',
        error_callback: error => reject(Error(error?.message || 'Google sign-in was closed or blocked. Check the authorized JavaScript origin.')),
        callback: result => {
          if (result.error) return reject(Error(result.error_description || result.error));
          window.MADExAPI.setToken(result.access_token, result.expires_in);
          resolve();
        }
      });
      client.requestAccessToken({ prompt: 'select_account' });
    });
  }
  function disconnect() { window.MADExAPI.clearToken(); }
  return { connect, disconnect };
})();
