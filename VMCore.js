import { PoseLandmarker, FilesetResolver } from "@mediapipe/tasks-vision";

export default class VMCore {
    constructor(videoElement) {
        this.video = videoElement;
        this.poseLandmarker = null;
        this.lastPose = null;
        this.runningMode = "VIDEO";
    }

    async initialize() {
        const vision = await FilesetResolver.forVisionTasks(
            "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.12/wasm"
        );
        this.poseLandmarker = await PoseLandmarker.createFromOptions(vision, {
            baseOptions: {
                modelAssetPath: `https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task`,
                delegate: "GPU",
            },
            runningMode: this.runningMode,
            numPoses: 1,
            outputSegmentationMasks: false,
        });

        await this.setupWebcam();
        this.startPredictionLoop();
    }

    async setupWebcam() {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            throw new Error("getUserMedia() is not supported by your browser");
        }
        const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720 } });
        this.video.srcObject = stream;
        return new Promise((resolve) => {
            this.video.onloadedmetadata = () => {
                this.video.play();
                resolve();
            };
        });
    }

    startPredictionLoop() {
        const predict = () => {
            if (this.video.readyState < 2) {
                requestAnimationFrame(predict);
                return;
            }
            
            const startTimeMs = performance.now();
            if (this.poseLandmarker) {
                this.poseLandmarker.detectForVideo(this.video, startTimeMs, (result) => {
                    if (result.worldLandmarks && result.worldLandmarks.length > 0) {
                        this.lastPose = result.worldLandmarks[0];
                    }
                });
            }
            requestAnimationFrame(predict);
        };
        predict();
    }

    getPose() {
        return this.lastPose;
    }
}

