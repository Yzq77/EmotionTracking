# Emotion Tracker Desktop App

A standalone macOS desktop application for the Emotion Tracker.

## Features

- 🚀 **One-click launch** - Just double-click the app to start
- 💾 **Local data storage** - Your data is stored securely on your Mac
- 🔒 **No internet required** - Works completely offline
- 📊 **All web features** - Same functionality as the web version

## Building the App

### Prerequisites

1. **Node.js** (v18 or higher)
   ```bash
   brew install node
   ```

2. **npm** (comes with Node.js)

### Build Steps

The compiled interface is included in `client-build/`, so you can build the app directly:

```bash
cd desktop-app
npm install
npm run build:mac
```

The `dist/` folder will contain one `.dmg` for Apple Silicon (`arm64`) and one for Intel (`x64`). Open the right one and drag "Emotion Tracker" to Applications.

To make a `.dmg` smaller for sharing:

```bash
hdiutil convert "input.dmg" -format ULMO -o "output.dmg"
```

`build.sh` also recompiles the interface. It needs the React source in `../client`, which is not part of this repository.

## Development

To run the app in development mode:

```bash
npm install
npm start
```

## Data Location

Your emotion data is stored in:
```
~/Library/Application Support/Emotion Tracker/emotions.db
```

To backup your data, simply copy this file to a safe location.

## Troubleshooting

### App won't open
- Right-click the app and select "Open" the first time
- Go to System Preferences → Security & Privacy → General and click "Open Anyway"

### Data not showing
- Make sure the database file exists in the Application Support folder
- Check Console.app for any error messages

## Tech Stack

- **Electron** - Desktop app framework
- **React** - Frontend UI
- **Express** - Backend server (bundled)
- **better-sqlite3** - Local database
- **electron-builder** - App packaging

