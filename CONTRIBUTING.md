# Contributing to Orbit

## Reproduce the problem

Start the app with the [local setup instructions](README.md#run-locally). Try the smallest input that demonstrates the problem. For a notes issue, include how many tabs were open and which tab saved first.

For a bug report, include the browser or Node version, steps, expected behavior and actual behavior. Use a small synthetic attachment. Remove names, email addresses, tokens and private data. See [SECURITY.md](SECURITY.md) for sensitive reports.

## Check a change

1. Create a branch from main. Edit the application scripts under `dist/` directly. Edit bundled dependency definitions under `src/`.
2. Add a regression case to a relevant test file. Use simulated responses for provider behavior.
3. Run `npm test` from the project root on Node 22+ and `python3 check_packages.py` with Python 3.10+. On Windows, use `py` in place of `python3`.
4. For an extension or desktop change, rebuild the corresponding ZIP with the source files at the archive root. Exclude generated caches and credentials.
5. In the pull request, describe the visible change, the test results and any features you could not check.

## Manual checks

- Save a note in one tab. In another tab calculate `25 * 4`. Reopen Notes and check that the first note remains.
- Attach a text file with separate lines for `done!` and `done.`. Search for `find: done.`. Only the second line should match.
- While a large file is loading, start a new chat. The old attachment should stay cleared.
