/**
 * Carrier Worklet Processor
 * Generates a 170Hz carrier signal modulated by amplitude for a single tactile channel
 */

class CarrierWorkletProcessor extends AudioWorkletProcessor {
    constructor() {
        super();

        // Carrier generation
        this.phase = 0.0;
        this.phaseStep = 0.0;
        this.carrierFreq = 170.0;
        this.sampleRate = 48000;

        // Current amplitude for this channel
        this.amplitude = 0.0;

        // Channel index (for debugging)
        this.channelIndex = -1;

        // Message handler
        this.port.onmessage = (event) => {
            if (event.data.type === 'params') {
                this.carrierFreq = event.data.carrierFreq || 170.0;
                this.sampleRate = event.data.sampleRate || 48000;
                this.channelIndex = event.data.channelIndex || -1;
                this.phaseStep = 2.0 * Math.PI * this.carrierFreq / this.sampleRate;
            } else if (event.data.type === 'amplitude') {
                this.amplitude = event.data.value || 0.0;
            }
        };
    }

    process(inputs, outputs) {
        const output = outputs[0];

        if (!output || !output[0]) {
            return true;
        }

        const channelData = output[0];
        const numFrames = channelData.length;

        // Generate 170Hz carrier modulated by amplitude
        for (let i = 0; i < numFrames; i++) {
            // Generate carrier
            const carrier = Math.sin(this.phase);

            // Update phase
            this.phase += this.phaseStep;
            if (this.phase > 2.0 * Math.PI) {
                this.phase -= 2.0 * Math.PI;
            }

            // Modulate by amplitude
            channelData[i] = carrier * this.amplitude;
        }

        return true;
    }
}

registerProcessor('carrier-worklet-processor', CarrierWorkletProcessor);

