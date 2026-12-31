## 1. Kiro Spec & EARS Traceability
- **Spec Folder:** `.kiro/specs/<feature>/`
- **EARS Requirements Verified:** `REQ-...`

## 2. Gemini Core Agent & Automated Gates
- [ ] `npm run kiro:gate` passed (`.kiro/` steering, hooks, Gemini MCP, pure domain, `@ears` coverage)
- [ ] `npm test && npm run review` passed
- [ ] `npm run gemini:review` (`gemini-core` PR review report clean)
- [ ] `npm run smoke:staging` passed (ephemeral HTTP staging smoke check)

## 3. Rollback Plan
- Stateless/backwards-compatible container image; revert commit or redeploy prior `releases/v*.json` manifest.
