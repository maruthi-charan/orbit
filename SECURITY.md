# Reporting a security issue

Keep passwords, provider keys, OAuth responses, private documents and personal details out of public issues, pull requests and screenshots.

If the **Security** tab offers **Report a vulnerability**, use that private form. If it is unavailable, open a public issue asking for a private contact channel. Leave out technical details until a private channel is available.

Include the affected version or commit, browser, expected behavior and impact. Reproduce the issue with fictional data.

## Running Orbit

- Use a dedicated HTTPS origin or localhost. Only run a build you trust.
- Keep your own OAuth client secrets out of the browser and repository. Revoke exposed keys with the issuing service.
- Notes are stored in clear text on the browser profile. Avoid storing confidential material in them.
- Check the extension origin before loading it. Review the signed-in GitHub CLI account before confirming a desktop action.
