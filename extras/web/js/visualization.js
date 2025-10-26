/**
 * Visualization Module
 * Handles real-time visualization of audio and tactile data
 */

class Visualization {
    constructor() {
        this.channelNames = [
            'Baseband', 'AA', 'UW', 'IH', 'IY',
            'EH', 'AE', 'UH', 'SH Fric', 'Fricative'
        ];

        this.volumeMeters = [];
        this.waveformCanvas = null;
        this.waveformCtx = null;
        this.waveformData = [];
        this.maxWaveformPoints = 1000;
    }

    /**
     * Initialize visualization components
     */
    init() {
        this.createVolumeMeters();
        this.initWaveformCanvas();
        console.log('Visualization initialized');
    }

    /**
     * Create volume meter elements
     */
    createVolumeMeters() {
        const container = document.getElementById('volume-meters');
        if (!container) return;

        container.innerHTML = '';

        this.channelNames.forEach((name, index) => {
            const meterDiv = document.createElement('div');
            meterDiv.className = 'mb-3';

            const label = document.createElement('div');
            label.className = 'd-flex justify-content-between mb-1';
            label.innerHTML = `
                <span><strong>Ch ${index}:</strong> ${name}</span>
                <span id="meter-value-${index}">0%</span>
            `;

            const meterContainer = document.createElement('div');
            meterContainer.className = 'volume-meter';

            const meterFill = document.createElement('div');
            meterFill.className = 'volume-meter-fill';
            meterFill.id = `meter-fill-${index}`;
            meterFill.style.width = '0%';

            meterContainer.appendChild(meterFill);

            const testBtn = document.createElement('button');
            testBtn.className = 'btn btn-sm btn-outline-primary channel-test-btn';
            testBtn.textContent = 'Test';
            testBtn.onclick = () => this.testChannel(index);

            meterDiv.appendChild(label);
            meterDiv.appendChild(meterContainer);
            meterDiv.appendChild(testBtn);

            container.appendChild(meterDiv);

            this.volumeMeters.push({
                fill: meterFill,
                value: label.querySelector(`#meter-value-${index}`)
            });
        });
    }

    /**
     * Initialize waveform canvas
     */
    initWaveformCanvas() {
        this.waveformCanvas = document.getElementById('waveform-canvas');
        if (!this.waveformCanvas) return;

        this.waveformCtx = this.waveformCanvas.getContext('2d');

        // Set canvas resolution
        const rect = this.waveformCanvas.getBoundingClientRect();
        this.waveformCanvas.width = rect.width;
        this.waveformCanvas.height = 300;

        // Start animation loop
        this.animateWaveform();
    }

    /**
     * Update volume meters
     */
    updateVolumeMeters(volumeData) {
        if (!volumeData || volumeData.length === 0) return;

        volumeData.forEach((value, index) => {
            if (index < this.volumeMeters.length) {
                const percentage = Math.min(Math.max(value * 100, 0), 100);
                const meter = this.volumeMeters[index];

                meter.fill.style.width = `${percentage}%`;
                meter.value.textContent = `${percentage.toFixed(1)}%`;

                // Color based on intensity
                if (percentage > 80) {
                    meter.fill.style.background = 'linear-gradient(90deg, #ef4444, #dc2626)';
                } else if (percentage > 50) {
                    meter.fill.style.background = 'linear-gradient(90deg, #fbbf24, #f59e0b)';
                } else {
                    meter.fill.style.background = 'linear-gradient(90deg, #10b981, #6366f1)';
                }
            }
        });
    }

    /**
     * Add waveform data
     */
    addWaveformData(audioData) {
        // Downsample for visualization
        const downsampleFactor = Math.max(1, Math.floor(audioData.length / 100));

        for (let i = 0; i < audioData.length; i += downsampleFactor) {
            this.waveformData.push(audioData[i]);

            // Keep only recent data
            if (this.waveformData.length > this.maxWaveformPoints) {
                this.waveformData.shift();
            }
        }
    }

    /**
     * Animate waveform display
     */
    animateWaveform() {
        if (!this.waveformCtx) return;

        const ctx = this.waveformCtx;
        const canvas = this.waveformCanvas;

        // Clear canvas
        ctx.fillStyle = '#1f2937';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        if (this.waveformData.length < 2) {
            requestAnimationFrame(() => this.animateWaveform());
            return;
        }

        // Draw grid
        ctx.strokeStyle = '#374151';
        ctx.lineWidth = 1;

        // Horizontal lines
        for (let i = 0; i <= 4; i++) {
            const y = (canvas.height / 4) * i;
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(canvas.width, y);
            ctx.stroke();
        }

        // Draw waveform
        ctx.strokeStyle = '#6366f1';
        ctx.lineWidth = 2;
        ctx.beginPath();

        const step = canvas.width / this.waveformData.length;
        const midY = canvas.height / 2;
        const scale = canvas.height / 2;

        for (let i = 0; i < this.waveformData.length; i++) {
            const x = i * step;
            const y = midY + this.waveformData[i] * scale * 0.9;

            if (i === 0) {
                ctx.moveTo(x, y);
            } else {
                ctx.lineTo(x, y);
            }
        }

        ctx.stroke();

        // Draw labels
        ctx.fillStyle = '#9ca3af';
        ctx.font = '12px monospace';
        ctx.fillText('1.0', 5, 15);
        ctx.fillText('0.0', 5, midY + 5);
        ctx.fillText('-1.0', 5, canvas.height - 5);

        requestAnimationFrame(() => this.animateWaveform());
    }

    /**
     * Test a single channel
     */
    testChannel(channelIndex) {
        console.log(`Testing channel ${channelIndex}: ${this.channelNames[channelIndex]}`);

        // Create a test pulse
        const testValue = 1.0;
        const testData = new Float32Array(10).fill(0);
        testData[channelIndex] = testValue;

        // Update visual meters
        this.updateVolumeMeters(testData);

        // Also test haptic output if available
        if (window.app && window.app.isHapticReady && window.app.hapticOutput) {
            window.app.hapticOutput.testChannel(channelIndex, 0.5);
        }

        // Reset after 500ms
        setTimeout(() => {
            const resetData = new Float32Array(10).fill(0);
            this.updateVolumeMeters(resetData);
        }, 500);
    }

    /**
     * Clear waveform
     */
    clearWaveform() {
        this.waveformData = [];
    }
}

// Export
window.Visualization = Visualization;

