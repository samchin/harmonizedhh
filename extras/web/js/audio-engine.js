/**
 * Audio Engine Module
 * Handles WebAudio API for input/output
 */

class AudioEngine {
    constructor(wasmLoader) {
        this.wasmLoader = wasmLoader;
        this.audioContext = null;
        this.microphoneStream = null;
        this.processorNode = null;
        this.isProcessing = false;

        // Callbacks
        this.onAudioProcessed = null;
    }

    /**
     * Initialize audio context
     */
    async initAudioContext() {
        if (!this.audioContext) {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
            console.log(`AudioContext created: ${this.audioContext.sampleRate}Hz`);
        }

        if (this.audioContext.state === 'suspended') {
            await this.audioContext.resume();
        }

        return this.audioContext;
    }

    /**
     * Get list of available microphones
     */
    async getMicrophones() {
        try {
            const devices = await navigator.mediaDevices.enumerateDevices();
            return devices.filter(device => device.kind === 'audioinput');
        } catch (error) {
            console.error('Error enumerating audio devices:', error);
            return [];
        }
    }

    /**
     * Start microphone input
     */
    async startMicrophone(deviceId = null) {
        try {
            console.log('🎤 startMicrophone called');

            await this.initAudioContext();

            const constraints = {
                audio: deviceId ? { deviceId: { exact: deviceId } } : true
            };

            console.log('  Requesting getUserMedia...');
            const stream = await navigator.mediaDevices.getUserMedia(constraints);
            console.log('  ✓ Got user media stream');
            this.microphoneStream = stream;

            console.log('  Creating MediaStreamSource from stream...');
            const source = this.audioContext.createMediaStreamSource(stream);
            console.log('  ✓ MediaStreamSource created');

            // Create ScriptProcessor
            const wasmChunkSize = this.wasmLoader.functions.TactileGetChunkSize();

            let scriptBufferSize = wasmChunkSize;
            if (scriptBufferSize < 256) {
                scriptBufferSize = 256;
            } else if (scriptBufferSize > 16384) {
                scriptBufferSize = 16384;
            }
            scriptBufferSize = Math.pow(2, Math.ceil(Math.log2(scriptBufferSize)));

            console.log(`  Creating ScriptProcessor (buffer: ${scriptBufferSize})...`);
            this.processorNode = this.audioContext.createScriptProcessor(
                scriptBufferSize, 1, 1
            );

            this.processorNode.onaudioprocess = (e) => {
                this.processAudio(e);
            };

            // Connect audio graph - MUST have a destination
            console.log('  Connecting source → processor → destination...');
            source.connect(this.processorNode);
            this.processorNode.connect(this.audioContext.destination); // This makes the processor run!
            console.log('  ✓ Audio graph connected');

            this.isProcessing = true;
            console.log('✓ Microphone pipeline active (will process audio when received)');

            return true;
        } catch (error) {
            console.error('Error starting microphone:', error);
            throw error;
        }
    }

    /**
     * Stop microphone input
     */
    stopMicrophone() {
        if (this.microphoneStream) {
            this.microphoneStream.getTracks().forEach(track => track.stop());
            this.microphoneStream = null;
        }

        if (this.processorNode) {
            this.processorNode.disconnect();
            this.processorNode = null;
        }

        this.isProcessing = false;
        console.log('Microphone stopped');
    }

    /**
     * Process audio chunk
     */
    processAudio(audioProcessingEvent) {
        const inputBuffer = audioProcessingEvent.inputBuffer;
        const inputData = inputBuffer.getChannelData(0);
        const bufferSize = inputData.length;

        // Log first few chunks to confirm audio is flowing
        this._audioChunkCount = (this._audioChunkCount || 0) + 1;
        if (this._audioChunkCount <= 3) {
            console.log(`📊 Audio chunk #${this._audioChunkCount} received (${bufferSize} samples)`);
        }

        if (!this.isProcessing) return;

        const wasmChunkSize = this.wasmLoader.functions.TactileGetChunkSize();

        // Process through WASM
        try {
            // If buffer size matches chunk size, process directly
            if (bufferSize === wasmChunkSize) {
                this.wasmLoader.processSamples(inputData);

                // Get results
                const volumeMeters = this.wasmLoader.getVolumeMeters();
                const vowelCoord = this.wasmLoader.getVowelCoord();

                // Log first chunk processing
                if (this._audioChunkCount === 1) {
                    console.log(`  ✓ Processed through WASM, triggering callback`);
                }

                // Trigger callback
                if (this.onAudioProcessed) {
                    this.onAudioProcessed({
                        input: inputData,
                        volumeMeters: volumeMeters,
                        vowelCoord: vowelCoord
                    });
                }
            } else {
                // Buffer size doesn't match - process in chunks
                const numChunks = Math.floor(bufferSize / wasmChunkSize);
                let lastVolumeMeters = null;
                let lastVowelCoord = null;

                for (let i = 0; i < numChunks; i++) {
                    const start = i * wasmChunkSize;
                    const end = start + wasmChunkSize;
                    const chunk = inputData.slice(start, end);

                    this.wasmLoader.processSamples(chunk);

                    // Keep last results
                    lastVolumeMeters = this.wasmLoader.getVolumeMeters();
                    lastVowelCoord = this.wasmLoader.getVowelCoord();
                }

                // Trigger callback with last chunk's results
                if (this.onAudioProcessed && lastVolumeMeters) {
                    this.onAudioProcessed({
                        input: inputData,
                        volumeMeters: lastVolumeMeters,
                        vowelCoord: lastVowelCoord
                    });
                }
            }

            // Don't pass through audio - we only want to process it
            // const outputData = outputBuffer.getChannelData(0);
            // outputData.set(inputData);

        } catch (error) {
            console.error('Error processing audio:', error);
        }
    }

    /**
     * Process audio from test file
     */
    async processTestAudio(audioElement) {
        await this.initAudioContext();

        // Clean up existing processor if any
        if (this.processorNode) {
            console.log('Cleaning up existing processor...');
            this.processorNode.disconnect();
            this.processorNode = null;
        }

        // Check if we already have a source for this element
        if (!audioElement._audioSource) {
            audioElement._audioSource = this.audioContext.createMediaElementSource(audioElement);
        }
        const source = audioElement._audioSource;

        const wasmChunkSize = this.wasmLoader.functions.TactileGetChunkSize();

        // ScriptProcessor requires buffer size between 256-16384
        // If WASM chunk size is smaller, use next valid power of 2
        let scriptBufferSize = wasmChunkSize;
        if (scriptBufferSize < 256) {
            scriptBufferSize = 256;
        } else if (scriptBufferSize > 16384) {
            scriptBufferSize = 16384;
        }
        // Ensure it's a power of 2
        scriptBufferSize = Math.pow(2, Math.ceil(Math.log2(scriptBufferSize)));

        console.log(`Test audio - WASM chunk size: ${wasmChunkSize}, ScriptProcessor buffer: ${scriptBufferSize}`);

        this.processorNode = this.audioContext.createScriptProcessor(
            scriptBufferSize, 1, 1
        );

        this.processorNode.onaudioprocess = (e) => {
            this.processAudio(e);
        };

        source.connect(this.processorNode);
        this.processorNode.connect(this.audioContext.destination);

        this.isProcessing = true;
        audioElement.play();

        audioElement.onended = () => {
            this.isProcessing = false;
            if (this.processorNode) {
                this.processorNode.disconnect();
            }
        };
    }
}

// Export
window.AudioEngine = AudioEngine;

