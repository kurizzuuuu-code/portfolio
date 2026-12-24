/* ============================================================
   KURIZU.OS — 3D ROOM SIMULATOR (assets/models/my-room.glb)
   Pitch-dark nighttime room lit only by your PC, live KURIZU.OS
   monitor, and pink LED baseboard strips. Seated dead-center on
   your red chair with a detailed replica of your real white PC!
   ============================================================ */
(function () {
  "use strict";

  // Do not run room simulator inside the live monitor mirror iframe
  if (window.location.search.indexOf("room_mirror=1") !== -1) return;

  const MODEL_URL = "assets/models/my-room.glb";
  const MONITOR_POS = { x: 0.45, y: 1.163, z: -1.34 };
  const MONITOR_CAM = { x: 0.45, y: 1.163, z: -0.95, yaw: 0, pitch: 0 };
  // Seated dead-center on the red chair (seat center: x=0.59, y=0.43, z=-0.49)
  const CHAIR_CAM   = { x: 0.59, y: 1.16,  z: -0.49, yaw: 0.16, pitch: -0.02 };

  const IFRAME_W = 1280;
  const IFRAME_H = 720;

  const overlay      = document.getElementById("roomSimOverlay");
  const hudLayer     = document.getElementById("roomSimHudLayer");
  const horrorFxEl   = document.getElementById("roomSimHorrorFx");
  const killScreen   = document.getElementById("roomSimKillScreen");
  const desktopStage = document.getElementById("kurizuDesktopStage");
  const canvas       = document.getElementById("roomSimCanvas");
  const loading      = document.getElementById("roomSimLoading");
  const hintEl       = document.getElementById("roomSimHoverHint");
  const backBtn      = document.getElementById("roomSimBackBtn");
  const resetBtn     = document.getElementById("roomSimResetBtn");

  if (!overlay || !canvas) return;

  let loadedScripts = false;
  let initialized = false;
  let initPromise = null;
  let active = false;
  let transitioning = false;
  let horrorLocked = false;
  let horrorWaitingLookBehind = false;
  let horrorLungeStarted = false;
  let horrorStareStartMs = 0;
  let rafId = 0;
  let animRafId = 0;

  let renderer, scene, camera, raycaster, pointer;
  let monitorMesh = null;
  let monitorGlowMesh = null;
  let monitorCorners = null;
  let monitorHovered = false;
  let hoverDirty = false;
  let horrorWisteriaGroup = null;
  let horrorBones = null;
  let horrorBindQuats = null;
  let horrorTwitchClock = 0;
  const spinningFans = [];
  const rainUniformsList = [];

  // Seated first-person camera state
  const camPos = { x: CHAIR_CAM.x, y: CHAIR_CAM.y, z: CHAIR_CAM.z };
  let yaw = CHAIR_CAM.yaw;
  let pitch = CHAIR_CAM.pitch;
  let targetYaw = yaw;
  let targetPitch = pitch;
  let targetFov = 66;

  // Pointer drag state
  let isDragging = false;
  let dragMoved = 0;
  let lastPtrX = 0;
  let lastPtrY = 0;

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = src;
      s.async = false;
      s.onload = resolve;
      s.onerror = () => reject(new Error("Failed to load " + src));
      document.head.appendChild(s);
    });
  }

  async function ensureThree() {
    if (loadedScripts && window.THREE && window.THREE.GLTFLoader) return;
    if (!window.THREE) await loadScript("game/three.min.js");
    if (!window.THREE.GLTFLoader) await loadScript("game/GLTFLoader.js");
    loadedScripts = true;
  }

  // Exact 2D projective homography from (0,0)-(w,h) to 4 screen points [TL, TR, BL, BR] -> CSS matrix3d
  function solveLinear8(A, b) {
    const n = 8;
    const M = A.map((row, i) => row.concat([b[i]]));
    for (let col = 0; col < n; col++) {
      let maxRow = col;
      for (let r = col + 1; r < n; r++) {
        if (Math.abs(M[r][col]) > Math.abs(M[maxRow][col])) maxRow = r;
      }
      if (Math.abs(M[maxRow][col]) < 1e-10) return null;
      const tmp = M[col]; M[col] = M[maxRow]; M[maxRow] = tmp;
      const piv = M[col][col];
      for (let c = col; c <= n; c++) M[col][c] /= piv;
      for (let r = 0; r < n; r++) {
        if (r === col) continue;
        const f = M[r][col];
        for (let c = col; c <= n; c++) M[r][c] -= f * M[col][c];
      }
    }
    return M.map((row) => row[n]);
  }

  function computeMatrix3d(w, h, dst) {
    const src = [[0, 0], [w, 0], [0, h], [w, h]];
    const A = [];
    const b = [];
    for (let i = 0; i < 4; i++) {
      const [x, y] = src[i];
      const [u, v] = dst[i];
      A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
      b.push(u);
      A.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
      b.push(v);
    }
    const hArr = solveLinear8(A, b);
    if (!hArr) return null;
    const [a, b1, c, d, e, f, g, h1] = hArr;
    return `matrix3d(${a},${d},0,${g},${b1},${e},0,${h1},0,0,1,0,${c},${f},0,1)`;
  }

  function updateProjectedMonitor() {
    if (!desktopStage || !monitorCorners || !camera) return;
    camera.updateMatrixWorld();
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    if (camera.position.z <= MONITOR_POS.z + 0.04) {
      desktopStage.style.visibility = "hidden";
      return;
    }

    const pts = [];
    for (let i = 0; i < 4; i++) {
      const world = monitorCorners[i].clone();
      const camLocal = world.clone().applyMatrix4(camera.matrixWorldInverse);
      if (camLocal.z >= -0.05) {
        desktopStage.style.visibility = "hidden";
        return;
      }
      world.project(camera);
      pts.push([(world.x * 0.5 + 0.5) * vw, (-world.y * 0.5 + 0.5) * vh]);
    }

    const minX = Math.min(pts[0][0], pts[1][0], pts[2][0], pts[3][0]);
    const maxX = Math.max(pts[0][0], pts[1][0], pts[2][0], pts[3][0]);
    const minY = Math.min(pts[0][1], pts[1][1], pts[2][1], pts[3][1]);
    const maxY = Math.max(pts[0][1], pts[1][1], pts[2][1], pts[3][1]);
    if (maxX < 0 || minX > vw || maxY < 0 || minY > vh) {
      desktopStage.style.visibility = "hidden";
      return;
    }

    const m3d = computeMatrix3d(vw, vh, pts);
    if (!m3d) {
      desktopStage.style.visibility = "hidden";
      return;
    }
    desktopStage.style.visibility = "visible";
    desktopStage.style.transform = m3d;
  }

  // Build detailed replica of Kurizu's real white panoramic fishtank PC (GIGABYTE GPU, cyan XPG RAM, spinning fans, Frieren & Mimic figures)
  function buildCustomPC(THREE) {
    const pc = new THREE.Group();
    // Exact PC footprint on desk shelf: x [0.825..1.095], y [0.75..1.16], z [-1.38..-0.96]
    pc.position.set(0.96, 0.75, -1.17);

    const whiteFrame = new THREE.MeshStandardMaterial({ color: 0xeaecef, roughness: 0.42, metalness: 0.15 });
    const whiteMatte = new THREE.MeshStandardMaterial({ color: 0xd8dce2, roughness: 0.6, metalness: 0.08 });
    const darkMetal  = new THREE.MeshStandardMaterial({ color: 0x16181d, roughness: 0.48, metalness: 0.45 });
    const moboMat    = new THREE.MeshStandardMaterial({ color: 0x101216, roughness: 0.65, metalness: 0.2 });
    const glassMat   = new THREE.MeshPhysicalMaterial({
      color: 0xdcf4ff,
      transparent: true,
      opacity: 0.14,
      roughness: 0.08,
      metalness: 0.05,
      depthWrite: false
    });

    const W = 0.27, H = 0.40, D = 0.42;

    // Top, Bottom, Right (mobo tray), Rear white panels
    const bottom = new THREE.Mesh(new THREE.BoxGeometry(W, 0.018, D), whiteFrame);
    bottom.position.set(0, 0.009, 0);
    pc.add(bottom);

    const top = new THREE.Mesh(new THREE.BoxGeometry(W, 0.018, D), whiteFrame);
    top.position.set(0, H - 0.009, 0);
    pc.add(top);

    const rightPanel = new THREE.Mesh(new THREE.BoxGeometry(0.018, H, D), whiteFrame);
    rightPanel.position.set(W / 2 - 0.009, H / 2, 0);
    pc.add(rightPanel);

    const backPanel = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.016), whiteMatte);
    backPanel.position.set(0, H / 2, -D / 2 + 0.008);
    pc.add(backPanel);

    // Thin white panoramic glass corner strips (top/bottom edges)
    const stripGeoX = new THREE.BoxGeometry(W, 0.012, 0.012);
    const frontTopStrip = new THREE.Mesh(stripGeoX, whiteFrame);
    frontTopStrip.position.set(0, H - 0.006, D / 2 - 0.006);
    pc.add(frontTopStrip);
    const frontBotStrip = new THREE.Mesh(stripGeoX, whiteFrame);
    frontBotStrip.position.set(0, 0.006, D / 2 - 0.006);
    pc.add(frontBotStrip);

    // Tempered glass front (+Z) & left side (-X)
    const sideGlass = new THREE.Mesh(new THREE.PlaneGeometry(D - 0.02, H - 0.03), glassMat);
    sideGlass.rotation.y = -Math.PI / 2;
    sideGlass.position.set(-W / 2 + 0.003, H / 2, 0);
    pc.add(sideGlass);

    const frontGlass = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.02, H - 0.03), glassMat);
    frontGlass.position.set(0, H / 2, D / 2 - 0.003);
    pc.add(frontGlass);

    // Motherboard mounted on right tray (facing -X toward user)
    const mobo = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.25, 0.23), moboMat);
    mobo.position.set(W / 2 - 0.028, 0.23, -0.05);
    pc.add(mobo);

    // Black round AMD stock CPU cooler
    const cooler = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.046, 0.042, 20), darkMetal);
    cooler.rotation.z = Math.PI / 2;
    cooler.position.set(W / 2 - 0.055, 0.245, -0.08);
    pc.add(cooler);

    // 2 Glowing Cyan-to-White XPG RGB RAM sticks!
    const ramGlowMat = new THREE.MeshBasicMaterial({ color: 0x38f2ff });
    const ramBodyMat = new THREE.MeshStandardMaterial({ color: 0xdce5ec, roughness: 0.3, metalness: 0.4 });
    for (let i = 0; i < 2; i++) {
      const rz = -0.005 + i * 0.017;
      const ramBody = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.115, 0.008), ramBodyMat);
      ramBody.position.set(W / 2 - 0.048, 0.255, rz);
      pc.add(ramBody);
      const ramLed = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.115, 0.007), ramGlowMat);
      ramLed.position.set(W / 2 - 0.062, 0.255, rz);
      pc.add(ramLed);
    }

    // Helper for big 120mm white case fans (matching real PC photo) with spinning blades
    function addCaseFan(x, y, z, rx, ry, rz, size = 0.132) {
      const fanGrp = new THREE.Group();
      fanGrp.position.set(x, y, z);
      fanGrp.rotation.set(rx, ry, rz);

      const frame = new THREE.Mesh(new THREE.BoxGeometry(size, size, 0.022), whiteMatte);
      fanGrp.add(frame);

      const cavity = new THREE.Mesh(
        new THREE.CylinderGeometry(size * 0.44, size * 0.44, 0.024, 22),
        new THREE.MeshStandardMaterial({ color: 0x22262e, roughness: 0.72 })
      );
      cavity.rotation.x = Math.PI / 2;
      fanGrp.add(cavity);

      const rotor = new THREE.Group();
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(size * 0.16, size * 0.16, 0.026, 16), whiteFrame);
      hub.rotation.x = Math.PI / 2;
      rotor.add(hub);
      const bladeMat = new THREE.MeshStandardMaterial({ color: 0xc8ced6, roughness: 0.45, metalness: 0.12 });
      for (let b = 0; b < 7; b++) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(size * 0.38, size * 0.12, 0.004), bladeMat);
        const ang = (b / 7) * Math.PI * 2;
        blade.position.set(Math.cos(ang) * size * 0.23, Math.sin(ang) * size * 0.23, 0.004);
        blade.rotation.z = ang + 0.35;
        rotor.add(blade);
      }
      fanGrp.add(rotor);
      spinningFans.push(rotor);
      pc.add(fanGrp);
    }

    // 1 Big rear exhaust fan (on back panel)
    addCaseFan(-0.015, 0.275, -D / 2 + 0.028, 0, 0, 0, 0.132);
    // 2 Big side intake fans (near front right of motherboard)
    addCaseFan(W / 2 - 0.028, 0.285, 0.118, 0, -Math.PI / 2, 0, 0.132);
    addCaseFan(W / 2 - 0.028, 0.145, 0.118, 0, -Math.PI / 2, 0, 0.132);
    // 2 Big bottom intake fans
    addCaseFan(-0.01, 0.030, -0.075, -Math.PI / 2, 0, 0, 0.130);
    addCaseFan(-0.01, 0.030,  0.072, -Math.PI / 2, 0, 0, 0.130);
    // 2 Big top exhaust fans
    addCaseFan(-0.01, H - 0.030, -0.075, Math.PI / 2, 0, 0, 0.130);
    addCaseFan(-0.01, H - 0.030,  0.072, Math.PI / 2, 0, 0, 0.130);

    // Chunky black GIGABYTE Radeon GPU
    const gpuW = 0.135, gpuH = 0.052, gpuD = 0.285;
    const gpu = new THREE.Mesh(new THREE.BoxGeometry(gpuW, gpuH, gpuD), darkMetal);
    gpu.position.set(0.01, 0.115, -0.035);
    pc.add(gpu);

    // Glowing Cyan "GIGABYTE" logo on the left (-X) side of the GPU!
    const logoCanvas = document.createElement("canvas");
    logoCanvas.width = 256;
    logoCanvas.height = 48;
    const lctx = logoCanvas.getContext("2d");
    lctx.fillStyle = "#14161b";
    lctx.fillRect(0, 0, 256, 48);
    lctx.fillStyle = "#29f0ff";
    lctx.shadowColor = "#29f0ff";
    lctx.shadowBlur = 10;
    lctx.font = "bold 24px Arial, sans-serif";
    lctx.fillText("GIGABYTE", 18, 32);
    lctx.shadowBlur = 0;
    lctx.fillStyle = "#5a6270";
    lctx.font = "bold 16px Arial, sans-serif";
    lctx.fillText("RADEON", 168, 30);
    const logoTex = new THREE.CanvasTexture(logoCanvas);
    logoTex.encoding = THREE.sRGBEncoding;
    const gpuSidePlate = new THREE.Mesh(
      new THREE.PlaneGeometry(gpuD * 0.92, gpuH * 0.72),
      new THREE.MeshBasicMaterial({ map: logoTex })
    );
    gpuSidePlate.rotation.y = -Math.PI / 2;
    gpuSidePlate.position.set(0.01 - gpuW / 2 - 0.002, 0.115, -0.035);
    pc.add(gpuSidePlate);

    // Black braided GPU PCIe power cable
    const cable = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.055, 0.026), moboMat);
    cable.position.set(-0.045, 0.088, 0.02);
    cable.rotation.z = 0.25;
    pc.add(cable);

    // --- Mini Chibi Frieren Figurine standing on GPU! ---
    const frieren = new THREE.Group();
    frieren.position.set(0.015, 0.142, -0.075);
    frieren.rotation.y = -Math.PI / 2; // facing out the glass toward the user!

    const dressMat = new THREE.MeshStandardMaterial({ color: 0xf4f0e8, roughness: 0.6 });
    const hairMat  = new THREE.MeshStandardMaterial({ color: 0xe6e2ef, roughness: 0.5 });
    const skinMat  = new THREE.MeshStandardMaterial({ color: 0xffe2d0, roughness: 0.6 });
    const staffMat = new THREE.MeshStandardMaterial({ color: 0xd63c3c, roughness: 0.4 });

    const fBody = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.038, 10), dressMat);
    fBody.position.y = 0.022;
    frieren.add(fBody);
    const fHead = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 12), skinMat);
    fHead.position.y = 0.052;
    frieren.add(fHead);
    const fHair = new THREE.Mesh(new THREE.SphereGeometry(0.0195, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat);
    fHair.position.y = 0.054;
    frieren.add(fHair);
    // Silver twintails
    const tailL = new THREE.Mesh(new THREE.ConeGeometry(0.006, 0.034, 8), hairMat);
    tailL.position.set(-0.022, 0.038, -0.002);
    tailL.rotation.z = 0.22;
    frieren.add(tailL);
    const tailR = new THREE.Mesh(new THREE.ConeGeometry(0.006, 0.034, 8), hairMat);
    tailR.position.set(0.022, 0.038, -0.002);
    tailR.rotation.z = -0.22;
    frieren.add(tailR);
    // Red staff
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.002, 0.002, 0.055, 6), staffMat);
    staff.position.set(0.016, 0.032, 0.012);
    staff.rotation.z = 0.7;
    frieren.add(staff);
    pc.add(frieren);

    // --- Mini Frieren-in-Mimic Treasure Chest on GPU! ---
    const mimic = new THREE.Group();
    mimic.position.set(0.015, 0.142, 0.02);
    mimic.rotation.y = -Math.PI / 2;
    const chestWood = new THREE.MeshStandardMaterial({ color: 0x5c4132, roughness: 0.75 });
    const chestBase = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.024, 0.034), chestWood);
    chestBase.position.y = 0.012;
    mimic.add(chestBase);
    const chestLid = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.012, 0.032), chestWood);
    chestLid.position.set(0, 0.032, -0.004);
    chestLid.rotation.x = -0.45;
    mimic.add(chestLid);
    // Little dress/legs sticking out of the mimic
    const mSkirt = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.016, 0.024), dressMat);
    mSkirt.position.set(0, 0.018, 0.014);
    mimic.add(mSkirt);
    const legMat = new THREE.MeshStandardMaterial({ color: 0x2a242c, roughness: 0.7 });
    const leg1 = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.016, 0.006), legMat);
    leg1.position.set(-0.006, 0.009, 0.026);
    mimic.add(leg1);
    const leg2 = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.016, 0.006), legMat);
    leg2.position.set(0.006, 0.009, 0.026);
    mimic.add(leg2);
    pc.add(mimic);

    return pc;
  }

  // Build glowing pink LED light strips along the bottom baseboards of all 4 walls
  function buildPinkBaseboardLEDs(THREE) {
    const grp = new THREE.Group();
    const stripMat = new THREE.MeshBasicMaterial({ color: 0xff3eb8 });
    const haloMat  = new THREE.MeshBasicMaterial({ color: 0xff66cc, transparent: true, opacity: 0.35 });
    const yStrip = 0.022;

    const segments = [
      // Back wall (-Z), Front wall (+Z), Left wall (-X), Right wall (+X)
      { pos: [0, yStrip, -1.46], size: [2.36, 0.016, 0.014] },
      { pos: [0, yStrip,  1.46], size: [2.36, 0.016, 0.014] },
      { pos: [-1.17, yStrip, 0], size: [0.014, 0.016, 2.92] },
      { pos: [ 1.15, yStrip, 0], size: [0.014, 0.016, 2.92] }
    ];

    segments.forEach((seg) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(...seg.size), stripMat);
      m.position.set(...seg.pos);
      grp.add(m);
      const halo = new THREE.Mesh(
        new THREE.BoxGeometry(seg.size[0] + 0.01, 0.036, seg.size[2] + 0.01),
        haloMat
      );
      halo.position.set(...seg.pos);
      grp.add(halo);
    });

    // Ultra-subtle floor-hugging pink LED glow (keeps the room dark so Monitor + PC are the main light sources)
    const ledLightPositions = [
      [0.0, 0.09, -1.28],
      [0.0, 0.09,  1.28],
      [-1.02, 0.09, 0.0],
      [ 1.02, 0.09, 0.0]
    ];
    ledLightPositions.forEach(([x, y, z]) => {
      const pl = new THREE.PointLight(0xff2fa8, 0.14, 0.85, 2);
      pl.position.set(x, y, z);
      grp.add(pl);
    });

    return grp;
  }

  // Cozy muffled indoor rain ambience + 3D HRTF Spatial Monitor Speaker Audio (Web Audio API)
  let rainAudioCtx = null;
  let rainMasterGain = null;
  let rainNodes = [];
  let rainDripTimer = 0;

  // 3D HRTF spatial audio nodes for the live desktop BGM coming from the PC monitor
  let spatialInit = false;
  let spatialDryGain = null;
  let spatialWetGain = null;
  let spatialLowpass = null;
  let spatialPanner = null;
  let fileSavedVolume = null;

  function ensureSpatialAudio() {
    if (spatialInit || window.location.protocol === "file:") return;
    const bgAudio = window.__kurizuBgAudio;
    if (!bgAudio) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!rainAudioCtx) rainAudioCtx = new AC();
      const ac = rainAudioCtx;

      const src = ac.createMediaElementSource(bgAudio);

      // Path A: Direct crisp stereo (used when on the desktop)
      spatialDryGain = ac.createGain();
      spatialDryGain.gain.value = 1.0;
      src.connect(spatialDryGain);
      spatialDryGain.connect(ac.destination);

      // Path B: 3D HRTF Monitor Speaker Surround Sound (used when seated in the 3D room)
      const hp = ac.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 135; // realistic desktop monitor speaker bass rolloff

      spatialLowpass = ac.createBiquadFilter();
      spatialLowpass.type = "lowpass";
      spatialLowpass.frequency.value = 3400;

      spatialPanner = ac.createPanner();
      spatialPanner.panningModel = "HRTF";
      spatialPanner.distanceModel = "inverse";
      spatialPanner.refDistance = 0.75;
      spatialPanner.maxDistance = 8.0;
      spatialPanner.rolloffFactor = 1.35;
      spatialPanner.coneInnerAngle = 100;
      spatialPanner.coneOuterAngle = 220;
      spatialPanner.coneOuterGain = 0.45;
      if (spatialPanner.positionX) {
        spatialPanner.positionX.value = MONITOR_POS.x;
        spatialPanner.positionY.value = MONITOR_POS.y;
        spatialPanner.positionZ.value = MONITOR_POS.z;
        spatialPanner.orientationX.value = 0;
        spatialPanner.orientationY.value = 0;
        spatialPanner.orientationZ.value = 1;
      } else {
        spatialPanner.setPosition(MONITOR_POS.x, MONITOR_POS.y, MONITOR_POS.z);
        spatialPanner.setOrientation(0, 0, 1);
      }

      spatialWetGain = ac.createGain();
      spatialWetGain.gain.value = 0.0;

      src.connect(hp);
      hp.connect(spatialLowpass);
      spatialLowpass.connect(spatialPanner);
      spatialPanner.connect(spatialWetGain);
      spatialWetGain.connect(ac.destination);

      spatialInit = true;
    } catch (_) {}
  }

  function setMonitorSpatialMode(inRoom) {
    const bgAudio = window.__kurizuBgAudio;
    if (window.location.protocol === "file:") {
      if (!bgAudio) return;
      if (inRoom) {
        if (fileSavedVolume === null) fileSavedVolume = bgAudio.volume;
      } else if (fileSavedVolume !== null) {
        bgAudio.volume = fileSavedVolume;
        fileSavedVolume = null;
      }
      return;
    }
    ensureSpatialAudio();
    if (!spatialInit || !rainAudioCtx || !spatialDryGain || !spatialWetGain) return;
    try {
      if (rainAudioCtx.state === "suspended") rainAudioCtx.resume().catch(() => {});
      const now = rainAudioCtx.currentTime;
      spatialDryGain.gain.cancelScheduledValues(now);
      spatialWetGain.gain.cancelScheduledValues(now);
      spatialDryGain.gain.setTargetAtTime(inRoom ? 0.0 : 1.0, now, 0.14);
      spatialWetGain.gain.setTargetAtTime(inRoom ? 0.62 : 0.0, now, 0.14);
    } catch (_) {}
  }

  function updateSpatialListener() {
    if (!camera || !active) return;
    const THREE = window.THREE;
    if (!THREE) return;

    // Direction vector from camera to monitor vs camera forward vector
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
    const up  = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion).normalize();
    const toMon = new THREE.Vector3(
      MONITOR_POS.x - camPos.x,
      MONITOR_POS.y - camPos.y,
      MONITOR_POS.z - camPos.z
    ).normalize();
    const facing = Math.max(-1, Math.min(1, fwd.dot(toMon))); // +1 facing monitor, -1 facing away

    if (window.location.protocol === "file:") {
      const bgAudio = window.__kurizuBgAudio;
      if (bgAudio && fileSavedVolume !== null) {
        // Softer room volume with gentle directional drop on file://
        const factor = 0.38 + 0.26 * ((facing + 1) * 0.5);
        bgAudio.volume = Math.max(0, Math.min(1, fileSavedVolume * factor));
      }
      return;
    }

    if (!spatialInit || !rainAudioCtx) return;
    try {
      const listener = rainAudioCtx.listener;
      const now = rainAudioCtx.currentTime;
      if (listener.positionX) {
        listener.positionX.setTargetAtTime(camPos.x, now, 0.03);
        listener.positionY.setTargetAtTime(camPos.y, now, 0.03);
        listener.positionZ.setTargetAtTime(camPos.z, now, 0.03);
        listener.forwardX.setTargetAtTime(fwd.x, now, 0.03);
        listener.forwardY.setTargetAtTime(fwd.y, now, 0.03);
        listener.forwardZ.setTargetAtTime(fwd.z, now, 0.03);
        listener.upX.setTargetAtTime(up.x, now, 0.03);
        listener.upY.setTargetAtTime(up.y, now, 0.03);
        listener.upZ.setTargetAtTime(up.z, now, 0.03);
      } else if (listener.setPosition) {
        listener.setPosition(camPos.x, camPos.y, camPos.z);
        listener.setOrientation(fwd.x, fwd.y, fwd.z, up.x, up.y, up.z);
      }
      if (spatialLowpass) {
        // Softly muffled 3600Hz facing the monitor, warmly muffled 1350Hz when facing away
        const targetHz = 1350 + 2250 * Math.pow((facing + 1) * 0.5, 1.3);
        spatialLowpass.frequency.setTargetAtTime(targetHz, now, 0.06);
      }
    } catch (_) {}
  }

  function startRainAmbience() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!rainAudioCtx) rainAudioCtx = new AC();
      if (rainAudioCtx.state === "suspended") rainAudioCtx.resume().catch(() => {});

      stopRainAmbience(true);

      const ac = rainAudioCtx;
      const now = ac.currentTime;
      const master = ac.createGain();
      master.gain.setValueAtTime(0.0001, now);
      master.gain.linearRampToValueAtTime(0.22, now + 1.1);
      master.connect(ac.destination);
      rainMasterGain = master;

      // 4-second seamless pink/brown rain noise buffer
      const len = ac.sampleRate * 4;
      const buf = ac.createBuffer(2, len, ac.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const out = buf.getChannelData(ch);
        let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (let i = 0; i < len; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.96900 * b2 + white * 0.1538520;
          b3 = 0.86650 * b3 + white * 0.3104856;
          b4 = 0.55000 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.0168980;
          out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.045;
          b6 = white * 0.115926;
        }
      }

      // Layer 1: Warm muffled heavy rain outside walls (lowpass @ 540Hz)
      const src1 = ac.createBufferSource();
      src1.buffer = buf;
      src1.loop = true;
      const lp = ac.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(540, now);
      const g1 = ac.createGain();
      g1.gain.value = 0.85;
      src1.connect(lp); lp.connect(g1); g1.connect(master);
      src1.start(now);

      // Layer 2: Soft window-glass rain patter shimmer (bandpass @ 1450Hz)
      const src2 = ac.createBufferSource();
      src2.buffer = buf;
      src2.loop = true;
      const bp = ac.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(1450, now);
      bp.Q.value = 0.9;
      const g2 = ac.createGain();
      g2.gain.value = 0.24;
      src2.connect(bp); bp.connect(g2); g2.connect(master);
      src2.start(now + 0.3);

      rainNodes = [src1, src2];

      // Occasional soft raindrop tap on glass
      const scheduleTap = () => {
        if (!active || !rainAudioCtx || !rainMasterGain) return;
        try {
          const t0 = rainAudioCtx.currentTime;
          const osc = rainAudioCtx.createOscillator();
          const tg = rainAudioCtx.createGain();
          osc.type = "sine";
          const f = 900 + Math.random() * 1400;
          osc.frequency.setValueAtTime(f, t0);
          osc.frequency.exponentialRampToValueAtTime(f * 0.45, t0 + 0.035);
          tg.gain.setValueAtTime(0.012 + Math.random() * 0.014, t0);
          tg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.04);
          osc.connect(tg); tg.connect(rainMasterGain);
          osc.start(t0); osc.stop(t0 + 0.045);
        } catch (_) {}
        rainDripTimer = window.setTimeout(scheduleTap, 260 + Math.random() * 950);
      };
      rainDripTimer = window.setTimeout(scheduleTap, 400);
    } catch (_) {}
  }

  function stopRainAmbience(immediate = false) {
    if (rainDripTimer) {
      clearTimeout(rainDripTimer);
      rainDripTimer = 0;
    }
    const nodesToStop = rainNodes;
    const gainToFade = rainMasterGain;
    rainNodes = [];
    rainMasterGain = null;
    if (!rainAudioCtx || !nodesToStop.length) return;
    try {
      const now = rainAudioCtx.currentTime;
      if (gainToFade && !immediate) {
        gainToFade.gain.cancelScheduledValues(now);
        gainToFade.gain.setValueAtTime(Math.max(0.0001, gainToFade.gain.value), now);
        gainToFade.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
        setTimeout(() => {
          nodesToStop.forEach((n) => { try { n.stop(); } catch (_) {} });
        }, 600);
      } else {
        nodesToStop.forEach((n) => { try { n.stop(); } catch (_) {} });
      }
    } catch (_) {}
  }

  // Photorealistic GLSL rainy night window shader: misty distant bokeh city lights, trailing glass raindrops, fine wind-blown rain sheets & subtle lightning
  function createRainWindowMaterial(THREE) {
    const uniforms = {
      uTime: { value: 0 }
    };
    rainUniformsList.push(uniforms);

    return new THREE.ShaderMaterial({
      uniforms,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        precision highp float;
        varying vec2 vUv;
        uniform float uTime;

        float hash21(vec2 p) {
          p = fract(p * vec2(234.34, 435.345));
          p += dot(p, p + 34.23);
          return fract(p.x * p.y);
        }

        // Realistic gravity-accelerated raindrops with wet trailing micro-beads on glass
        vec2 raindropLayer(vec2 uv, float t, float scale) {
          vec2 aspect = vec2(2.0, 1.0);
          vec2 st = uv * scale * aspect;
          st.y += t * 0.22;
          vec2 id = floor(st);
          float n = hash21(id);
          t += n * 6.2831;

          float w = uv.y * 10.0;
          float x = (n - 0.5) * 0.8;
          x += (0.4 - abs(x)) * sin(3.0 * w) * pow(sin(w), 6.0) * 0.45;
          float y = -sin(t + sin(t + sin(t) * 0.5)) * 0.42;
          y -= (st.x - id.x - 0.5 - x) * (st.x - id.x - 0.5 - x) * 0.4;

          vec2 gv = fract(st) - 0.5;
          vec2 dropPos = (gv - vec2(x, y)) / aspect;
          float drop = smoothstep(0.055, 0.025, length(dropPos));

          vec2 trailPos = (gv - vec2(x, t * 0.22)) / aspect;
          trailPos.y = (fract(trailPos.y * 8.0) - 0.5) / 8.0;
          float trail = smoothstep(0.028, 0.008, length(trailPos));
          float fogTrail = smoothstep(-0.05, 0.05, dropPos.y);
          fogTrail *= smoothstep(0.5, y, gv.y);
          trail *= fogTrail;
          fogTrail *= smoothstep(0.045, 0.03, abs(dropPos.x));

          return vec2(drop + trail * 0.55, fogTrail);
        }

        // Fine slanted wind-blown outdoor rain streaks
        float outdoorRain(vec2 uv, float cols, float speed, float slant, float seed) {
          vec2 p = uv;
          p.x += p.y * slant;
          vec2 id = floor(vec2(p.x * cols, p.y * 2.4));
          float rnd = hash21(id + seed);
          float xLocal = fract(p.x * cols) - 0.5;
          float yFlow = fract(p.y * 2.4 + uTime * speed * (0.8 + rnd * 0.45) + rnd * 13.0);
          float streak = smoothstep(0.055, 0.0, abs(xLocal - (rnd - 0.5) * 0.5));
          float tail = smoothstep(0.0, 0.14, yFlow) * smoothstep(0.52, 0.08, yFlow);
          return streak * tail * (0.35 + 0.65 * rnd);
        }

        // Soft out-of-focus distant night streetlights / bokeh through wet window
        vec3 nightBackdrop(vec2 uv) {
          vec3 skyTop = vec3(0.008, 0.012, 0.028);
          vec3 skyBot = vec3(0.022, 0.030, 0.058);
          vec3 col = mix(skyBot, skyTop, clamp(uv.y, 0.0, 1.0));

          // Soft misty rain horizon glow
          col += vec3(0.025, 0.032, 0.065) * exp(-abs(uv.y - 0.18) * 5.0);

          // Subtle out-of-focus distant city/street bokeh dots
          vec2 b1 = uv - vec2(0.24, 0.22);
          col += vec3(0.42, 0.28, 0.16) * smoothstep(0.11, 0.0, length(b1)) * 0.22;
          vec2 b2 = uv - vec2(0.72, 0.17);
          col += vec3(0.24, 0.42, 0.68) * smoothstep(0.12, 0.0, length(b2)) * 0.22;
          vec2 b3 = uv - vec2(0.52, 0.26);
          col += vec3(0.45, 0.22, 0.48) * smoothstep(0.09, 0.0, length(b3)) * 0.16;

          // Rare soft distant lightning flash behind storm clouds
          float bolt = pow(max(0.0, sin(uTime * 0.37) * sin(uTime * 1.83 + 1.4)), 34.0);
          col += vec3(0.18, 0.24, 0.38) * bolt * (0.35 + 0.65 * uv.y);
          return col;
        }

        void main() {
          vec2 uv = vUv;
          float t = uTime * 0.55;

          // Two depth layers of sliding glass raindrops
          vec2 d1 = raindropLayer(uv, t, 4.2);
          vec2 d2 = raindropLayer(uv + vec2(0.37, 0.19), t * 1.18, 7.5);
          float drops = clamp(d1.x + d2.x * 0.65, 0.0, 1.0);
          float trails = clamp(d1.y + d2.y * 0.6, 0.0, 1.0);

          // Slight refraction distortion inside droplets
          vec2 refrUv = uv + vec2(drops * 0.028, -drops * 0.035);
          vec3 col = nightBackdrop(refrUv);

          // Outdoor wind-blown rain sheets
          float r1 = outdoorRain(uv, 56.0, 2.35, 0.18, 1.3);
          float r2 = outdoorRain(uv, 92.0, 1.55, 0.15, 8.7);
          float r3 = outdoorRain(uv, 135.0, 1.05, 0.13, 19.2);
          col += vec3(0.42, 0.56, 0.80) * (r1 * 0.36 + r2 * 0.22 + r3 * 0.12);

          // Specular rim highlight on sliding glass droplets + wet trail sheen
          col += vec3(0.58, 0.74, 0.96) * drops * 0.46;
          col += vec3(0.14, 0.20, 0.32) * trails * 0.22;

          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
  }

  // Build realistic sculpted white wireless gaming mouse on the desk mousepad
  function buildGamingMouse(THREE) {
    const m = new THREE.Group();
    // Placed naturally on the right mousepad area next to keyboard
    m.position.set(0.69, 0.762, -0.985);
    m.rotation.y = 0.08;

    const shellMat = new THREE.MeshStandardMaterial({ color: 0xf2f4f7, roughness: 0.32, metalness: 0.06 });
    const seamMat  = new THREE.MeshStandardMaterial({ color: 0x262930, roughness: 0.65, metalness: 0.2 });
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x1e2028, roughness: 0.5, metalness: 0.35 });

    // Dark base / skates
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.008, 0.112), seamMat);
    base.position.y = 0.004;
    m.add(base);

    // Sculpted ergonomic palm dome
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.036, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.52), shellMat);
    dome.scale.set(0.92, 0.88, 1.72);
    dome.position.set(0, 0.006, 0.004);
    m.add(dome);

    // Left & right click paddles (slightly sloped forward)
    const btnGeo = new THREE.BoxGeometry(0.025, 0.010, 0.048);
    const leftBtn = new THREE.Mesh(btnGeo, shellMat);
    leftBtn.position.set(-0.0145, 0.023, -0.032);
    leftBtn.rotation.x = 0.22;
    m.add(leftBtn);

    const rightBtn = new THREE.Mesh(btnGeo, shellMat);
    rightBtn.position.set(0.0145, 0.023, -0.032);
    rightBtn.rotation.x = 0.22;
    m.add(rightBtn);

    // Center split seam + rubberized scroll wheel
    const seam = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.006, 0.052), seamMat);
    seam.position.set(0, 0.026, -0.030);
    seam.rotation.x = 0.22;
    m.add(seam);

    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.007, 16), wheelMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(0, 0.028, -0.032);
    m.add(wheel);

    // Two small side thumb buttons on left side (-X)
    const thumbGeo = new THREE.BoxGeometry(0.004, 0.005, 0.015);
    const thumb1 = new THREE.Mesh(thumbGeo, seamMat);
    thumb1.position.set(-0.032, 0.018, -0.012);
    m.add(thumb1);
    const thumb2 = new THREE.Mesh(thumbGeo, seamMat);
    thumb2.position.set(-0.032, 0.018,  0.007);
    m.add(thumb2);

    return m;
  }

  // Build draped crimson-red pleated curtains on both bedroom windows
  function buildRedWindowCurtains(THREE) {
    const grp = new THREE.Group();
    const rodMat = new THREE.MeshStandardMaterial({ color: 0x201d24, roughness: 0.4, metalness: 0.7 });
    const curtainMat = new THREE.MeshStandardMaterial({ color: 0x9e1628, roughness: 0.85, metalness: 0.04 });
    const curtainDark = new THREE.MeshStandardMaterial({ color: 0x7a0f1e, roughness: 0.88, metalness: 0.04 });

    function addCurtainWindow(cx, cy, cz, width, height, rotY) {
      const win = new THREE.Group();
      win.position.set(cx, cy, cz);
      win.rotation.y = rotY;

      // Curtain rod across top
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, width + 0.16, 12), rodMat);
      rod.rotation.z = Math.PI / 2;
      rod.position.set(0, height / 2 + 0.03, 0.045);
      win.add(rod);

      // Top ruffled valance strip
      const val = new THREE.Mesh(new THREE.BoxGeometry(width + 0.08, 0.14, 0.035), curtainMat);
      val.position.set(0, height / 2 - 0.05, 0.042);
      win.add(val);

      // Left & Right draped pleated panels framing the window
      const panelW = width * 0.30;
      const folds = 4;
      [-1, 1].forEach((side) => {
        const panelStart = side * (width / 2 - panelW / 2 + 0.02);
        for (let f = 0; f < folds; f++) {
          const offset = ((f / (folds - 1)) - 0.5) * panelW;
          const fold = new THREE.Mesh(
            new THREE.CylinderGeometry(0.036, 0.044, height + 0.08, 10),
            f % 2 === 0 ? curtainMat : curtainDark
          );
          fold.scale.set(1.0, 1.0, 0.55);
          fold.position.set(panelStart + offset, -0.02, 0.042 + (f % 2) * 0.012);
          win.add(fold);
        }
      });

      grp.add(win);
    }

    // North window behind desk (Wall_back, z ≈ -1.45)
    addCurtainWindow(-0.08, 1.50, -1.45, 1.06, 1.38, 0);
    // West window (Wall_left, x ≈ -1.16)
    addCurtainWindow(-1.16, 1.50, 0.0, 1.12, 1.38, Math.PI / 2);

    return grp;
  }

  // Build a dark subtle nighttime environment map (low IBL so walls stay dark while glossy desk/glass catch specular highlights)
  function buildNightEnvMap(THREE, rendererRef) {
    try {
      const pmrem = new THREE.PMREMGenerator(rendererRef);
      pmrem.compileEquirectangularShader();
      const envScene = new THREE.Scene();
      envScene.background = new THREE.Color(0x010104);

      const monRefl = new THREE.Mesh(
        new THREE.PlaneGeometry(2.6, 1.4),
        new THREE.MeshBasicMaterial({ color: 0x55226e, side: THREE.DoubleSide })
      );
      monRefl.position.set(0.4, 0.2, -3.5);
      envScene.add(monRefl);

      const pcRefl = new THREE.Mesh(
        new THREE.PlaneGeometry(1.4, 1.8),
        new THREE.MeshBasicMaterial({ color: 0x125468, side: THREE.DoubleSide })
      );
      pcRefl.position.set(3.2, 0.0, -1.6);
      pcRefl.rotation.y = -Math.PI / 2.6;
      envScene.add(pcRefl);

      const envRT = pmrem.fromScene(envScene, 0.05);
      pmrem.dispose();
      return envRT.texture;
    } catch (_) {
      return null;
    }
  }

  function applyPbrEnhancements(obj, opts = {}) {
    const THREE = window.THREE;
    obj.traverse((m) => {
      if (!m.isMesh) return;
      if (opts.castShadow) m.castShadow = true;
      if (opts.receiveShadow) m.receiveShadow = true;
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      mats.forEach((mt) => {
        if (!mt || !mt.isMeshStandardMaterial) return;
        mt.envMapIntensity = opts.envIntensity ?? 1.2;
        if (opts.roughness != null) mt.roughness = opts.roughness;
        if (opts.metalness != null) mt.metalness = opts.metalness;
      });
    });
  }

  async function initScene() {
    if (initialized) return;
    if (initPromise) return initPromise;
    initPromise = (async () => {
    await ensureThree();
    const THREE = window.THREE;

    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.94;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x020105);
    scene.fog = new THREE.FogExp2(0x020105, 0.24);

    // Subtle dark nighttime reflections
    const nightEnv = buildNightEnvMap(THREE, renderer);
    if (nightEnv) scene.environment = nightEnv;

    camera = new THREE.PerspectiveCamera(targetFov, window.innerWidth / window.innerHeight, 0.04, 50);
    camera.rotation.order = "YXZ";

    // PITCH-DARK NIGHTTIME ROOM — light comes ONLY from the Monitor and the PC!
    scene.add(new THREE.AmbientLight(0x06040c, 0.025));

    // Monitor screen purple-pink glow casting real soft shadows across desk, keyboard, controllers, and chair!
    const monitorLight = new THREE.PointLight(0xd966ff, 0.88, 1.95, 2);
    monitorLight.position.set(MONITOR_POS.x, MONITOR_POS.y, MONITOR_POS.z + 0.30);
    monitorLight.castShadow = true;
    monitorLight.shadow.mapSize.width = 1024;
    monitorLight.shadow.mapSize.height = 1024;
    monitorLight.shadow.bias = -0.0018;
    monitorLight.shadow.radius = 3.5;
    monitorLight.shadow.camera.near = 0.08;
    monitorLight.shadow.camera.far = 3.0;
    scene.add(monitorLight);

    // PC Case interior bright cyan RGB glow (from XPG RAM + RGB fans)
    const pcInteriorLight = new THREE.PointLight(0x38e8ff, 0.92, 1.55, 2);
    pcInteriorLight.position.set(0.88, 0.95, -1.12);
    scene.add(pcInteriorLight);

    // Helper to load a custom GLB model (works on both http/https AND local file:// via base64 script fallback)
    async function loadCustomGLB(url, fallbackScript, globalKey) {
      const loadViaScript = async () => {
        if (!window[globalKey]) {
          await loadScript(fallbackScript);
        }
        const b64 = window[globalKey];
        if (!b64) throw new Error("Fallback data missing for " + url);
        const bin = atob(b64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        try { delete window[globalKey]; } catch (_) {}
        return new Promise((res, rej) => loader.parse(bytes.buffer, "", (g) => res(g.scene), rej));
      };

      if (window.location.protocol === "file:") {
        return loadViaScript();
      }
      try {
        return await new Promise((res, rej) => loader.load(url, (g) => res(g.scene), undefined, rej));
      } catch (_) {
        return loadViaScript();
      }
    }

    function fitModel(obj, targetPos, targetSize, rotEuler, opts = {}) {
      const wrapper = new THREE.Group();
      const inner = new THREE.Group();
      inner.add(obj);

      if (opts.stripFloor) {
        // Ensure world matrices are computed before measuring slab bounds, then remove the baked desk platform (Object_81 / Object_55)
        inner.updateMatrixWorld(true);
        const toRemove = [];
        obj.traverse((m) => {
          if (!m.isMesh) return;
          const nm = (m.name || "");
          const pnm = (m.parent && m.parent.name) || "";
          const b = new THREE.Box3().setFromObject(m);
          const s = new THREE.Vector3();
          b.getSize(s);
          const isFlatSlab = s.y < Math.min(s.x, s.z) * 0.25 && Math.max(s.x, s.z) > 4.0;
          if (nm.includes("Object_81") || pnm.includes("Object_81") || nm.includes("Object_55") || isFlatSlab) {
            toRemove.push(m);
          }
        });
        toRemove.forEach((m) => {
          m.visible = false;
          if (m.parent) m.parent.remove(m);
        });
      }

      if (opts.tintCurtainsRed) {
        obj.traverse((m) => {
          if (!m.isMesh) return;
          const nm = (m.name || "").toLowerCase();
          if (nm.includes("curtain") && !nm.includes("rod")) {
            m.material = new THREE.MeshStandardMaterial({ color: 0x9e1628, roughness: 0.85, metalness: 0.04 });
          }
        });
      }

      inner.rotation.set(rotEuler[0], rotEuler[1], rotEuler[2]);
      inner.updateMatrixWorld(true);

      const box = new THREE.Box3().setFromObject(inner);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);

      // Uniform scale by default, or exact non-uniform fit when opts.exactScale is true (e.g., sealing window openings with zero gaps)
      if (opts.exactScale) {
        const sx = targetSize.x && size.x > 0 ? targetSize.x / size.x : 1;
        const sy = targetSize.y && size.y > 0 ? targetSize.y / size.y : 1;
        const sz = targetSize.z && size.z > 0 ? targetSize.z / size.z : 1;
        inner.scale.set(sx, sy, sz);
      } else {
        let scale = 1;
        if (opts.fitAxis === "x" && size.x > 0) scale = targetSize.x / size.x;
        else if (opts.fitAxis === "y" && size.y > 0) scale = targetSize.y / size.y;
        else if (opts.fitAxis === "z" && size.z > 0) scale = targetSize.z / size.z;
        else {
          const sx = targetSize.x && size.x > 0 ? targetSize.x / size.x : Infinity;
          const sy = targetSize.y && size.y > 0 ? targetSize.y / size.y : Infinity;
          const sz = targetSize.z && size.z > 0 ? targetSize.z / size.z : Infinity;
          scale = Math.min(sx, sy, sz);
        }
        inner.scale.setScalar(scale);
      }
      inner.updateMatrixWorld(true);

      const scaledBox = new THREE.Box3().setFromObject(inner);
      const scCenter = new THREE.Vector3();
      scaledBox.getCenter(scCenter);

      // Align X/Z center to targetPos, and place bottom (min.y) right on targetPos.y (or center Y if alignCenterY)
      inner.position.x -= scCenter.x;
      inner.position.z -= scCenter.z;
      inner.position.y -= opts.alignCenterY ? scCenter.y : scaledBox.min.y;

      wrapper.position.set(targetPos.x, targetPos.y, targetPos.z);
      wrapper.add(inner);
      return wrapper;
    }

    // Add Pink LED light strips along the bottom of the room
    scene.add(buildPinkBaseboardLEDs(THREE));

    raycaster = new THREE.Raycaster();
    pointer = new THREE.Vector2(-9, -9);

    // Load My room.glb (works on both http/https AND local file:// via base64 script fallback)
    const loader = new THREE.GLTFLoader();
    async function loadRoomGltf() {
      const loadViaFallbackScript = async () => {
        if (!window.__KURIZU_ROOM_GLB_B64) {
          await loadScript("assets/models/my-room-data.js");
        }
        const b64 = window.__KURIZU_ROOM_GLB_B64;
        if (!b64) throw new Error("Room fallback data unavailable");
        const bin = atob(b64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return new Promise((res, rej) => loader.parse(bytes.buffer, "", res, rej));
      };

      if (window.location.protocol === "file:") {
        return loadViaFallbackScript();
      }
      try {
        return await new Promise((res, rej) => loader.load(MODEL_URL, res, undefined, rej));
      } catch (_) {
        return loadViaFallbackScript();
      }
    }

    const gltf = await loadRoomGltf();
    const root = gltf.scene;
    scene.add(root);
    // Compute world matrices immediately so all nested group meshes (old keyboard, old windows, etc.) report true world positions!
    root.updateMatrixWorld(true);

    let bestDist = Infinity;
    root.traverse((obj) => {
      if (!obj.isMesh) return;
      const b = new THREE.Box3().setFromObject(obj);
      const c = new THREE.Vector3();
      const s = new THREE.Vector3();
      b.getCenter(c);
      b.getSize(s);

      // 1. Locate exact PC monitor screen plane
      const dist = Math.hypot(c.x - MONITOR_POS.x, c.y - MONITOR_POS.y, c.z - MONITOR_POS.z);
      if (dist < 0.2 && s.x > 0.45 && s.x < 0.75 && s.y > 0.24 && s.y < 0.45 && s.z < 0.05) {
        if (dist < bestDist) {
          bestDist = dist;
          monitorMesh = obj;
        }
        return;
      }

      // 2. Hide the old blocky PC tower meshes & old blob mouse so our upgraded models replace them cleanly
      if (
        c.x >= 0.81 && c.x <= 1.11 &&
        c.y >= 0.745 && c.y <= 1.165 &&
        c.z >= -1.39 && c.z <= -0.95 &&
        s.x < 0.36 && s.y < 0.46 && s.z < 0.50
      ) {
        obj.visible = false;
        return;
      }
      if (
        c.x >= 0.56 && c.x <= 0.80 &&
        c.y >= 0.74 && c.y <= 0.83 &&
        c.z >= -1.12 && c.z <= -0.88 &&
        s.x < 0.14 && s.y < 0.09 && s.z < 0.18
      ) {
        obj.visible = false;
        return;
      }
      // Hide the old white oval/circle mouse blob sitting on the left side of the desk (c ≈ [0.25, 0.775, -1.19])
      if (
        c.x >= 0.18 && c.x <= 0.32 &&
        c.y >= 0.745 && c.y <= 0.82 &&
        c.z >= -1.26 && c.z <= -1.11 &&
        s.x < 0.12 && s.y < 0.08 && s.z < 0.16
      ) {
        obj.visible = false;
        return;
      }

      // 3. Darken bright daytime window sky backing panes & enable shadows + glossy desk reflections
      obj.receiveShadow = true;
      // Keep walls/curtains dark by reducing environment IBL on non-desk meshes
      if (obj.material && obj.material.isMeshStandardMaterial) {
        obj.material.envMapIntensity = 0.25;
      }
      // Desk surface gets subtle glossy reflection so the monitor & PC RGB reflect off the desk!
      if (c.y > 0.71 && c.y < 0.76 && s.x > 0.8 && s.z > 0.4 && s.y < 0.06 && obj.material && obj.material.isMeshStandardMaterial) {
        obj.material = obj.material.clone();
        obj.material.roughness = 0.24;
        obj.material.metalness = 0.16;
        obj.material.envMapIntensity = 1.15;
      } else if (c.y > 0.74 && c.y < 1.35 && c.z < -0.7 && s.x < 0.5 && s.y < 0.5) {
        // Desk props (controllers, monitor stand, lamp) cast crisp soft shadows
        obj.castShadow = true;
      }
      const mat = obj.material;
      if (mat && !mat.map) {
        const nearWindowWall = (c.z < -1.40 && c.y > 0.55) || (c.x < -1.10 && c.y > 0.55);
        const col = mat.color;
        const em = mat.emissive;
        const isBrightSky =
          (col && col.g > 0.55 && col.r > 0.45 && (col.g - col.b) > 0.03) ||
          (em && (em.r + em.g + em.b) > 0.6) ||
          (mat.isMeshBasicMaterial && col && (col.r + col.g + col.b) > 1.5);
        if (nearWindowWall && isBrightSky && Math.max(s.x, s.y, s.z) > 0.35) {
          obj.material = new THREE.MeshStandardMaterial({ color: 0x050814, roughness: 0.9, metalness: 0.0 });
        }
      }
    });

    // Load all 5 custom GLB models BEFORE revealing the room so old/fallback models never flash first!
    const customLoads = [
      // 1. Custom PC tower (pc.glb) — platform stripped, 3 RGB front fans facing forward (+Z) toward user!
      loadCustomGLB("assets/models/pc.glb", "assets/models/pc-data.js", "__KURIZU_GLB_PC").then((pcObj) => {
        const fitted = fitModel(
          pcObj,
          { x: 0.96, y: 0.758, z: -1.17 },
          { x: 0.27, y: 0.40, z: 0.42 },
          [0, 0, 0],
          { stripFloor: true, fitAxis: "y" }
        );
        applyPbrEnhancements(fitted, { castShadow: false, receiveShadow: true, envIntensity: 1.45 });
        scene.add(fitted);
      }).catch((e) => {
        console.warn("[KurizuRoomSim] pc.glb fallback:", e);
        scene.add(buildCustomPC(THREE));
      }),

      // 2. Custom Aesthetic Mechanical Keyboard (mechanical_keyboard_-_aesthetic.glb -> keyboard.glb)
      loadCustomGLB("assets/models/keyboard.glb", "assets/models/keyboard-data.js", "__KURIZU_GLB_KEYBOARD").then((kbObj) => {
        kbObj.traverse((m) => {
          if (!m.isMesh) return;
          m.frustumCulled = false;
          if (Array.isArray(m.material)) {
            m.material.forEach((mt) => { if (mt) mt.side = THREE.DoubleSide; });
          } else if (m.material) {
            m.material.side = THREE.DoubleSide;
          }
        });
        // Hide old keyboard meshes on the desk
        root.traverse((obj) => {
          if (!obj.isMesh) return;
          const b = new THREE.Box3().setFromObject(obj);
          const c = new THREE.Vector3(), s = new THREE.Vector3();
          b.getCenter(c); b.getSize(s);
          if (c.x >= 0.08 && c.x <= 0.58 && c.y >= 0.755 && c.y <= 0.83 && c.z >= -1.11 && c.z <= -0.84 && s.y < 0.08 && s.x < 0.48) {
            obj.visible = false;
          }
        });
        const fitted = fitModel(
          kbObj,
          { x: 0.34, y: 0.757, z: -0.99 },
          { x: 0.34, y: 0.03, z: 0.13 },
          [0, 0, 0],
          { fitAxis: "x" }
        );
        applyPbrEnhancements(fitted, { castShadow: true, receiveShadow: true, envIntensity: 1.25 });
        scene.add(fitted);
      }).catch((e) => console.warn("[KurizuRoomSim] keyboard.glb fallback:", e)),

      // 3. Custom Mouse (computer_mouse..glb -> mouse.glb) — facing forward (-Z) toward monitor!
      loadCustomGLB("assets/models/mouse.glb", "assets/models/mouse-data.js", "__KURIZU_GLB_MOUSE").then((mObj) => {
        const fitted = fitModel(
          mObj,
          { x: 0.67, y: 0.758, z: -1.01 },
          { x: 0.068, y: 0.038, z: 0.118 },
          [0, -Math.PI / 2, 0],
          { fitAxis: "z" }
        );
        applyPbrEnhancements(fitted, { castShadow: true, receiveShadow: true, envIntensity: 1.4 });
        scene.add(fitted);
      }).catch((e) => {
        console.warn("[KurizuRoomSim] mouse.glb fallback:", e);
        scene.add(buildGamingMouse(THREE));
      }),

      // 3b. Custom White Damascus Mousepad (damascus_mousepad_white.glb -> mousepad.glb) beneath mouse
      loadCustomGLB("assets/models/mousepad.glb", "assets/models/mousepad-data.js", "__KURIZU_GLB_MOUSEPAD").then((padObj) => {
        // Hide old flat blue/white mousepad meshes on the desk
        root.traverse((obj) => {
          if (!obj.isMesh) return;
          const b = new THREE.Box3().setFromObject(obj);
          const c = new THREE.Vector3(), s = new THREE.Vector3();
          b.getCenter(c); b.getSize(s);
          if (c.y > 0.744 && c.y < 0.764 && s.y < 0.016 && c.z < -0.88 && c.z > -1.32 && c.x > 0.02 && c.x < 0.86 && s.x > 0.22) {
            obj.visible = false;
          }
        });
        const fitted = fitModel(
          padObj,
          { x: 0.56, y: 0.751, z: -1.05 },
          { x: 0.54, y: 0.005, z: 0.33 },
          [0, 0, 0],
          { exactScale: true }
        );
        applyPbrEnhancements(fitted, { castShadow: false, receiveShadow: true, envIntensity: 0.8 });
        scene.add(fitted);
      }).catch((e) => console.warn("[KurizuRoomSim] mousepad.glb fallback:", e)),

      // 4. Custom Windows with Curtains (window.glb) sealed tightly into exact North & West openings (zero side gaps!)
      loadCustomGLB("assets/models/window.glb", "assets/models/window-data.js", "__KURIZU_GLB_WINDOW").then((winObj) => {
        // Hide ALL old jalousie window slats, frames, and sky backing inside the North & West wall openings
        root.traverse((obj) => {
          if (!obj.isMesh) return;
          const b = new THREE.Box3().setFromObject(obj);
          const c = new THREE.Vector3(), s = new THREE.Vector3();
          b.getCenter(c); b.getSize(s);
          const isNorthOpening = c.z < -1.42 && c.z > -1.57 && c.x > -0.54 && c.x < 0.46 && c.y > 0.68 && c.y < 2.08 && s.x < 1.15 && s.y < 1.8;
          const isWestOpening  = c.x < -1.10 && c.x > -1.27 && c.z > -0.66 && c.z < 0.50 && c.y > 0.68 && c.y < 2.08 && s.z < 1.25 && s.y < 1.8;
          if (isNorthOpening || isWestOpening) {
            obj.visible = false;
          }
        });

        // Animated GLSL rainy night shader panes right behind both windows!
        const northNight = new THREE.Mesh(new THREE.PlaneGeometry(1.08, 1.40), createRainWindowMaterial(THREE));
        northNight.position.set(-0.04, 1.40, -1.555);
        scene.add(northNight);

        const westNight = new THREE.Mesh(new THREE.PlaneGeometry(1.24, 1.40), createRainWindowMaterial(THREE));
        westNight.rotation.y = Math.PI / 2;
        westNight.position.set(-1.255, 1.38, -0.08);
        scene.add(westNight);

        const northWin = fitModel(
          winObj.clone(true),
          { x: -0.04, y: 1.40, z: -1.48 },
          { x: 1.06, y: 1.36, z: 0.14 },
          [0, -Math.PI / 2, 0],
          { exactScale: true, alignCenterY: true, tintCurtainsRed: true }
        );
        const westWin = fitModel(
          winObj.clone(true),
          { x: -1.18, y: 1.38, z: -0.08 },
          { x: 0.14, y: 1.36, z: 1.22 },
          [0, 0, 0],
          { exactScale: true, alignCenterY: true, tintCurtainsRed: true }
        );
        scene.add(northWin);
        scene.add(westWin);
      }).catch((e) => {
        console.warn("[KurizuRoomSim] window.glb fallback:", e);
        scene.add(buildRedWindowCurtains(THREE));
      })
    ];
    // Wait until all custom models finish loading before showing the room so old models never appear first!
    await Promise.allSettled(customLoads);

    if (monitorMesh) {
      monitorMesh.material = new THREE.MeshBasicMaterial({ color: 0x1b082e });
      const b = new THREE.Box3().setFromObject(monitorMesh);
      const c = new THREE.Vector3();
      const s = new THREE.Vector3();
      b.getCenter(c);
      b.getSize(s);
      const zFront = b.max.z + 0.004;
      monitorCorners = [
        new THREE.Vector3(b.min.x, b.max.y, zFront),
        new THREE.Vector3(b.max.x, b.max.y, zFront),
        new THREE.Vector3(b.min.x, b.min.y, zFront),
        new THREE.Vector3(b.max.x, b.min.y, zFront)
      ];

      const edges = new THREE.EdgesGeometry(new THREE.BoxGeometry(s.x + 0.032, s.y + 0.032, 0.02));
      monitorGlowMesh = new THREE.LineSegments(
        edges,
        new THREE.LineBasicMaterial({ color: 0xff66c4, transparent: true, opacity: 0 })
      );
      monitorGlowMesh.position.set(c.x, c.y, c.z + 0.012);
      scene.add(monitorGlowMesh);
    }

    initialized = true;
    })();
    try {
      await initPromise;
    } catch (e) {
      initPromise = null;
      throw e;
    }
  }

  function applyCamera() {
    if (!camera) return;
    camera.position.set(camPos.x, camPos.y, camPos.z);
    camera.rotation.set(pitch, yaw, 0, "YXZ");
    if (Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov += (targetFov - camera.fov) * 0.16;
      camera.updateProjectionMatrix();
    }
  }

  function animateCameraTo(from, to, durationMs, easingFn, onDone) {
    if (animRafId) cancelAnimationFrame(animRafId);
    transitioning = true;
    const t0 = performance.now();
    function step(now) {
      const raw = Math.min(1, (now - t0) / durationMs);
      const t = easingFn(raw);
      camPos.x = from.x + (to.x - from.x) * t;
      camPos.y = from.y + (to.y - from.y) * t;
      camPos.z = from.z + (to.z - from.z) * t;

      let dyaw = ((to.yaw - from.yaw + Math.PI) % (Math.PI * 2)) - Math.PI;
      if (dyaw < -Math.PI) dyaw += Math.PI * 2;
      yaw = from.yaw + dyaw * t;
      pitch = from.pitch + (to.pitch - from.pitch) * t;
      targetYaw = yaw;
      targetPitch = pitch;

      applyCamera();
      // Subtle building camera shake while staring at Wisteria behind you (vignette + static active!)
      if (horrorLungeStarted && horrorStareStartMs > 0 && camera) {
        const prog = Math.min(1, ((now || performance.now()) - horrorStareStartMs) / 3000);
        const amp = 0.004 + prog * 0.018;
        camera.rotation.y += (Math.random() - 0.5) * amp;
        camera.rotation.x += (Math.random() - 0.5) * amp;
      }
      updateSpatialListener();
      if (renderer && scene && camera) {
        renderer.render(scene, camera);
        updateProjectedMonitor();
      }

      if (raw < 1) {
        animRafId = requestAnimationFrame(step);
      } else {
        animRafId = 0;
        transitioning = false;
        if (onDone) onDone();
      }
    }
    animRafId = requestAnimationFrame(step);
  }

  const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
  const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  function updateHover() {
    if (!monitorMesh || !raycaster || !camera || transitioning) return;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObject(monitorMesh, false);
    const isHit = hits.length > 0;
    if (isHit !== monitorHovered) {
      monitorHovered = isHit;
      overlay.classList.toggle("is-monitor-hover", monitorHovered);
      document.body.classList.toggle("is-monitor-hover", monitorHovered);
      if (hintEl) hintEl.hidden = !monitorHovered;
    }
    if (monitorGlowMesh) {
      const targetOp = monitorHovered ? 0.95 : 0.0;
      monitorGlowMesh.material.opacity += (targetOp - monitorGlowMesh.material.opacity) * 0.2;
    }
  }

  function loop(now) {
    if (!active) return;
    rafId = requestAnimationFrame(loop);

    // Advance animated GLSL rain outside both windows
    const tSec = (now || performance.now()) * 0.001;
    for (let i = 0; i < rainUniformsList.length; i++) {
      rainUniformsList[i].uTime.value = tSec;
    }

    // Gently spin fallback PC case fans if active
    for (let i = 0; i < spinningFans.length; i++) {
      spinningFans[i].rotation.z += 0.14;
    }

    // Backrooms / Plains-style stalking breathing sway + violent erratic head-twitching on real Mixamo bones!
    if (horrorBones && horrorBindQuats) {
      const THREE = window.THREE;
      horrorTwitchClock += 1;
      const axX = new THREE.Vector3(1, 0, 0);
      const axY = new THREE.Vector3(0, 1, 0);
      const axZ = new THREE.Vector3(0, 0, 1);
      const qTmp = new THREE.Quaternion();

      // Subtle eerie hunched breathing on spine
      if (horrorBones.mixamorigSpine1 && horrorBindQuats.mixamorigSpine1) {
        const br = Math.sin(tSec * 2.1) * 0.045;
        horrorBones.mixamorigSpine1.quaternion
          .copy(horrorBindQuats.mixamorigSpine1)
          .multiply(qTmp.setFromAxisAngle(axX, 0.14 + br));
      }

      // Erratic Backrooms head-twitch bursts (brief frozen crooked stares broken by violent high-speed snaps!)
      const burst = Math.sin(tSec * 3.7) * Math.sin(tSec * 1.9);
      const intense = horrorLungeStarted ? 1.55 : (burst > -0.1 ? 1.0 : 0.14);
      if (horrorTwitchClock % 2 === 0 && horrorBones.mixamorigHead && horrorBindQuats.mixamorigHead) {
        const rx = (Math.random() - 0.5) * 0.58 * intense;
        const ry = (Math.random() - 0.5) * 0.72 * intense;
        const rz = (Math.random() - 0.5) * 1.25 * intense;
        const q = horrorBindQuats.mixamorigHead.clone();
        q.multiply(qTmp.setFromAxisAngle(axZ, rz));
        q.multiply(qTmp.setFromAxisAngle(axY, ry));
        q.multiply(qTmp.setFromAxisAngle(axX, rx));
        horrorBones.mixamorigHead.quaternion.copy(q);

        if (horrorBones.mixamorigNeck && horrorBindQuats.mixamorigNeck) {
          const qn = horrorBindQuats.mixamorigNeck.clone();
          qn.multiply(qTmp.setFromAxisAngle(axZ, rz * 0.35));
          qn.multiply(qTmp.setFromAxisAngle(axX, 0.12 + rx * 0.25));
          horrorBones.mixamorigNeck.quaternion.copy(qn);
        }
      }
    }

    if (!transitioning) {
      yaw += (targetYaw - yaw) * 0.22;
      pitch += (targetPitch - pitch) * 0.22;

      if (hoverDirty) {
        hoverDirty = false;
        updateHover();
      }
      if (monitorGlowMesh) {
        const targetOp = monitorHovered ? 0.95 : 0.0;
        if (Math.abs(targetOp - monitorGlowMesh.material.opacity) > 0.01) {
          monitorGlowMesh.material.opacity += (targetOp - monitorGlowMesh.material.opacity) * 0.2;
        }
      }

      applyCamera();
      // Subtle building camera shake while staring at Wisteria behind you (vignette + static active!)
      if (horrorLungeStarted && horrorStareStartMs > 0 && camera) {
        const prog = Math.min(1, ((now || performance.now()) - horrorStareStartMs) / 3000);
        const amp = 0.004 + prog * 0.018;
        camera.rotation.y += (Math.random() - 0.5) * amp;
        camera.rotation.x += (Math.random() - 0.5) * amp;
      }
      updateSpatialListener();
      if (renderer && scene && camera) {
        renderer.render(scene, camera);
        updateProjectedMonitor();
      }

      // If waiting for the player to manually look behind themselves in horror mode, start the 3-second stare -> blackout + neck snap!
      if (horrorWaitingLookBehind && !horrorLungeStarted && horrorWisteriaGroup && camera) {
        const THREE = window.THREE;
        const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
        const toWist = new THREE.Vector3(
          horrorWisteriaGroup.position.x - camPos.x,
          1.22 - camPos.y,
          horrorWisteriaGroup.position.z - camPos.z
        ).normalize();
        if (fwd.dot(toWist) > 0.65) {
          horrorWaitingLookBehind = false;
          horrorLungeStarted = true;
          runWisteriaStareAndNeckSnap();
        }
      }
    }
  }

  async function enterRoom() {
    if (active || transitioning) return;
    overlay.hidden = false;
    overlay.classList.remove("is-closing");
    if (loading) loading.hidden = initialized;

    try {
      await initScene();
    } catch (err) {
      console.error("[KurizuRoomSim] Failed to load 3D room:", err);
      if (loading) loading.textContent = "Failed to load room model.";
      setTimeout(() => { overlay.hidden = true; }, 1400);
      return;
    }

    if (loading) loading.hidden = true;
    active = true;
    monitorHovered = false;
    if (hintEl) hintEl.hidden = true;
    if (hudLayer) hudLayer.hidden = false;
    overlay.classList.remove("is-monitor-hover");
    document.body.classList.remove("is-monitor-hover");
    document.body.classList.add("is-in-3d-room");
    targetFov = 66;
    if (camera) {
      camera.fov = 66;
      camera.updateProjectionMatrix();
    }

    const startPose = { ...MONITOR_CAM };
    camPos.x = startPose.x;
    camPos.y = startPose.y;
    camPos.z = startPose.z;
    yaw = startPose.yaw;
    pitch = startPose.pitch;
    applyCamera();
    renderer.render(scene, camera);
    updateProjectedMonitor();

    void overlay.offsetWidth;
    overlay.classList.add("is-open");
    startRainAmbience();
    setMonitorSpatialMode(true);

    animateCameraTo(startPose, CHAIR_CAM, 850, easeOutCubic, () => {
      rafId = requestAnimationFrame(loop);
    });
  }

  function exitRoom() {
    if (!active || horrorLocked) return;
    if (animRafId) { cancelAnimationFrame(animRafId); animRafId = 0; }
    cancelAnimationFrame(rafId);
    stopRainAmbience(false);
    setMonitorSpatialMode(false);
    overlay.classList.remove("is-monitor-hover");
    document.body.classList.remove("is-monitor-hover");
    if (hintEl) hintEl.hidden = true;

    const fromPose = { x: camPos.x, y: camPos.y, z: camPos.z, yaw, pitch };
    animateCameraTo(fromPose, MONITOR_CAM, 640, easeInOutCubic, () => {
      overlay.classList.add("is-closing");
      overlay.classList.remove("is-open");
      if (hudLayer) hudLayer.hidden = true;
      document.body.classList.remove("is-in-3d-room");
      if (desktopStage) {
        desktopStage.style.transform = "";
        desktopStage.style.visibility = "";
      }
      active = false;
      setTimeout(() => {
        overlay.hidden = true;
        overlay.classList.remove("is-closing");
      }, 320);
    });
  }

  function resetView() {
    if (!active || transitioning) return;
    const fromPose = { x: camPos.x, y: camPos.y, z: camPos.z, yaw, pitch };
    animateCameraTo(fromPose, CHAIR_CAM, 520, easeOutCubic);
  }

  canvas.addEventListener("pointerdown", (e) => {
    if (!active || transitioning) return;
    isDragging = true;
    dragMoved = 0;
    lastPtrX = e.clientX;
    lastPtrY = e.clientY;
    canvas.setPointerCapture?.(e.pointerId);
  });

  canvas.addEventListener("pointermove", (e) => {
    if (!active) return;
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    hoverDirty = true;

    if (!isDragging || transitioning) return;
    const dx = e.clientX - lastPtrX;
    const dy = e.clientY - lastPtrY;
    lastPtrX = e.clientX;
    lastPtrY = e.clientY;
    dragMoved += Math.hypot(dx, dy);

    targetYaw += dx * 0.0046;
    targetPitch = Math.max(-1.28, Math.min(1.15, targetPitch + dy * 0.0042));
  });

  canvas.addEventListener("pointerup", (e) => {
    if (!isDragging) return;
    isDragging = false;
    canvas.releasePointerCapture?.(e.pointerId);
    if (dragMoved < 7 && active && !transitioning && monitorMesh && raycaster && camera) {
      const rect = canvas.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      if (raycaster.intersectObject(monitorMesh, false).length > 0) {
        exitRoom();
      }
    }
  });

  canvas.addEventListener("wheel", (e) => {
    if (!active || transitioning) return;
    e.preventDefault();
    targetFov = Math.max(38, Math.min(82, targetFov + Math.sign(e.deltaY) * 4));
  }, { passive: false });

  window.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (horrorLocked) {
      e.preventDefault();
      return;
    }
    // Don't hijack Escape while BIOS boot or Welcome screen is still visible
    const bootEl = document.getElementById("osBootScreen");
    const welEl  = document.getElementById("osWelcomeScreen");
    if ((bootEl && !bootEl.hidden) || (welEl && !welEl.hidden)) return;

    if (active) {
      e.preventDefault();
      exitRoom();
    } else if (!transitioning) {
      e.preventDefault();
      enterRoom();
    }
  });

  window.addEventListener("resize", () => {
    if (!renderer || !camera) return;
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    updateProjectedMonitor();
  });

  backBtn?.addEventListener("click", exitRoom);
  resetBtn?.addEventListener("click", resetView);

  document.getElementById("stepOutRoomBtn")?.addEventListener("click", enterRoom);
  document.getElementById("startRoomBtn")?.addEventListener("click", () => {
    document.getElementById("startMenu")?.setAttribute("hidden", "");
    enterRoom();
  });

  // Preload trimmed neck-snap MP3 SFX (0.41s active crack, zero silence)
  const neckSnapAudio = new Audio("assets/kinito/neck-snap.mp3");
  neckSnapAudio.preload = "auto";
  neckSnapAudio.volume = 1.0;

  function playRealNeckSnapSfx() {
    try {
      neckSnapAudio.currentTime = 0;
      neckSnapAudio.play().catch(() => {});
    } catch (_) {}
  }

  function playHorrorJumpscareAudio(kind) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!rainAudioCtx) rainAudioCtx = new AC();
      if (rainAudioCtx.state === "suspended") rainAudioCtx.resume().catch(() => {});
      const ac = rainAudioCtx;
      const now = ac.currentTime;

      if (kind === "creak") {
        const osc = ac.createOscillator();
        const g = ac.createGain();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(92, now);
        osc.frequency.exponentialRampToValueAtTime(48, now + 0.45);
        g.gain.setValueAtTime(0.07, now);
        g.gain.exponentialRampToValueAtTime(0.0005, now + 0.48);
        osc.connect(g); g.connect(ac.destination);
        osc.start(now); osc.stop(now + 0.5);
      }
    } catch (_) {}
  }

  async function spawnBrokenNeckWisteria3D() {
    const THREE = window.THREE;
    if (!THREE || !scene) return null;
    if (horrorWisteriaGroup) {
      scene.remove(horrorWisteriaGroup);
      horrorWisteriaGroup = null;
    }
    horrorBones = null;
    horrorBindQuats = null;

    const grp = new THREE.Group();
    // Stand in the dark open corner to the LEFT of the fan in your POV (her right!), far behind your chair facing -Z
    grp.position.set(0.68, 0.0, 1.08);
    grp.rotation.y = Math.PI;

    const loader = new THREE.GLTFLoader();

    // 1. Extract the scary face texture from kurizu_scary_face.glb (same UV topology as rigged Mixamo Wisteria!)
    let scaryMap = null;
    try {
      const loadScaryGltf = async () => {
        const loadViaScript = async () => {
          if (!window.__KURIZU_GLB_SCARY) await loadScript("assets/models/kurizu-scary-data.js");
          const b64 = window.__KURIZU_GLB_SCARY;
          if (!b64) throw new Error("Scary model data missing");
          const bin = atob(b64);
          const bytes = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
          return new Promise((res, rej) => loader.parse(bytes.buffer, "", res, rej));
        };
        if (window.location.protocol === "file:") return loadViaScript();
        try {
          return await new Promise((res, rej) => loader.load("assets/models/kurizu_scary_face.glb", res, undefined, rej));
        } catch (_) {
          return loadViaScript();
        }
      };
      const scaryGltf = await loadScaryGltf();
      scaryGltf.scene.traverse((o) => {
        if (o.isMesh && o.material && o.material.map && !scaryMap) {
          scaryMap = o.material.map;
          scaryMap.encoding = THREE.sRGBEncoding;
        }
      });
    } catch (e) {
      console.warn("[KurizuRoomSim] scary texture extract failed:", e);
    }

    // 2. Load the RIGGED Mixamo Wisteria (PLAYER_MODEL_BASE64), swap in the scary face texture, and pose her stalking (NO T-pose!)
    if (window.PLAYER_MODEL_BASE64) {
      try {
        const bin = atob(window.PLAYER_MODEL_BASE64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        const gltf = await new Promise((res, rej) => loader.parse(bytes.buffer, "", res, rej));
        const model = gltf.scene;
        model.updateMatrixWorld(true);

        const bones = {};
        const bindQ = {};
        model.traverse((o) => {
          if (o.isBone) {
            bones[o.name] = o;
            bindQ[o.name] = o.quaternion.clone();
          }
          if (o.isMesh) {
            o.frustumCulled = false;
            o.castShadow = false;
            o.receiveShadow = true;
            const mats = Array.isArray(o.material) ? o.material : [o.material];
            mats.forEach((mt) => {
              if (!mt) return;
              if (scaryMap) {
                mt.map = scaryMap;
                mt.needsUpdate = true;
              }
              // No light emission from the model
              if (mt.emissive) mt.emissive.setHex(0x000000);
              if ("emissiveIntensity" in mt) mt.emissiveIntensity = 0;
              if (mt.isMeshStandardMaterial) {
                mt.envMapIntensity = 0.22;
                mt.roughness = 0.78;
              }
            });
          }
        });

        // Scale accurately from Mixamo skeleton bones (~1.52m standing height)
        const boneBox = new THREE.Box3();
        const v = new THREE.Vector3();
        const boneKeys = Object.keys(bones);
        if (boneKeys.length > 0) {
          boneKeys.forEach((k) => {
            bones[k].getWorldPosition(v);
            boneBox.expandByPoint(v);
          });
          const height = Math.max(0.001, (boneBox.max.y - boneBox.min.y) * 1.38);
          const scale = 1.52 / height;
          model.scale.setScalar(scale);
          model.position.set(0, -boneBox.min.y * scale, 0);
        }

        // Apply exact Mixamo arm-down stalking pose (matching game/index.html: +80° around X drops both arms naturally to her sides!)
        const axX = new THREE.Vector3(1, 0, 0);
        const rad = Math.PI / 180;
        const qTmp = new THREE.Quaternion();
        const rotBoneX = (name, deg) => {
          if (!bones[name]) return;
          bones[name].quaternion.multiply(qTmp.setFromAxisAngle(axX, deg * rad));
        };
        rotBoneX("mixamorigSpine", 4);
        rotBoneX("mixamorigSpine1", 6);
        rotBoneX("mixamorigSpine2", 5);
        rotBoneX("mixamorigLeftArm", 80);
        rotBoneX("mixamorigRightArm", 80);
        rotBoneX("mixamorigLeftForeArm", 15);
        rotBoneX("mixamorigRightForeArm", 15);

        // Save bind quaternions for real-time Backrooms head-twitching & spine breathing
        horrorBones = bones;
        horrorBindQuats = bindQ;

        model.updateMatrixWorld(true);
        grp.add(model);
      } catch (e) {
        console.warn("[KurizuRoomSim] Rigged scary Wisteria load failed:", e);
      }
    }

    // NO light emitted from the model — she lurks naturally in the dark shadows far behind you!
    scene.add(grp);
    horrorWisteriaGroup = grp;
    return grp;
  }

  async function runWisteriaStareAndNeckSnap() {
    // Turn on vignette + analog static interference + building camera shake for 3 full seconds (no extra stare sound!)
    horrorStareStartMs = performance.now();
    if (horrorFxEl) horrorFxEl.hidden = false;
    await new Promise((r) => setTimeout(r, 3000));

    // Cut ALL room light, rain, static, and music to PITCH BLACK instantly!
    horrorStareStartMs = 0;
    if (horrorFxEl) horrorFxEl.hidden = true;
    transitioning = true;
    isDragging = false;
    cancelAnimationFrame(rafId);
    stopRainAmbience(true);
    setMonitorSpatialMode(false);
    if (killScreen) {
      const kt = killScreen.querySelector(".room-sim__kill-text");
      if (kt) kt.textContent = ""; // Pure pitch-black darkness!
      killScreen.hidden = false;
    }

    // Tense beat of pitch-black silence AFTER screen goes black, then play the trimmed real neck-snap MP3!
    await new Promise((r) => setTimeout(r, 750));
    playRealNeckSnapSfx();

    // Hold pitch-black darkness for 2.6 seconds after the snap, then cleanly restore the desktop
    await new Promise((r) => setTimeout(r, 2600));

    if (horrorWisteriaGroup && scene) {
      scene.remove(horrorWisteriaGroup);
      horrorWisteriaGroup = null;
    }
    horrorBones = null;
    horrorBindQuats = null;
    if (killScreen) killScreen.hidden = true;
    overlay.classList.remove("is-open", "is-closing");
    overlay.hidden = true;
    if (hudLayer) hudLayer.hidden = true;
    document.body.classList.remove("is-in-3d-room", "is-monitor-hover");
    if (desktopStage) {
      desktopStage.style.transform = "";
      desktopStage.style.visibility = "";
    }
    active = false;
    transitioning = false;
    horrorLocked = false;
    horrorWaitingLookBehind = false;
    horrorLungeStarted = false;
  }

  async function triggerWisteriaHorror() {
    if (horrorLocked) return;
    horrorLocked = true;
    horrorWaitingLookBehind = false;
    horrorLungeStarted = false;

    // Ensure the 3D room is loaded and open
    overlay.hidden = false;
    overlay.classList.remove("is-closing");
    if (loading) loading.hidden = initialized;
    try {
      await initScene();
    } catch (_) {
      horrorLocked = false;
      return;
    }
    if (loading) loading.hidden = true;

    // Hide normal HUD controls so the player cannot click Back to PC or Esc out
    if (hudLayer) hudLayer.hidden = true;
    if (hintEl) hintEl.hidden = true;
    overlay.classList.remove("is-monitor-hover");
    document.body.classList.remove("is-monitor-hover");
    document.body.classList.add("is-in-3d-room");

    active = true;
    transitioning = false;
    if (animRafId) { cancelAnimationFrame(animRafId); animRafId = 0; }
    cancelAnimationFrame(rafId);

    // Spawn 3D broken-neck Wisteria silently standing right behind your chair
    await spawnBrokenNeckWisteria3D();

    // Place camera seated in chair facing the monitor ("LOOK BEHIND YOU") — player must manually drag to look behind!
    camPos.x = CHAIR_CAM.x;
    camPos.y = CHAIR_CAM.y;
    camPos.z = CHAIR_CAM.z;
    yaw = CHAIR_CAM.yaw;
    pitch = CHAIR_CAM.pitch;
    targetYaw = yaw;
    targetPitch = pitch;
    targetFov = 64;
    if (camera) {
      camera.fov = 64;
      camera.updateProjectionMatrix();
    }
    applyCamera();
    void overlay.offsetWidth;
    overlay.classList.add("is-open");
    startRainAmbience();
    setMonitorSpatialMode(true);
    renderer.render(scene, camera);
    updateProjectedMonitor();

    // Subtle creak behind your chair — jumpscare will NOT trigger until you actually turn around and look behind you!
    setTimeout(() => {
      if (horrorLocked && !horrorLungeStarted) playHorrorJumpscareAudio("creak");
    }, 650);

    horrorWaitingLookBehind = true;
    rafId = requestAnimationFrame(loop);
  }

  window.KurizuRoomSim = {
    enter: enterRoom,
    exit: exitRoom,
    preload: () => initScene().catch(() => {}),
    triggerWisteriaHorror,
    isActive: () => active
  };

  // Start preloading the 3D room on desktop only (skip auto-preload on phones/tablets so mobile browsers don't spike GPU/RAM memory)
  const isTouchOrSmallScreen = window.innerWidth <= 900 || (window.matchMedia && window.matchMedia("(pointer: coarse)").matches);
  if (!isTouchOrSmallScreen) {
    window.setTimeout(() => {
      if (!initialized && !initPromise) {
        initScene().catch(() => {});
      }
    }, 150);
  }
})();
