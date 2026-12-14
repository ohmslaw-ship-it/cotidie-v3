# Working on cotidie

- Read SPEC.md, docs/DECISIONS.md and docs/ROADMAP.md before changing scope. Compare Home with references/home-dashboard.png.png. Keep the wordmark text-only.
- Stop at the foundation review until the owner approves writing work. Resolve the protection model before storing personal data.
- Keep UI in feature modules, shared controls in components/ui and design tokens in styles/base.css. Use local React state by default.
- Keep SQL in Rust. Expose narrow typed operations through repositories. Append transactional migrations and test upgrades. Never log personal writing.
- Never import fixtures in production. Do not fabricate counts, notifications or saves. Use explicit empty and development states.
- Follow docs/DEVELOPMENT.md for verification. Check native behavior separately from browser previews. Update the roadmap and decision log with changes.
