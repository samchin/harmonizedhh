# Audio-to-Tactile Enhanced WebAssembly Demo

This is an enhanced version of the audio-to-tactile web demo with Bootstrap UI and intermediate processing visualization.

## Features

✅ **Real-time Audio Processing** - Process microphone or test audio through the tactile processor
✅ **10-Channel Visualization** - Real-time volume meters for all tactile channels
✅ **Waveform Display** - Live audio waveform visualization
✅ **Haptic Output** - 8-channel USB audio output with 170Hz carrier modulation 🎉
✅ **Bootstrap UI** - Modern, responsive interface
✅ **Intermediate Step Access** - Expose CARL frontend, enveloper, and tactile outputs
✅ **Configurable Parameters** - Adjust sample rate, chunk size, and decimation
✅ **Video Integration** - Process videos and generate haptic patterns
✅ **Training Mode** - Record and replay haptic patterns
✅ **Testing Mode** - 2AFC temporal order tests

## Prerequisites

1. **Emscripten SDK** - For compiling C/C++ to WebAssembly
   ```bash
   # Install Emscripten
   git clone https://github.com/emscripten-core/emsdk.git
   cd emsdk
   ./emsdk install latest
   ./emsdk activate latest
   source ./emsdk_env.sh
   ```

2. **Python 3** - For running a local web server

3. **Modern Web Browser** - Chrome, Firefox, Safari, or Edge with WebAssembly support

## Compilation Steps

### Step 1: Navigate to the web directory

```bash
cd /Users/samchin/dev/HapticHearing_Demo/audio-to-tactile/extras/web
```

### Step 2: Activate Emscripten environment

```bash
# If you installed emsdk in your home directory
source ~/emsdk/emsdk_env.sh
```

Verify Emscripten is available:
```bash
emcc --version
```

You should see output like:
```
emcc (Emscripten gcc/clang-like replacement + linker emulating GNU ld) 3.1.x
```

### Step 3: Compile the enhanced bindings

```bash
make -f Makefile.enhanced clean
make -f Makefile.enhanced
```

This will generate:
- `tactile_processor_enhanced.js` - The JavaScript wrapper
- `tactile_processor_enhanced.wasm` - The WebAssembly binary

Expected output:
```
emcc -I ../../ -I ../../src -O3 -funsafe-math-optimizations ... -c tactile_processor_enhanced_bindings.cpp -o tactile_processor_enhanced_bindings.o
emcc -I ../../ -I ../../src -O3 -funsafe-math-optimizations ... -c ../../src/dsp/biquad_filter.c -o biquad_filter.o
...
emcc ... tactile_processor_enhanced_bindings.o ... -o tactile_processor_enhanced.js
```

### Step 4: Verify the output files exist

```bash
ls -lh tactile_processor_enhanced.js tactile_processor_enhanced.wasm
```

You should see both files with reasonable sizes:
- `.js` file: ~100-200 KB
- `.wasm` file: ~100-300 KB

## Running the Demo

### Step 1: Start a local web server

From the `extras/web` directory:

```bash
python3 -m http.server 8080
```

Or using Python 2:
```bash
python -m SimpleHTTPServer 8080
```

You should see:
```
Serving HTTP on :: port 8080 (http://[::]:8080/) ...
```

### Step 2: Open the demo in your browser

Navigate to:
```
http://localhost:8080/tactile_demo.html
```

### Step 3: Check the console

Open your browser's developer console (F12 or Cmd+Option+I on Mac):
- You should see messages like:
  ```
  [WASM] Enhanced Tactile Processor WASM module loaded.
  [WASM] Call TactileEnhancedInit(sample_rate, chunk_size, decimation_factor) to initialize.
  ```

### Step 4: Initialize the processor

1. In the UI, the "Initialize Processor" button should become enabled
2. Adjust parameters if desired (default: 16000Hz, 256 samples, 8x decimation)
3. Click "Initialize Processor"
4. Check the System Status panel - it should show all parameters

### Step 5: Test audio processing

**Option A: Test with microphone**
1. Select a microphone from the dropdown
2. Click "Start Microphone"
3. Grant microphone permissions if prompted
4. Speak or make sounds - you should see the volume meters respond

**Option B: Test with test audio**
1. Click the play button on the "Test Audio" player
2. Watch the volume meters and waveform respond to the audio

### Step 6: Enable Haptic Output (Optional)

**If you have an 8-channel USB audio device:**

1. **Connect** your 8-channel USB audio interface
2. **Check** the "Haptic Device" status in the System Status card
   - Should show: "✓ Found: [device name]"
3. **Click** "Initialize Haptic Output" (green button)
4. **Grant** audio permissions when prompted
5. **Feel** the haptic output while processing audio!

📖 See [`HAPTIC_OUTPUT_GUIDE.md`](./HAPTIC_OUTPUT_GUIDE.md) for detailed setup and troubleshooting.

## Troubleshooting

### WASM module fails to load

**Error**: `Failed to load WASM module`

**Solutions**:
1. Make sure you're serving the files via HTTP (not file://)
2. Check that both `.js` and `.wasm` files exist in the same directory
3. Check browser console for CORS errors
4. Try clearing browser cache

### Compilation errors

**Error**: `emcc: command not found`

**Solution**: Activate the Emscripten environment:
```bash
source ~/emsdk/emsdk_env.sh
```

**Error**: `No such file or directory: ../../src/...`

**Solution**: Make sure you're in the correct directory:
```bash
cd /Users/samchin/dev/HapticHearing_Demo/audio-to-tactile/extras/web
```

### Microphone not working

**Error**: Microphone permission denied

**Solutions**:
1. Make sure you're using HTTPS or localhost
2. Check browser permissions (Settings → Privacy → Microphone)
3. Try reloading the page and granting permissions again

### No audio processing

**Error**: Volume meters not responding

**Solutions**:
1. Make sure you clicked "Initialize Processor" first
2. Check that audio is actually playing (test with system volume)
3. Open browser console and look for JavaScript errors
4. Try clicking "Reset Processor" and reinitializing

## File Structure

```
extras/web/
├── tactile_demo.html                      # Main HTML interface
├── Makefile.enhanced                       # Build configuration
├── tactile_processor_enhanced_bindings.cpp # WASM bindings
├── tactile_processor_enhanced.js           # Generated JS (after compilation)
├── tactile_processor_enhanced.wasm         # Generated WASM (after compilation)
├── js/
│   ├── wasm-loader.js                     # WASM module loader
│   ├── audio-engine.js                    # WebAudio integration
│   ├── visualization.js                   # Real-time visualization
│   └── app.js                             # Main application logic
├── test_audio.wav                         # Test audio file
└── README_ENHANCED.md                     # This file
```

## Browser Console Commands

You can interact with the app directly from the browser console:

```javascript
// Access the app instance
app

// Access WASM loader
app.wasmLoader

// Get current volume meters
app.wasmLoader.getVolumeMeters()

// Get vowel coordinates
app.wasmLoader.getVowelCoord()

// Reset processor
app.resetProcessor()

// Check if processor is ready
app.isProcessorReady
```

## Next Steps

Now that you have the basic WASM demo working, you can:

1. **Add more visualizations** - Plot CARL frontend output, enveloper channels
2. **Integrate video processing** - Load video files and extract audio
3. **Add training mode** - Implement the word training interface
4. **Add testing mode** - Implement 2AFC temporal order tests
5. **Optimize performance** - Use AudioWorklet instead of ScriptProcessor
6. **Add export functionality** - Save tactile patterns as JSON

## Development Tips

### Recompiling after changes

```bash
# Quick rebuild
make -f Makefile.enhanced

# Clean rebuild (recommended if you modified headers)
make -f Makefile.enhanced rebuild
```

### Debugging WASM

Add debugging symbols:
```bash
# In Makefile.enhanced, change optimization flag:
EMCC_FLAGS+=-O0 -g
```

### Testing changes

After recompiling, hard refresh your browser:
- Chrome/Firefox: Ctrl+Shift+R (Cmd+Shift+R on Mac)
- Or open DevTools → Network tab → "Disable cache"

## Performance Considerations

- **Sample Rate**: 16000 Hz is recommended for speech/tactile. Higher rates (48000 Hz) increase CPU load
- **Chunk Size**: Smaller chunks (64-128) = lower latency but higher CPU. Larger chunks (512) = better performance
- **Decimation Factor**: Higher decimation (8x) reduces output sample rate and processing load

## Support

If you encounter issues:

1. Check the browser console for error messages
2. Check the "Console" tab in the UI for WASM output
3. Verify compilation completed successfully
4. Try different browsers (Chrome recommended)
5. Check that your browser supports WebAssembly:
   ```javascript
   console.log(typeof WebAssembly === 'object')  // Should print: true
   ```

## License

Copyright 2019-2024 Google LLC

Licensed under the Apache License, Version 2.0

