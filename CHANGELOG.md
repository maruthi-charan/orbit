# Changelog

## 0.1.0 · 2026-12-21

First packaged release of Orbit.

- Run local commands and export Word, Excel and PowerPoint documents from the browser.
- Use Telugu commands for notes, word counts, search and text highlights.
- Keep chat saves separate from shared notes. Refresh the note list when a deletion would use a stale snapshot.
- Preserve punctuation in literal attachment searches. Keep slow file reads from replacing a later selection or reappearing in a new chat.
- Test routing, provider failures, notes, exports, attachment selection and extension controls without live credentials.
- Verify that the Chrome and Windows ZIP downloads match the source folders.

Known limits include browser-dependent voice input, provider quotas and local storage limits. Simultaneous writes to the same notes store can still race. No cross-device sync is provided.
