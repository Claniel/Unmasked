# Security Policy

Unmasked is a privacy tool, so anything that would make it leak data is a serious bug.

## Reporting a problem

**Please do not open a public issue for security problems.**
Use GitHub's private reporting instead: go to the **Security** tab of this repository and click **Report a vulnerability**.

Please include what you found, how to reproduce it and what an attacker could do with it.

## What counts

- Any way data shown on the page could leave the device, other than the IP lookup the user taps
- Any way the page could store data between visits
- A way around the Content Security Policy, or a way to inject script or HTML into the page
- Supply-chain issues in the workflows that publish the site

## What does not count

- A detail that Unmasked shows or misses. Detection is never perfect; please open a regular issue.
- The fact that the page can read these details at all. That is the point: every website can.

## Supported versions

Only the latest version on the `main` branch (the live site) is supported.
