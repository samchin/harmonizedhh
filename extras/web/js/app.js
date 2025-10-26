/**
 * Main Application - Enhanced with Phase 3 features
 * Video processing, training, and testing modes
 */

class App {
    constructor() {
        this.wasmLoader = window.wasmLoader;
        this.audioEngine = null;
        this.visualization = null;
        this.videoHandler = null;
        this.advancedVisualization = null;
        this.hapticOutput = null;

        this.isInitialized = false;
        this.isProcessorReady = false;
        this.isHapticReady = false;

        // Testing state
        this.testState = {
            total: 0,
            correct: 0,
            currentTest: null,
            results: []
        };

        // UI elements
        this.elements = {};
    }

    /**
     * Initialize the application
     */
    async init() {
        console.log('Initializing enhanced application...');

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

        // Initialize video handler
        this.videoHandler = new VideoHandler(this.wasmLoader);

        // Initialize haptic output
        this.hapticOutput = new HapticOutput();

        // Check for 8-channel USB device
        await this.checkHapticDevice();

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
     * Populate output device dropdown
     */
    async checkHapticDevice() {
        try {
            const result = await HapticOutput.getAllOutputDevices();

            if (!result.success) {
                this.elements.outputDeviceSelect.innerHTML = '<option value="">Error loading devices</option>';
                this.elements.hapticDeviceStatus.textContent = `Error: ${result.error}`;
                this.elements.hapticDeviceStatus.className = 'text-danger small';
                return;
            }

            if (result.devices.length === 0) {
                this.elements.outputDeviceSelect.innerHTML = '<option value="">No output devices found</option>';
                this.elements.hapticDeviceStatus.textContent = 'No audio output devices found';
                this.elements.hapticDeviceStatus.className = 'text-warning small';
                return;
            }

            // Populate dropdown
            this.elements.outputDeviceSelect.innerHTML = '';

            let defaultDeviceId = null;

            result.devices.forEach((device, index) => {
                const option = document.createElement('option');
                option.value = device.id;

                // Add indicator for USB devices
                const prefix = device.isUSB ? '🎵 ' : '';
                option.textContent = `${prefix}${device.label}`;

                this.elements.outputDeviceSelect.appendChild(option);

                // Select first USB device as default
                if (device.isUSB && !defaultDeviceId) {
                    defaultDeviceId = device.id;
                    option.selected = true;
                }
            });

            // If no USB device, select first one
            if (!defaultDeviceId && result.devices.length > 0) {
                defaultDeviceId = result.devices[0].id;
                this.elements.outputDeviceSelect.selectedIndex = 0;
            }

            // Set default device
            if (defaultDeviceId) {
                this.hapticOutput.setOutputDevice(defaultDeviceId);
                const selectedDevice = result.devices.find(d => d.id === defaultDeviceId);

                if (selectedDevice && selectedDevice.isUSB) {
                    this.elements.hapticDeviceStatus.textContent = `✓ USB device selected: ${selectedDevice.label}`;
                    this.elements.hapticDeviceStatus.className = 'text-success small';
                } else {
                    this.elements.hapticDeviceStatus.textContent = `Device selected: ${selectedDevice?.label || 'Unknown'}`;
                    this.elements.hapticDeviceStatus.className = 'text-info small';
                }

                this.elements.initHapticBtn.disabled = false;
            }

            console.log(`Found ${result.devices.length} output devices`);
            result.devices.forEach(d => {
                console.log(`  ${d.isUSB ? '[USB]' : '[Other]'} ${d.label}`);
            });

        } catch (error) {
            console.error('Error checking haptic device:', error);
            this.elements.outputDeviceSelect.innerHTML = '<option value="">Error</option>';
            this.elements.hapticDeviceStatus.textContent = `Error: ${error.message}`;
            this.elements.hapticDeviceStatus.className = 'text-danger small';
        }
    }

    /**
     * Handle output device selection change
     */
    handleOutputDeviceChange() {
        const selectedId = this.elements.outputDeviceSelect.value;
        if (!selectedId) return;

        this.hapticOutput.setOutputDevice(selectedId);

        const selectedLabel = this.elements.outputDeviceSelect.options[this.elements.outputDeviceSelect.selectedIndex].text;
        const isUSB = selectedLabel.includes('🎵');

        if (isUSB) {
            this.elements.hapticDeviceStatus.textContent = `✓ USB device selected`;
            this.elements.hapticDeviceStatus.className = 'text-success small';
        } else {
            this.elements.hapticDeviceStatus.textContent = `Device selected (may not be 8-channel)`;
            this.elements.hapticDeviceStatus.className = 'text-warning small';
        }

        console.log(`Output device changed to: ${selectedLabel.replace('🎵 ', '')}`);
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

            // Basic buttons
            initBtn: document.getElementById('init-btn'),
            initHapticBtn: document.getElementById('init-haptic-btn'),
            resetBtn: document.getElementById('reset-btn'),
            micStartBtn: document.getElementById('mic-start-btn'),
            micStopBtn: document.getElementById('mic-stop-btn'),
            clearConsoleBtn: document.getElementById('clear-console-btn'),

            // Haptic device info
            outputDeviceSelect: document.getElementById('output-device-select'),
            hapticDeviceStatus: document.getElementById('haptic-device-status'),
            hapticDeviceDetails: document.getElementById('haptic-device-details'),
            hapticDeviceChannels: document.getElementById('haptic-device-channels'),
            hapticCarrierFreq: document.getElementById('haptic-carrier-freq'),

            // Inputs
            sampleRateInput: document.getElementById('sample-rate-input'),
            chunkSizeInput: document.getElementById('chunk-size-input'),
            decimationInput: document.getElementById('decimation-input'),
            microphoneSelect: document.getElementById('microphone-select'),

            // Audio
            testAudio: document.getElementById('test-audio'),

            // Video elements
            videoUpload: document.getElementById('video-upload'),
            videoWord: document.getElementById('video-word'),
            processVideoBtn: document.getElementById('process-video-btn'),
            addToLibraryBtn: document.getElementById('add-to-library-btn'),
            videoInfo: document.getElementById('video-info'),
            videoDuration: document.getElementById('video-duration'),
            videoFrames: document.getElementById('video-frames'),
            videoStatus: document.getElementById('video-status'),
            videoLibraryList: document.getElementById('video-library-list'),
            videoPlayer: document.getElementById('video-player'),

            // Training elements
            trainingWordSelect: document.getElementById('training-word-select'),
            trainVideoAudioHaptics: document.getElementById('train-video-audio-haptics'),
            trainVideoHaptics: document.getElementById('train-video-haptics'),
            trainHapticsOnly: document.getElementById('train-haptics-only'),
            randomVideoToggle: document.getElementById('random-video-toggle'),
            quickWordButtons: document.getElementById('quick-word-buttons'),
            trainingVideoPlayer: document.getElementById('training-video-player'),

            // Testing elements
            testRandomVideos: document.getElementById('test-random-videos'),
            testCurrent: document.getElementById('test-current'),
            testWords: document.getElementById('test-words'),
            playTestBtn: document.getElementById('play-test-btn'),
            testAnswer: document.getElementById('test-answer'),
            testAnswerSelect: document.getElementById('test-answer-select'),
            submitAnswerBtn: document.getElementById('submit-answer-btn'),
            testResult: document.getElementById('test-result'),
            startTestBtn: document.getElementById('start-test-btn'),
            testTotal: document.getElementById('test-total'),
            testCorrect: document.getElementById('test-correct'),
            testAccuracy: document.getElementById('test-accuracy'),
            exportResultsBtn: document.getElementById('export-results-btn'),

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

        // Initialize haptic output button
        this.elements.initHapticBtn.onclick = () => this.initializeHapticOutput();

        // Output device selection
        this.elements.outputDeviceSelect.onchange = () => this.handleOutputDeviceChange();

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

        // Video upload
        this.elements.videoUpload.onchange = (e) => this.handleVideoSelection(e);
        this.elements.processVideoBtn.onclick = () => this.processVideo();
        this.elements.addToLibraryBtn.onclick = () => this.addVideoToLibrary();

        // Training
        this.elements.trainVideoAudioHaptics.onclick = () => this.startTraining('video-audio-haptics');
        this.elements.trainVideoHaptics.onclick = () => this.startTraining('video-haptics');
        this.elements.trainHapticsOnly.onclick = () => this.startTraining('haptics-only');

        // Testing
        this.elements.startTestBtn.onclick = () => this.startNewTest();
        this.elements.playTestBtn.onclick = () => this.playTestSequence();
        this.elements.submitAnswerBtn.onclick = () => this.submitTestAnswer();
        this.elements.exportResultsBtn.onclick = () => this.exportTestResults();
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

            // Initialize advanced visualization
            this.advancedVisualization = new AdvancedVisualization(this.wasmLoader);
            this.advancedVisualization.init();
            this.advancedVisualization.startAnimation();

            this.updateStatus('ready', 'Processor Ready');
            console.log('Processor initialized successfully');

        } catch (error) {
            console.error('Failed to initialize processor:', error);
            this.updateStatus('error', 'Init Failed');
        }
    }

    /**
     * Initialize haptic output
     */
    async initializeHapticOutput() {
        if (!this.isProcessorReady) {
            alert('Please initialize the processor first');
            return;
        }

        const selectedDeviceId = this.elements.outputDeviceSelect.value;
        if (!selectedDeviceId) {
            alert('Please select an output device first');
            return;
        }

        try {
            console.log('Initializing haptic output...');
            this.elements.initHapticBtn.disabled = true;
            this.elements.hapticDeviceStatus.textContent = 'Initializing...';
            this.elements.hapticDeviceStatus.className = 'text-warning small';

            // Initialize haptic output with selected device
            await this.hapticOutput.initialize(selectedDeviceId);

            // Start audio output
            await this.hapticOutput.start();

            // Update UI
            const selectedLabel = this.elements.outputDeviceSelect.options[this.elements.outputDeviceSelect.selectedIndex].text.replace('🎵 ', '');
            this.elements.hapticDeviceChannels.textContent = this.hapticOutput.channels;
            this.elements.hapticCarrierFreq.textContent = this.hapticOutput.carrierFreq;
            this.elements.hapticDeviceDetails.style.display = 'block';
            this.elements.hapticDeviceStatus.textContent = `✓ Haptic output running: ${selectedLabel}`;
            this.elements.hapticDeviceStatus.className = 'text-success small';

            this.isHapticReady = true;
            console.log('Haptic output initialized successfully');

        } catch (error) {
            console.error('Failed to initialize haptic output:', error);
            this.elements.hapticDeviceStatus.textContent = `✗ Error: ${error.message}`;
            this.elements.hapticDeviceStatus.className = 'text-danger small';
            this.elements.initHapticBtn.disabled = false;

            let errorMsg = `Failed to initialize haptic output:\n${error.message}`;
            if (error.message.includes('setSinkId')) {
                errorMsg += '\n\nNote: Your browser may not support selecting specific output devices.';
            }
            alert(errorMsg);
        }
    }

    /**
     * Reset the processor
     */
    resetProcessor() {
        try {
            this.wasmLoader.reset();
            this.visualization.clearWaveform();
            if (this.advancedVisualization) {
                this.advancedVisualization.clearAll();
            }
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
        // Update basic volume meters
        this.visualization.updateVolumeMeters(data.volumeMeters);

        // Update waveform
        this.visualization.addWaveformData(data.input);

        // Send to haptic output device if ready
        if (this.isHapticReady && this.hapticOutput) {
            this.hapticOutput.updateTactileData(data.volumeMeters);
        }

        // Update advanced visualizations if available
        if (this.advancedVisualization) {
            // Update vowel space
            this.advancedVisualization.updateVowelSpace(data.vowelCoord);

            // Update tactile plot
            this.advancedVisualization.updateTactile(data.volumeMeters);

            // TODO: Get enveloper and frontend outputs from WASM
            // this.advancedVisualization.updateEnveloper(enveloperOutput);
            // this.advancedVisualization.updateSpectrogram(frontendOutput);
        }
    }

    /**
     * Handle video file selection
     */
    handleVideoSelection(event) {
        const file = event.target.files[0];
        if (file) {
            this.elements.processVideoBtn.disabled = false;
            console.log(`Video selected: ${file.name}`);
        }
    }

    /**
     * Process video file
     */
    async processVideo() {
        if (!this.isProcessorReady) {
            alert('Please initialize the processor first');
            return;
        }

        const file = this.elements.videoUpload.files[0];
        if (!file) {
            alert('Please select a video file');
            return;
        }

        this.elements.processVideoBtn.disabled = true;
        this.elements.videoStatus.textContent = 'Processing...';
        this.elements.videoInfo.style.display = 'block';

        try {
            const videoData = await this.videoHandler.uploadVideo(file);

            // Update UI
            this.elements.videoDuration.textContent = videoData.duration.toFixed(2);
            this.elements.videoFrames.textContent = videoData.hapticPattern.length;
            this.elements.videoStatus.textContent = 'Ready';
            this.elements.addToLibraryBtn.disabled = false;

            // Show video player
            this.elements.videoPlayer.src = videoData.videoElement.src;
            this.elements.videoPlayer.style.display = 'block';

            console.log('Video processed successfully');

        } catch (error) {
            console.error('Error processing video:', error);
            this.elements.videoStatus.textContent = 'Error';
            alert('Failed to process video. Please try another file.');
        } finally {
            this.elements.processVideoBtn.disabled = false;
        }
    }

    /**
     * Add video to library
     */
    addVideoToLibrary() {
        const word = this.elements.videoWord.value.trim().toLowerCase();
        if (!word) {
            alert('Please enter a word label for this video');
            return;
        }

        if (!this.videoHandler.currentVideo) {
            alert('Please process a video first');
            return;
        }

        this.videoHandler.addToLibrary(word, this.videoHandler.currentVideo);

        // Update library list
        this.updateVideoLibraryList();

        // Update training dropdown
        this.updateTrainingWordList();

        // Clear form
        this.elements.videoWord.value = '';
        this.elements.videoUpload.value = '';
        this.elements.processVideoBtn.disabled = true;
        this.elements.addToLibraryBtn.disabled = true;
        this.elements.videoInfo.style.display = 'none';
        this.elements.videoPlayer.style.display = 'none';

        alert(`Video added to library for word: "${word}"`);
    }

    /**
     * Update video library list
     */
    updateVideoLibraryList() {
        const words = this.videoHandler.getWords();

        if (words.length === 0) {
            this.elements.videoLibraryList.innerHTML = '<div class="list-group-item text-muted">No videos in library yet</div>';
            return;
        }

        let html = '';
        words.forEach(word => {
            const videos = this.videoHandler.videoLibrary[word];
            html += `
                <div class="list-group-item">
                    <strong>${word}</strong>
                    <span class="badge bg-primary float-end">${videos.length} video${videos.length > 1 ? 's' : ''}</span>
                </div>
            `;
        });

        this.elements.videoLibraryList.innerHTML = html;
    }

    /**
     * Update training word list
     */
    updateTrainingWordList() {
        const words = this.videoHandler.getWords();

        if (words.length === 0) {
            this.elements.trainingWordSelect.innerHTML = '<option value="">-- No words available --</option>';
            this.elements.quickWordButtons.innerHTML = '<p class="text-muted">Add videos to library first</p>';
            return;
        }

        // Update dropdown
        let optionsHtml = '<option value="">-- Select a word --</option>';
        words.forEach(word => {
            optionsHtml += `<option value="${word}">${word}</option>`;
        });
        this.elements.trainingWordSelect.innerHTML = optionsHtml;

        // Update quick buttons
        let buttonsHtml = '';
        words.forEach(word => {
            buttonsHtml += `<button class="btn btn-outline-primary" onclick="app.quickTrainWord('${word}')">${word}</button>`;
        });
        this.elements.quickWordButtons.innerHTML = buttonsHtml;
    }

    /**
     * Quick train word (haptics only)
     */
    async quickTrainWord(word) {
        const videoData = this.videoHandler.getRandomVideo(word);
        if (!videoData) {
            alert(`No videos found for: ${word}`);
            return;
        }

        try {
            await this.videoHandler.playSynchronized(videoData, (frame, index) => {
                // Send haptic frame to audio output
                if (this.audioEngine && this.audioEngine.audioOutput) {
                    // TODO: Implement haptic output
                    this.visualization.updateVolumeMeters(frame);
                }
            });
        } catch (error) {
            console.error('Error playing haptics:', error);
        }
    }

    /**
     * Start training with selected mode
     */
    async startTraining(mode) {
        const word = this.elements.trainingWordSelect.value;
        if (!word) {
            alert('Please select a word');
            return;
        }

        const useRandom = this.elements.randomVideoToggle.checked;
        const videoData = this.videoHandler.getRandomVideo(word);

        if (!videoData) {
            alert(`No videos found for: ${word}`);
            return;
        }

        try {
            switch (mode) {
                case 'video-audio-haptics':
                    // Play video with audio and haptics
                    this.elements.trainingVideoPlayer.src = videoData.videoElement.src;
                    this.elements.trainingVideoPlayer.style.display = 'block';
                    this.elements.trainingVideoPlayer.muted = false;
                    await this.elements.trainingVideoPlayer.play();

                    // Synchronize haptics
                    await this.videoHandler.playSynchronized(videoData, (frame) => {
                        this.visualization.updateVolumeMeters(frame);
                    });
                    break;

                case 'video-haptics':
                    // Play video muted with haptics
                    this.elements.trainingVideoPlayer.src = videoData.videoElement.src;
                    this.elements.trainingVideoPlayer.style.display = 'block';
                    this.elements.trainingVideoPlayer.muted = true;
                    await this.elements.trainingVideoPlayer.play();

                    await this.videoHandler.playSynchronized(videoData, (frame) => {
                        this.visualization.updateVolumeMeters(frame);
                    });
                    break;

                case 'haptics-only':
                    // Play only haptics
                    await this.videoHandler.playSynchronized(videoData, (frame) => {
                        this.visualization.updateVolumeMeters(frame);
                    });
                    break;
            }
        } catch (error) {
            console.error('Training error:', error);
            alert('Error during training');
        }
    }

    /**
     * Start new test
     */
    startNewTest() {
        const words = this.videoHandler.getWords();
        if (words.length < 2) {
            alert('Need at least 2 words in library for testing');
            return;
        }

        // Select two random words
        const shuffled = words.sort(() => Math.random() - 0.5);
        const word1 = shuffled[0];
        const word2 = shuffled[1];

        // Randomize order
        const order = Math.random() < 0.5 ? [word1, word2] : [word2, word1];

        this.testState.currentTest = {
            word1: word1,
            word2: word2,
            order: order,
            correctAnswer: order[1]  // Second word is correct
        };

        // Update UI
        this.elements.testWords.textContent = `${word1} and ${word2}`;
        this.elements.testCurrent.style.display = 'block';
        this.elements.testAnswer.style.display = 'block';
        this.elements.testResult.style.display = 'none';

        // Populate answer options
        const options = [word1, word2].sort(() => Math.random() - 0.5);
        let optionsHtml = '<option value="">-- Select answer --</option>';
        options.forEach(word => {
            optionsHtml += `<option value="${word}">${word}</option>`;
        });
        this.elements.testAnswerSelect.innerHTML = optionsHtml;

        console.log('New test created:', this.testState.currentTest);
    }

    /**
     * Play test sequence
     */
    async playTestSequence() {
        if (!this.testState.currentTest) {
            alert('Please start a new test first');
            return;
        }

        const { order } = this.testState.currentTest;
        const useRandom = this.elements.testRandomVideos.checked;

        try {
            // Play first word
            const video1 = this.videoHandler.getRandomVideo(order[0]);
            if (video1) {
                await this.videoHandler.playSynchronized(video1, (frame) => {
                    this.visualization.updateVolumeMeters(frame);
                });
            }

            // Wait 1 second
            await new Promise(resolve => setTimeout(resolve, 1000));

            // Play second word
            const video2 = this.videoHandler.getRandomVideo(order[1]);
            if (video2) {
                await this.videoHandler.playSynchronized(video2, (frame) => {
                    this.visualization.updateVolumeMeters(frame);
                });
            }

            console.log('Test sequence completed');
        } catch (error) {
            console.error('Error playing test sequence:', error);
        }
    }

    /**
     * Submit test answer
     */
    submitTestAnswer() {
        if (!this.testState.currentTest) {
            alert('No active test');
            return;
        }

        const answer = this.elements.testAnswerSelect.value;
        if (!answer) {
            alert('Please select an answer');
            return;
        }

        const correct = answer === this.testState.currentTest.correctAnswer;

        // Update statistics
        this.testState.total++;
        if (correct) {
            this.testState.correct++;
        }

        // Store result
        this.testState.results.push({
            word1: this.testState.currentTest.word1,
            word2: this.testState.currentTest.word2,
            order: this.testState.currentTest.order,
            answer: answer,
            correct: correct,
            timestamp: new Date().toISOString()
        });

        // Update UI
        this.elements.testTotal.textContent = this.testState.total;
        this.elements.testCorrect.textContent = this.testState.correct;
        this.elements.testAccuracy.textContent =
            `${((this.testState.correct / this.testState.total) * 100).toFixed(1)}%`;

        // Show result
        const resultHtml = correct
            ? `<div class="alert alert-success">✓ Correct! "${this.testState.currentTest.correctAnswer}" came second.</div>`
            : `<div class="alert alert-danger">✗ Incorrect. "${this.testState.currentTest.correctAnswer}" came second, you answered "${answer}".</div>`;

        this.elements.testResult.innerHTML = resultHtml;
        this.elements.testResult.style.display = 'block';

        // Hide current test
        this.elements.testCurrent.style.display = 'none';
        this.elements.testAnswer.style.display = 'none';
    }

    /**
     * Export test results
     */
    exportTestResults() {
        if (this.testState.results.length === 0) {
            alert('No test results to export');
            return;
        }

        const data = {
            summary: {
                total: this.testState.total,
                correct: this.testState.correct,
                accuracy: (this.testState.correct / this.testState.total) * 100
            },
            results: this.testState.results
        };

        const json = JSON.stringify(data, null, 2);
        const blob = new Blob([json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);

        const a = document.createElement('a');
        a.href = url;
        a.download = `test-results-${new Date().toISOString()}.json`;
        a.click();

        URL.revokeObjectURL(url);

        console.log('Test results exported');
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

