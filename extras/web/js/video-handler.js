/**
 * Video Handler Module
 * Handles video file upload, audio extraction, and playback
 */

class VideoHandler {
    constructor(wasmLoader) {
        this.wasmLoader = wasmLoader;
        this.currentVideo = null;
        this.videoElement = null;
        this.audioContext = null;
        this.videoAudioBuffer = null;

        // Video library for training/testing
        this.videoLibrary = {
            // Will store: { word: [{ file: File, audio: AudioBuffer, hapticPattern: Float32Array }] }
        };
    }

    /**
     * Initialize audio context for video processing
     */
    async initAudioContext() {
        if (!this.audioContext) {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
        }

        if (this.audioContext.state === 'suspended') {
            await this.audioContext.resume();
        }

        return this.audioContext;
    }

    /**
     * Upload and process video file
     */
    async uploadVideo(file) {
        try {
            console.log(`Processing video: ${file.name}`);

            // Create video element
            const videoElement = document.createElement('video');
            videoElement.src = URL.createObjectURL(file);
            videoElement.preload = 'metadata';

            // Wait for video to load
            await new Promise((resolve, reject) => {
                videoElement.onloadedmetadata = resolve;
                videoElement.onerror = reject;
            });

            console.log(`Video loaded: ${videoElement.duration.toFixed(2)}s`);

            // Extract audio
            const audioBuffer = await this.extractAudioFromVideo(videoElement);

            // Process through tactile processor
            const hapticPattern = await this.generateHapticPattern(audioBuffer);

            this.currentVideo = {
                file: file,
                videoElement: videoElement,
                audioBuffer: audioBuffer,
                hapticPattern: hapticPattern,
                duration: videoElement.duration
            };

            console.log(`Video processed successfully: ${hapticPattern.length} frames`);

            return this.currentVideo;

        } catch (error) {
            console.error('Error uploading video:', error);
            throw error;
        }
    }

    /**
     * Extract audio from video element
     */
    async extractAudioFromVideo(videoElement) {
        await this.initAudioContext();

        // Create a MediaElementSource
        const source = this.audioContext.createMediaElementSource(videoElement);

        // Create a destination for capturing audio
        const destination = this.audioContext.createMediaStreamDestination();
        source.connect(destination);

        // Use MediaRecorder to capture audio
        const mediaRecorder = new MediaRecorder(destination.stream);
        const audioChunks = [];

        mediaRecorder.ondataavailable = (event) => {
            if (event.data.size > 0) {
                audioChunks.push(event.data);
            }
        };

        // Play video to capture audio
        videoElement.muted = true;
        videoElement.currentTime = 0;

        return new Promise((resolve, reject) => {
            mediaRecorder.onstop = async () => {
                try {
                    const audioBlob = new Blob(audioChunks, { type: 'audio/webm' });
                    const arrayBuffer = await audioBlob.arrayBuffer();
                    const audioBuffer = await this.audioContext.decodeAudioData(arrayBuffer);

                    // Disconnect source
                    source.disconnect();

                    resolve(audioBuffer);
                } catch (error) {
                    reject(error);
                }
            };

            mediaRecorder.onerror = reject;
            videoElement.onerror = reject;

            videoElement.onended = () => {
                mediaRecorder.stop();
                videoElement.pause();
                videoElement.currentTime = 0;
            };

            mediaRecorder.start();
            videoElement.play();
        });
    }

    /**
     * Alternative: Extract audio directly using Web Audio API
     * More reliable for most browsers
     */
    async extractAudioDirect(videoFile) {
        await this.initAudioContext();

        try {
            // Read file as ArrayBuffer
            const arrayBuffer = await videoFile.arrayBuffer();

            // Decode audio from video file
            // Note: This works for many video formats but not all
            const audioBuffer = await this.audioContext.decodeAudioData(arrayBuffer);

            console.log(`Extracted audio: ${audioBuffer.duration.toFixed(2)}s, ${audioBuffer.sampleRate}Hz`);

            return audioBuffer;
        } catch (error) {
            console.warn('Direct audio extraction failed, trying alternative method:', error);
            throw error;
        }
    }

    /**
     * Generate haptic pattern from audio buffer
     */
    async generateHapticPattern(audioBuffer) {
        if (!this.wasmLoader || !this.wasmLoader.isReady) {
            throw new Error('WASM processor not ready');
        }

        // Get audio data (convert to mono if stereo)
        const audioData = audioBuffer.numberOfChannels > 1
            ? this.convertToMono(audioBuffer)
            : audioBuffer.getChannelData(0);

        // Resample to processor sample rate if needed
        const processorSampleRate = this.wasmLoader.functions.TactileGetSampleRate();
        let processedAudio = audioData;

        if (audioBuffer.sampleRate !== processorSampleRate) {
            console.log(`Resampling from ${audioBuffer.sampleRate}Hz to ${processorSampleRate}Hz`);
            processedAudio = this.resampleAudio(audioData, audioBuffer.sampleRate, processorSampleRate);
        }

        // Process in chunks
        const chunkSize = this.wasmLoader.functions.TactileGetChunkSize();
        const numTactors = this.wasmLoader.functions.TactileGetNumTactors();
        const hapticFrames = [];

        for (let i = 0; i < processedAudio.length; i += chunkSize) {
            const chunk = processedAudio.slice(i, i + chunkSize);

            // Pad last chunk if needed
            if (chunk.length < chunkSize) {
                const paddedChunk = new Float32Array(chunkSize);
                paddedChunk.set(chunk);
                this.wasmLoader.processSamples(paddedChunk);
            } else {
                this.wasmLoader.processSamples(chunk);
            }

            // Get tactile output
            const tactileOutput = this.wasmLoader.getTactileOutput();
            const numFrames = this.wasmLoader.functions.TactileGetNumOutputFrames();

            // Store each frame
            for (let f = 0; f < numFrames; f++) {
                const frame = new Float32Array(numTactors);
                for (let c = 0; c < numTactors; c++) {
                    frame[c] = tactileOutput[f * numTactors + c];
                }
                hapticFrames.push(frame);
            }
        }

        console.log(`Generated ${hapticFrames.length} haptic frames`);

        return hapticFrames;
    }

    /**
     * Convert stereo audio to mono
     */
    convertToMono(audioBuffer) {
        const channels = [];
        for (let i = 0; i < audioBuffer.numberOfChannels; i++) {
            channels.push(audioBuffer.getChannelData(i));
        }

        const monoData = new Float32Array(channels[0].length);
        for (let i = 0; i < monoData.length; i++) {
            let sum = 0;
            for (let c = 0; c < channels.length; c++) {
                sum += channels[c][i];
            }
            monoData[i] = sum / channels.length;
        }

        return monoData;
    }

    /**
     * Simple linear resampling
     */
    resampleAudio(audioData, fromRate, toRate) {
        const ratio = toRate / fromRate;
        const newLength = Math.floor(audioData.length * ratio);
        const resampled = new Float32Array(newLength);

        for (let i = 0; i < newLength; i++) {
            const srcIndex = i / ratio;
            const srcIndexFloor = Math.floor(srcIndex);
            const srcIndexCeil = Math.min(srcIndexFloor + 1, audioData.length - 1);
            const fraction = srcIndex - srcIndexFloor;

            // Linear interpolation
            resampled[i] = audioData[srcIndexFloor] * (1 - fraction) +
                audioData[srcIndexCeil] * fraction;
        }

        return resampled;
    }

    /**
     * Add video to library for training/testing
     */
    addToLibrary(word, videoData) {
        if (!this.videoLibrary[word]) {
            this.videoLibrary[word] = [];
        }

        this.videoLibrary[word].push(videoData);
        console.log(`Added video to library: ${word} (${this.videoLibrary[word].length} total)`);
    }

    /**
     * Get random video from library
     */
    getRandomVideo(word) {
        if (!this.videoLibrary[word] || this.videoLibrary[word].length === 0) {
            return null;
        }

        const videos = this.videoLibrary[word];
        const randomIndex = Math.floor(Math.random() * videos.length);
        return videos[randomIndex];
    }

    /**
     * Get all words in library
     */
    getWords() {
        return Object.keys(this.videoLibrary);
    }

    /**
     * Play video with synchronized haptics
     */
    async playSynchronized(videoData, onHapticFrame) {
        if (!videoData || !videoData.videoElement || !videoData.hapticPattern) {
            throw new Error('Invalid video data');
        }

        const video = videoData.videoElement;
        const pattern = videoData.hapticPattern;
        const duration = videoData.duration;

        const frameDuration = duration / pattern.length;

        // Reset video
        video.currentTime = 0;
        video.muted = false;

        // Start playback
        await video.play();

        // Synchronized haptic playback
        let frameIndex = 0;
        const startTime = performance.now();

        const playbackLoop = () => {
            if (video.paused || video.ended) {
                return;
            }

            const elapsed = (performance.now() - startTime) / 1000;
            frameIndex = Math.floor(elapsed / frameDuration);

            if (frameIndex < pattern.length && onHapticFrame) {
                onHapticFrame(pattern[frameIndex], frameIndex);
            }

            requestAnimationFrame(playbackLoop);
        };

        requestAnimationFrame(playbackLoop);
    }

    /**
     * Clear current video
     */
    clear() {
        if (this.currentVideo && this.currentVideo.videoElement) {
            URL.revokeObjectURL(this.currentVideo.videoElement.src);
        }
        this.currentVideo = null;
    }
}

// Export
window.VideoHandler = VideoHandler;


