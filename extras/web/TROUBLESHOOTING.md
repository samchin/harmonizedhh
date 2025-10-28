# Troubleshooting Guide

## Common Errors and Solutions

### Error: "pcen_cross_channel_diffusivity too large for output sample rate"

**Full Error:**
```
CarlFrontendMake: pcen_cross_channel_diffusivity=100 too large for output sample rate 62.5Hz.
Error: CarlFrontendMake failed.
Error: Failed to create TactileProcessor.
```

**Cause:**
The CARL frontend has a stability requirement for the `pcen_cross_channel_diffusivity` parameter:
```
pcen_cross_channel_diffusivity < 0.5 × (sample_rate / block_size)
```

When using a large chunk size (256 or 512), the output sample rate becomes too low:
- Sample rate: 16000 Hz
- Chunk size: 256
- Output rate: 16000 / 256 = 62.5 Hz
- Max diffusivity: 0.5 × 62.5 = 31.25
- Default diffusivity: 100 ❌ (too large!)

**Solution 1: Use Smaller Chunk Size (Recommended)**
Change chunk size to 64 or 128:
- Chunk size: 64 → Output rate: 250 Hz → Max diffusivity: 112.5 ✅
- Chunk size: 128 → Output rate: 125 Hz → Max diffusivity: 56.25 ✅

**Solution 2: Recompile with Fix**
The updated WASM bindings now automatically adjust the diffusivity parameter to safe values.

```bash
cd /Users/samchin/dev/HapticHearing_Demo/audio-to-tactile/extras/web
make -f Makefile.enhanced rebuild
```

**Solution 3: Use Higher Sample Rate**
If you need larger chunk sizes, use 48000 Hz sample rate:
- Sample rate: 48000 Hz
- Chunk size: 256
- Output rate: 48000 / 256 = 187.5 Hz ✅

---

### Error: "Failed to load WASM module"

**Cause:**
WASM files must be served via HTTP, not opened directly (file://)

**Solution:**
Always use a local web server:
```bash
python3 -m http.server 8080
```

Then open: http://localhost:8080/tactile_demo.html

---

### Error: "Microphone permission denied"

**Cause:**
Browser needs explicit permission for microphone access

**Solution:**
1. Use HTTPS or localhost (required for getUserMedia)
2. Click "Allow" when browser prompts
3. Check browser settings → Privacy → Microphone
4. Try reloading the page

---

### Error: "Video processing failed"

**Cause:**
Browser cannot decode the video format or extract audio

**Solution:**
1. **Use supported formats**: MP4 with H.264 video + AAC audio
2. **Try converting video**:
   ```bash
   ffmpeg -i input.mov -c:v libx264 -c:a aac output.mp4
   ```
3. **Check video length**: Keep videos short (< 10 seconds)
4. **Try different browser**: Chrome has best video support

---

### Error: "TypeError: Cannot read property 'processSamples' of undefined"

**Cause:**
Processor not initialized before use

**Solution:**
1. Click "Initialize Processor" button first
2. Wait for status to show "Processor Ready"
3. Check browser console for initialization errors

---

### Error: No audio processing (volume meters not moving)

**Possible Causes & Solutions:**

**1. Processor not initialized**
   - Click "Initialize Processor"
   - Check status indicator is green

**2. Microphone not started**
   - Click "Start Microphone"
   - Grant permissions if prompted
   - Check correct microphone is selected

**3. Audio level too low**
   - Speak louder or move closer to microphone
   - Check system volume/gain settings
   - Test with test audio file first

**4. Browser audio suspended**
   - Some browsers suspend audio context
   - Click anywhere on page to resume
   - Check console for "AudioContext suspended" warnings

---

### Error: Plots not updating in Advanced Viz tab

**Cause:**
Plotly.js not loaded or plots not initialized

**Solution:**
1. Check browser console for JavaScript errors
2. Verify internet connection (Plotly loaded from CDN)
3. Try refreshing page
4. Ensure processor is initialized
5. Start audio input (microphone or test audio)

---

### Error: Video upload button disabled

**Cause:**
Processor must be initialized before processing videos

**Solution:**
1. Click "Initialize Processor" first
2. Then select video file
3. "Process Video" button will enable

---

### Error: Testing mode "Need at least 2 words"

**Cause:**
Testing requires minimum 2 words in library

**Solution:**
1. Go to **Video** tab
2. Upload at least 2 videos with different word labels
3. Process and add each to library
4. Return to **Testing** tab

---

## Performance Issues

### Slow video processing

**Causes:**
- Large video file (> 1 minute)
- High sample rate
- Complex audio track

**Solutions:**
1. Use shorter video clips (3-10 seconds ideal)
2. Use 16000 Hz sample rate instead of 48000 Hz
3. Trim videos before uploading
4. Use simple audio format (AAC, not FLAC)

### High CPU usage

**Causes:**
- Large chunk size with high sample rate
- Multiple visualizations updating
- Browser tab in background

**Solutions:**
1. Use chunk size 128 or 256
2. Close unused visualization tabs
3. Keep browser tab active/visible
4. Use Chrome (best performance)

### Laggy visualizations

**Causes:**
- Too many plot updates
- History buffer too large
- Hardware acceleration disabled

**Solutions:**
1. Increase update throttling in code
2. Reduce max history length
3. Enable hardware acceleration in browser:
   - Chrome: chrome://settings → Advanced → System
   - Enable "Use hardware acceleration when available"

---

## Browser Compatibility

### Recommended: Chrome/Edge (Chromium)
- ✅ Best WebAssembly performance
- ✅ Best video codec support
- ✅ Best WebAudio support
- ✅ Best debugging tools

### Firefox
- ✅ Good WebAssembly support
- ⚠️ Some video formats may not work
- ✅ Good WebAudio support

### Safari
- ⚠️ Limited video format support
- ⚠️ WebAudio quirks
- ⚠️ May need webkit prefixes
- ✅ Works on macOS/iOS

### Not Supported
- ❌ Internet Explorer (no WebAssembly)
- ❌ Old browsers (< 2020)

---

## Debugging Tips

### Check Browser Console
Press F12 (or Cmd+Option+I on Mac) to open DevTools

Look for:
- ❌ Red errors
- ⚠️ Yellow warnings
- ℹ️ Blue info messages

### Common Console Messages

**Good (Normal):**
```
[WASM] Enhanced Tactile Processor WASM module loaded.
[WASM] Initializing processor: 16000Hz, 64 samples, 8x decimation
[WASM] Enhanced Tactile Processor initialized successfully.
```

**Bad (Error):**
```
Error: Failed to load WASM module
TypeError: Cannot read property...
CarlFrontendMake failed
```

### Check App State

In browser console, type:
```javascript
// Check if app initialized
app.isInitialized

// Check if processor ready
app.isProcessorReady

// Check WASM status
app.wasmLoader.isReady

// Check video library
app.videoHandler.getWords()

// Check test state
app.testState
```

### Network Tab
If WASM or Plotly fails to load:
1. Open DevTools → Network tab
2. Reload page
3. Look for failed requests (red)
4. Check file sizes match expectations:
   - tactile_processor_enhanced.wasm: ~150-200 KB
   - tactile_processor_enhanced.js: ~100-150 KB

---

## Getting Help

### Before Asking for Help

1. ✅ Check this troubleshooting guide
2. ✅ Check browser console for errors
3. ✅ Try different browser
4. ✅ Try with default parameters (64 chunk size, 16kHz, 8x decimation)
5. ✅ Check that WASM files exist and are recent

### What to Include

When reporting issues, provide:
- Browser name and version
- Operating system
- Full error message from console
- Steps to reproduce
- Parameter values used
- Screenshots if applicable

### Quick Diagnostic

Run this in browser console:
```javascript
console.log({
    appInitialized: app.isInitialized,
    processorReady: app.isProcessorReady,
    wasmReady: app.wasmLoader.isReady,
    sampleRate: app.wasmLoader.functions?.TactileGetSampleRate?.(),
    chunkSize: app.wasmLoader.functions?.TactileGetChunkSize?.(),
    videoLibraryWords: app.videoHandler?.getWords?.(),
    testTotal: app.testState?.total
});
```

Copy and paste the output when asking for help.

---

## Parameter Recommendations

### For Best Results

| Use Case | Sample Rate | Chunk Size | Decimation |
|----------|-------------|------------|------------|
| **Low latency** | 16000 Hz | 64 | 4 or 8 |
| **Best quality** | 16000 Hz | 128 | 8 |
| **High sample rate** | 48000 Hz | 256 | 8 |
| **Low CPU** | 16000 Hz | 256 | 8 |
| **Default (safe)** | 16000 Hz | 64 | 8 |

### Parameter Effects

**Sample Rate:**
- **16000 Hz**: Standard, best for speech
- **48000 Hz**: Higher quality, more CPU

**Chunk Size:**
- **64**: Lowest latency (~4ms)
- **128**: Balanced
- **256**: Better performance
- **512**: Best performance, higher latency

**Decimation:**
- **1**: No decimation, highest rate
- **4**: Moderate
- **8**: Standard, good balance

---

## Still Having Issues?

1. **Try the build script**: `./build_and_serve.sh`
2. **Clean rebuild**: `make -f Makefile.enhanced rebuild`
3. **Check Emscripten**: `emcc --version`
4. **Verify files exist**: `ls -lh *.wasm *.js`
5. **Check documentation**: See README_ENHANCED.md

---

## Quick Fixes

### Reset Everything
```javascript
// In browser console:
location.reload();  // Hard refresh
```

Or: Ctrl+Shift+R (Cmd+Shift+R on Mac)

### Clear Test Results
```javascript
app.testState.results = [];
app.testState.total = 0;
app.testState.correct = 0;
```

### Reset Video Library
```javascript
app.videoHandler.videoLibrary = {};
app.updateVideoLibraryList();
```

### Restart Processor
1. Click "Reset Processor"
2. Wait 1 second
3. Start microphone or play audio again


