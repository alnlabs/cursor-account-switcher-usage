# Cursor Account Switcher and Usage

One Cursor extension for saving your own accounts, switching between them, and seeing every account's plan period and usage together.

The desk opens as an editor tab inside Cursor. There is no second app.

## What it does

- **Save current account** stores the Cursor login that is already signed in on this machine.
- **Account desk** shows the account you are using with its plan period, included usage, daily spend, and monthly totals. Other saved accounts stay as small cards.
- **Switch** applies that saved login in the background and refreshes the desk. Cursor stays open. Chats and settings stay. Only the `cursorAuth` login keys change.

Logins are stored on this machine at `~/.cursor-account-switcher`. Tokens are not shown in the desk.

This project is not affiliated with Cursor. It reads the same local login Cursor already stored for you. It does not change machine ids.

## Use it

```bash
npm install
npm test
npm run build
npm run install-extension
```

Reload Cursor after installing. The dashboard opens as an editor tab. Click the status-bar account to open it again. The account in use is the top card. Each other account has **Switch to this account**.

Choose **Add account** to confirm a browser login. The desk stores that session and leaves the account you are using now signed in. After that, switch from the desk.

Switching updates the login in the background and refreshes the desk.

## Develop

```bash
npm run watch
```

Reload the extension window after a rebuild.
