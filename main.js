import * as THREE from 'three';
import VMCore from './VMCore.js';
import SceneManager from './SceneManager.js';

const ui = {
    startButton: document.getElementById('startButton'),
    uploadButton: document.getElementById('upload'),
    loader: document.getElementById('loader'),
    infoText: document.getElementById('info-text'),
};

let sceneManager, vmCore;
let lastUpdateTime = 0;

function showLoader(visible) {
    ui.loader.style.display = visible ? 'inline-block' : 'none';
}

async function main() {
    const canvas = document.getElementById('output_canvas');
    const video = document.getElementById('webcam');

    sceneManager = new SceneManager(canvas);
    vmCore = new VMCore(video);

    ui.startButton.onclick = async () => {
        showLoader(true);
        ui.infoText.textContent = "Initializing camera and pose detection model...";
        try {
            await vmCore.initialize();
            ui.startButton.style.display = 'none';
            ui.infoText.textContent = "Initialization complete. Look at the camera!";
            lastUpdateTime = performance.now();
            animate();
        } catch (error) {
            console.error("Initialization failed:", error);
            ui.infoText.textContent = `Error: ${error.message}. Please check camera permissions.`;
        } finally {
            showLoader(false);
        }
    };

    ui.uploadButton.onchange = (event) => {
        const file = event.target.files[0];
        if (file) {
            const url = URL.createObjectURL(file);
            showLoader(true);
            ui.infoText.textContent = "Loading model...";
            sceneManager.loadModel(url, () => {
                showLoader(false);
                ui.infoText.textContent = "Model loaded successfully.";
            }, (error) => {
                showLoader(false);
                ui.infoText.textContent = `Error loading model: ${error}`;
                console.error(error);
            });
        }
    };

    window.addEventListener('resize', () => {
        sceneManager.onWindowResize();
    });

    showLoader(true);
    ui.infoText.textContent = "Loading default model...";
    sceneManager.createDefaultAvatar(() => {
        showLoader(false);
        ui.infoText.textContent = "Ready. Click 'Start Webcam' to begin.";
    });
}

function animate() {
    requestAnimationFrame(animate);

    const now = performance.now();
    const deltaTime = (now - lastUpdateTime) / 1000;
    lastUpdateTime = now;

    const pose = vmCore.getPose();
    if (pose && sceneManager.isReady()) {
        sceneManager.update(pose, deltaTime);
    }
    
    sceneManager.render();
}

main();

