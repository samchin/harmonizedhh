/**
 * Advanced Visualization Module
 * Spectrograms, enveloper plots, vowel space using Plotly.js
 */

class AdvancedVisualization {
    constructor(wasmLoader) {
        this.wasmLoader = wasmLoader;

        // Data buffers for plots
        this.spectrogramData = [];
        this.enveloperData = [[], [], [], []];  // 4 channels
        this.vowelPoints = [];
        this.tactileHistory = Array(10).fill(null).map(() => []);

        // Plot update flags
        this.shouldUpdateSpectrogram = false;
        this.shouldUpdateEnveloper = false;
        this.shouldUpdateVowel = false;
        this.shouldUpdateTactile = false;

        // Max history length
        this.maxHistoryLength = 500;

        // Performance: Use requestAnimationFrame for smooth updates
        this.animationFrameId = null;
        this.isAnimating = false;

        // Plotly configs
        this.plotlyConfig = {
            responsive: true,
            displayModeBar: true,
            modeBarButtonsToRemove: ['lasso2d', 'select2d']
        };
    }

    /**
     * Initialize all plots
     */
    init() {
        this.initSpectrogramPlot();
        this.initEnveloperPlot();
        this.initVowelSpacePlot();
        this.initTactilePlot();

        // Start animation loop for smooth updates
        this.startAnimationLoop();

        console.log('Advanced visualization initialized');
    }

    /**
     * Start animation loop using requestAnimationFrame
     */
    startAnimationLoop() {
        if (this.isAnimating) return;
        this.isAnimating = true;

        const animate = () => {
            // Update plots that have pending changes
            if (this.shouldUpdateSpectrogram) {
                this.renderSpectrogram();
                this.shouldUpdateSpectrogram = false;
            }
            if (this.shouldUpdateEnveloper) {
                this.renderEnveloper();
                this.shouldUpdateEnveloper = false;
            }
            if (this.shouldUpdateVowel) {
                this.renderVowelSpace();
                this.shouldUpdateVowel = false;
            }
            if (this.shouldUpdateTactile) {
                this.renderTactile();
                this.shouldUpdateTactile = false;
            }

            // Continue loop
            if (this.isAnimating) {
                this.animationFrameId = requestAnimationFrame(animate);
            }
        };

        this.animationFrameId = requestAnimationFrame(animate);
    }

    /**
     * Stop animation loop
     */
    stopAnimationLoop() {
        this.isAnimating = false;
        if (this.animationFrameId) {
            cancelAnimationFrame(this.animationFrameId);
            this.animationFrameId = null;
        }
    }

    /**
     * Initialize spectrogram plot
     */
    initSpectrogramPlot() {
        const container = document.getElementById('spectrogram-plot');
        if (!container) return;

        const layout = {
            title: 'CARL Frontend Spectrogram',
            xaxis: { title: 'Time (frames)' },
            yaxis: { title: 'Frequency Channel' },
            plot_bgcolor: '#f9fafb',
            paper_bgcolor: '#ffffff',
            font: { color: '#1f2937' }
        };

        const data = [{
            z: [],
            type: 'heatmap',
            colorscale: 'Viridis',
            showscale: true
        }];

        Plotly.newPlot('spectrogram-plot', data, layout, this.plotlyConfig);
    }

    /**
     * Initialize enveloper plot (4 channels)
     */
    initEnveloperPlot() {
        const container = document.getElementById('enveloper-plot');
        if (!container) return;

        const channelNames = ['Baseband (80-500 Hz)', 'Vowel (500-3500 Hz)',
            'Sh Fricative (2500-3500 Hz)', 'Fricative (4k-6k Hz)'];
        const colors = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444'];

        const data = channelNames.map((name, i) => ({
            y: [],
            name: name,
            type: 'scatter',
            mode: 'lines',
            line: { color: colors[i], width: 2 }
        }));

        const layout = {
            title: 'Enveloper Output (4 Channels)',
            xaxis: { title: 'Time (frames)' },
            yaxis: { title: 'Energy' },
            showlegend: true,
            plot_bgcolor: '#f9fafb',
            paper_bgcolor: '#ffffff',
            font: { color: '#1f2937' },
            legend: {
                x: 1.02,
                y: 1,
                xanchor: 'left'
            }
        };

        Plotly.newPlot('enveloper-plot', data, layout, this.plotlyConfig);
    }

    /**
     * Initialize vowel space plot
     */
    initVowelSpacePlot() {
        const container = document.getElementById('vowel-space-plot');
        if (!container) return;

        // Draw hexagonal vowel space background
        const hexVertices = this.getHexagonVertices();

        const data = [
            // Hexagon outline
            {
                x: hexVertices.x,
                y: hexVertices.y,
                mode: 'lines',
                line: { color: '#9ca3af', width: 2 },
                showlegend: false,
                hoverinfo: 'skip'
            },
            // Vowel labels
            {
                x: [0, 0.866, 0.866, 0, -0.866, -0.866, 0],
                y: [1, 0.5, -0.5, -1, -0.5, 0.5, 0],
                mode: 'markers+text',
                text: ['IY', 'IH', 'EH', 'AA', 'UW', 'UH', 'AE'],
                textposition: 'top center',
                marker: { size: 8, color: '#6b7280' },
                showlegend: false,
                hoverinfo: 'text'
            },
            // Real-time vowel point
            {
                x: [],
                y: [],
                mode: 'markers',
                name: 'Current Vowel',
                marker: {
                    size: 12,
                    color: '#4f46e5',
                    symbol: 'circle',
                    line: { color: '#ffffff', width: 2 }
                }
            }
        ];

        const layout = {
            title: 'Vowel Space (Real-time)',
            xaxis: {
                title: 'Vowel Dimension 1',
                range: [-1.2, 1.2],
                zeroline: true,
                showgrid: true
            },
            yaxis: {
                title: 'Vowel Dimension 2',
                range: [-1.2, 1.2],
                zeroline: true,
                showgrid: true
            },
            plot_bgcolor: '#f9fafb',
            paper_bgcolor: '#ffffff',
            font: { color: '#1f2937' }
        };

        Plotly.newPlot('vowel-space-plot', data, layout, this.plotlyConfig);
    }

    /**
     * Initialize tactile channels plot
     */
    initTactilePlot() {
        const container = document.getElementById('tactile-plot');
        if (!container) return;

        const channelNames = ['Baseband', 'AA', 'UW', 'IH', 'IY',
            'EH', 'AE', 'UH', 'SH Fric', 'Fricative'];

        const data = channelNames.map((name, i) => ({
            y: [],
            name: name,
            type: 'scatter',
            mode: 'lines',
            line: { width: 1.5 },
            opacity: 0.8
        }));

        const layout = {
            title: 'Tactile Output (10 Channels)',
            xaxis: { title: 'Time (frames)' },
            yaxis: { title: 'Amplitude' },
            showlegend: true,
            plot_bgcolor: '#f9fafb',
            paper_bgcolor: '#ffffff',
            font: { color: '#1f2937' },
            legend: {
                x: 1.02,
                y: 1,
                xanchor: 'left',
                font: { size: 10 }
            }
        };

        Plotly.newPlot('tactile-plot', data, layout, this.plotlyConfig);
    }

    /**
     * Get hexagon vertices for vowel space
     */
    getHexagonVertices() {
        const x = [];
        const y = [];

        for (let i = 0; i <= 6; i++) {
            const angle = (Math.PI / 3) * i + Math.PI / 2;
            x.push(Math.cos(angle));
            y.push(Math.sin(angle));
        }

        return { x, y };
    }

    /**
     * Update spectrogram with new data
     */
    updateSpectrogram(frontendOutput) {
        if (!frontendOutput || frontendOutput.length === 0) return;

        // Add new column to spectrogram
        this.spectrogramData.push(Array.from(frontendOutput));

        // Keep only last N frames
        if (this.spectrogramData.length > this.maxHistoryLength) {
            this.spectrogramData.shift();
        }

        this.shouldUpdateSpectrogram = true;
    }

    /**
     * Update enveloper plot
     */
    updateEnveloper(enveloperOutput) {
        if (!enveloperOutput || enveloperOutput.length < 4) return;

        // Add to each channel
        for (let i = 0; i < 4; i++) {
            this.enveloperData[i].push(enveloperOutput[i]);

            // Keep only recent data
            if (this.enveloperData[i].length > this.maxHistoryLength) {
                this.enveloperData[i].shift();
            }
        }

        this.shouldUpdateEnveloper = true;
    }

    /**
     * Update vowel space
     */
    updateVowelSpace(vowelCoord) {
        if (!vowelCoord || vowelCoord.length < 2) return;

        // Add point to history
        this.vowelPoints.push({ x: vowelCoord[0], y: vowelCoord[1] });

        // Keep only recent points
        if (this.vowelPoints.length > 50) {
            this.vowelPoints.shift();
        }

        this.shouldUpdateVowel = true;
    }

    /**
     * Update tactile plot
     */
    updateTactile(tactileOutput) {
        if (!tactileOutput || tactileOutput.length === 0) return;

        const numTactors = this.wasmLoader.functions.TactileGetNumTactors();

        // Add latest frame to history
        for (let c = 0; c < numTactors; c++) {
            this.tactileHistory[c].push(tactileOutput[c]);

            // Keep only recent data
            if (this.tactileHistory[c].length > this.maxHistoryLength) {
                this.tactileHistory[c].shift();
            }
        }

        this.shouldUpdateTactile = true;
    }

    /**
     * Render all plots (call periodically)
     */
    render() {
        // Update spectrogram
        if (this.shouldUpdateSpectrogram && this.spectrogramData.length > 0) {
            const update = {
                z: [this.spectrogramData]
            };
            Plotly.restyle('spectrogram-plot', update, 0);
            this.shouldUpdateSpectrogram = false;
        }

        // Update enveloper
        if (this.shouldUpdateEnveloper) {
            const update = {
                y: this.enveloperData
            };
            Plotly.restyle('enveloper-plot', update);
            this.shouldUpdateEnveloper = false;
        }

        // Update vowel space
        if (this.shouldUpdateVowel && this.vowelPoints.length > 0) {
            const lastPoint = this.vowelPoints[this.vowelPoints.length - 1];
            const update = {
                x: [[lastPoint.x]],
                y: [[lastPoint.y]]
            };
            Plotly.restyle('vowel-space-plot', update, 2);
            this.shouldUpdateVowel = false;
        }

        // Update tactile
        if (this.shouldUpdateTactile) {
            const update = {
                y: this.tactileHistory
            };
            Plotly.restyle('tactile-plot', update);
            this.shouldUpdateTactile = false;
        }
    }

    /**
     * Clear all plots
     */
    clearAll() {
        this.spectrogramData = [];
        this.enveloperData = [[], [], [], []];
        this.vowelPoints = [];
        this.tactileHistory = Array(10).fill(null).map(() => []);

        // Redraw all plots
        this.init();
    }

    /**
     * Start animation loop
     */
    startAnimation() {
        const animate = () => {
            this.render();
            requestAnimationFrame(animate);
        };
        requestAnimationFrame(animate);
    }
}

// Export
window.AdvancedVisualization = AdvancedVisualization;


