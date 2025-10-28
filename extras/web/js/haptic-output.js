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
        this.channels = 6;  // Default to 6 channels
        this.carrierFreq = 170.0;  // LRA resonant frequency

        // 170Hz carrier generation
        this.phase = 0.0;
        this.phaseStep = 0.0;

        // Current tactile amplitudes (10 channels)
        this.currentAmplitudes = new Float32Array(10);

        // Channel mapping: maps 8 output channels to 10 tactile channels
        // From mac_tactile_demo.py 8-channel: [0, 6, 7, 2, 9, 4, 5, 8]
        this.channelMapping8 = [
            0,  // Output 0 -> Baseband
            6,  // Output 1 -> AE vowel
            7,  // Output 2 -> UH vowel
            2,  // Output 3 -> UW vowel
            9,  // Output 4 -> Fricative
            4,  // Output 5 -> IY vowel
            5,  // Output 6 -> EH vowel
            8   // Output 7 -> SH fricative
        ];

        // 6-channel mapping (uses first 6 channels from 8-channel mapping)
        this.channelMapping6 = [
            0,  // Output 0 -> Baseband
            6,  // Output 1 -> AE vowel
            7,  // Output 2 -> UH vowel
            2,  // Output 3 -> UW vowel
            9,  // Output 4 -> Fricative
            4   // Output 5 -> IY vowel
        ];

        // Current active mapping (updates with setChannelMode)
        this.channelMapping = this.channelMapping6;

        // Custom mapping (set by user)
        this.customMapping = null;

        // Output gains (can adjust per channel, initialize with max 8 channels)
        this.outputGains = new Float32Array(8).fill(1.0);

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
     * Set the channel mode (6 or 8 channels)
     */
    setChannelMode(mode) {
        const numChannels = parseInt(mode);
        if (numChannels !== 6 && numChannels !== 8) {
            console.error(`Invalid channel mode: ${mode}`);
            return;
        }

        if (this.channels !== numChannels) {
            console.log(`Channel mode changed: ${this.channels} → ${numChannels}`);
            this.channels = numChannels;

            // Update channel mapping
            if (numChannels === 6) {
                this.channelMapping = this.channelMapping6;
            } else if (numChannels === 8) {
                this.channelMapping = this.channelMapping8;
            }

            // If running, we need to restart
            if (this.isRunning) {
                console.warn('Channel mode changed while running. Stop and restart output.');
            }
        }
    }

    /**
     * Set custom channel mapping
     * @param {Array} mapping - Array of output indices (0-7) for each tactile channel, or null to disable
     */
    setCustomChannelMapping(mapping) {
        if (!mapping || mapping.length !== 10) {
            console.error('Invalid channel mapping:', mapping);
            return;
        }

        // Create a new mapping array
        this.customMapping = [...mapping];
        this.channelMapping = mapping;

        console.log('Custom channel mapping set:', this.customMapping);

        // Log the mapping for clarity
        const channelNames = ['Baseband', 'AA', 'UW', 'IH', 'IY', 'EH', 'AE', 'UH', 'SH Fric', 'Fricative'];
        mapping.forEach((outputIndex, tactileIndex) => {
            if (outputIndex !== null && outputIndex !== undefined) {
                console.log(`  ${channelNames[tactileIndex]} → Output ${outputIndex + 1}`);
            }
        });
    }

    /**
     * Initialize audio context and setup output device
     */
    async initialize(deviceId = null) {
        console.log('Initializing haptic audio output...');

        // If already running, stop and cleanup first
        if (this.isRunning) {
            console.log('Haptic output already running, stopping first...');
            this.stop();
        }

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

        // Get maximum channels supported by the audio context
        const maxChannels = this.audioContext.destination.maxChannelCount || 8;
        const actualOutputChannels = Math.min(this.channels, maxChannels);

        console.log(`Creating ScriptProcessor: ${actualOutputChannels} channels (requested ${this.channels}, max ${maxChannels})`);
        console.log(`Audio context destination:`, this.audioContext.destination);
        console.log(`destination.maxChannelCount:`, this.audioContext.destination.maxChannelCount);

        try {
            this.processorNode = this.audioContext.createScriptProcessor(
                bufferSize,
                0,  // No input
                actualOutputChannels  // Actual channel count
            );
            console.log(`ScriptProcessor created successfully`);
        } catch (error) {
            console.error(`Failed to create ScriptProcessor with ${actualOutputChannels} channels:`, error);
            console.log('Falling back to 2 channels');

            // Fallback to 2 channels if requested channel count fails
            this.processorNode = this.audioContext.createScriptProcessor(
                bufferSize,
                0,
                2  // Fallback to 2 channels
            );
            console.warn(`Created ScriptProcessor with 2 channels as fallback`);
        }

        // Audio processing callback
        this.processorNode.onaudioprocess = (event) => {
            this.processAudio(event);
        };

        // Connect to destination
        // Note: setSinkId should have routed this to the selected audio device
        this.processorNode.connect(this.audioContext.destination);

        this.isRunning = true;
        const actualChannels = this.processorNode.numberOfOutputs || this.channels;
        console.log(`Haptic output started: ${this.sampleRate}Hz, ${actualChannels} channels (configured for ${this.channels})`);
        console.log(`Carrier frequency: ${this.carrierFreq}Hz`);
        console.log(`Routing to device: ${this.deviceId}`);
        console.log(`maxChannelCount: ${this.audioContext.destination.maxChannelCount}`);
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
        const actualChannels = outputBuffer.numberOfChannels;

        // Debug: Log channel count (only once every 1000 frames to avoid spam)
        if (Math.random() < 0.001) {
            console.log(`Processing audio: outputBuffer.numberOfChannels=${actualChannels}, requested ${this.channels}`);
        }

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
            for (let ch = 0; ch < actualChannels; ch++) {
                // Check bounds
                if (ch >= this.channelMapping.length) {
                    continue;
                }

                const sourceChannel = this.channelMapping[ch];

                // If mapping is null/undefined, output silence
                if (sourceChannel === null || sourceChannel === undefined) {
                    try {
                        const channelData = outputBuffer.getChannelData(ch);
                        channelData[sample] = 0.0;
                    } catch (e) {
                        console.error(`Error accessing channel ${ch}:`, e);
                    }
                    continue;
                }

                const amplitude = this.currentAmplitudes[sourceChannel] || 0.0;
                const gain = this.outputGains[ch] || 1.0;

                // Modulate carrier with tactile amplitude
                const outputSample = carrier * amplitude * gain;

                // Write to output buffer
                try {
                    const channelData = outputBuffer.getChannelData(ch);
                    channelData[sample] = outputSample;
                } catch (e) {
                    console.error(`Error writing to channel ${ch}:`, e);
                }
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
     * Test all output channels sequentially
     */
    async testAllChannels() {
        if (!this.isRunning) {
            console.warn('Haptic output not running');
            return;
        }

        console.log('Starting sequential test of all output channels...');
        console.log(`Current mapping:`, this.channelMapping);
        console.log(`Number of output channels:`, this.channels);

        // Test each output channel
        for (let outputChannel = 0; outputChannel < this.channels; outputChannel++) {
            const tactileChannel = this.channelMapping[outputChannel];
            const testData = new Float32Array(10);

            if (tactileChannel !== null && tactileChannel !== undefined) {
                testData[tactileChannel] = 1.0;
                console.log(`Testing Output ${outputChannel + 1} (tactile channel ${tactileChannel})`);
            } else {
                console.log(`Output ${outputChannel + 1} is not mapped`);
                continue;
            }

            this.updateTactileData(testData);

            // Wait before moving to next channel
            await new Promise(resolve => setTimeout(resolve, 800));
        }

        // Clear all channels
        this.updateTactileData(new Float32Array(10));
        console.log('Sequential test complete');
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

