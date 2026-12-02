#!/bin/bash

# WebGL Build Script for poki
# Usage: ./build-webgl-poki.sh

echo "🎮 Building WebGL for poki..."

# Set build path
BUILD_PATH="/workspace/WebGL"

# Create build directory
mkdir -p "$BUILD_PATH"

# Copy Unity WebGL build files
if [ -d "/workspace/unity/Builds/WebGL" ]; then
    echo "📦 Copying Unity WebGL build files..."
    cp -r /workspace/unity/Builds/WebGL/* "$BUILD_PATH/"
else
    echo "❌ No Unity WebGL build found at /workspace/unity/Builds/WebGL."
    echo "   Build it first, or run the browser client (npm run build && npm start)."
    exit 1
fi

# Copy shared files
echo "📋 Copying shared files..."
cp /workspace/webgl-unified.html "$BUILD_PATH/index.html"
cp /workspace/shared-ui.css "$BUILD_PATH/"
cp /workspace/shared-game.js "$BUILD_PATH/"
cp /workspace/platform-detection.js "$BUILD_PATH/"
cp /workspace/platform-selector.js "$BUILD_PATH/"

# Copy platform configurations
echo "🔧 Copying platform configurations..."
mkdir -p "$BUILD_PATH/platforms"
cp /workspace/WebGL/platforms/*.json "$BUILD_PATH/platforms/"

echo "✅ WebGL build for poki completed!"
echo "📁 Build output: $BUILD_PATH"
ls -la "$BUILD_PATH"
