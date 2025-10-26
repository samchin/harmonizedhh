# Quick Start Guide

## Install Emscripten (One Time)

```bash
# Clone emsdk
cd ~
git clone https://github.com/emscripten-core/emsdk.git
cd emsdk

# Install and activate
./emsdk install latest
./emsdk activate latest
```

## Build and Run (Every Time)

```bash
# 1. Activate emscripten
source ~/emsdk/emsdk_env.sh

# 2. Navigate to web directory
cd /Users/samchin/dev/HapticHearing_Demo/audio-to-tactile/extras/web

# 3. Build and serve
./build_and_serve.sh
```

## Open Demo

→ http://localhost:8080/tactile_demo.html

## Test It

1. Click "Initialize Processor"
2. Click "Start Microphone" (or play test audio)
3. Speak or make sounds
4. Watch the volume meters!

## Enable Haptic Output (Optional)

**With 8-channel USB audio device:**

1. Connect USB audio interface
2. Click "Initialize Haptic Output" (green button)
3. Feel the haptic feedback!

See `HAPTIC_OUTPUT_GUIDE.md` for details.

## Troubleshooting

**Problem**: `emcc: command not found`
**Solution**: `source ~/emsdk/emsdk_env.sh`

**Problem**: Build fails
**Solution**: `make -f Makefile.enhanced clean && make -f Makefile.enhanced`

**Problem**: WASM won't load
**Solution**: Make sure you're at http://localhost:8080 (not file://)

**Problem**: No audio processing
**Solution**: Click "Initialize Processor" first, then start microphone

## Files You'll Get After Compilation

```
tactile_processor_enhanced.js    (~150 KB)
tactile_processor_enhanced.wasm  (~180 KB)
```

## Browser Console Verification

```javascript
// Check WASM loaded
typeof TactileProcessorModule  // Should return: "function"

// Check app ready
app.isProcessorReady  // Should return: true (after init)

// Get volume levels
app.wasmLoader.getVolumeMeters()  // Should return: Float32Array(10)
```

---

**That's it!** 🎉

For detailed documentation, see:
- `README_ENHANCED.md` - Full documentation
- `WASM_SETUP_GUIDE.md` - Detailed setup guide
- `PHASE_1_2_COMPLETE.md` - Project summary

