# Emotion Tracker

A Mac app for logging emotions, spotting patterns and writing daily reflections. Your entries stay on your Mac.

## Install

1. Download the `.dmg` from [Releases](../../releases/latest): `arm64` for Apple Silicon (M1 or later), `x64` for Intel.
2. Open it and drag **Emotion Tracker** to Applications.
3. If macOS blocks the first launch, go to **System Settings → Privacy & Security** and click **Open Anyway**.

To back up your entries, quit the app and copy `~/Library/Application Support/Emotion Tracker/emotions.db`.

## Build from source

Requires Node.js 18 or later.

```bash
cd desktop-app
npm install
npm run build:mac
```

The installers are saved in `desktop-app/dist`.
