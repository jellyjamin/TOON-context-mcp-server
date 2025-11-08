#!/bin/bash

# TOON Context MCP Server Setup Script

set -e

echo "╔══════════════════════════════════════════╗"
echo "║  TOON Context MCP Server Setup          ║"
echo "╚══════════════════════════════════════════╝"
echo ""

# Get the absolute path to this directory
SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
cd "$SCRIPT_DIR"

echo "📦 Installing dependencies..."
npm install

echo ""
echo "🔨 Building TypeScript..."
npm run build

echo ""
echo "✅ Setup complete!"
echo ""
echo "Next steps:"
echo ""
echo "1. Test the server with the inspector:"
echo "   npm run inspector"
echo ""
echo "2. Configure your MCP client:"
echo ""
echo "   For Cline (VSCode):"
echo "   Add to your Cline MCP settings:"
echo ""
echo "   {"
echo "     \"toon-context\": {"
echo "       \"command\": \"node\","
echo "       \"args\": [\"$SCRIPT_DIR/build/index.js\"],"
echo "       \"env\": {"
echo "         \"TOON_THRESHOLD\": \"0.7\","
echo "         \"AUTO_CONVERT\": \"true\""
echo "       }"
echo "     }"
echo "   }"
echo ""
echo "   For Zed:"
echo "   Add to ~/.config/zed/settings.json:"
echo ""
echo "   {"
echo "     \"context_servers\": {"
echo "       \"toon-context\": {"
echo "         \"command\": \"node\","
echo "         \"args\": [\"$SCRIPT_DIR/build/index.js\"]"
echo "       }"
echo "     }"
echo "   }"
echo ""
echo "3. Test with example data:"
echo "   cd examples"
echo "   ../node_modules/.bin/ts-node ../src/inspector.ts"
echo ""
echo "Documentation: $SCRIPT_DIR/README.md"
