# Spark feedback: one-time setup (about 5 minutes)

Votes (thumbs up/down) and saves from the Spark app are added to a Google
Sheet that you own. Each row is only: date, action, category, question.

1. Go to sheets.google.com and create a blank spreadsheet. Name it
   **Spark feedback**.
2. In the sheet, open **Extensions → Apps Script**.
3. Delete the code that's there, paste in everything from `apps-script.gs`,
   and click **Save** (the disk icon).
4. Click **Deploy → New deployment**. Click the gear next to "Select type"
   and choose **Web app**.
   - Description: `Spark feedback`
   - Execute as: **Me**
   - Who has access: **Anyone**
5. Click **Deploy**, then **Authorize access** and choose your Google
   account. Google shows a warning because this is your own unpublished
   script: click **Advanced → Go to Spark feedback (unsafe)**, then **Allow**.
6. Copy the **Web app URL** (it ends in `/exec`) and send it to Claude.
   It gets pasted into `FEEDBACK_URL` in `script.js`.

To check it's working, open the Web app URL in a browser. It should say
"Spark feedback collector is running." A "Feedback" tab appears in the sheet
with the first vote.

## If you set it up before the @OnlyCurrentDoc line was added

Paste the updated `apps-script.gs` over the old code, Save, then
**Deploy → Manage deployments → pencil icon → Version: New version →
Deploy**, and approve the (smaller) permission request. The web address
stays the same.

## Quarterly review

Download the sheet (**File → Download → Comma-separated values**) and share
the file with Claude to look for patterns: questions people love, questions
that fall flat, and categories that get saved most.

## Changing the script later

After editing the script, use **Deploy → Manage deployments → Edit →
Version: New version → Deploy**, so the same URL keeps working.
