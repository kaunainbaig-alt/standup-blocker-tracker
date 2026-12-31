# Standup & Blocker Tracker — Kiro IDE + Gemini Core Agent + 4-Stage CI/CD

Tier-1 Starter project from our 5-repository Software Factory suite (`kaunainbaig-alt/standup-blocker-tracker`), configured end-to-end for **Kiro IDE (`v1.7+`)**, **Google Gemini (`gemini-2.5-pro`) as the Core Agent via MCP**, and a **4-Stage GitHub Actions PR-to-Production CI/CD Pipeline**.

---

## Architecture & Kiro + Gemini Harness

1. **Gemini Core Agent (`.kiro/agents/gemini-core.md` + `.kiro/settings/mcp.json`):**
   - Exposes local `stdio` MCP tools (`gemini_health_check`, `gemini_architect_spec`, `gemini_pr_code_reviewer`, `gemini_explain_lifecycle`) backed by `scripts/gemini-mcp-server.mjs` and `scripts/gemini-agent.mjs`.
   - Set `GEMINI_API_KEY` in a local `.env` file (see `.env.example`) and in **GitHub Repo → Settings → Secrets → Actions → `GEMINI_API_KEY`** to enable live Google `gemini-2.5-pro` spec drafting and PR diff reviews.
2. **Kiro Steering (`.kiro/steering/*.md`):**
   - `product.md`, `tech.md`, and `lifecycle-cicd.md` (`inclusion: always`).
3. **Kiro EARS Specs (`.kiro/specs/`):**
   - `01-daily-standup-core/` (`REQ-1..REQ-5` `[x]`)
   - `02-member-blocker-history/` (`REQ-6` `[x]`)
   - `03-production-http-service/` (`REQ-7..REQ-8` `[x]`)
   - `04-blocker-escalation-demo/` (`REQ-9` `[ ]` — open in Kiro IDE and click **"Start task"** live during your org showcase!)
4. **Kiro Event Hooks (`.kiro/hooks/`):**
   - `on-save-quality-gate.json` (`PostFileSave` → runs `kiro:gate`, `test`, and `review`)
   - `prepare-pr-with-gemini.json` (`UserPromptSubmit` → runs `gemini_pr_code_reviewer` + drafts PR body)

---

## Quick Start on Your Laptop

```powershell
cd C:\Users\Admin\Documents\dbh\dbh-spfx\github-projects\standup-blocker-tracker

# 1. Open directly in Kiro IDE (select 'gemini-core' in the Kiro Chat Agent dropdown)
& "$env:LOCALAPPDATA\Programs\Kiro\bin\kiro.cmd" .

# 2. Run the full local 4-stage verification pipeline
npm.cmd run ci:local

# 3. Start the live Standup Board & Workflow Infographic Server at http://127.0.0.1:4780
npm.cmd start
```
