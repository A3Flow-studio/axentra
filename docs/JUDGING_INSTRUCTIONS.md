# Axentra — Judge Installation & Testing Guide (Codegeist 2026)

> Draft template for task **J04**. Update the installation link, demo video URL, and contact details before final submission.

## Prerequisites
- An Atlassian Cloud site with **Confluence** and **Jira Service Management (JSM)** enabled.
- A user account with **Site Admin** permissions.

## 1. Install Axentra
1. Open the Forge production installation link: [Install Axentra (Production — Confluence & JSM)](https://developer.atlassian.com/console/install/39d2f04c-e6bd-4595-a961-0b8ac388d611?signature=AYABeOmley9BJG1HDz0E7WLdHTkAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBrZaiqkKOjWLWTIrVYHyYxAAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDDZIBhZuQ%2B1brDBYywIBEIA7orgF1bvyDRpiQJcfhZg%2Fy3O3JYnpVQ00Yoz6FxsRC8LxvrytwhJix7sqW7v%2FNNm0NzyjJ7z6kqbNbScAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgHIfsLqRF%2Bag%2ByJTVTOK3B5AAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMoQC%2FFizQvUgC4yPkAgEQgDsLXIL6Qo76PkFG17HJWj31AAns0z%2BSnMmeUtSSlyNIy%2F0rn2vsVo2HJYnfWW0RGvwKEXlQRudsQyHzvQAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAZq%2FGw7DUqIhkeuRI%2BVawYsAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAzTLbDI3MjwJNIP5TsCARCAO8BXK7B09i3MHtKS%2FMmMkWX688MRqlKAbGayp3YlBEHxRihczu8kDaXTkeK2%2FqlxYpji8BUYNF9tBHHMAgAAAAAMAAAQAAAAAAAAAAAAAAAAAM0F%2FdHhiGkMiFwDuq9pZW7%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADK%2BZEPB77kDg2k%2FDiP%2B60L3mTk63ytlN7QIxWtH02cm5UKbGZxyBHXl9GwheCBuK%2BApjnRhVZOtjGIwYF9EzDci6s4%3D&product=confluence&product=jira)
2. Select your Atlassian Cloud site and approve installation for Confluence and JSM.

## 2. Initial Setup (Admin Console)
1. Open **Confluence** and launch **Axentra** from the Apps menu.
2. Complete the 4-step Setup Wizard:
   - Select the Confluence space containing client documentation.
   - Select the JSM project for customer escalations.
   - Enter a portal title and short slug (e.g., `nusa`).
   - Run the initial **Sync**.
3. Click **Load demo data** in Settings (or Wizard) to create sample organizations (`Alpha`, `Beta`, `Gamma`) and labeled articles (`aud-all`, `aud-org-alfa`, `aud-org-beta`, `aud-org-gamma`, `aud-internal`, and unlabeled drafts).

## 3. Recommended Test Scenarios
1. **Audience Isolation (Zero Leakage):**
   - Sign in as **Alpha** and search for `VPN` → sees Alpha's private VPN guide + public articles.
   - Sign in as **Beta** and search for `VPN` → does **not** see Alpha's guide.
   - Attempt to open Alpha's article URL directly while signed in as Beta → receives the exact same `404 Not Found` screen as a non-existent article.
2. **Scoped AI Assistant:**
   - Ask the assistant a question in English or Indonesian → answers using only articles visible to the signed-in client, with clickable source chips.
   - Ask Beta's assistant about Alpha's VPN → responds that no relevant information was found.
3. **One-Click JSM Escalation:**
   - From an unanswered question, click **Create request** → verify the ticket appears in the JSM agent queue.
4. **Admin Preview:**
   - In the Confluence Admin Console, open **View as client** and verify what Alpha vs. Beta can see.

## Links & Support
- Demo Video: `<INSERT_YOUTUBE_URL>`
- Contact: `a3flow.studio@gmail.com`
