# Channel Mode Guide

## Overview

The haptic output now supports **two channel modes**: **6 channels** and **8 channels**.

## Channel Mappings

### 6-Channel Mode (Default)

Maps 6 output channels to tactile channels:

| Output | Tactile Channel | Name |
|--------|----------------|------|
| 0 | 0 | Baseband |
| 1 | 6 | AE vowel |
| 2 | 7 | UH vowel |
| 3 | 2 | UW vowel |
| 4 | 9 | Fricative |
| 5 | 4 | IY vowel |

### 8-Channel Mode

Maps 8 output channels to tactile channels (matches Python demo):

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

## Using Channel Mode Selection

### Step 1: Select Mode

In the **System Status** card, you'll see:

```
Output Configuration:
[6 Channels] [8 Channels]
```

- Click **"6 Channels"** for 6-channel output
- Click **"8 Channels"** for 8-channel output

### Step 2: Initialize

1. Select output device
2. Select channel mode (6 or 8)
3. Click "Initialize Processor"
4. Click "Initialize Haptic Output"

The status will show:
```
✓ Haptic output running: USB Sound Device (6 channels)
```

## When to Use Each Mode

### 6-Channel Mode
- **Use when**: You only have 6 available outputs
- **Use when**: You want simpler hardware setup
- **Use when**: You only need baseband, vowels, and fricatives
- **Channels**: Baseband, AE, UH, UW, Fricative, IY

### 8-Channel Mode
- **Use when**: You have 8 available outputs
- **Use when**: You want full channel mapping
- **Use when**: You need EH vowel and SH fricative channels
- **Channels**: Baseband, AE, UH, UW, Fricative, IY, EH, SH

## Technical Details

### Channel Mapping

The 10 tactile channels from WASM are:

```
0: Baseband
1: ?
2: UW vowel
3: ?
4: IY vowel
5: EH vowel
6: AE vowel
7: UH vowel
8: SH fricative
9: Fricative
```

**6-Channel Mode**: Uses channels `[0, 6, 7, 2, 9, 4]`
**8-Channel Mode**: Uses channels `[0, 6, 7, 2, 9, 4, 5, 8]`

### Code Implementation

```javascript
// Get channel mode
const channelMode = app.elements.channelMode6.checked ? '6' : '8';

// Update configuration
app.hapticOutput.setChannelMode(channelMode);

// Map channels
app.hapticOutput.channelMapping  // Active mapping
app.hapticOutput.channelMapping6  // 6-channel map
app.hapticOutput.channelMapping8  // 8-channel map
```

## Changing Mode After Initialization

**Note**: Channel mode should be selected **before** initializing haptic output.

If you change the mode while output is running:
1. The mode will update in configuration
2. But you need to **restart** haptic output to apply
3. Stop output and re-initialize

## Testing Each Channel

You can test individual channels using the "Test" button under each volume meter:

### 6-Channel Mode
- Channel 0: Baseband ✓
- Channel 6: AE vowel ✓
- Channel 7: UH vowel ✓
- Channel 2: UW vowel ✓
- Channel 9: Fricative ✓
- Channel 4: IY vowel ✓

### 8-Channel Mode
- Channel 0: Baseband ✓
- Channel 6: AE vowel ✓
- Channel 7: UH vowel ✓
- Channel 2: UW vowel ✓
- Channel 9: Fricative ✓
- Channel 4: IY vowel ✓
- Channel 5: EH vowel ✓
- Channel 8: SH fricative ✓

## Visual Feedback

The UI shows the active channel count:

```
Channels: 6
Carrier: 170 Hz
```

Or:

```
Channels: 8
Carrier: 170 Hz
```

## Browser Console Commands

### Check Current Mode
```javascript
app.hapticOutput.channels  // 6 or 8
```

### Check Active Mapping
```javascript
app.hapticOutput.channelMapping
```

### Manually Set Mode
```javascript
app.hapticOutput.setChannelMode('6');  // Switch to 6 channels
app.hapticOutput.setChannelMode('8');  // Switch to 8 channels
```

### List All Mappings
```javascript
console.log('6-channel:', app.hapticOutput.channelMapping6);
console.log('8-channel:', app.hapticOutput.channelMapping8);
console.log('Active:', app.hapticOutput.channelMapping);
```

## Comparison with Python Demo

| Feature | Python | Web (6ch) | Web (8ch) |
|---------|--------|-----------|-----------|
| Baseband | ✅ | ✅ | ✅ |
| AE vowel | ✅ | ✅ | ✅ |
| UH vowel | ✅ | ✅ | ✅ |
| UW vowel | ✅ | ✅ | ✅ |
| Fricative | ✅ | ✅ | ✅ |
| IY vowel | ✅ | ✅ | ✅ |
| EH vowel | ✅ | ❌ | ✅ |
| SH fricative | ✅ | ❌ | ✅ |

The Python demo uses 8 channels by default.
The web demo defaults to 6 channels but can be switched to 8.

## Troubleshooting

### Mode Not Applying
**Problem**: Selected 8 channels but only 6 outputs work

**Solution**:
- Make sure your audio device supports 8 channels
- Check system audio settings
- Restart haptic output after changing mode

### Channels Missing
**Problem**: After switching to 8-channel mode, some channels don't work

**Solution**:
1. Stop haptic output
2. Re-select 8-channel mode
3. Re-initialize haptic output

### Visual vs Physical Mismatch
**Problem**: UI shows correct channels but physical output doesn't match

**Solution**:
- Check physical connections to your audio interface
- Verify channel mapping in console:
  ```javascript
  console.log(app.hapticOutput.channelMapping);
  ```

## Best Practices

1. **Select mode BEFORE initializing** - Saves time
2. **Use 6 channels** - If you only have 6 outputs
3. **Use 8 channels** - If you have 8+ outputs and need all features
4. **Test after changing mode** - Use "Test" buttons to verify
5. **Check console** - Look for channel mode confirmation messages

---

**Switch between 6 and 8 channels as needed!** 🎚️


