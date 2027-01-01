import * as THREE from 'three';

/**
 * Creates a smooth stylized 3D arm + articulated hand (palm, thumb, 4 curved fingers).
 * side: -1 for left arm (has yellow sleeve cuff), +1 for right arm.
 */
function createArm(side, skinMat, cuffMat) {
  const root = new THREE.Group();
  const isLeft = side < 0;

  // Forearm smoothly tapering into wrist
  const forearmGeo = new THREE.CylinderGeometry(0.088, 0.135, 1.35, 16);
  forearmGeo.rotateZ(Math.PI / 2);
  const forearm = new THREE.Mesh(forearmGeo, skinMat);
  forearm.position.set(isLeft ? -0.68 : 0.68, 0, 0);
  root.add(forearm);

  // Optional bright yellow sleeve cuff on left forearm
  if (isLeft && cuffMat) {
    const sleeveGeo = new THREE.CylinderGeometry(0.142, 0.155, 0.36, 16);
    sleeveGeo.rotateZ(Math.PI / 2);
    const sleeve = new THREE.Mesh(sleeveGeo, cuffMat);
    sleeve.position.set(-1.18, 0, 0);
    root.add(sleeve);
  }

  // Rounded wrist sphere
  const wrist = new THREE.Mesh(new THREE.SphereGeometry(0.092, 12, 12), skinMat);
  root.add(wrist);

  // Sculpted palm (flattened rounded box-like ellipsoid)
  const palmGroup = new THREE.Group();
  palmGroup.position.set(isLeft ? 0.14 : -0.14, 0, 0.01);
  root.add(palmGroup);

  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.21, 0.095), skinMat);
  palm.scale.set(1.06, 1.0, 1.0);
  palmGroup.add(palm);

  // Rounded knuckle pad & heel
  const heel = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 10), skinMat);
  heel.scale.set(0.95, 1.0, 0.65);
  heel.position.set(isLeft ? -0.09 : 0.09, -0.02, 0);
  palmGroup.add(heel);

  const knuckles = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.2, 10), skinMat);
  knuckles.position.set(isLeft ? 0.115 : -0.115, 0.005, 0);
  palmGroup.add(knuckles);

  // Articulated 4 fingers
  const fingers = [];
  const fingerLengths = [0.125, 0.145, 0.135, 0.105];
  const fingerYs = [0.075, 0.025, -0.026, -0.075];
  const fingerR = [0.024, 0.025, 0.023, 0.02];

  for (let i = 0; i < 4; i++) {
    const fBase = new THREE.Group();
    fBase.position.set(isLeft ? 0.115 : -0.115, fingerYs[i], 0.01);
    palmGroup.add(fBase);

    const p1Len = fingerLengths[i];
    const p1Geo = new THREE.CylinderGeometry(fingerR[i] * 0.88, fingerR[i], p1Len, 8);
    p1Geo.rotateZ(Math.PI / 2);
    const p1 = new THREE.Mesh(p1Geo, skinMat);
    p1.position.x = (isLeft ? 1 : -1) * (p1Len * 0.5);
    fBase.add(p1);

    const fMid = new THREE.Group();
    fMid.position.x = (isLeft ? 1 : -1) * p1Len;
    fBase.add(fMid);

    const p2Len = p1Len * 0.78;
    const p2Geo = new THREE.CylinderGeometry(fingerR[i] * 0.72, fingerR[i] * 0.88, p2Len, 8);
    p2Geo.rotateZ(Math.PI / 2);
    const p2 = new THREE.Mesh(p2Geo, skinMat);
    p2.position.x = (isLeft ? 1 : -1) * (p2Len * 0.5);
    fMid.add(p2);

    const tip = new THREE.Mesh(new THREE.SphereGeometry(fingerR[i] * 0.74, 8, 8), skinMat);
    tip.position.x = (isLeft ? 1 : -1) * p2Len;
    fMid.add(tip);

    fingers.push({ base: fBase, mid: fMid, idx: i });
  }

  // Articulated thumb
  const thumbBase = new THREE.Group();
  thumbBase.position.set(isLeft ? 0.02 : -0.02, 0.105, 0.028);
  palmGroup.add(thumbBase);

  const t1Len = 0.115;
  const t1Geo = new THREE.CylinderGeometry(0.026, 0.032, t1Len, 8);
  const t1 = new THREE.Mesh(t1Geo, skinMat);
  t1.position.set(isLeft ? 0.03 : -0.03, 0.055, 0.01);
  t1.rotation.z = isLeft ? -0.45 : 0.45;
  thumbBase.add(t1);

  const tTip = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), skinMat);
  tTip.position.set(isLeft ? 0.062 : -0.062, 0.105, 0.02);
  thumbBase.add(tTip);

  function setPose(curl) {
    // curl: 0 = graceful open guiding hand, 1 = tight fist gripping string
    const dir = isLeft ? -1 : 1;
    for (const f of fingers) {
      const spread = (1.5 - f.idx) * 0.08 * (1 - curl);
      f.base.rotation.y = dir * (0.14 + curl * 1.15);
      f.base.rotation.z = (isLeft ? 1 : -1) * spread;
      f.mid.rotation.y = dir * (0.16 + curl * 1.28);
    }
    thumbBase.rotation.y = dir * (0.1 + curl * 0.55);
    thumbBase.rotation.x = 0.2 + curl * 0.55;
  }

  setPose(0);
  root.userData = { palmGroup, setPose, isLeft };
  return root;
}

export function createTwoHandRig() {
  const rig = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xdba072,
    roughness: 0.62,
    metalness: 0.02,
  });
  const cuffMat = new THREE.MeshStandardMaterial({
    color: 0xf7cf47,
    roughness: 0.78,
  });

  const leftArm = createArm(-1, skinMat, cuffMat);
  const rightArm = createArm(1, skinMat, null);
  rig.add(leftArm, rightArm);

  // String anchor point in camera space
  const gripPoint = new THREE.Vector3(0.04, -0.58, -1.55);
  let pullCycle = 0;

  function update(dt, time, pulling, slacking, thumkaBoost = 0) {
    if (pulling) {
      pullCycle += dt * (9.2 + thumkaBoost * 5.0);
    } else if (slacking) {
      pullCycle += dt * 3.0;
    }

    const p = pullCycle;
    const waveR = Math.sin(p);
    const waveL = Math.sin(p + Math.PI);

    if (pulling) {
      // Authentic alternating hand-over-hand pulling across the string!
      const rGrab = Math.max(0, waveR);
      const lGrab = Math.max(0, waveL);

      rightArm.position.set(
        0.22 + (1 - rGrab) * 0.26,
        -0.5 + waveR * 0.14 - thumkaBoost * 0.06,
        -1.52 + Math.cos(p) * 0.08,
      );
      rightArm.rotation.set(0.18, -0.25 + rGrab * 0.15, -0.14 - waveR * 0.12);
      rightArm.userData.setPose(0.25 + rGrab * 0.75);

      leftArm.position.set(
        -0.24 - (1 - lGrab) * 0.24,
        -0.66 + waveL * 0.14 - thumkaBoost * 0.05,
        -1.48 + Math.cos(p + Math.PI) * 0.08,
      );
      leftArm.rotation.set(0.22, 0.24 - lGrab * 0.15, 0.2 + waveL * 0.12);
      leftArm.userData.setPose(0.25 + lGrab * 0.75);

      gripPoint.set(
        0.03 + Math.sin(p) * 0.025,
        -0.56 - Math.abs(Math.sin(p)) * 0.04,
        -1.5,
      );
    } else if (slacking) {
      // Relaxed wide guiding pose as string glides out
      rightArm.position.set(0.32 + Math.sin(time * 2.4) * 0.03, -0.58 + Math.cos(time * 2.1) * 0.025, -1.56);
      rightArm.rotation.set(0.12, -0.22, -0.24);
      rightArm.userData.setPose(0.05);

      leftArm.position.set(-0.62, -0.96, -1.62);
      leftArm.rotation.set(0.25, 0.35, 0.35);
      leftArm.userData.setPose(0.12);

      gripPoint.set(0.08, -0.58, -1.54);
    } else {
      // Iconic resting pose from the video: graceful open right hand guiding vertical string!
      rightArm.position.set(0.26 + Math.sin(time * 1.8) * 0.02, -0.6 + Math.cos(time * 2.1) * 0.018, -1.56);
      rightArm.rotation.set(0.16, -0.18, -0.22);
      rightArm.userData.setPose(0.08);

      // Left arm tucked mostly off-bottom-left unless pulling
      leftArm.position.set(-0.95, -1.18, -1.65);
      leftArm.rotation.set(0.25, 0.35, 0.32);
      leftArm.userData.setPose(0.35);

      gripPoint.set(0.06, -0.58, -1.55);
    }
  }

  return { rig, leftArm, rightArm, gripPoint, update };
}
