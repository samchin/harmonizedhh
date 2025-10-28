# Enhanced Web Demo Architecture

## System Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                      Browser (JavaScript)                        │
│                                                                   │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │                   User Interface (HTML)                   │  │
│  │                                                            │  │
│  │  • Bootstrap 5 UI                                         │  │
│  │  • Volume Meters (10 channels)                            │  │
│  │  • Waveform Visualization                                 │  │
│  │  • Parameter Controls                                     │  │
│  │  • Audio Input Selection                                  │  │
│  └──────────────────────────────────────────────────────────┘  │
│                             │                                    │
│                             ▼                                    │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │               Main Application (app.js)                   │  │
│  │                                                            │  │
│  │  • Event Handling                                         │  │
│  │  • State Management                                       │  │
│  │  • UI Updates                                             │  │
│  └──────────────────────────────────────────────────────────┘  │
│               │                           │                      │
│               ▼                           ▼                      │
│  ┌─────────────────────┐    ┌──────────────────────────────┐  │
│  │  Audio Engine       │    │   Visualization Module       │  │
│  │  (audio-engine.js)  │    │   (visualization.js)         │  │
│  │                     │    │                              │  │
│  │  • WebAudio Setup   │    │  • Canvas Rendering         │  │
│  │  • Mic Input        │    │  • Volume Meters            │  │
│  │  • Test Audio       │    │  • Waveform Display         │  │
│  │  • Processing Loop  │    │  • Animation Loop           │  │
│  └─────────────────────┘    └──────────────────────────────┘  │
│               │                                                  │
│               ▼                                                  │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │            WASM Loader (wasm-loader.js)                   │  │
│  │                                                            │  │
│  │  • Module Loading                                         │  │
│  │  • Function Wrapping                                      │  │
│  │  • Memory Management                                      │  │
│  │  • Buffer Access                                          │  │
│  └──────────────────────────────────────────────────────────┘  │
│                             │                                    │
└─────────────────────────────┼─────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                  WebAssembly Module (WASM)                       │
│                                                                   │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │     Enhanced Bindings (tactile_processor_enhanced.cpp)   │  │
│  │                                                            │  │
│  │  • TactileEnhancedInit()                                  │  │
│  │  • TactileEnhancedProcess()                               │  │
│  │  • TactileGetTactileOutput()                              │  │
│  │  • TactileGetVolumeMeters()                               │  │
│  │  • TactileGetVowelCoord()                                 │  │
│  └──────────────────────────────────────────────────────────┘  │
│                             │                                    │
│                             ▼                                    │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │         TactileProcessor (C Library)                      │  │
│  │                                                            │  │
│  │  ┌────────────────────────────────────────────────────┐  │  │
│  │  │  CARL Frontend                                     │  │  │
│  │  │  • Filterbank (40 channels)                        │  │  │
│  │  │  • PCEN Compression                                │  │  │
│  │  └────────────────────────────────────────────────────┘  │  │
│  │                    │                                       │  │
│  │                    ▼                                       │  │
│  │  ┌────────────────────────────────────────────────────┐  │  │
│  │  │  Vowel Embedding Network                           │  │  │
│  │  │  • Neural Network                                  │  │  │
│  │  │  • 2D Coordinates                                  │  │  │
│  │  └────────────────────────────────────────────────────┘  │  │
│  │                    │                                       │  │
│  │                    ▼                                       │  │
│  │  ┌────────────────────────────────────────────────────┐  │  │
│  │  │  Enveloper                                         │  │  │
│  │  │  • 4 Bandpass Channels                             │  │  │
│  │  │  • Energy Envelopes                                │  │  │
│  │  │  • PCEN Compression                                │  │  │
│  │  └────────────────────────────────────────────────────┘  │  │
│  │                    │                                       │  │
│  │                    ▼                                       │  │
│  │  ┌────────────────────────────────────────────────────┐  │  │
│  │  │  Post Processor                                    │  │  │
│  │  │  • Hexagonal Interpolation                         │  │  │
│  │  │  • 10-Channel Output                               │  │  │
│  │  │  • Tactor Equalization                             │  │  │
│  │  └────────────────────────────────────────────────────┘  │  │
│  └──────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
```

## Data Flow

```
Audio Input (Microphone or File)
        │
        ▼
  WebAudio API
  (JavaScript)
        │
        ▼
  Float32Array
  [audio samples]
        │
        ▼
  Copy to WASM Memory
  (wasm-loader.js)
        │
        ▼
  TactileEnhancedProcess()
  (WASM C++ bindings)
        │
        ▼
  TactileProcessor
  (C library)
        │
        ├─────────────────────────┬──────────────────────┐
        │                         │                      │
        ▼                         ▼                      ▼
  CARL Frontend            Enveloper              Post Processor
  [40 channels]            [4 channels]           [10 channels]
        │                         │                      │
        │                         │                      │
        ▼                         ▼                      ▼
  Frontend Output          Enveloper Output       Tactile Output
  (exposed to JS)          (exposed to JS)        (exposed to JS)
        │                         │                      │
        └─────────────────────────┴──────────────────────┘
                                  │
                                  ▼
                          Read from WASM Memory
                          (wasm-loader.js)
                                  │
                                  ▼
                          Process Callback
                          (audio-engine.js)
                                  │
                    ┌─────────────┴─────────────┐
                    │                           │
                    ▼                           ▼
            Update Volume Meters        Update Waveform
            (visualization.js)          (visualization.js)
                    │                           │
                    └─────────────┬─────────────┘
                                  │
                                  ▼
                            Render to UI
                            (Browser)
```

## Module Dependencies

```
app.js
  ├─→ wasm-loader.js
  │     └─→ tactile_processor_enhanced.js (WASM)
  │           └─→ tactile_processor_enhanced.wasm
  │
  ├─→ audio-engine.js
  │     ├─→ WebAudio API
  │     └─→ wasm-loader.js
  │
  └─→ visualization.js
        └─→ HTML5 Canvas API
```

## Memory Layout (WASM Heap)

```
┌─────────────────────────────────────────┐
│         WebAssembly Linear Memory       │
│                                         │
│  ┌───────────────────────────────────┐ │
│  │  Input Buffer                     │ │
│  │  [kMaxBlockSize samples]          │ │
│  └───────────────────────────────────┘ │
│                                         │
│  ┌───────────────────────────────────┐ │
│  │  Tactile Output                   │ │
│  │  [kMaxBlockSize × 10 channels]    │ │
│  └───────────────────────────────────┘ │
│                                         │
│  ┌───────────────────────────────────┐ │
│  │  Volume Meters                    │ │
│  │  [10 floats]                      │ │
│  └───────────────────────────────────┘ │
│                                         │
│  ┌───────────────────────────────────┐ │
│  │  Vowel Coordinates                │ │
│  │  [2 floats: x, y]                 │ │
│  └───────────────────────────────────┘ │
│                                         │
│  ┌───────────────────────────────────┐ │
│  │  TactileProcessor State           │ │
│  │  (internal C structures)          │ │
│  └───────────────────────────────────┘ │
└─────────────────────────────────────────┘

JavaScript accesses via pointers:
  HEAPF32[ptr >> 2]
```

## Processing Pipeline Detail

```
Input Audio (16 kHz, mono)
        │
        ▼
┌─────────────────────────────────┐
│  CARL Frontend                  │
│  • 40 bandpass filters          │
│  • Half-wave rectification      │
│  • Energy computation           │
│  • PCEN compression             │
└─────────────────────────────────┘
        │
        ├──────────────────────────┐
        │                          │
        ▼                          ▼
┌─────────────────┐    ┌──────────────────────┐
│ Vowel Embedding │    │   Enveloper          │
│ • Extract PCEN  │    │   • Baseband (80-500 Hz)  │
│ • Neural net    │    │   • Vowel (500-3500 Hz)   │
│ • 2D output     │    │   • Sh fric (2500-3500 Hz)│
└─────────────────┘    │   • Fricative (4k-6k Hz)  │
        │              └──────────────────────┘
        │                          │
        │                          ▼
        │              ┌──────────────────────┐
        │              │  Energy Envelopes    │
        │              │  • PCEN compression  │
        │              │  • Noise gating      │
        │              │  • AGC               │
        │              └──────────────────────┘
        │                          │
        └──────────┬───────────────┘
                   │
                   ▼
        ┌──────────────────────┐
        │  Post Processor      │
        │  • Hex interpolation │
        │  • 7 vowel tactors   │
        │  • + 3 other tactors │
        │  • Equalization      │
        └──────────────────────┘
                   │
                   ▼
        10-Channel Tactile Output
        [Baseband, AA, UW, IH, IY,
         EH, AE, UH, SH, Fricative]
```

## Thread Model

```
Main Thread (JavaScript)
├─→ UI Event Loop
│   ├─→ Button clicks
│   ├─→ Parameter changes
│   └─→ Status updates
│
├─→ WebAudio Thread
│   ├─→ Audio input callback
│   ├─→ WASM processing
│   └─→ Audio output callback
│
└─→ Animation Loop
    ├─→ Waveform rendering (60 FPS)
    └─→ Volume meter updates
```

## Compilation Process

```
Source Files (.c, .cpp, .h)
        │
        ▼
    Emscripten (emcc)
        │
        ├─→ Compile to LLVM IR
        ├─→ Link libraries
        ├─→ Optimize (-O3)
        └─→ Generate bindings
        │
        ▼
┌───────────────────────┐
│  .js (JavaScript)     │  ← API wrapper
│  • Module loader      │
│  • Function exports   │
│  • Memory helpers     │
└───────────────────────┘
        │
        ▼
┌───────────────────────┐
│  .wasm (Binary)       │  ← Compiled code
│  • Optimized machine  │
│  • Near-native speed  │
└───────────────────────┘
```

## File Sizes (Approximate)

```
tactile_processor_enhanced.js     ~150 KB
tactile_processor_enhanced.wasm   ~180 KB
---------------------------------------------
Total                              ~330 KB

After gzip:                        ~100 KB
```

## Performance Characteristics

```
Sample Rate: 16000 Hz
Chunk Size: 256 samples
Decimation: 8x

Input:  256 samples @ 16 kHz  = 16 ms
Output:  32 frames @ 2 kHz    = 16 ms

Processing Time: < 1 ms (typical)
Latency: ~16-32 ms total
CPU Usage: 5-10% (single core)
```

## Future Extensions

```
Current Implementation:
├─→ Real-time audio processing ✅
├─→ Volume visualization ✅
└─→ Basic waveform display ✅

Phase 3 (Next):
├─→ CARL spectrogram visualization
├─→ Enveloper channel plots
├─→ Vowel space scatter plot
└─→ Video integration

Phase 4:
├─→ Training mode
├─→ Testing interface
└─→ Data export
```

---

This architecture provides:
- **Modularity** - Easy to extend and modify
- **Performance** - Near-native WASM speed
- **Flexibility** - Configurable parameters
- **Debuggability** - Clear data flow and logging


