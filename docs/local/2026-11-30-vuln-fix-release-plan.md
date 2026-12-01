# Happy security update: release plan (needs your OK)

The dependency security fix is merged into `main`. Tests on the merged branch match `main` exactly: every check passes, apart from the same 2 old failures `main` already had.

## What I want to do

1. **Update the laptop (about 5 min):** run `pnpm install` in `~/repos/happy`, rebuild the CLI, then restart `happy-server` and `happy-daemon`.
   - The server and daemon run from this checkout, so right now they still use the old, vulnerable packages.
   - Your phone loses its connection for about 30 seconds while they restart.
2. **New phone APK, built on the laptop (about 40 to 60 min):** `pnpm apk:phone --local`.
   - Modal is out of credits, so it builds here, inside its memory-capped service.
   - When it's done, it goes to your Obtainium feed.
   - The update changes native app code: Expo 55.0.8 → 55.0.32 and its modules. A plain over-the-air update would put new JavaScript on the old app binary and could crash it. That's why I'd ship a new APK and **skip the OTA**.

## Not doing
- No preview or production OTA, no store builds, no npm publish. Those are upstream's release paths.
