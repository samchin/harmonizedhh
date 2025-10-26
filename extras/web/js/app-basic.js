/**
 * Main Application
 * Ties everything together
 */

class App {
    constructor() {
        this.wasmLoader = window.wasmLoader;
        this.audioEngine = null;
        this.visualization = null;

        this.isInitialized = false;
        this.isProcessorReady = false;

        // UI elements
        this.elements = {};
    }

    /**
     * Initialize the application
     */
    async init() {
        console.log('Initializing application...');

        // Get UI elements
        this.getUIElements();

        // Initialize visualization
        this.visualization = new Visualization();
        this.visualization.init();

        // Load WASM module
        try {
            await this.wasmLoader.init();
            this.updateStatus('ready', 'WASM Ready');
            this.elements.initBtn.disabled = false;
        } catch (error) {
            this.updateStatus('error', 'WASM Failed');
            console.error('Failed to initialize WASM:', error);
            return;
        }

        // Initialize audio engine
        this.audioEngine = new AudioEngine(this.wasmLoader);

        // Set up audio processing callback
        this.audioEngine.onAudioProcessed = (data) => {
            this.handleAudioData(data);
        };

        // Set up event listeners
        this.setupEventListeners();

        // Populate microphone list
        await this.populateMicrophones();

        this.isInitialized = true;
        console.log('Application initialized successfully');
    }

    /**
     * Get all UI elements
     */
    getUIElements() {
        this.elements = {
            // Status
            statusIndicator: document.querySelector('.status-indicator'),
            statusText: document.getElementById('status-text'),
            wasmStatus: document.getElementById('wasm-status'),

            // System info
            sampleRate: document.getElementById('sample-rate'),
            chunkSize: document.getElementById('chunk-size'),
            decimation: document.getElementById('decimation'),
            frontendChannels: document.getElementById('frontend-channels'),
            tactileChannels: document.getElementById('tactile-channels'),

            // Buttons
            initBtn: document.getElementById('init-btn'),
            resetBtn: document.getElementById('reset-btn'),
            micStartBtn: document.getElementById('mic-start-btn'),
            micStopBtn: document.getElementById('mic-stop-btn'),
            clearConsoleBtn: document.getElementById('clear-console-btn'),

            // Inputs
            sampleRateInput: document.getElementById('sample-rate-input'),
            chunkSizeInput: document.getElementById('chunk-size-input'),
            decimationInput: document.getElementById('decimation-input'),
            microphoneSelect: document.getElementById('microphone-select'),

            // Audio
            testAudio: document.getElementById('test-audio'),

            // Console
            consoleOutput: document.getElementById('console-output')
        };
    }

    /**
     * Set up event listeners
     */
    setupEventListeners() {
        // Initialize button
        this.elements.initBtn.onclick = () => this.initializeProcessor();

        // Reset button
        this.elements.resetBtn.onclick = () => this.resetProcessor();

        // Microphone buttons
        this.elements.micStartBtn.onclick = () => this.startMicrophone();
        this.elements.micStopBtn.onclick = () => this.stopMicrophone();

        // Clear console button
        this.elements.clearConsoleBtn.onclick = () => this.clearConsole();

        // Test audio
        this.elements.testAudio.onplay = () => {
            if (this.isProcessorReady) {
                this.audioEngine.processTestAudio(this.elements.testAudio);
            }
        };
    }

    /**
     * Initialize the tactile processor
     */
    initializeProcessor() {
        try {
            const sampleRate = parseInt(this.elements.sampleRateInput.value);
            const chunkSize = parseInt(this.elements.chunkSizeInput.value);
            const decimation = parseInt(this.elements.decimationInput.value);

            console.log('Initializing processor with:');
            console.log(`  Sample Rate: ${sampleRate}Hz`);
            console.log(`  Chunk Size: ${chunkSize}`);
            console.log(`  Decimation: ${decimation}x`);

            const info = this.wasmLoader.initProcessor(sampleRate, chunkSize, decimation);

            // Update UI
            this.elements.sampleRate.textContent = info.sampleRate;
            this.elements.chunkSize.textContent = info.chunkSize;
            this.elements.decimation.textContent = decimation;
            this.elements.frontendChannels.textContent = info.frontendChannels;
            this.elements.tactileChannels.textContent = info.tactileChannels;

            this.isProcessorReady = true;
            this.elements.resetBtn.disabled = false;
            this.elements.micStartBtn.disabled = false;

            this.updateStatus('ready', 'Processor Ready');
            console.log('Processor initialized successfully');

        } catch (error) {
            console.error('Failed to initialize processor:', error);
            this.updateStatus('error', 'Init Failed');
        }
    }

    /**
     * Reset the processor
     */
    resetProcessor() {
        try {
            this.wasmLoader.reset();
            this.visualization.clearWaveform();
            console.log('Processor reset');
        } catch (error) {
            console.error('Failed to reset processor:', error);
        }
    }

    /**
     * Populate microphone dropdown
     */
    async populateMicrophones() {
        try {
            const devices = await this.audioEngine.getMicrophones();

            this.elements.microphoneSelect.innerHTML = '<option value="">Select microphone...</option>';

            devices.forEach((device, index) => {
                const option = document.createElement('option');
                option.value = device.deviceId;
                option.textContent = device.label || `Microphone ${index + 1}`;
                this.elements.microphoneSelect.appendChild(option);
            });

            console.log(`Found ${devices.length} microphone(s)`);
        } catch (error) {
            console.error('Failed to enumerate microphones:', error);
        }
    }

    /**
     * Start microphone
     */
    async startMicrophone() {
        if (!this.isProcessorReady) {
            alert('Please initialize the processor first');
            return;
        }

        try {
            const deviceId = this.elements.microphoneSelect.value || null;
            await this.audioEngine.startMicrophone(deviceId);

            this.elements.micStartBtn.disabled = true;
            this.elements.micStopBtn.disabled = false;
            this.updateStatus('ready', 'Processing...');

            console.log('Microphone started');
        } catch (error) {
            console.error('Failed to start microphone:', error);
            alert('Failed to start microphone. Please check permissions.');
        }
    }

    /**
     * Stop microphone
     */
    stopMicrophone() {
        this.audioEngine.stopMicrophone();

        this.elements.micStartBtn.disabled = false;
        this.elements.micStopBtn.disabled = true;
        this.updateStatus('ready', 'Processor Ready');

        console.log('Microphone stopped');
    }

    /**
     * Handle processed audio data
     */
    handleAudioData(data) {
        // Update volume meters
        this.visualization.updateVolumeMeters(data.volumeMeters);

        // Update waveform
        this.visualization.addWaveformData(data.input);
    }

    /**
     * Update status indicator
     */
    updateStatus(status, text) {
        const indicator = this.elements.statusIndicator;

        indicator.className = 'status-indicator';

        if (status === 'ready') {
            indicator.classList.add('ready');
            this.elements.wasmStatus.textContent = '✓ Ready';
            this.elements.wasmStatus.className = 'text-success';
        } else if (status === 'loading') {
            indicator.classList.add('loading');
            this.elements.wasmStatus.textContent = 'Loading...';
            this.elements.wasmStatus.className = 'text-warning';
        } else if (status === 'error') {
            indicator.classList.add('error');
            this.elements.wasmStatus.textContent = '✗ Error';
            this.elements.wasmStatus.className = 'text-danger';
        }

        this.elements.statusText.textContent = text;
    }

    /**
     * Clear console
     */
    clearConsole() {
        this.elements.consoleOutput.textContent = 'Console cleared.\n';
    }
}

// Initialize app when DOM is ready
document.addEventListener('DOMContentLoaded', async () => {
    const app = new App();
    await app.init();

    // Make app globally accessible for debugging
    window.app = app;
});

