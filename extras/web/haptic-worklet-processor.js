/**
 * AudioWorklet Processor for Haptic Output
 * Generates 170Hz carrier-modulated tactile signals
 */

class HapticWorkletProcessor extends AudioWorkletProcessor {
    constructor() {
        super();
        this.phase = 0.0;
        this.phaseStep = 0.0;
        this.amplitudes = new Float32Array(10).fill(0.0);  // 10 tactile channels
        this.channelMapping = [];  // Maps output channel → tactile channel
        this.outputGains = new Float32Array(8).fill(1.0);

        this.port.onmessage = (event) => {
            if (event.data.type === 'update') {
                // Update tactile amplitudes (10 channels)
                this.amplitudes = new Float32Array(event.data.amplitudes);
            } else if (event.data.type === 'params') {
                this.phaseStep = 2.0 * Math.PI * event.data.carrierFreq / event.data.sampleRate;
            } else if (event.data.type === 'mapping') {
                // Update channel mapping
                this.channelMapping = event.data.mapping;
            } else if (event.data.type === 'gains') {
                // Update output gains
                this.outputGains = new Float32Array(event.data.gains);
            }
        };
    }

    process(inputs, outputs) {
        const output = outputs[0];
        const numChannels = output.length;

        if (numChannels === 0 || !output[0]) {
            return true;
        }

        const numFrames = output[0].length;

        // Generate 170Hz carrier for each sample
        for (let sample = 0; sample < numFrames; sample++) {
            const carrier = Math.sin(this.phase);

            // Update phase
            this.phase += this.phaseStep;
            if (this.phase > 2.0 * Math.PI) {
                this.phase -= 2.0 * Math.PI;
            }

            // Apply carrier to each output channel with mapping
            for (let ch = 0; ch < numChannels; ch++) {
                if (!output[ch]) continue;

                // Get tactile channel index from mapping
                const tactileChannel = this.channelMapping[ch];

                // If no mapping or invalid, output silence
                if (tactileChannel === null || tactileChannel === undefined ||
                    tactileChannel < 0 || tactileChannel >= 10) {
                    output[ch][sample] = 0.0;
                    continue;
                }

                // Get amplitude for this tactile channel
                const amplitude = this.amplitudes[tactileChannel] || 0.0;
                const gain = this.outputGains[ch] || 1.0;

                // Modulate carrier with amplitude
                output[ch][sample] = carrier * amplitude * gain;
            }
        }

        return true;
    }
}

registerProcessor('haptic-worklet-processor', HapticWorkletProcessor);

