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
            await this.initAudioContext();

            const constraints = {
                audio: deviceId ? { deviceId: { exact: deviceId } } : true
            };

            const stream = await navigator.mediaDevices.getUserMedia(constraints);
            this.microphoneStream = stream;

            const source = this.audioContext.createMediaStreamSource(stream);

            // Create ScriptProcessor (deprecated but works everywhere)
            // In production, you'd use AudioWorklet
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

            console.log(`WASM chunk size: ${wasmChunkSize}, ScriptProcessor buffer: ${scriptBufferSize}`);

            this.processorNode = this.audioContext.createScriptProcessor(
                scriptBufferSize, 1, 1
            );

            this.processorNode.onaudioprocess = (e) => {
                this.processAudio(e);
            };

            // Connect audio graph
            source.connect(this.processorNode);
            this.processorNode.connect(this.audioContext.destination);

            this.isProcessing = true;
            console.log('Microphone started');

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
        if (!this.isProcessing) return;

        const inputBuffer = audioProcessingEvent.inputBuffer;
        const outputBuffer = audioProcessingEvent.outputBuffer;

        // Get input data
        const inputData = inputBuffer.getChannelData(0);
        const bufferSize = inputData.length;
        const wasmChunkSize = this.wasmLoader.functions.TactileGetChunkSize();

        // Process through WASM
        try {
            // If buffer size matches chunk size, process directly
            if (bufferSize === wasmChunkSize) {
                this.wasmLoader.processSamples(inputData);

                // Get results
                const volumeMeters = this.wasmLoader.getVolumeMeters();
                const vowelCoord = this.wasmLoader.getVowelCoord();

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

            // Pass through audio (optional)
            const outputData = outputBuffer.getChannelData(0);
            outputData.set(inputData);

        } catch (error) {
            console.error('Error processing audio:', error);
        }
    }

    /**
     * Process audio from test file
     */
    async processTestAudio(audioElement) {
        await this.initAudioContext();

        const source = this.audioContext.createMediaElementSource(audioElement);

        const chunkSize = this.wasmLoader.functions.TactileGetChunkSize();
        this.processorNode = this.audioContext.createScriptProcessor(
            chunkSize, 1, 1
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

