// Copyright 2019, 2021-2022 Google LLC
//
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//     https://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.
//
// Enhanced WASM bindings with intermediate processing step visualization

#if !defined(__EMSCRIPTEN__)
#error This file must be built with emscripten
#endif

#include <emscripten.h>

#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>

#include "dsp/fast_fun.h"
#include "frontend/carl_frontend.h"
#include "tactile/enveloper.h"
#include "tactile/tactile_processor.h"

constexpr int kNumTactors = 10;
constexpr int kMaxBlockSize = 512;
constexpr int kMaxEnveloperChannels = 4;
constexpr int kMaxFrontendChannels = 40; // Typical CARL frontend channels

// Global state
struct {
  int chunk_size;
  int sample_rate_hz;
  TactileProcessor *tactile_processor;

  // Buffers for intermediate processing steps
  float input_buffer[kMaxBlockSize];
  float enveloper_output[kMaxBlockSize * kMaxEnveloperChannels];
  float frontend_output[kMaxFrontendChannels];
  float tactile_output[kMaxBlockSize * kNumTactors];

  // Metadata about processing
  int enveloper_num_frames;
  int frontend_num_channels;
  float vowel_coord[2];

  // Volume meters for visualization
  float volume_decay_coeff;
  float volume[kNumTactors];
} engine;

// Initialize the enhanced tactile processor
extern "C" void EMSCRIPTEN_KEEPALIVE
TactileEnhancedInit(int sample_rate_hz, int chunk_size, int decimation_factor) {

  printf("Initializing Enhanced Tactile Processor...\n");
  printf("Sample rate: %d Hz\n", sample_rate_hz);
  printf("Chunk size: %d samples\n", chunk_size);
  printf("Decimation factor: %d\n", decimation_factor);

  engine.chunk_size = chunk_size;
  engine.sample_rate_hz = sample_rate_hz;

  // Initialize TactileProcessor with user-specified params
  TactileProcessorParams params;
  TactileProcessorSetDefaultParams(&params);
  params.decimation_factor = decimation_factor;
  params.frontend_params.block_size = chunk_size;
  params.frontend_params.input_sample_rate_hz =
      static_cast<float>(sample_rate_hz);

  // Fix PCEN cross-channel diffusivity for stability
  // Must satisfy: pcen_cross_channel_diffusivity < 0.5 * (sample_rate /
  // block_size)
  float frontend_output_rate = static_cast<float>(sample_rate_hz) / chunk_size;
  float max_diffusivity =
      0.5f * frontend_output_rate * 0.9f; // Use 90% of max for safety
  if (params.frontend_params.pcen_cross_channel_diffusivity > max_diffusivity) {
    params.frontend_params.pcen_cross_channel_diffusivity = max_diffusivity;
    printf("Adjusted pcen_cross_channel_diffusivity to %.2f for stability "
           "(output rate: %.2f Hz)\n",
           max_diffusivity, frontend_output_rate);
  }

  engine.tactile_processor = TactileProcessorMake(&params);
  if (!engine.tactile_processor) {
    fprintf(stderr, "Error: Failed to create TactileProcessor.\n");
    return;
  }

  // Get frontend channel count
  engine.frontend_num_channels =
      CarlFrontendNumChannels(engine.tactile_processor->frontend);
  printf("Frontend channels: %d\n", engine.frontend_num_channels);

  // Initialize volume meters
  for (int c = 0; c < kNumTactors; ++c) {
    engine.volume[c] = 0.0f;
  }

  constexpr float kVolumeMeterTimeConstantSeconds = 0.05f;
  engine.volume_decay_coeff = std::exp(
      -chunk_size / (kVolumeMeterTimeConstantSeconds * sample_rate_hz));

  printf("Enhanced Tactile Processor initialized successfully.\n");
}

// Process audio and store intermediate results
extern "C" void EMSCRIPTEN_KEEPALIVE TactileEnhancedProcess(intptr_t input_ptr,
                                                            int num_samples) {

  if (!engine.tactile_processor) {
    fprintf(stderr, "Error: TactileProcessor not initialized.\n");
    return;
  }

  float *input = reinterpret_cast<float *>(input_ptr);

  // Copy input to buffer for retrieval
  int copy_size = std::min(num_samples, kMaxBlockSize);
  std::memcpy(engine.input_buffer, input, copy_size * sizeof(float));

  // Process through TactileProcessor
  // This will populate workspace with enveloper output
  TactileProcessorProcessSamples(engine.tactile_processor, input,
                                 engine.tactile_output);

  // Calculate output frames
  int decimation = engine.tactile_processor->decimation_factor;
  int num_frames = num_samples / decimation;
  engine.enveloper_num_frames = num_frames;

  // Extract enveloper output from workspace
  // Workspace has enveloper output in interleaved format: [ch0, ch1, ch2, ch3,
  // ch0, ch1, ...] Each frame has kEnveloperNumChannels samples
  constexpr int kEnveloperChannels = 4;
  float *workspace = engine.tactile_processor->workspace;

  int max_frames = std::min(num_frames, kMaxBlockSize);
  for (int i = 0; i < max_frames; ++i) {
    for (int c = 0; c < kEnveloperChannels; ++c) {
      int idx = i * kEnveloperChannels + c;
      engine.enveloper_output[idx] = workspace[idx];
    }
  }

  printf("DEBUG: Extracted enveloper data - num_samples=%d, num_frames=%d, "
         "first values: [%.3f, %.3f, %.3f, %.3f]\n",
         num_samples, num_frames, engine.enveloper_output[0],
         engine.enveloper_output[1], engine.enveloper_output[2],
         engine.enveloper_output[3]);

  // Extract frontend output from processor->frame
  // The frame is populated by CarlFrontendProcessSamples in
  // TactileProcessorProcessSamples
  float *frontend_frame = engine.tactile_processor->frame;
  int num_frontend_channels =
      CarlFrontendNumChannels(engine.tactile_processor->frontend);
  engine.frontend_num_channels = num_frontend_channels;

  int max_channels = std::min(num_frontend_channels, kMaxFrontendChannels);
  for (int c = 0; c < max_channels; ++c) {
    engine.frontend_output[c] = frontend_frame[c];
  }

  printf("DEBUG: Extracted frontend data - num_channels=%d, first 4 values: "
         "[%.3f, %.3f, %.3f, %.3f]\n",
         num_frontend_channels, engine.frontend_output[0],
         engine.frontend_output[1], engine.frontend_output[2],
         engine.frontend_output[3]);

  // Copy vowel coordinates
  engine.vowel_coord[0] = engine.tactile_processor->vowel_coord[0];
  engine.vowel_coord[1] = engine.tactile_processor->vowel_coord[1];

  // Update volume meters for visualization
  float energy_accum[kNumTactors] = {0.0f};
  float *tactile_ptr = engine.tactile_output;

  for (int i = 0; i < engine.enveloper_num_frames; ++i) {
    for (int c = 0; c < kNumTactors; ++c) {
      energy_accum[c] += tactile_ptr[c] * tactile_ptr[c];
    }
    tactile_ptr += kNumTactors;
  }

  for (int c = 0; c < kNumTactors; ++c) {
    const float perceived =
        std::pow(energy_accum[c] / engine.enveloper_num_frames, 0.55f * 0.5f);
    engine.volume[c] *= engine.volume_decay_coeff;
    engine.volume[c] = std::max(engine.volume[c], perceived);
  }
}

// Get pointer to input buffer
extern "C" intptr_t EMSCRIPTEN_KEEPALIVE TactileGetInputBuffer() {
  return reinterpret_cast<intptr_t>(engine.input_buffer);
}

// Get pointer to tactile output
extern "C" intptr_t EMSCRIPTEN_KEEPALIVE TactileGetTactileOutput() {
  return reinterpret_cast<intptr_t>(engine.tactile_output);
}

// Get pointer to frontend output (CARL+PCEN)
extern "C" intptr_t EMSCRIPTEN_KEEPALIVE TactileGetFrontendOutput() {
  return reinterpret_cast<intptr_t>(engine.frontend_output);
}

// Get pointer to enveloper output
extern "C" intptr_t EMSCRIPTEN_KEEPALIVE TactileGetEnveloperOutput() {
  return reinterpret_cast<intptr_t>(engine.enveloper_output);
}

// Get pointer to volume meters
extern "C" intptr_t EMSCRIPTEN_KEEPALIVE TactileGetVolumeMeters() {
  return reinterpret_cast<intptr_t>(engine.volume);
}

// Get pointer to vowel coordinates
extern "C" intptr_t EMSCRIPTEN_KEEPALIVE TactileGetVowelCoord() {
  return reinterpret_cast<intptr_t>(engine.vowel_coord);
}

// Get number of frontend channels
extern "C" int EMSCRIPTEN_KEEPALIVE TactileGetFrontendNumChannels() {
  return engine.frontend_num_channels;
}

// Get number of output frames (after decimation)
extern "C" int EMSCRIPTEN_KEEPALIVE TactileGetNumOutputFrames() {
  return engine.enveloper_num_frames;
}

// Get number of tactors
extern "C" int EMSCRIPTEN_KEEPALIVE TactileGetNumTactors() {
  return kNumTactors;
}

// Get sample rate
extern "C" int EMSCRIPTEN_KEEPALIVE TactileGetSampleRate() {
  return engine.sample_rate_hz;
}

// Get chunk size
extern "C" int EMSCRIPTEN_KEEPALIVE TactileGetChunkSize() {
  return engine.chunk_size;
}

// Reset processor
extern "C" void EMSCRIPTEN_KEEPALIVE TactileReset() {
  if (engine.tactile_processor) {
    TactileProcessorReset(engine.tactile_processor);
    for (int c = 0; c < kNumTactors; ++c) {
      engine.volume[c] = 0.0f;
    }
    printf("Tactile processor reset.\n");
  }
}

// Cleanup
extern "C" void EMSCRIPTEN_KEEPALIVE TactileCleanup() {
  if (engine.tactile_processor) {
    TactileProcessorFree(engine.tactile_processor);
    engine.tactile_processor = nullptr;
    printf("Tactile processor cleaned up.\n");
  }
}

// Main initialization - called when WASM loads
extern "C" void EMSCRIPTEN_KEEPALIVE OnLoad() {
  printf("Enhanced Tactile Processor WASM module loaded.\n");
  printf("Call TactileEnhancedInit(sample_rate, chunk_size, decimation_factor) "
         "to initialize.\n");
}
