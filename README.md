# Cursor Account Switcher and Usage

Save your own Cursor logins, switch between them, and see each plan period, usage, and models in one tab.

The desk is an editor tab inside Cursor. There is no second app. This project is not affiliated with Cursor. It reads the login Cursor already stored for you and does not change machine ids.

## Install a release

Search the Extensions view for **Cursor Account Switcher and Usage**. Cursor's gallery mirrors Open VSX and can stay a version behind for a few hours. The release that is already public is [on Open VSX](https://open-vsx.org/extension/alnlabs/cursor-account-switcher-usage). Download that VSIX and run **Extensions: Install from VSIX**, then reload when Cursor asks.

```bash
npm install
npm run package
```

That runs the tests, typechecks, builds a minified bundle, and writes a `.vsix` using the version in `package.json`.

Open the dashboard from the status bar (`Using you@example.com`). It does not open on its own.

## Use it

- **Save current account** stores the Cursor login that is already signed in on this machine.
- **Add account** confirms a browser login and stores that session. The account you are using now stays signed in.
- **Account desk** shows the account you are using with its plan period, included usage, and models. Other saved accounts stay as small cards with their usage.
- **Switch** checks that saved login, then reloads every Cursor window on that account. Terminal commands in those windows stop. It does not open another window. Refresh only reloads usage for the account that is signed in.
- **Room left** lists saved accounts with the most included usage remaining first.
- The status bar warns when a saved account reaches the included-usage limit in Settings (`Cursor Accounts: Usage Warning Percent`, 80% by default).
- Opening a folder offers the account you last used there.
- Daily spend is kept after the plan period resets, so this period sits next to the previous one.

Logins are stored on this machine at `~/.cursor-account-switcher`. The directory is private to your user, and the login files are readable only by your user. Tokens are not shown in the desk.

## Develop

```bash
npm install
npm test
npm run build
npm run install-extension
```

`install-extension` links this folder into Cursor's extensions directory and removes older links of this extension. Reload Cursor after installing or rebuilding, then open the tab from the status bar.

```bash
npm run watch
```

`watch` keeps a source map and does not minify. `npm run build` is the release bundle.
