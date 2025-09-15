import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import Retargeter from './Retargeter.js';
import { createTpose } from './TposeHelper.js';

export default class SceneManager {
    constructor(canvas) {
        this.canvas = canvas;
        this.retargeter = new Retargeter();

        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x333333);
        this.scene.fog = new THREE.Fog(0x333333, 10, 30);

        this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
        this.camera.position.set(0, 1.5, 3);
        
        this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(window.devicePixelRatio);
        this.renderer.shadowMap.enabled = true;

        this.controls = new OrbitControls(this.camera, this.renderer.domElement);
        this.controls.target.set(0, 1, 0);
        this.controls.update();

        this.currentAvatar = null;
        this.ready = false;

        this._setupLights();
        this._setupGround();
    }

    _setupLights() {
        const hemiLight = new THREE.HemisphereLight(0xffffff, 0x444444, 2);
        hemiLight.position.set(0, 20, 0);
        this.scene.add(hemiLight);

        const dirLight = new THREE.DirectionalLight(0xffffff, 3);
        dirLight.position.set(3, 10, 10);
        dirLight.castShadow = true;
        dirLight.shadow.camera.top = 4;
        dirLight.shadow.camera.bottom = -4;
        dirLight.shadow.camera.left = -4;
        dirLight.shadow.camera.right = 4;
        dirLight.shadow.camera.near = 0.1;
        dirLight.shadow.camera.far = 40;
        this.scene.add(dirLight);
    }

    _setupGround() {
        const ground = new THREE.Mesh(
            new THREE.PlaneGeometry(100, 100),
            new THREE.MeshStandardMaterial({ color: 0x444444, roughness: 0.8, metalness: 0.2 })
        );
        ground.rotation.x = -Math.PI / 2;
        ground.receiveShadow = true;
        this.scene.add(ground);
    }

    createDefaultAvatar(onLoad) {
        const { model, rig } = createTpose();
        this._setupAvatar(model, rig);
        if (onLoad) onLoad();
    }

    loadModel(url, onLoad, onError) {
        const loader = new GLTFLoader();
        loader.load(url, (gltf) => {
            const model = gltf.scene;
            let rig = null;

            model.traverse((o) => {
                if (o.isSkinnedMesh) {
                    o.castShadow = true;
                    if (!rig) rig = o;
                }
            });

            if (!rig) {
                if (onError) onError("Could not find a rigged mesh in the model.");
                return;
            }
            
            this._setupAvatar(model, rig);
            if (onLoad) onLoad();
        }, undefined, onError);
    }

    _setupAvatar(model, rig) {
        if (this.currentAvatar) {
            this.scene.remove(this.currentAvatar.model);
        }

        const modelHeight = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3()).y;
        const scale = 1.8 / modelHeight; // Target height of 1.8m
        model.scale.set(scale, scale, scale);
        
        this.scene.add(model);
        this.currentAvatar = { model, rig };
        this.retargeter.setTpose(rig);
        this.ready = true;
    }

    update(pose) {
        if (this.currentAvatar && this.ready) {
            this.retargeter.retarget(this.currentAvatar.rig, pose);
        }
    }

    onWindowResize() {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
    }

    render() {
        this.renderer.render(this.scene, this.camera);
    }

    isReady() {
        return this.ready;
    }
}

