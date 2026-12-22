# Axentra — Judge Installation & Testing Guide (Codegeist 2026)

> Final guide. Before submit: replace `<INSERT_YOUTUBE_URL>` with the public video link (V03).
> Judges follow the **demo-data path** below (~15 minutes, no real email needed).

## Prerequisites
- An Atlassian Cloud site with **Confluence** and **Jira Service Management (JSM)** enabled.
- A user account with **Site Admin** permissions.

## 1. Install Axentra
1. Open the Forge production installation link: [Install Axentra (Production — Confluence & JSM)](https://developer.atlassian.com/console/install/39d2f04c-e6bd-4595-a961-0b8ac388d611?signature=AYABeOmley9BJG1HDz0E7WLdHTkAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBrZaiqkKOjWLWTIrVYHyYxAAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDDZIBhZuQ%2B1brDBYywIBEIA7orgF1bvyDRpiQJcfhZg%2Fy3O3JYnpVQ00Yoz6FxsRC8LxvrytwhJix7sqW7v%2FNNm0NzyjJ7z6kqbNbScAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgHIfsLqRF%2Bag%2ByJTVTOK3B5AAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMoQC%2FFizQvUgC4yPkAgEQgDsLXIL6Qo76PkFG17HJWj31AAns0z%2BSnMmeUtSSlyNIy%2F0rn2vsVo2HJYnfWW0RGvwKEXlQRudsQyHzvQAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAZq%2FGw7DUqIhkeuRI%2BVawYsAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAzTLbDI3MjwJNIP5TsCARCAO8BXK7B09i3MHtKS%2FMmMkWX688MRqlKAbGayp3YlBEHxRihczu8kDaXTkeK2%2FqlxYpji8BUYNF9tBHHMAgAAAAAMAAAQAAAAAAAAAAAAAAAAAM0F%2FdHhiGkMiFwDuq9pZW7%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADK%2BZEPB77kDg2k%2FDiP%2B60L3mTk63ytlN7QIxWtH02cm5UKbGZxyBHXl9GwheCBuK%2BApjnRhVZOtjGIwYF9EzDci6s4%3D&product=confluence&product=jira)
2. Select your Atlassian Cloud site and approve installation for Confluence and JSM.

## 2. Initial Setup (Admin Console)
1. Open **Confluence** and launch **`Axentra Admin`** from the **Apps** menu.
2. Complete the 4-step Setup Wizard:
   - **Select Confluence space:** choose the space containing client documentation.
   - **Select JSM project:** choose the project for client organizations and escalations.
   - **Configure portal identity:** enter a portal title, short slug (e.g., `nusa`), and default language.
   - **Run initial sync:** import pages and organizations into Axentra.
3. Click **Load demo data** in Settings (or Wizard) to create 3 sample organizations (`PT Alfa`, `PT Beta`, `PT Gamma`), 4 sample people, and 8 mixed-label articles (`aud-all`, `aud-org-alfa`, `aud-org-beta`, `aud-org-gamma`, shared `aud-org-alfa` + `aud-org-beta`, `aud-internal`, and an unlabeled draft).

## 2b. Open the client portal
1. Open `https://axentra.a3flow.studio`, enter your configured portal slug (e.g., `nusa`) in the launcher, or go directly to `https://axentra.a3flow.studio/portal/<your-slug>/login`.
2. While demo data is loaded, the sign-in page shows a **Demo access** card. Click a sample person to sign in instantly, with no email needed:
   - **Bima Pratama** — PT Alfa
   - **Cici Wulandari** — PT Beta
   - **Dodi Santoso** — PT Gamma
   - **Rina Kusuma** — PT Alfa and PT Beta (multi-organization)
3. Real clients sign in with the email magic link instead. Clearing the demo data removes the **Demo access** card.

## 3. Recommended Test Scenarios
1. **Audience Isolation (Zero Leakage):**
   - Sign in as **Bima (PT Alfa)** and search for `VPN` → sees PT Alfa's private VPN guide + public articles.
   - Sign in as **Cici (PT Beta)** and search for `VPN` → does **not** see PT Alfa's guide.
   - Attempt to open PT Alfa's article URL directly while signed in as Cici → displays the exact same **Guide unavailable** screen (HTTP `404`) as a non-existent article.
2. **Scoped AI Assistant:**
   - Ask the assistant a question in English or Indonesian → answers using only articles visible to the signed-in client, with clickable source chips.
   - Ask PT Beta's assistant about PT Alfa's VPN → responds that no relevant information was found.
3. **One-Click JSM Escalation:**
   - From an unanswered question, click **Need human support? Open a request** (or **New support request**) → verify the ticket appears in the JSM agent queue and in the portal's **Requests** tab.
4. **Admin Preview:**
   - In the Confluence Admin Console, open **Overview → View as** or **Audience → Scope inspector** and verify what PT Alfa vs. PT Beta can see.

## Links & Support
- Demo Video: `<INSERT_YOUTUBE_URL>` ← replace after V03 upload, then re-check this file has no placeholders left
- Contact: `a3flow.studio@gmail.com`

## Notes for judges
- Dashboard figures (questions, deflection rate, activity chart) are sample figures in demo
  mode; real stats appear after connecting your own space and running a sync.
- The demo portal above is shared; demo data may be cleared and reloaded between judging
  sessions without affecting your own site installation.