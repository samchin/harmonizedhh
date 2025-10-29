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
        this.waveformEnabled = true;  // Default enabled
        this.animationFrame = null;
    }

    /**
     * Initialize visualization components
     */
    init() {
        // Don't create volume meters yet - wait for mapping
        this.createVolumeMetersFromMapping(null); // Show "waiting" message

        // Initialize default mapping display
        this.updateInitialMappingDisplay();

        console.log('Visualization initialized');
    }

    /**
     * Update initial mapping display (when no custom mapping is set)
     */
    updateInitialMappingDisplay() {
        const infoElement = document.getElementById('channel-mapping-text');
        if (infoElement) {
            // Show default tactile channel numbers
            const defaultText = this.channelNames.map((name, idx) =>
                `${idx}=${name}`
            ).join(', ');
            infoElement.textContent = defaultText;
        }
    }

    /**
     * Create volume meter elements based on channel mapping
     */
    createVolumeMetersFromMapping(mapping) {
        const container = document.getElementById('volume-meters');
        if (!container) return;

        container.innerHTML = '';
        this.volumeMeters = [];

        // Show "waiting" message if no mapping
        if (!mapping || mapping.length === 0) {
            container.innerHTML = `
                <div class="text-center text-muted py-4">
                    <p>⏳ Waiting for channel mapping...</p>
                    <p class="small">Configure channel mapping in System Status tab</p>
                </div>
            `;
            return;
        }

        // Create meters based on active outputs
        const numOutputs = mapping.length;
        for (let outputIdx = 0; outputIdx < numOutputs; outputIdx++) {
            const tactileIndex = mapping[outputIdx];

            // Skip if not mapped
            if (tactileIndex === null || tactileIndex === undefined) {
                continue;
            }

            const name = this.channelNames[tactileIndex];

            const meterDiv = document.createElement('div');
            meterDiv.className = 'mb-3';

            const label = document.createElement('div');
            label.className = 'd-flex justify-content-between mb-1';
            label.innerHTML = `
                <span><strong>Output ${outputIdx + 1}:</strong> ${name} (Ch ${tactileIndex})</span>
                <span id="meter-value-${outputIdx}">0%</span>
            `;

            const meterContainer = document.createElement('div');
            meterContainer.className = 'volume-meter';

            const meterFill = document.createElement('div');
            meterFill.className = 'volume-meter-fill';
            meterFill.id = `meter-fill-${outputIdx}`;
            meterFill.style.width = '0%';

            meterContainer.appendChild(meterFill);

            const testBtn = document.createElement('button');
            testBtn.className = 'btn btn-sm btn-outline-primary channel-test-btn';
            testBtn.textContent = 'Test';
            testBtn.onclick = () => this.testChannelByOutput(outputIdx, tactileIndex);

            meterDiv.appendChild(label);
            meterDiv.appendChild(meterContainer);
            meterDiv.appendChild(testBtn);

            container.appendChild(meterDiv);

            this.volumeMeters.push({
                fill: meterFill,
                value: label.querySelector(`#meter-value-${outputIdx}`),
                tactileIndex: tactileIndex
            });
        }
    }

    /**
     * Test a channel by output index
     */
    testChannelByOutput(outputIdx, tactileIndex) {
        console.log(`Testing output ${outputIdx + 1} (phoneme: ${this.channelNames[tactileIndex]})`);

        // Create test data
        const testData = new Float32Array(10).fill(0);
        testData[tactileIndex] = 1.0;

        this.updateVolumeMeters(testData);

        // Also test haptic output if available
        if (window.app && window.app.isHapticReady && window.app.hapticOutput) {
            // Trigger haptic test on this specific tactile channel
            window.app.hapticOutput.testChannel(tactileIndex, 0.5);
        }

        // Reset after 500ms
        setTimeout(() => {
            const resetData = new Float32Array(10).fill(0);
            this.updateVolumeMeters(resetData);
        }, 500);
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
     * Update volume meter labels based on channel mapping
     */
    updateMeterLabels(mapping) {
        // Update the info box at the top
        const infoElement = document.getElementById('channel-mapping-text');
        if (infoElement) {
            if (mapping) {
                // Show custom mapping: O1=Baseband, O2=AE...
                const channelNames = this.channelNames;
                const mappingText = mapping.map((tactileIndex, outputIdx) => {
                    if (tactileIndex !== null && tactileIndex !== undefined) {
                        return `O${outputIdx + 1}=${channelNames[tactileIndex]}`;
                    }
                    return null;
                })
                    .filter(x => x !== null)
                    .join(', ');

                if (mappingText) {
                    infoElement.textContent = mappingText;
                }
            } else {
                // Show default mapping: 0=Baseband, 1=AA...
                const defaultText = this.channelNames.map((name, idx) =>
                    `${idx}=${name}`
                ).join(', ');
                infoElement.textContent = defaultText;
            }
        }

        // Update individual meter labels
        const channelNames = this.channelNames;
        this.channelNames.forEach((name, tactileIndex) => {
            // Find which output(s) this tactile channel is mapped to
            const outputs = [];
            if (mapping && mapping.length > 0) {
                mapping.forEach((mappedTactile, outputIdx) => {
                    if (mappedTactile === tactileIndex) {
                        outputs.push(outputIdx + 1);
                    }
                });
            }

            const labelElements = document.querySelectorAll(`#meter-value-${tactileIndex}`);
            labelElements.forEach(element => {
                if (outputs.length > 0) {
                    // Show output(s) this channel maps to
                    const parent = element.closest('.d-flex');
                    if (parent) {
                        const nameSpan = parent.querySelector('span:first-child');
                        if (nameSpan) {
                            nameSpan.innerHTML = `<strong>Ch ${tactileIndex}:</strong> ${name} → Output ${outputs.join(', ')}`;
                        }
                    }
                } else {
                    // Not mapped to any output
                    const parent = element.closest('.d-flex');
                    if (parent) {
                        const nameSpan = parent.querySelector('span:first-child');
                        if (nameSpan) {
                            nameSpan.innerHTML = `<strong>Ch ${tactileIndex}:</strong> ${name} → Not mapped`;
                        }
                    }
                }
            });
        });
    }

    /**
     * Update volume meters
     * volumeData is indexed by tactile channel, but meters are indexed by output
     */
    updateVolumeMeters(volumeData) {
        if (!volumeData || volumeData.length === 0) return;

        // Update each meter (indexed by output)
        this.volumeMeters.forEach((meter, outputIndex) => {
            const tactileIndex = meter.tactileIndex;
            if (tactileIndex !== undefined && tactileIndex >= 0 && tactileIndex < volumeData.length) {
                const value = volumeData[tactileIndex];
                const percentage = Math.min(Math.max(value * 100, 0), 100);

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
     * Reset all volume meters to zero
     */
    resetVolumeMeters() {
        this.volumeMeters.forEach((meter) => {
            meter.fill.style.width = '0%';
            meter.value.textContent = '0%';
            meter.fill.style.background = 'linear-gradient(90deg, #10b981, #6366f1)';
        });
        console.log('Volume meters reset');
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

        // Only animate if enabled
        if (!this.waveformEnabled) {
            this.animationFrame = null;
            return;
        }

        const ctx = this.waveformCtx;
        const canvas = this.waveformCanvas;

        // Clear canvas (light mode background)
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        if (this.waveformData.length < 2) {
            this.animationFrame = requestAnimationFrame(() => this.animateWaveform());
            return;
        }

        // Draw grid (light mode grid color)
        ctx.strokeStyle = '#e5e7eb';
        ctx.lineWidth = 1;

        // Horizontal lines
        for (let i = 0; i <= 4; i++) {
            const y = (canvas.height / 4) * i;
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(canvas.width, y);
            ctx.stroke();
        }

        // Draw waveform (blue for light mode visibility)
        ctx.strokeStyle = '#3b82f6';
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

        // Draw labels (dark text for light mode)
        ctx.fillStyle = '#6b7280';
        ctx.font = '12px monospace';
        ctx.fillText('1.0', 5, 15);
        ctx.fillText('0.0', 5, midY + 5);
        ctx.fillText('-1.0', 5, canvas.height - 5);

        this.animationFrame = requestAnimationFrame(() => this.animateWaveform());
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

    /**
     * Enable waveform visualization
     */
    enableWaveform() {
        this.waveformEnabled = true;
        if (!this.animationFrame) {
            this.animateWaveform();
        }
        console.log('Waveform visualization enabled');
    }

    /**
     * Disable waveform visualization
     */
    disableWaveform() {
        this.waveformEnabled = false;
        if (this.animationFrame) {
            cancelAnimationFrame(this.animationFrame);
            this.animationFrame = null;
        }
        // Clear the canvas (light mode)
        if (this.waveformCtx && this.waveformCanvas) {
            this.waveformCtx.fillStyle = '#ffffff';
            this.waveformCtx.fillRect(0, 0, this.waveformCanvas.width, this.waveformCanvas.height);
        }
        console.log('Waveform visualization disabled');
    }
}

// Export
window.Visualization = Visualization;

