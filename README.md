# MADEx 2026 Registration

This is the GitHub Pages version of the MADEx registration portal. It retains the existing Google OAuth Web Client ID, browser API key, and Google Identity Services token flow from your uploaded MADEx project.

## Files to upload

Upload these six files to the root of your GitHub repository:

- `index.html`
- `style.css`
- `script.js`
- `api.js`
- `auth.js`
- `config.js`

## 1. Google Spreadsheet configuration

The existing `config.js` already contains the spreadsheet ID from your uploaded project. If you need to use a different Google Sheets file, replace only `spreadsheetId` with the ID between `/d/` and `/edit` in that spreadsheet's URL.

The same spreadsheet must contain these exact tabs:

- `RECORD`
- `INFORMATION`

Both tabs are expected to have headers in row 1 and data beginning in row 2.

## 2. Column mapping

### RECORD tab — student lookup

| Column | Field |
|---|---|
| A | Student Number |
| B | Student Name |
| C | Course |

### INFORMATION tab — registration and payment records

| Column | Field |
|---|---|
| A | Student Number |
| B | Student Name |
| C | Course |
| D | Section |
| E | Gender |
| F | Age |
| G | Contact Number |
| H | Batch |
| I | Payment Status |
| J | 1st Payment Amount |
| K | 1st Payment Date |
| L | 2nd Payment Amount |
| M | 2nd Payment Date |
| N | 3rd Payment Amount |
| O | 3rd Payment Date |
| P | Left untouched by this website |
| Q | Bus No. |
| R | Team |
| S | Other Remarks |

**Column P is intentionally not written during either SUBMIT or UPDATE.** The website updates `A:O` and `Q:S` as separate ranges so any existing content or formulas in P are preserved.

## 3. Website behavior

- When Google is disconnected, only the page header, registration heading/total indicator, and Google connection panel are shown. The registration form remains hidden.
- After a successful Google connection and data load, the complete registration form appears.
- Student Number formatting automatically inserts hyphens as `YYYY-MM-NNNNN` while typing or pasting.
- Search looks up Student Number in `RECORD!A:C`. Student Name and Course are filled from columns B and C.
- If the student already has a row in INFORMATION, the existing data is loaded and the button says UPDATE.
- If the student is in RECORD but has no INFORMATION row, the button says SUBMIT.
- After a successful SUBMIT or UPDATE, the form and Student Number are cleared. A confirmation displays `[Student Name] is Recorded.` or `[Student Name] is Updated.`
- The total-in-information counter counts non-empty Student Numbers in `INFORMATION!A2:A`.
- Total Amount Paid adds the three payment amounts in J, L, and N.
- Payment dates are not shown as editable fields in the website.

## 4. Batch dropdown

- The dropdown always includes Batch 1, Batch 2, and Batch 3.
- It also loads other batch names already used in `INFORMATION!H2:H`, so previously saved custom batch names remain selectable after refresh.
- Selecting Other reveals an input for a new batch name.
- The chosen/custom batch is saved in column H.

## 5. Bus occupancy and Team dropdown

- Bus No. is entered in the website and saved in `INFORMATION!Q`.
- **Total Inside the Bus** is read-only. It counts saved student records assigned to the entered bus number. While a student is being registered, it also includes that pending student (or counts an existing student only once when their bus number is unchanged).
- The bus count is refreshed when the bus field changes and after successful saves.
- Team options are loaded from unique non-empty values in `INFORMATION!R2:R`.
- Selecting Other in Team reveals an input for a new team name.
- The new team becomes an available option after its student record is saved. Teams are sourced from the actual INFORMATION records; if the last record for a team is deleted directly in Sheets, the team disappears when the website refreshes its team list.

## 6. Payment date rules

- On a new SUBMIT, each non-zero payment amount receives today's date in its corresponding date column.
- On UPDATE, a payment date changes only when its amount changes to a different non-zero amount.
- Unchanged payment amounts retain their original dates.
- If a payment amount is cleared completely, its corresponding date is cleared.
- Payment amounts are stored as numeric values. The visible website formats them with two decimal places and peso currency display.

## 7. Deploy on GitHub Pages

1. Extract the ZIP.
2. Upload the six website files to the root of your GitHub repository (the same folder as `index.html`).
3. Open **Settings → Pages**.
4. Select **Deploy from a branch**, choose `main` and `/(root)`, then Save.
5. Open the published GitHub Pages website over HTTPS.
6. Click Connect Google and test with a copy of your spreadsheet first.

After updating files, use `Ctrl + Shift + R` to force-refresh the website.

## 8. Google Cloud checks

The existing browser API key and OAuth Web Client ID are retained. The GitHub Pages origin must be allowed by the existing Google Cloud configuration:

- Google Sheets API must be enabled in the Google Cloud project.
- Add the GitHub Pages origin (for example `https://YOUR-USERNAME.github.io`) under OAuth Web Client **Authorized JavaScript origins**. Do not include the repository path.
- If the API key has HTTP referrer restrictions, add `https://YOUR-USERNAME.github.io/*`.
- The signed-in Google account must have Editor access to the spreadsheet.
- `allowedEmails` is still set to `scholarship@grc.edu.ph` in `config.js`. Change it only if the authorized Google account is different.

The browser API key and OAuth Client ID are public client identifiers, not server secrets. Never place an OAuth client secret, access token, or service-account private key in GitHub. The email allowlist in frontend JavaScript is only a user-interface check, not strong security; spreadsheet sharing and Google OAuth configuration are the actual access controls.

## 9. Important operational note

This is a browser-only Sheets integration. It checks for duplicate student records before writing, but it cannot provide server-side locking or atomic transactions. If multiple staff members submit the same student at exactly the same time, a duplicate may still occur. Test SUBMIT, UPDATE, payment dates, batch options, bus counts, and team options using a copy of the spreadsheet before using live student records.
