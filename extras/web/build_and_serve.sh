#!/bin/bash
# Build and serve the enhanced tactile demo

set -e

echo "================================================"
echo "Audio-to-Tactile Enhanced Demo - Build & Serve"
echo "================================================"
echo ""

# Check if emscripten is available
if ! command -v emcc &> /dev/null; then
    echo "❌ Error: Emscripten not found!"
    echo ""
    echo "Please install and activate Emscripten:"
    echo "  source ~/emsdk/emsdk_env.sh"
    echo ""
    echo "Or install it from: https://emscripten.org/docs/getting_started/downloads.html"
    exit 1
fi

echo "✓ Emscripten found: $(emcc --version | head -n1)"
echo ""

# Clean previous build
echo "🧹 Cleaning previous build..."
make -f Makefile.enhanced clean 2>/dev/null || true
echo ""

# Build
echo "🔨 Compiling WebAssembly module..."
if make -f Makefile.enhanced; then
    echo ""
    echo "✓ Build successful!"
    echo ""

    # Check output files
    if [ -f "tactile_processor_enhanced.js" ] && [ -f "tactile_processor_enhanced.wasm" ]; then
        echo "📦 Generated files:"
        ls -lh tactile_processor_enhanced.js tactile_processor_enhanced.wasm
        echo ""
    else
        echo "❌ Error: Output files not found!"
        exit 1
    fi
else
    echo ""
    echo "❌ Build failed!"
    echo ""
    echo "Common issues:"
    echo "  - Make sure you're in the correct directory"
    echo "  - Check that all source files exist"
    echo "  - Try: make -f Makefile.enhanced rebuild"
    exit 1
fi

# Start server
echo "🚀 Starting local web server..."
echo ""
echo "================================================"
echo "   Demo ready at: http://localhost:8080/tactile_demo.html"
echo "================================================"
echo ""
echo "Press Ctrl+C to stop the server"
echo ""

python3 -m http.server 8080


