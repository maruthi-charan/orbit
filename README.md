# Orbit · Maruthi AI

Orbit is a browser workspace for taking notes, exploring files and turning text into documents. You can run the local commands without an account. For open-ended questions, connect your own OpenRouter account and choose a chat, coding or reasoning model.

## Run locally

Download and extract the [source code](https://github.com/maruthi-charan/orbit/archive/refs/heads/main.zip), or clone the repository with Git. In the project folder, run one of these commands with Python 3.

**Windows**
```powershell
py -m http.server 8080 --bind 127.0.0.1 --directory dist
```

**macOS and Linux**
```sh
python3 -m http.server 8080 --bind 127.0.0.1 --directory dist
```

Open [localhost:8080](http://localhost:8080) in a modern browser. Press Ctrl+C in the terminal to stop the server. The web app includes prebuilt libraries, so you can skip npm for this step.

## Try it without an API key

| Input or action | What happens |
| --- | --- |
| `25 * 4` | Returns 100 using a local calculator. |
| `Note: Review my project` | Saves the note in this browser. Open Notes after a reload. |
| Attach a small text file, then type `find: budget` | Shows matching lines with line numbers. |
| Attach a file and enter `summarize` | Extracts highlights from the text locally. |
| Workspace → Documents | Exports text as Word, Excel or PowerPoint. Use Print to save a PDF. |
| `YouTube: Python tutorial` | Opens a search on YouTube, which receives the query. |

### Telugu commands

| Input | Result |
| --- | --- |
| `గమనిక: రేపు ప్రాజెక్ట్ చూడాలి` | Save a note on this browser. |
| `పదాల సంఖ్య` | Count words in an attachment. |
| `వెతుకు: ఉద్యోగం` | Find lines containing the given text. |
| `సారాంశం` | Extract highlights from an attachment. |

Search keeps punctuation. For example, `find: done.` skips a line containing only `done!`.

## Optional tools

- **AI chat** — Choose **Connect AI** and authorize OpenRouter in your own tab. Auto mode selects from a list of free models. A provider error can trigger a retry with another model before any text arrives. Quotas and availability vary. Reattach files after sign-in.
- **Google tools** — Register your exact site origin in a Google Cloud web OAuth client and enable the APIs you need. Enter only the public client ID. The tools support inbox previews, Drive text files, spreadsheets and private YouTube uploads.
- **Chrome extension** — Extract [Orbit-Chrome.zip](dist/Orbit-Chrome.zip) and load the folder in Chrome's extension developer mode. The extension is restricted to the original hosted Orbit origin. For your own deployment, update the origin in both [manifest.json](extension/manifest.json) and [tabs.js](extension/tabs.js), update the test fixture and load the edited extension folder.
- **Windows companion** — Extract [Orbit-Desktop.zip](dist/Orbit-Desktop.zip) and run `Start-Orbit.bat` with Python 3.10+ and Tk installed. The independent companion can connect to Ollama and ComfyUI on your computer. See the [desktop setup guide](desktop/README.txt) for ports and GitHub CLI options.

## What leaves your device?

Notes remain in unencrypted browser storage. Chat history and the OpenRouter key use session storage. Disconnect clears the stored key. To invalidate the key, revoke it at OpenRouter.

Cloud chat sends your prompt and up to six recent cloud messages to OpenRouter and the selected provider. Orbit asks before including attachment contents. **Local only** disables AI chat requests. Search, voice recognition, file transfer and connected services can still use the network. File transfers use external signaling and can reveal network addresses to peers. Avoid sharing sensitive files, passwords or access tokens.

## Development

The editable web app lives in [dist](dist). [src](src) contains the dependency lockfile and build script for the Office, Three.js and PeerJS bundles. The [desktop](desktop) and [extension](extension) directories contain the companion source files.

Run the tests from the repository root with Node.js 22 or newer. They use simulated provider responses and require no account.

```sh
npm test
```

To rebuild the three JavaScript bundles, run `npm ci --prefix src` and then `npm run build`. PDF.js 5.6.205 and its worker are supplied separately. If you edit a companion, recreate its ZIP with the files at the archive root.

For a static deployment, serve the contents of `dist` over HTTPS and keep the relative paths intact. Serve JavaScript modules with a JavaScript MIME type. Use a dedicated origin for deployments that store credentials.

## Project resources

[Changelog](CHANGELOG.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [Automated checks](https://github.com/maruthi-charan/orbit/actions)

Run `python3 check_packages.py` to compare the bundled downloads with their source folders.

## Contributing

Include the steps to reproduce a bug, the expected result and your browser or Node version. For code changes, add a focused test and run the suite. Remove tokens, private files and account details from examples and screenshots.

## License

Orbit's original code is available under the [MIT License](LICENSE). Bundled dependencies retain their own licenses. Keep the [third-party notices](dist/lib/licenses.txt), [PDF.js license](dist/lib/pdf-LICENSE.txt) and bundle notices when redistributing the app.
