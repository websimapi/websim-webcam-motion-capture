import * as THREE from 'three';
import * as MP from './MediapipeConstants.js';

// Mediapipe landmarks are right-handed, Y-up. Three.js is right-handed, Y-up.
// However, the camera feed is often mirrored. We'll assume it's not and provide correct mapping.
// MP world landmarks are centered at the hips.

// Standard bone names (e.g., from Mixamo)
const BONE_MAP = {
    'Hips': { mp: [MP.LEFT_HIP, MP.RIGHT_HIP] },
    'Spine': { mp: [MP.LEFT_SHOULDER, MP.RIGHT_SHOULDER, MP.LEFT_HIP, MP.RIGHT_HIP], type: 'midpoint' },
    'Neck': { mp: [MP.NOSE, MP.LEFT_SHOULDER, MP.RIGHT_SHOULDER] },
    'Head': { mp: [MP.NOSE] },
    'LeftShoulder': { mp: [MP.LEFT_SHOULDER] },
    'LeftArm': { mp: [MP.LEFT_SHOULDER, MP.LEFT_ELBOW] },
    'LeftForeArm': { mp: [MP.LEFT_ELBOW, MP.LEFT_WRIST] },
    'RightShoulder': { mp: [MP.RIGHT_SHOULDER] },
    'RightArm': { mp: [MP.RIGHT_SHOULDER, MP.RIGHT_ELBOW] },
    'RightForeArm': { mp: [MP.RIGHT_ELBOW, MP.RIGHT_WRIST] },
    'LeftUpLeg': { mp: [MP.LEFT_HIP, MP.LEFT_KNEE] },
    'LeftLeg': { mp: [MP.LEFT_KNEE, MP.LEFT_ANKLE] },
    'RightUpLeg': { mp: [MP.RIGHT_HIP, MP.RIGHT_KNEE] },
    'RightLeg': { mp: [MP.RIGHT_KNEE, MP.RIGHT_ANKLE] },
};

export default class Retargeter {
    constructor() {
        this.tpose = new Map();
        this.boneMap = new Map();
    }

    setTpose(rig) {
        this.tpose.clear();
        this.boneMap.clear();
        
        rig.skeleton.bones.forEach(bone => {
            this.tpose.set(bone.name, bone.quaternion.clone());
            
            // Heuristic bone name mapping
            for (const name in BONE_MAP) {
                if (bone.name.toLowerCase().includes(name.toLowerCase())) {
                    this.boneMap.set(bone.name, BONE_MAP[name]);
                    break;
                }
            }
        });
    }

    retarget(rig, pose) {
        if (!pose || !this.tpose.size) return;

        // Convert MP landmarks to THREE.Vector3
        const poseLandmarks = pose.map(p => new THREE.Vector3(-p.x, p.y, -p.z));
        
        // Hips position
        const hipBone = this._findBone('Hips', rig);
        if(hipBone) {
            const hipPos = poseLandmarks[MP.LEFT_HIP].clone().lerp(poseLandmarks[MP.RIGHT_HIP], 0.5);
            const spineBone = this._findBone('Spine', rig);
            const parentPos = spineBone ? spineBone.parent.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3();
            hipBone.position.copy(hipBone.parent.worldToLocal(hipPos.add(parentPos)));
        }

        // Limb rotations
        for (const [boneName, boneData] of this.boneMap.entries()) {
            const bone = this._findBone(boneName, rig);
            if (!bone || !boneData.mp || boneData.mp.length < 2) continue;
        
            const tposeQuat = this.tpose.get(boneName);
            if (!tposeQuat) continue;

            const v1 = poseLandmarks[boneData.mp[0]];
            const v2 = poseLandmarks[boneData.mp[1]];
            
            const poseVector = new THREE.Vector3().subVectors(v2, v1).normalize();

            // Get bone's original direction in T-pose
            const boneChildren = bone.children.filter(c => c.isBone);
            if (boneChildren.length === 0) continue;
            
            // Get the position of the direct child bone to form the vector
            const childPos = boneChildren[0].position.clone().normalize();
            
            const tposeVector = childPos;

            const q = new THREE.Quaternion().setFromUnitVectors(tposeVector, poseVector);
            
            // Apply rotation in parent's space
            const parent = bone.parent;
            if (parent && parent.isBone) {
                const parentWorldQuat = parent.getWorldQuaternion(new THREE.Quaternion());
                q.premultiply(parentWorldQuat.invert());
            }

            bone.quaternion.copy(q);
        }
    }
    
    _findBone(name, rig) {
        return rig.skeleton.bones.find(b => b.name.toLowerCase().includes(name.toLowerCase()));
    }
}

