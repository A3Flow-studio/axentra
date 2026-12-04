# Axentra — Judge Installation & Testing Guide (Codegeist 2026)

> Draft template for task **J04**. Update the installation link, demo video URL, and contact details before final submission.

## Prerequisites
- An Atlassian Cloud site with **Confluence** and **Jira Service Management (JSM)** enabled.
- A user account with **Site Admin** permissions.

## 1. Install Axentra
1. Open the Forge production installation link: `<INSERT_FORGE_INSTALL_LINK>`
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
- Contact: `<INSERT_TEAM_CONTACT>`
