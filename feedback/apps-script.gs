/**
 * @OnlyCurrentDoc
 * (Limits this script to the one spreadsheet it's attached to. Without this
 * line, Google asks for access to all of your spreadsheets.)
 */

/**
 * Spark feedback collector (Google Apps Script).
 *
 * Receives anonymous votes from the Spark app and adds one row per event to
 * the "Feedback" tab of this spreadsheet:
 *
 *   Date | Action | Category | Question
 *
 * Actions: up, down, unup, undown (a vote taken back), fav, unfav.
 * Nothing else is accepted or stored: no names, devices, locations or IDs.
 * Setup steps are in SETUP.md next to this file.
 */
const SHEET_NAME = 'Feedback';
const ACTIONS = ['up', 'down', 'unup', 'undown', 'fav', 'unfav'];

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.tryLock(10000);
  try {
    let events = JSON.parse((e && e.postData && e.postData.contents) || '[]');
    if (!Array.isArray(events)) events = [events];
    const rows = events.slice(0, 100)
      .filter(ev => ev && ACTIONS.indexOf(ev.a) !== -1 && typeof ev.c === 'string' && typeof ev.q === 'string')
      .map(ev => [
        /^\d{4}-\d{2}-\d{2}$/.test(ev.d) ? ev.d : '',
        ev.a,
        ev.c.slice(0, 40),
        ev.q.slice(0, 300)
      ]);
    if (rows.length) {
      const sheet = getSheet_();
      sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, 4).setValues(rows);
    }
    return ContentService.createTextOutput('ok');
  } catch (err) {
    return ContentService.createTextOutput('ignored');
  } finally {
    lock.releaseLock();
  }
}

// Opening the web app link in a browser just confirms it's running
function doGet() {
  return ContentService.createTextOutput('Spark feedback collector is running.');
}

function getSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    sheet.appendRow(['Date', 'Action', 'Category', 'Question']);
    sheet.setFrozenRows(1);
  }
  return sheet;
}
