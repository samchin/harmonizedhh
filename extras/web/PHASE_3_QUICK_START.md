# Phase 3 Quick Start Guide

## New Features at a Glance

### 🎥 Video Tab
**Upload and process video files to create haptic patterns**

1. Click **Video** tab
2. Upload video file (MP4, WebM, MOV)
3. Enter word label (e.g., "sip", "zip")
4. Click "Process Video"
5. Click "Add to Library"

### 📊 Advanced Viz Tab
**See detailed processing visualizations**

- **Spectrogram**: Frequency content over time
- **Vowel Space**: 2D vowel embedding plot
- **Enveloper**: 4-channel energy envelopes
- **Tactile History**: All 10 tactile channels

Start microphone or play test audio to see real-time updates!

### 🎓 Training Tab
**Practice identifying words with haptics**

1. Click **Training** tab
2. Select a word from dropdown
3. Choose mode:
   - Video + Audio + Haptics
   - Video + Haptics (muted)
   - Haptics Only
4. Click training button

### 🧪 Testing Tab
**2AFC temporal order testing**

1. Click **Testing** tab
2. Click "Start New Test"
3. Click "Play Both Words"
4. Select which word came **SECOND**
5. Click "Submit Answer"
6. Track accuracy over time
7. Export results as JSON

---

## Typical Workflow

### Step 1: Compile & Start
```bash
cd /Users/samchin/dev/HapticHearing_Demo/audio-to-tactile/extras/web
source ~/emsdk/emsdk_env.sh
./build_and_serve.sh
```

### Step 2: Initialize
1. Open http://localhost:8080/tactile_demo.html
2. Click "Initialize Processor"

### Step 3: Upload Videos
1. Go to **Video** tab
2. Upload videos for words:
   - sip.mp4 → label as "sip"
   - zip.mp4 → label as "zip"
   - bait.mp4 → label as "bait"
   - bet.mp4 → label as "bet"
3. Process and add each to library

### Step 4: Train
1. Go to **Training** tab
2. Practice each word
3. Try different training modes

### Step 5: Test
1. Go to **Testing** tab
2. Run 2AFC tests
3. Track your accuracy
4. Export results

---

## Tips & Tricks

### Video Processing
- **Best formats**: MP4 with AAC audio
- **Recommended length**: 1-5 seconds per word
- **Multiple videos**: Upload several versions of same word for variety

### Training
- **Use random videos**: Toggle ON for more realistic training
- **Quick buttons**: Fastest way to practice words
- **Progression**: Start with Video+Audio, then try Haptics Only

### Testing
- **Minimum setup**: Need at least 2 words in library
- **Random order**: Both word order AND presentation order are randomized
- **Take breaks**: Export results periodically to avoid data loss

### Visualizations
- **Start with microphone**: Best way to see real-time updates
- **Vowel space**: Try saying different vowels (ee, ah, oo)
- **Tactile history**: Watch which channels activate for different sounds

---

## Troubleshooting

### Video won't process
- Check file format (MP4, WebM, MOV)
- Try shorter video (< 10 seconds)
- Check browser console for errors

### No haptic visualization
- Make sure processor is initialized
- Check that "Add to Library" was clicked
- Verify word exists in library list

### Plots not updating
- Initialize processor first
- Start microphone or play audio
- Check browser console for JavaScript errors

### Test not working
- Need minimum 2 words in library
- Click "Play Both Words" before answering
- Make sure video audio is audible

---

## Browser Console Commands

```javascript
// Check video library
app.videoHandler.getWords()

// Get video count for a word
app.videoHandler.videoLibrary['sip'].length

// Check test state
app.testState

// Clear test results
app.testState.results = []
app.testState.total = 0
app.testState.correct = 0

// Force update UI
app.updateVideoLibraryList()
app.updateTrainingWordList()
```

---

## File Locations

All new files in: `/Users/samchin/dev/HapticHearing_Demo/audio-to-tactile/extras/web/`

```
js/
├── video-handler.js          ← Video processing
├── advanced-visualization.js ← Plotly plots
└── app.js                    ← Enhanced with Phase 3 features
```

---

## What's Next?

After testing Phase 3, potential Phase 4 additions:
- Real haptic hardware output (Web Bluetooth/WebUSB)
- AudioWorklet for lower latency
- More test types (discrimination, identification)
- Video editing/trimming
- Bulk upload
- Cloud storage

---

**Ready to test!** Follow the workflow above and explore the new features! 🚀


