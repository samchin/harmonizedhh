/**
 * WASM Loader Module
 * Handles loading and initializing the WebAssembly module
 */

class WASMLoader {
    constructor() {
        this.module = null;
        this.isReady = false;
        this.onReadyCallbacks = [];

        // WASM function wrappers
        this.functions = {};
    }

    /**
     * Initialize the WASM module
     */
    async init() {
        console.log('Loading WebAssembly module...');

        try {
            // Load the Emscripten-generated module
            this.module = await TactileProcessorModule({
                print: (text) => this.log(text),
                printErr: (text) => this.logError(text),
            });

            console.log('WebAssembly module loaded successfully!');

            // Wrap exported functions for easier use
            this.wrapFunctions();

            // Call OnLoad
            this.functions.OnLoad();

            this.isReady = true;

            // Trigger ready callbacks
            this.onReadyCallbacks.forEach(callback => callback(this));

            return this;
        } catch (error) {
            this.logError(`Failed to load WASM module: ${error}`);
            throw error;
        }
    }

    /**
     * Wrap WASM functions for easier JavaScript access
     */
    wrapFunctions() {
        const funcNames = [
            'OnLoad',
            'TactileEnhancedInit',
            'TactileEnhancedProcess',
            'TactileGetInputBuffer',
            'TactileGetTactileOutput',
            'TactileGetFrontendOutput',
            'TactileGetEnveloperOutput',
            'TactileGetVolumeMeters',
            'TactileGetVowelCoord',
            'TactileGetFrontendNumChannels',
            'TactileGetNumOutputFrames',
            'TactileGetNumTactors',
            'TactileGetSampleRate',
            'TactileGetChunkSize',
            'TactileReset',
            'TactileCleanup'
        ];

        funcNames.forEach(name => {
            if (this.module[`_${name}`]) {
                this.functions[name] = (...args) => this.module[`_${name}`](...args);
            } else {
                console.warn(`Function ${name} not found in WASM module`);
            }
        });
    }

    /**
     * Initialize the tactile processor with parameters
     */
    initProcessor(sampleRate, chunkSize, decimationFactor) {
        if (!this.isReady) {
            throw new Error('WASM module not ready');
        }

        this.log(`Initializing processor: ${sampleRate}Hz, ${chunkSize} samples, ${decimationFactor}x decimation`);
        this.functions.TactileEnhancedInit(sampleRate, chunkSize, decimationFactor);

        return {
            sampleRate: this.functions.TactileGetSampleRate(),
            chunkSize: this.functions.TactileGetChunkSize(),
            frontendChannels: this.functions.TactileGetFrontendNumChannels(),
            tactileChannels: this.functions.TactileGetNumTactors()
        };
    }

    /**
     * Process audio samples
     */
    processSamples(audioData) {
        if (!this.isReady) {
            throw new Error('WASM module not ready');
        }

        // Allocate buffer in WASM memory
        const numSamples = audioData.length;
        const bufferPtr = this.module._malloc(numSamples * 4); // 4 bytes per float

        // Copy audio data to WASM memory
        this.module.HEAPF32.set(audioData, bufferPtr >> 2);

        // Process
        this.functions.TactileEnhancedProcess(bufferPtr, numSamples);

        // Free buffer
        this.module._free(bufferPtr);

        // Return the number of output frames
        return this.functions.TactileGetNumOutputFrames();
    }

    /**
     * Get tactile output data
     */
    getTactileOutput() {
        const numFrames = this.functions.TactileGetNumOutputFrames();
        const numTactors = this.functions.TactileGetNumTactors();
        const outputPtr = this.functions.TactileGetTactileOutput();

        // Read from WASM memory
        const output = new Float32Array(
            this.module.HEAPF32.buffer,
            outputPtr,
            numFrames * numTactors
        );

        // Return a copy
        return new Float32Array(output);
    }

    /**
     * Get volume meters
     */
    getVolumeMeters() {
        const numTactors = this.functions.TactileGetNumTactors();
        const metersPtr = this.functions.TactileGetVolumeMeters();

        const meters = new Float32Array(
            this.module.HEAPF32.buffer,
            metersPtr,
            numTactors
        );

        return new Float32Array(meters);
    }

    /**
     * Get vowel coordinates
     */
    getVowelCoord() {
        const coordPtr = this.functions.TactileGetVowelCoord();
        const coord = new Float32Array(
            this.module.HEAPF32.buffer,
            coordPtr,
            2
        );
        return [coord[0], coord[1]];
    }

    /**
     * Reset processor
     */
    reset() {
        this.functions.TactileReset();
    }

    /**
     * Register callback for when WASM is ready
     */
    onReady(callback) {
        if (this.isReady) {
            callback(this);
        } else {
            this.onReadyCallbacks.push(callback);
        }
    }

    /**
     * Log message
     */
    log(message) {
        console.log(`[WASM] ${message}`);
        this.appendToConsole(message);
    }

    /**
     * Log error
     */
    logError(message) {
        console.error(`[WASM Error] ${message}`);
        this.appendToConsole(`ERROR: ${message}`, 'error');
    }

    /**
     * Append message to console output
     */
    appendToConsole(message, type = 'info') {
        const consoleOutput = document.getElementById('console-output');
        if (consoleOutput) {
            const timestamp = new Date().toLocaleTimeString();
            const prefix = type === 'error' ? 'ERROR' : 'OK';
            consoleOutput.textContent += `\n[${timestamp}] ${prefix} ${message}`;
            consoleOutput.scrollTop = consoleOutput.scrollHeight;
        }
    }
}

// Export global instance
window.wasmLoader = new WASMLoader();


