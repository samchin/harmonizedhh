/**
 * Motor Test Module
 * Interactive circle for testing individual motors
 */

class MotorTest {
    constructor(app) {
        this.app = app;
        this.container = null;
        this.svg = null;
        this.numActuators = 6; // Number of motors (typically 6 or 8)
        this.circleRadius = 200; // Circle radius in pixels
        this.currentMousePos = { x: 0, y: 0, inside: false };
        this.isDragging = false;
        this.sendData = true;

        // Motor positions around circle
        this.actuatorPoints = [];

        // Trail for mouse path
        this.trail = [];
        this.trailDuration = 100; // ms

        this.init();
    }

    init() {
        this.container = document.getElementById('motor-test-container');
        if (!this.container) {
            console.log('Motor test container not found, skipping initialization');
            return;
        }

        this.updateNumActuators();

        // Check toggle state
        const toggle = document.getElementById('motor-test-toggle');
        if (toggle) {
            this.sendData = toggle.checked;
            toggle.addEventListener('change', () => {
                this.sendData = toggle.checked;
                console.log('Motor test send data:', this.sendData);
            });
        }

        this.setupEventListeners();
        this.createSVG();
    }

    updateNumActuators() {
        // Get the number of channels from haptic output
        if (this.app && this.app.hapticOutput) {
            this.numActuators = this.app.hapticOutput.channels;
            console.log('Motor test: Updated to', this.numActuators, 'actuators');
        }
    }

    setupEventListeners() {
        // Mouse event listeners
        document.addEventListener('mousedown', () => this.isDragging = true);
        document.addEventListener('mouseup', () => this.isDragging = false);
        document.addEventListener('mousemove', (e) => this.handleMouseMove(e));
    }

    handleMouseMove(e) {
        if (!this.isDragging || !this.container) return;

        const rect = this.container.getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;

        let dx = e.clientX - centerX;
        let dy = e.clientY - centerY;
        const dist = Math.sqrt(dx * dx + dy * dy);

        let inside = dist <= this.circleRadius;

        if (!inside) {
            // Bound to circle
            const angle = Math.atan2(dy, dx);
            dx = this.circleRadius * Math.cos(angle);
            dy = this.circleRadius * Math.sin(angle);
            inside = true;
        }

        this.currentMousePos = { x: dx, y: dy, inside };

        // Update trail
        const now = Date.now();
        this.trail = this.trail.filter(pt => now - pt.time < this.trailDuration);
        if (inside) {
            this.trail.push({ x: dx, y: dy, time: now });
        }

        // Update visualization
        this.updateSVG();

        // Send data to motors
        if (this.sendData && inside) {
            const amplitudes = this.computeAmplitudes(dx, dy, inside);
            this.sendToMotors(amplitudes);
        }
    }

    computeAmplitudes(dx, dy, inside) {
        const amplitudes = new Array(this.numActuators).fill(0);
        if (!inside) return amplitudes;

        const dist = Math.sqrt(dx * dx + dy * dy);
        const radiusFactor = dist / this.circleRadius;
        const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
        const normalizedAngle = (angleDeg + 360) % 360;

        const step = 360 / this.numActuators;
        let lowerIndex = Math.floor(normalizedAngle / step);
        let upperIndex = (lowerIndex + 1) % this.numActuators;

        const lowerAngle = lowerIndex * step;
        const upperAngle = upperIndex * step;

        let angleDiff = upperAngle - lowerAngle;
        if (angleDiff < 0) {
            angleDiff += 360;
        }

        let relAngle = normalizedAngle - lowerAngle;
        if (relAngle < 0) {
            relAngle += 360;
        }

        const weightLower = (angleDiff - relAngle) / angleDiff;
        const weightUpper = relAngle / angleDiff;

        amplitudes[lowerIndex] = radiusFactor * weightLower;
        amplitudes[upperIndex] = radiusFactor * weightUpper;

        return amplitudes;
    }

    sendToMotors(amplitudes) {
        // Send to haptic output if available
        if (this.app && this.app.isHapticReady && this.app.hapticOutput) {
            console.log('Sending motor amplitudes:', amplitudes);

            // Create tactile data (map to tactile channels based on current mapping)
            if (this.app.hapticOutput.channelMapping) {
                const tactileData = new Float32Array(10).fill(0);

                // Map amplitudes to tactile channels using the current mapping
                amplitudes.forEach((amp, outputIndex) => {
                    const tactileIndex = this.app.hapticOutput.channelMapping[outputIndex];
                    if (tactileIndex !== null && tactileIndex !== undefined) {
                        tactileData[tactileIndex] = amp;
                    }
                });

                // Update haptic output with the tactile data
                this.app.hapticOutput.updateTactileData(tactileData);
            }
        }
    }

    createSVG() {
        if (!this.container) return;

        const size = this.circleRadius * 2 + 100;

        // Create SVG element
        this.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        this.svg.setAttribute('width', size);
        this.svg.setAttribute('height', size);
        this.svg.setAttribute('viewBox', `0 0 ${size} ${size}`);
        this.svg.style.cssText = 'overflow: visible; margin: 0 auto;';

        const center = size / 2;

        // Create main circle
        const mainCircle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        mainCircle.setAttribute('cx', center);
        mainCircle.setAttribute('cy', center);
        mainCircle.setAttribute('r', this.circleRadius);
        mainCircle.setAttribute('fill', 'none');
        mainCircle.setAttribute('stroke', '#dee2e6');
        mainCircle.setAttribute('stroke-width', '2');
        this.svg.appendChild(mainCircle);

        // Create actuator points
        this.actuatorPoints = [];
        const rotationOffset = 120; // 120-degree clockwise rotation

        for (let i = 0; i < this.numActuators; i++) {
            const visualAngle = (360 / this.numActuators) * i + rotationOffset;
            const rad = (visualAngle * Math.PI) / 180;
            const ax = this.circleRadius * Math.cos(rad);
            const ay = this.circleRadius * Math.sin(rad);

            const labelOffset = 20;
            const lx = (this.circleRadius + labelOffset) * Math.cos(rad);
            const ly = (this.circleRadius + labelOffset) * Math.sin(rad);

            this.actuatorPoints.push({
                x: ax,
                y: ay,
                labelX: lx,
                labelY: ly
            });

            // Create actuator point circle
            const actuatorCircle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
            actuatorCircle.setAttribute('cx', center + ax);
            actuatorCircle.setAttribute('cy', center + ay);
            actuatorCircle.setAttribute('r', '8');
            actuatorCircle.setAttribute('fill', '#3b82f6');
            actuatorCircle.setAttribute('stroke', '#fff');
            actuatorCircle.setAttribute('stroke-width', '2');
            actuatorCircle.setAttribute('class', 'actuator-point');
            this.svg.appendChild(actuatorCircle);

            // Create label
            const label = document.createElementNS('http://www.w3.org/2000/svg', 'text');
            label.setAttribute('x', center + lx);
            label.setAttribute('y', center + ly);
            label.setAttribute('text-anchor', 'middle');
            label.setAttribute('dominant-baseline', 'middle');
            label.setAttribute('fill', '#1f2937');
            label.setAttribute('font-size', '14px');
            label.setAttribute('font-weight', 'bold');
            label.textContent = i + 1;
            this.svg.appendChild(label);
        }

        // Create trail path element
        this.trailPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        this.trailPath.setAttribute('fill', 'none');
        this.trailPath.setAttribute('stroke', '#ef4444');
        this.trailPath.setAttribute('stroke-width', '2');
        this.trailPath.setAttribute('stroke-opacity', '0.6');
        this.svg.appendChild(this.trailPath);

        // Create current position circle
        this.currentPosCircle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        this.currentPosCircle.setAttribute('r', '4');
        this.currentPosCircle.setAttribute('fill', '#ef4444');
        this.currentPosCircle.style.display = 'none';
        this.svg.appendChild(this.currentPosCircle);

        // Clear container and add SVG
        this.container.innerHTML = '';
        this.container.appendChild(this.svg);
    }

    updateSVG() {
        if (!this.svg || !this.svg.parentElement) return;

        const center = this.circleRadius + 50;

        // Update trail
        if (this.trail.length >= 2) {
            let d = `M ${center + this.trail[0].x} ${center + this.trail[0].y}`;
            for (let i = 1; i < this.trail.length; i++) {
                d += ` L ${center + this.trail[i].x} ${center + this.trail[i].y}`;
            }
            this.trailPath.setAttribute('d', d);
            this.trailPath.style.display = 'block';
        } else {
            this.trailPath.style.display = 'none';
        }

        // Update current position
        if (this.currentMousePos.inside) {
            this.currentPosCircle.setAttribute('cx', center + this.currentMousePos.x);
            this.currentPosCircle.setAttribute('cy', center + this.currentMousePos.y);
            this.currentPosCircle.style.display = 'block';
        } else {
            this.currentPosCircle.style.display = 'none';
        }
    }

    destroy() {
        document.removeEventListener('mousedown', () => { });
        document.removeEventListener('mouseup', () => { });
        document.removeEventListener('mousemove', () => { });
    }
}

// Export
window.MotorTest = MotorTest;

