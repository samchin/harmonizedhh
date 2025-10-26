/**
 * Haptic Audio Output Module
 * Outputs tactile signals to 8-channel USB audio device with 170Hz carrier
 */

class HapticOutput {
    constructor() {
        this.audioContext = null;
        this.outputDevice = null;
        this.deviceId = null;
        this.isRunning = false;
        this.selectedDeviceId = null;  // User-selected device ID

        // Audio parameters
        this.sampleRate = 48000;  // Use 48kHz for better hardware compatibility
        this.channels = 8;
        this.carrierFreq = 170.0;  // LRA resonant frequency

        // 170Hz carrier generation
        this.phase = 0.0;
        this.phaseStep = 0.0;

        // Current tactile amplitudes (10 channels)
        this.currentAmplitudes = new Float32Array(10);

        // Channel mapping: maps 8 output channels to 10 tactile channels
        // From mac_tactile_demo.py: [0, 6, 7, 2, 9, 4, 5, 8]
        this.channelMapping = [
            0,  // Output 0 -> Baseband
            6,  // Output 1 -> AE vowel
            7,  // Output 2 -> UH vowel
            2,  // Output 3 -> UW vowel
            9,  // Output 4 -> Fricative
            4,  // Output 5 -> IY vowel
            5,  // Output 6 -> EH vowel
            8   // Output 7 -> SH fricative
        ];

        // Output gains (can adjust per channel)
        this.outputGains = new Float32Array([1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0]);

        // AudioWorklet or ScriptProcessor
        this.processorNode = null;
    }

    /**
     * Set the output device ID to use
     */
    setOutputDevice(deviceId) {
        this.selectedDeviceId = deviceId;
        console.log(`Selected output device: ${deviceId}`);
    }

    /**
     * Initialize audio context and setup output device
     */
    async initialize(deviceId = null) {
        console.log('Initializing haptic audio output...');

        // Use provided device ID or previously selected one
        if (deviceId) {
            this.selectedDeviceId = deviceId;
        }

        if (!this.selectedDeviceId) {
            throw new Error('No output device selected');
        }

        // Create audio context
        this.audioContext = new (window.AudioContext || window.webkitAudioContext)({
            sampleRate: this.sampleRate
        });

        // Set output device using setSinkId if supported
        try {
            if (this.audioContext.setSinkId) {
                await this.audioContext.setSinkId(this.selectedDeviceId);
                console.log(`Audio output routed to device: ${this.selectedDeviceId}`);
            } else {
                console.warn('setSinkId not supported - using default output');
                console.warn('Note: Output may not go to selected device');
            }

            this.deviceId = this.selectedDeviceId;

            // Initialize carrier phase step
            this.phaseStep = 2.0 * Math.PI * this.carrierFreq / this.sampleRate;

            return true;
        } catch (error) {
            console.error('Failed to initialize haptic output:', error);
            throw error;
        }
    }

    /**
     * Start audio output
     */
    async start() {
        if (this.isRunning) {
            console.warn('Haptic output already running');
            return;
        }

        if (!this.audioContext) {
            throw new Error('Audio context not initialized. Call initialize() first.');
        }

        console.log('Starting haptic audio output...');

        // Resume audio context if suspended
        if (this.audioContext.state === 'suspended') {
            await this.audioContext.resume();
        }

        // Create processor node for audio generation
        // Using ScriptProcessor for now (deprecated but widely supported)
        // TODO: Migrate to AudioWorklet for better performance
        const bufferSize = 512;
        this.processorNode = this.audioContext.createScriptProcessor(
            bufferSize,
            0,  // No input
            this.channels  // 8-channel output
        );

        // Audio processing callback
        this.processorNode.onaudioprocess = (event) => {
            this.processAudio(event);
        };

        // Connect to destination
        this.processorNode.connect(this.audioContext.destination);

        this.isRunning = true;
        console.log(`Haptic output started: ${this.sampleRate}Hz, ${this.channels} channels`);
        console.log(`Carrier frequency: ${this.carrierFreq}Hz`);
    }

    /**
     * Stop audio output
     */
    stop() {
        if (!this.isRunning) {
            return;
        }

        console.log('Stopping haptic audio output...');

        if (this.processorNode) {
            this.processorNode.disconnect();
            this.processorNode = null;
        }

        // Clear amplitudes
        this.currentAmplitudes.fill(0);

        this.isRunning = false;
        console.log('Haptic output stopped');
    }

    /**
     * Audio processing callback - generates 170Hz carrier modulated by tactile data
     */
    processAudio(event) {
        const outputBuffer = event.outputBuffer;
        const numFrames = outputBuffer.length;

        // Generate 170Hz carrier for each sample
        for (let sample = 0; sample < numFrames; sample++) {
            // Generate carrier
            const carrier = Math.sin(this.phase);

            // Update phase
            this.phase += this.phaseStep;
            if (this.phase > 2.0 * Math.PI) {
                this.phase -= 2.0 * Math.PI;
            }

            // Apply carrier to each output channel based on tactile amplitudes
            for (let ch = 0; ch < this.channels; ch++) {
                const sourceChannel = this.channelMapping[ch];
                const amplitude = this.currentAmplitudes[sourceChannel] || 0.0;
                const gain = this.outputGains[ch];

                // Modulate carrier with tactile amplitude
                const outputSample = carrier * amplitude * gain;

                // Write to output buffer
                const channelData = outputBuffer.getChannelData(ch);
                channelData[sample] = outputSample;
            }
        }
    }

    /**
     * Update tactile amplitudes (called from audio processing loop)
     */
    updateTactileData(tactileData) {
        if (!tactileData || tactileData.length < 10) {
            console.warn('Invalid tactile data');
            return;
        }

        // Update current amplitudes (10 tactile channels)
        for (let i = 0; i < 10; i++) {
            this.currentAmplitudes[i] = tactileData[i];
        }
    }

    /**
     * Test single channel
     */
    testChannel(channelIndex, duration = 0.5) {
        if (!this.isRunning) {
            console.warn('Haptic output not running');
            return;
        }

        if (channelIndex < 0 || channelIndex >= 10) {
            console.error('Invalid channel index:', channelIndex);
            return;
        }

        console.log(`Testing channel ${channelIndex} for ${duration}s`);

        // Set only this channel to max
        const testData = new Float32Array(10);
        testData[channelIndex] = 1.0;

        this.updateTactileData(testData);

        // Clear after duration
        setTimeout(() => {
            this.updateTactileData(new Float32Array(10));
            console.log(`Channel ${channelIndex} test complete`);
        }, duration * 1000);
    }

    /**
     * Get device info
     */
    getDeviceInfo() {
        return {
            deviceId: this.deviceId,
            channels: this.channels,
            sampleRate: this.sampleRate,
            carrierFreq: this.carrierFreq,
            isRunning: this.isRunning
        };
    }

    /**
     * Get all available audio output devices (static method)
     */
    static async getAllOutputDevices() {
        try {
            // Request permission first to get device labels
            await navigator.mediaDevices.getUserMedia({ audio: true });
            const devices = await navigator.mediaDevices.enumerateDevices();

            const outputDevices = devices.filter(d => d.kind === 'audiooutput');

            // Sort: USB devices first, then others
            outputDevices.sort((a, b) => {
                const aIsUSB = a.label.toLowerCase().includes('usb') ||
                    a.label.toLowerCase().includes('sound device');
                const bIsUSB = b.label.toLowerCase().includes('usb') ||
                    b.label.toLowerCase().includes('sound device');

                if (aIsUSB && !bIsUSB) return -1;
                if (!aIsUSB && bIsUSB) return 1;
                return a.label.localeCompare(b.label);
            });

            return {
                success: true,
                devices: outputDevices.map(d => ({
                    id: d.deviceId,
                    label: d.label || 'Unknown Device',
                    isUSB: d.label.toLowerCase().includes('usb') ||
                        d.label.toLowerCase().includes('sound device')
                }))
            };
        } catch (error) {
            console.error('Error getting output devices:', error);
            return { success: false, devices: [], error: error.message };
        }
    }

    /**
     * Check if 8-channel device is available (static method) - legacy
     */
    static async checkAvailability() {
        const result = await HapticOutput.getAllOutputDevices();
        if (!result.success) {
            return { available: false, devices: [], error: result.error };
        }

        const usbDevices = result.devices.filter(d => d.isUSB);

        return {
            available: usbDevices.length > 0,
            devices: usbDevices
        };
    }
}

// Export
window.HapticOutput = HapticOutput;

