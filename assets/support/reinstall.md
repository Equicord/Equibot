---
title: Reinstall Discord
aliases: r, corrupt
emoji: 🔄
buttons: Discord Stable | https://discord.com/download, Discord PTB | https://ptb.discord.com/download, Discord Canary | https://canary.discord.com/download
---

## Reinstall
Fully quit Discord (check the system tray or menu bar), then download and run the installer for your build:
- [Discord Stable](<https://discord.com/download>)
- [Discord PTB](<https://ptb.discord.com/download>)
- [Discord Canary](<https://canary.discord.com/download>)

---

## Clean Reinstall
If a normal reinstall doesn't work, try this.
**Note:** this clears your local settings and signs you out, so make sure you have your login details and 2FA method handy.

The steps below are for Stable. On PTB or Canary, uninstall that build and delete its folders instead (e.g. `discordptb` or `discordcanary`).

<details>
<summary>Windows</summary>

1. Uninstall Discord via **Settings > Apps**.
2. Press `Win + R`, enter `%appdata%`, and delete the `discord` folder.
3. Press `Win + R` again, enter `%localappdata%`, and delete the `Discord` folder.
4. Reinstall.
</details>

<details>
<summary>macOS</summary>

1. Drag Discord from Applications to the Trash.
2. In Finder, press `Shift + Cmd + G` and go to `~/Library/Application Support`. Trash the `discord` folder.
3. Do the same in `/Library/Application Support`, if the folder exists there.
4. Empty the Trash and reinstall.
</details>
