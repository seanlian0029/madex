/* MADEx 2026 configuration.
   Keep the existing Google API key and OAuth Web Client ID from your original project.
   Only replace spreadsheetId with the ID from your Google Sheets URL.
   Never place an OAuth client secret or service-account private key in this file.
*/
window.MADEX_CONFIG = {
  apiKey: 'AIzaSyBDHHZ0uYqL9H-AHMREsdlyO1mnvRpApYE',
  clientId: '759488111791-k2omumkdn92q5umrvrcd4l3me0bdtjtj.apps.googleusercontent.com',

  // Paste the ID between /d/ and /edit in your Google Sheets URL.
  spreadsheetId: '1fvbszkwgIrnwlZr3RPfw7xIYwV-2nLFbStOXHnc0r6g',

  // Exact existing tab names:
  recordSheet: 'RECORD',
  informationSheet: 'INFORMATION',

  // Retained from your existing portal. Change only if your authorized account differs.
  allowedEmails: ['scholarship@grc.edu.ph'],
  requireAllowedEmail: true
};
