#!/bin/bash

# WebGL Build Script for webgl
# Usage: ./build-webgl-webgl.sh

echo "🎮 Building WebGL for webgl..."

# Set build path
BUILD_PATH="/workspace/webgl/Build"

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

# Copy platform-specific files
if [ -f "/workspace/webgl/platform-configs/webgl.json" ]; then
    cp "/workspace/webgl/platform-configs/webgl.json" "$BUILD_PATH/PlatformConfigs/"
fi

# Copy platform detection script
cp /workspace/platform-detection.js "$BUILD_PATH/"

# Copy index.html
cp /workspace/index.html "$BUILD_PATH/"

echo "✅ WebGL build for webgl completed!"
echo "📁 Build output: $BUILD_PATH"
ls -la "$BUILD_PATH"
