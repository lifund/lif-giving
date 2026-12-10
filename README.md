# Giving with LIF

The public "Giving with LIF" page, hosted on Netlify.

- `index.html`: the page. "Send my gift details" posts to Netlify Forms (form name `lif-gift`), so every submission is kept under **Forms** in the Netlify dashboard.
- `netlify/functions/submission-created.mjs`: runs on each accepted submission and sends two emails through Resend: a confirmation to the donor, and a notification to the team (reply goes straight to the donor).

## Netlify environment variables

- `RESEND_API_KEY` (required): Resend API key with sending access to the verified lifund.org domain. Nothing is emailed until this is set.
- `FROM_EMAIL` (optional): default `Livelihood Impact Fund <partnerships@lifund.org>`
- `REPLY_TO_EMAIL` (optional): default `partnerships@lifund.org`
- `TEAM_EMAILS` (optional, comma-separated): default `partnerships@lifund.org,jeremy@lifund.org`

Change a variable, then redeploy (Deploys → Trigger deploy) for it to take effect.

## Netlify settings to check

- Forms → enable form detection (needed once, then redeploy).
- Spam is filtered by Netlify plus the hidden `bot-field` honeypot; spam submissions don't trigger emails.
