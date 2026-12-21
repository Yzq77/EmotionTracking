#!/bin/bash

# Emotion Tracker Desktop App Build Script
# This script builds the React frontend and packages it into a macOS .dmg file

set -e

echo "🚀 Building Emotion Tracker Desktop App..."

# Get the directory where this script is located
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PARENT_DIR="$(dirname "$SCRIPT_DIR")"

echo "📁 Script directory: $SCRIPT_DIR"
echo "📁 Parent directory: $PARENT_DIR"

# Step 1: Build the React client
echo ""
echo "📦 Step 1: Building React client..."
cd "$PARENT_DIR/client"

# Install dependencies if needed
if [ ! -d "node_modules" ]; then
    echo "Installing client dependencies..."
    npm install
fi

# Set the API URL for production (relative, since we serve from same origin)
export REACT_APP_API_URL=""
export PUBLIC_URL="."

# Build the React app
npm run build

echo "✅ React build complete!"

# Step 2: Copy build to desktop-app
echo ""
echo "📋 Step 2: Copying build files..."
rm -rf "$SCRIPT_DIR/client-build"
cp -r "$PARENT_DIR/client/build" "$SCRIPT_DIR/client-build"

echo "✅ Build files copied!"

# Step 3: Install Electron dependencies
echo ""
echo "📦 Step 3: Installing Electron dependencies..."
cd "$SCRIPT_DIR"

if [ ! -d "node_modules" ]; then
    npm install
fi

echo "✅ Electron dependencies installed!"

# Step 4: Build the .dmg
echo ""
echo "🔨 Step 4: Building macOS .dmg..."
npm run build:mac

echo ""
echo "🎉 Build complete!"
echo "📦 The .dmg file is located in: $SCRIPT_DIR/dist/"
echo ""
ls -la "$SCRIPT_DIR/dist/"*.dmg 2>/dev/null || echo "Check the dist folder for output files."

