# Haptic Output Guide

## Overview

The WebAssembly demo now supports **real audio output** to 8-channel USB audio devices with 170Hz carrier modulation, matching the behavior of the Python demo (`mac_tactile_demo.py`).

## Requirements

### Hardware
- **8-channel USB audio interface** (e.g., "USB Sound Device")
- Must support 8 simultaneous output channels
- Connected and recognized by your operating system

### Software
- Modern web browser (Chrome recommended)
- Microphone permissions (for device enumeration)
- Audio output permissions

## Setup

### 1. Connect USB Audio Device

1. Plug in your 8-channel USB audio interface
2. Verify it's recognized by your system:
   - **Mac**: System Preferences → Sound → Output
   - **Windows**: Settings → System → Sound → Advanced
   - **Linux**: `aplay -l` or audio settings

### 2. Open Web Demo

```bash
cd /Users/samchin/dev/HapticHearing_Demo/audio-to-tactile/extras/web
./build_and_serve.sh
```

Open: http://localhost:8080/tactile_demo.html

### 3. Check Device Status

Look at the **System Status** card in the left panel:

```
Haptic Device:
✓ Found: USB Sound Device (or similar name)
```

If you see ✗ (red X), the device wasn't found.

### 4. Initialize

**Step 1: Initialize Processor**
- Click "Initialize Processor" button
- Wait for "Processor Ready" status

**Step 2: Initialize Haptic Output**
- Click "Initialize Haptic Output" button (green)
- Browser may ask for audio permissions → Click "Allow"
- Wait for "✓ Haptic output running"

### 5. Test

**Method 1: Microphone**
1. Click "Start Microphone"
2. Speak or make sounds
3. You should feel haptic output on the tactors!

**Method 2: Test Audio**
1. Click play on "Test Audio" player
2. Haptic output should activate

**Method 3: Test Individual Channels**
1. Scroll down to volume meters
2. Click "Test" button under any channel
3. That specific tactor should vibrate

## Channel Mapping

The system maps 10 tactile channels to 8 physical outputs:

| Output | Tactile Channel | Name |
|--------|----------------|------|
| 0 | 0 | Baseband |
| 1 | 6 | AE vowel |
| 2 | 7 | UH vowel |
| 3 | 2 | UW vowel |
| 4 | 9 | Fricative |
| 5 | 4 | IY vowel |
| 6 | 5 | EH vowel |
| 7 | 8 | SH fricative |

This matches the mapping in `mac_tactile_demo.py`.

## Technical Details

### Audio Parameters
- **Sample Rate**: 48000 Hz (for better hardware compatibility)
- **Channels**: 8 output channels
- **Carrier Frequency**: 170 Hz (LRA resonant frequency)
- **Buffer Size**: 512 samples

### Signal Processing
1. Tactile processor outputs 10-channel data
2. Each frame is normalized (0.0 to 1.0)
3. 170Hz sine wave carrier is generated
4. Carrier is amplitude-modulated by tactile data
5. Output mapped to 8 physical channels
6. Sent to USB audio device

### Implementation
- Uses **WebAudio API** ScriptProcessorNode
- Generates 170Hz carrier in real-time
- Continuous phase tracking for smooth output
- Per-channel gain control

## Troubleshooting

### Device Not Found

**Problem**: "✗ 8-channel USB device not found"

**Solutions**:
1. **Check connection**: Ensure USB device is plugged in
2. **Check system recognition**: Verify OS sees the device
3. **Reconnect**: Unplug and replug USB device
4. **Reload page**: Hard refresh (Cmd+Shift+R)
5. **Check device name**: Device must have "USB" or "Sound Device" in name
6. **Try different USB port**: Some ports may not provide enough power

### Initialization Fails

**Problem**: Click "Initialize Haptic Output" but nothing happens or error appears

**Solutions**:
1. **Initialize processor first**: Must click "Initialize Processor" before haptic output
2. **Grant permissions**: Allow audio permissions when browser prompts
3. **Check browser console**: Press F12, look for error messages
4. **Try Chrome**: Best WebAudio support
5. **Close other audio apps**: Other apps may have exclusive access to device

### No Haptic Output

**Problem**: Everything initializes but no haptic sensation

**Solutions**:
1. **Check connections**: Verify tactors are connected to audio interface outputs
2. **Check volume**: Some audio interfaces have hardware volume controls
3. **Test channels**: Use individual channel test buttons
4. **Check amplifier**: If using external amplifier, ensure it's powered on
5. **Monitor visualizations**: Check if volume meters are responding
6. **Check system output**: Verify audio is routed to USB device, not speakers

### Distorted or Noisy Output

**Problem**: Haptic output is distorted or noisy

**Solutions**:
1. **Lower gain**: Adjust `outputGains` in code
2. **Check sample rate**: Some devices work better at 44.1kHz
3. **Check cables**: Bad connections can cause noise
4. **Reduce CPU load**: Close unused browser tabs
5. **Check for ground loops**: Especially with USB hubs

## Advanced Configuration

### Adjust Carrier Frequency

In `js/haptic-output.js`, change:
```javascript
this.carrierFreq = 170.0;  // Hz
```

For different tactor types:
- **LRA**: 170 Hz (default)
- **ERM**: 150-250 Hz
- **Voice coil**: 100-300 Hz

### Adjust Per-Channel Gain

In browser console:
```javascript
// Increase gain on channel 0 (Baseband)
app.hapticOutput.outputGains[0] = 1.5;

// Decrease gain on channel 4 (Fricative)
app.hapticOutput.outputGains[4] = 0.5;

// Reset all gains
app.hapticOutput.outputGains.fill(1.0);
```

### Change Sample Rate

In `js/haptic-output.js`, change:
```javascript
this.sampleRate = 48000;  // Try 44100 if issues
```

Note: Must reinitialize after changing.

### Debug Carrier Generation

In browser console:
```javascript
// Check current phase
app.hapticOutput.phase

// Check phase step
app.hapticOutput.phaseStep

// Check if running
app.hapticOutput.isRunning

// Check current tactile amplitudes
app.hapticOutput.currentAmplitudes
```

## Performance Tips

### Low Latency
- Use smaller buffer sizes (256 instead of 512)
- Close background tabs
- Use Chrome (best performance)

### Better Reliability
- Use larger buffer sizes (1024)
- Use dedicated USB controller
- Avoid USB hubs if possible

### Reduce CPU Usage
- Lower sample rate (44100 instead of 48000)
- Close visualization tabs
- Use simpler processing parameters

## Comparison with Python Demo

| Feature | Python Demo | Web Demo |
|---------|-------------|----------|
| Carrier Frequency | 170 Hz | 170 Hz ✅ |
| Sample Rate | 16000 Hz | 48000 Hz |
| Channels | 8 | 8 ✅ |
| Channel Mapping | [0,6,7,2,9,4,5,8] | Same ✅ |
| Carrier Generation | NumPy | JavaScript |
| Device Detection | sounddevice | WebAudio |
| Latency | ~10ms | ~20-50ms |

## API Reference

### Check Device Availability
```javascript
const result = await HapticOutput.checkAvailability();
console.log(result.available);  // true/false
console.log(result.devices);     // Array of devices
```

### Initialize
```javascript
const haptic = new HapticOutput();
await haptic.initialize();
await haptic.start();
```

### Update Tactile Data
```javascript
// 10-channel Float32Array
const tactileData = new Float32Array(10);
tactileData[0] = 0.5;  // 50% intensity on channel 0
haptic.updateTactileData(tactileData);
```

### Test Channel
```javascript
haptic.testChannel(0, 0.5);  // Test channel 0 for 0.5 seconds
```

### Stop
```javascript
haptic.stop();
```

### Get Device Info
```javascript
const info = haptic.getDeviceInfo();
console.log(info.label);       // Device name
console.log(info.channels);    // 8
console.log(info.carrierFreq); // 170
console.log(info.isRunning);   // true/false
```

## Future Improvements

### Planned Features
- [ ] AudioWorklet implementation (lower latency)
- [ ] Web Bluetooth support (wireless devices)
- [ ] WebUSB support (direct USB communication)
- [ ] Multi-device support
- [ ] Automatic channel balancing
- [ ] Latency compensation
- [ ] Recording haptic patterns

### Known Limitations
1. **Latency**: 20-50ms (Python demo: ~10ms)
2. **Sample Rate**: Fixed at initialization
3. **Buffer Size**: ScriptProcessor limitations
4. **Device Selection**: Automatic (first USB device found)
5. **Channel Verification**: Can't directly query channel count

## Support

### Debug Commands

```javascript
// Check all haptic system state
console.log({
    isReady: app.isHapticReady,
    isRunning: app.hapticOutput?.isRunning,
    deviceInfo: app.hapticOutput?.getDeviceInfo(),
    amplitudes: app.hapticOutput?.currentAmplitudes
});

// Test all channels sequentially
for(let i = 0; i < 8; i++) {
    setTimeout(() => app.hapticOutput.testChannel(i, 0.3), i * 500);
}
```

### Get Help

If issues persist:
1. Check browser console (F12)
2. Verify USB device with system tools
3. Test with Python demo first
4. Check `TROUBLESHOOTING.md`
5. Review WebAudio browser compatibility

---

**Enjoy real haptic feedback!** 🎉


