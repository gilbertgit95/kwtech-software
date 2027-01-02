---
"@kwtech/web-server": minor
---

Moving a shop to a new computer is now part of the installer: give it the shop's backup from the Backups page and the old computer's certificate, and the new one starts with the shop's data and every phone keeps working, with no setting up again. `kwtech restore` and `kwtech restore-certificate` do the same on an install that is already running. When the server computer gets a new address, `kwtech address <new address>` moves the app to it, and phones keep trusting it.
