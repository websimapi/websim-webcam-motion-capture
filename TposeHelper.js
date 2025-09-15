import * as THREE from 'three';

// This file creates a simple stick-figure avatar to use as a default
// It's manually rigged.

const BONE_NAMES = [
    'Hips', 'Spine', 'Neck', 'Head',
    'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand',
    'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand',
    'LeftUpLeg', 'LeftLeg', 'LeftFoot',
    'RightUpLeg', 'RightLeg', 'RightFoot'
];

export function createTpose() {
    const bones = [];
    const bone = (name, parent, position) => {
        const b = new THREE.Bone();
        b.name = name;
        if (parent) parent.add(b);
        b.position.copy(position);
        bones.push(b);
        return b;
    };

    // Create bones
    const hips = bone('Hips', null, new THREE.Vector3(0, 0, 0));
    const spine = bone('Spine', hips, new THREE.Vector3(0, 0.2, 0));
    const neck = bone('Neck', spine, new THREE.Vector3(0, 0.4, 0));
    bone('Head', neck, new THREE.Vector3(0, 0.2, 0));

    // Arms
    const leftShoulder = bone('LeftShoulder', spine, new THREE.Vector3(0.2, 0.3, 0));
    const leftArm = bone('LeftArm', leftShoulder, new THREE.Vector3(0.4, 0, 0));
    const leftForeArm = bone('LeftForeArm', leftArm, new THREE.Vector3(0.4, 0, 0));
    bone('LeftHand', leftForeArm, new THREE.Vector3(0.1, 0, 0));

    const rightShoulder = bone('RightShoulder', spine, new THREE.Vector3(-0.2, 0.3, 0));
    const rightArm = bone('RightArm', rightShoulder, new THREE.Vector3(-0.4, 0, 0));
    const rightForeArm = bone('RightForeArm', rightArm, new THREE.Vector3(-0.4, 0, 0));
    bone('RightHand', rightForeArm, new THREE.Vector3(-0.1, 0, 0));

    // Legs
    const leftUpLeg = bone('LeftUpLeg', hips, new THREE.Vector3(0.15, -0.1, 0));
    const leftLeg = bone('LeftLeg', leftUpLeg, new THREE.Vector3(0, -0.5, 0));
    bone('LeftFoot', leftLeg, new THREE.Vector3(0, -0.5, 0));
    
    const rightUpLeg = bone('RightUpLeg', hips, new THREE.Vector3(-0.15, -0.1, 0));
    const rightLeg = bone('RightLeg', rightUpLeg, new THREE.Vector3(0, -0.5, 0));
    bone('RightFoot', rightLeg, new THREE.Vector3(0, -0.5, 0));

    const skeleton = new THREE.Skeleton(bones);

    // Create geometry
    const geometry = new THREE.BufferGeometry();
    const material = new THREE.MeshPhongMaterial({
        color: 0x4CAF50,
        emissive: 0x1a3a1a,
        skinning: true,
        depthTest: true,
        transparent: false,
        opacity: 1,
    });

    const vertices = [];
    const skinIndices = [];
    const skinWeights = [];

    const addLimb = (b0, b1) => {
        const startIdx = BONE_NAMES.indexOf(b0.name);
        const endIdx = BONE_NAMES.indexOf(b1.name);

        const p0 = new THREE.Vector3();
        b0.getWorldPosition(p0);
        const p1 = new THREE.Vector3();
        b1.getWorldPosition(p1);

        const segment = new THREE.CylinderGeometry(0.04, 0.04, p0.distanceTo(p1), 8);
        const dir = new THREE.Vector3().subVectors(p1, p0);
        segment.applyMatrix4(new THREE.Matrix4().makeTranslation(0, dir.length() / 2, 0));
        segment.applyMatrix4(new THREE.Matrix4().makeRotationX(Math.PI / 2));
        
        const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
        segment.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(q));
        segment.applyMatrix4(new THREE.Matrix4().setPosition(p0.clone().add(dir.clone().multiplyScalar(0.5))));
        
        const pos = segment.attributes.position;
        for (let i = 0; i < pos.count; i++) {
            vertices.push(pos.getX(i), pos.getY(i), pos.getZ(i));
            
            const currentPos = new THREE.Vector3(pos.getX(i), pos.getY(i), pos.getZ(i));
            const d0 = currentPos.distanceTo(p0);
            const d1 = currentPos.distanceTo(p1);
            const w1 = d0 / (d0 + d1);
            const w0 = 1 - w1;

            skinIndices.push(startIdx, endIdx, 0, 0);
            skinWeights.push(w0, w1, 0, 0);
        }
    };
    
    addLimb(hips, spine);
    addLimb(spine, neck);
    addLimb(leftShoulder, leftArm);
    addLimb(leftArm, leftForeArm);
    addLimb(rightShoulder, rightArm);
    addLimb(rightArm, rightForeArm);
    addLimb(hips, leftUpLeg);
    addLimb(leftUpLeg, leftLeg);
    addLimb(hips, rightUpLeg);
    addLimb(rightUpLeg, rightLeg);
    
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
    geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
    geometry.computeVertexNormals();
    
    const rig = new THREE.SkinnedMesh(geometry, material);
    rig.add(hips);
    rig.bind(skeleton);
    rig.castShadow = true;

    // Center model at the floor
    rig.position.y = 1;

    const model = new THREE.Group();
    model.add(rig);
    
    return { model, rig };
}

