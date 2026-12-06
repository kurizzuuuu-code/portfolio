/* ============================================================
   WISTERIA: LAST STAND — Moonlit Sanctuary Core Defense Shooter
   Moon & Water Map · Magic Tree CPU · Spider Repair Bot · Rocket Gun · Gun-Bots (S/M/L) · Malfoy & Gremlin Bosses
   ============================================================ */
(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);

  // DOM References
  const canvas = $("gameCanvas");
  const meltCanvas = $("meltCanvas");
  const meltCtx = meltCanvas ? meltCanvas.getContext("2d") : null;
  const fxOverlay = $("fxOverlay");
  const bossGlitchOverlay = $("bossGlitchOverlay");
  const bossGlitchTag = $("bossGlitchTag");
  const bossFadeOverlay = $("bossFadeOverlay");
  const dmgLayer = $("damageFloatLayer");
  const cmdLayer = $("cmdLayer");
  const bsodOverlay = $("bsodOverlay");
  const bsodPct = $("bsodPct");
  const bsodShutdown = $("bsodShutdown");
  const btnRebootPc = $("btnRebootPc");
  const hudEl = $("hud");
  const titleScreen = $("titleScreen");
  const bootModelLine = $("bootModelLine");
  const bootStatusLine = $("bootStatusLine");
  const btnStartNormal = $("btnStartNormal");
  const btnStartBossRush = $("btnStartBossRush");

  const hudHpFill = $("hudHpFill");
  const hudHpText = $("hudHpText");
  const hudTimer = $("hudTimer");
  const hudKills = $("hudKills");
  const hudWave = $("hudWave");
  const hudDashPill = $("hudDashPill");
  const hudDashText = $("hudDashText");
  const hudRocketPill = $("hudRocketPill");
  const hudRocketText = $("hudRocketText");
  const statusDebuffBar = $("statusDebuffBar");
  const hudFps = $("hudFps");

  const treeHpFill = $("treeHpFill");
  const treeHpText = $("treeHpText");
  const repairFill = $("repairFill");
  const repairText = $("repairText");
  const spiderStatus = $("spiderStatus");

  const bossBar = $("bossBar");
  const bossPortrait = $("bossPortrait");
  const bossName = $("bossName");
  const bossPhase = $("bossPhase");
  const bossHpFill = $("bossHpFill");
  const bossHpTrail = $("bossHpTrail");
  const bossTaunt = $("bossTaunt");
  const bossCastBox = $("bossCastBox");
  const bossCastLabel = $("bossCastLabel");
  const bossCastHint = $("bossCastHint");
  const bossCastFill = $("bossCastFill");
  const bossCastBreakFill = $("bossCastBreakFill");
  const bossIntroBanner = $("bossIntroBanner");
  const bossIntroTag = $("bossIntroTag");
  const bossIntroTitle = $("bossIntroTitle");
  const bossIntroSub = $("bossIntroSub");

  const btnAimToggle = $("btnAimToggle");
  const aimModeText = $("aimModeText");
  const btnAutoFireToggle = $("btnAutoFireToggle");
  const autoFireText = $("autoFireText");
  const btnMute = $("btnMute");
  const muteText = $("muteText");
  const btnPause = $("btnPause");

  const pauseModal = $("pauseModal");
  const optAutoAim = $("optAutoAim");
  const optAutoFire = $("optAutoFire");
  const optBloom = $("optBloom");
  const optShadows = $("optShadows");
  const optGlitchFx = $("optGlitchFx");
  const optSfx = $("optSfx");
  const btnResume = $("btnResume");
  const btnPauseRestart = $("btnPauseRestart");

  const endModal = $("endModal");
  const endBadge = $("endBadge");
  const endTitle = $("endTitle");
  const endSubtitle = $("endSubtitle");
  const endTime = $("endTime");
  const endKills = $("endKills");
  const endLevel = $("endLevel");
  const btnContinueEndless = $("btnContinueEndless");
  const btnPlayAgain = $("btnPlayAgain");

  const touchStick = $("touchStick");
  const touchStickKnob = $("touchStickKnob");
  const touchDashBtn = $("touchDashBtn");
  const touchRocketBtn = $("touchRocketBtn");

  const ARENA_RADIUS = 27.5;
  const POTIONS_ARENA_RADIUS = 11.4;
  const POTIONS_MINI_SCALE = 0.58; // Shrink Kurizu & Malfoy on the Potions Table so the round table feels huge!
  const PLAYER_HITBOX_RADIUS = 0.12;
  const PLAYER_MOVE_RADIUS = 0.52;
  const getPlayerMoveRadius = () => (state.arenaMode === "potions" ? PLAYER_MOVE_RADIUS * POTIONS_MINI_SCALE : PLAYER_MOVE_RADIUS);
  const getPlayerHitboxRadius = () => (state.arenaMode === "potions" ? PLAYER_HITBOX_RADIUS * 0.78 : PLAYER_HITBOX_RADIUS);
  const WATER_Y = 0.0;

  // Settings & Runtime State
  const settings = {
    autoAim: false,
    autoFire: true,
    bloom: true,
    shadows: true,
    glitchFx: true,
    sfx: true,
  };

  const state = {
    phase: "title", // title | playing | paused | bsod | victory | gameover
    mode: "normal", // normal | bossrush
    arenaMode: "sanctuary", // sanctuary | potions
    sanctuaryReturnPos: { x: 0, z: 7.2 },
    bossCutscene: null, // null | { phase: "closeup", timer, closeupDur, bossType }
    endless: false,
    time: 0,
    kills: 0,
    waveLevel: 1,
    repairProgress: 0, // 0 .. 100
    coreHp: 500,
    maxCoreHp: 500,
    treeUnderAttackTimer: 0,
    spawnTimer: 0,
    malfoidSpawned: false,
    malfoidDefeated: false,
    gremlinSpawned: false,
    gremlinDefeated: false,
    nextBossTimer: 0,
    bossIntroTimer: 0,
    cameraShake: 0,
    fpsFrames: 0,
    fpsTimer: 0,
    currentFps: 60,
  };

  /* ============================================================
     WEB AUDIO SYNTHESIZER
     ============================================================ */
  let audioCtx = null;
  function ensureAudio() {
    if (!settings.sfx) return null;
    if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playSfx(kind) {
    if (!settings.sfx) return;
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (kind === "shoot") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(160, now + 0.08);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.start(now);
      osc.stop(now + 0.095);
    } else if (kind === "rocket") {
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(75, now + 0.22);
      gain.gain.setValueAtTime(0.095, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.23);
      osc.start(now);
      osc.stop(now + 0.24);
    } else if (kind === "explosion") {
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.28);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.29);
      osc.start(now);
      osc.stop(now + 0.3);
    } else if (kind === "laser") {
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(980, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.16);
      gain.gain.setValueAtTime(0.075, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
      osc.start(now);
      osc.stop(now + 0.18);
    } else if (kind === "core") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(740, now);
      osc.frequency.exponentialRampToValueAtTime(1240, now + 0.08);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.start(now);
      osc.stop(now + 0.095);
    } else if (kind === "dash") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(860, now + 0.12);
      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.start(now);
      osc.stop(now + 0.14);
    } else if (kind === "hit") {
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(145, now);
      osc.frequency.linearRampToValueAtTime(70, now + 0.14);
      gain.gain.setValueAtTime(0.095, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.start(now);
      osc.stop(now + 0.16);
    } else if (kind === "bossIntro") {
      osc.type = "sawtooth";
      [220, 196, 165, 110].forEach((f, i) => osc.frequency.setValueAtTime(f, now + i * 0.12));
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
      osc.start(now);
      osc.stop(now + 0.56);
    } else if (kind === "bossKill" || kind === "victory") {
      osc.type = "square";
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => osc.frequency.setValueAtTime(f, now + i * 0.075));
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
      osc.start(now);
      osc.stop(now + 0.5);
    } else if (kind === "gameover") {
      osc.type = "sawtooth";
      [330, 277, 220, 146].forEach((f, i) => osc.frequency.setValueAtTime(f, now + i * 0.12));
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
      osc.start(now);
      osc.stop(now + 0.56);
    } else if (kind === "spell") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.exponentialRampToValueAtTime(240, now + 0.14);
      gain.gain.setValueAtTime(0.065, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.start(now);
      osc.stop(now + 0.16);
    } else if (kind === "cmdErr") {
      osc.type = "square";
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.setValueAtTime(140, now + 0.06);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.start(now);
      osc.stop(now + 0.15);
    } else if (kind === "castInterrupt") {
      osc.type = "triangle";
      [523.25, 783.99, 1046.5].forEach((f, i) => osc.frequency.setValueAtTime(f, now + i * 0.05));
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc.start(now);
      osc.stop(now + 0.26);
    } else if (kind === "bsod") {
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(110, now);
      osc.frequency.linearRampToValueAtTime(58, now + 0.65);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
      osc.start(now);
      osc.stop(now + 0.74);
    }
  }

  /* ============================================================
     THREE.JS SCENE, MOONLIT LIGHTING & WATER-MOON SANCTUARY
     ============================================================ */
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x090216);
  scene.fog = new THREE.FogExp2(0x16062c, 0.0085);

  const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.2, 260);
  camera.position.set(0, 12.2, 19.5);

  let renderer = null;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance", preserveDrawingBuffer: true });
  } catch (e1) {
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
    } catch (e2) {
      bootStatusLine.textContent = "> error: WebGL not available in this browser.";
      return;
    }
  }
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(dpr);
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  if ("outputEncoding" in renderer) renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  const hemiLight = new THREE.HemisphereLight(0xd8b4fe, 0x16062c, 0.72);
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(0xf5d0fe, 1.05);
  dirLight.position.set(14, 24, 14);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(1024, 1024);
  dirLight.shadow.camera.near = 2;
  dirLight.shadow.camera.far = 85;
  dirLight.shadow.camera.left = -30;
  dirLight.shadow.camera.right = 30;
  dirLight.shadow.camera.top = 30;
  dirLight.shadow.camera.bottom = -30;
  dirLight.shadow.bias = -0.0008;
  scene.add(dirLight);
  scene.add(dirLight.target);

  const moonRimLight = new THREE.DirectionalLight(0xc4b5fd, 0.65);
  moonRimLight.position.set(0, 18, -32);
  scene.add(moonRimLight);

  const treeCoreLight = new THREE.PointLight(0xd946ef, 2.2, 22);
  treeCoreLight.position.set(0, 3.6, 0);
  scene.add(treeCoreLight);

  const playerLight = new THREE.PointLight(0xff7be6, 1.4, 11);
  playerLight.position.set(0, 2.4, 0);
  scene.add(playerLight);

  /* ============================================================
     ZERO-DEPENDENCY WEBGL BLOOM PIPELINE
     ============================================================ */
  function createBloomPipeline() {
    let w = Math.max(1, Math.floor(window.innerWidth * dpr));
    let h = Math.max(1, Math.floor(window.innerHeight * dpr));
    let bw = Math.max(1, Math.floor(w * 0.5));
    let bh = Math.max(1, Math.floor(h * 0.5));

    const rtOpts = {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
    };
    const rtScene = new THREE.WebGLRenderTarget(w, h, rtOpts);
    const rtBright = new THREE.WebGLRenderTarget(bw, bh, rtOpts);
    const rtBlurH = new THREE.WebGLRenderTarget(bw, bh, rtOpts);
    const rtBlurV = new THREE.WebGLRenderTarget(bw, bh, rtOpts);

    const postScene = new THREE.Scene();
    const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const quadGeo = new THREE.PlaneGeometry(2, 2);

    const quadVert = `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `;

    const brightMat = new THREE.ShaderMaterial({
      uniforms: { tDiffuse: { value: rtScene.texture }, threshold: { value: 0.62 } },
      vertexShader: quadVert,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform float threshold;
        varying vec2 vUv;
        void main() {
          vec4 c = texture2D(tDiffuse, vUv);
          float luma = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
          float knee = smoothstep(threshold - 0.16, threshold + 0.18, luma);
          gl_FragColor = vec4(c.rgb * knee * 1.15, 1.0);
        }
      `,
      depthTest: false,
      depthWrite: false,
    });

    const blurMat = new THREE.ShaderMaterial({
      uniforms: { tDiffuse: { value: rtBright.texture }, dir: { value: new THREE.Vector2(1 / bw, 0) } },
      vertexShader: quadVert,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform vec2 dir;
        varying vec2 vUv;
        void main() {
          vec3 sum = texture2D(tDiffuse, vUv).rgb * 0.227027;
          sum += texture2D(tDiffuse, vUv + dir * 1.3846).rgb * 0.316216;
          sum += texture2D(tDiffuse, vUv - dir * 1.3846).rgb * 0.316216;
          sum += texture2D(tDiffuse, vUv + dir * 3.2307).rgb * 0.070270;
          sum += texture2D(tDiffuse, vUv - dir * 3.2307).rgb * 0.070270;
          gl_FragColor = vec4(sum, 1.0);
        }
      `,
      depthTest: false,
      depthWrite: false,
    });

    const compMat = new THREE.ShaderMaterial({
      uniforms: {
        tScene: { value: rtScene.texture },
        tBloom: { value: rtBlurV.texture },
        strength: { value: 0.85 },
      },
      vertexShader: quadVert,
      fragmentShader: `
        uniform sampler2D tScene;
        uniform sampler2D tBloom;
        uniform float strength;
        varying vec2 vUv;
        void main() {
          vec3 base = texture2D(tScene, vUv).rgb;
          vec3 bloom = texture2D(tBloom, vUv).rgb;
          vec2 d = vUv - vec2(0.5);
          float vig = 1.0 - dot(d, d) * 0.24;
          vec3 col = (base + bloom * strength) * vig;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
      depthTest: false,
      depthWrite: false,
    });

    const quad = new THREE.Mesh(quadGeo, brightMat);
    postScene.add(quad);

    return {
      render() {
        renderer.setRenderTarget(rtScene);
        renderer.clear();
        renderer.render(scene, camera);

        quad.material = brightMat;
        brightMat.uniforms.tDiffuse.value = rtScene.texture;
        renderer.setRenderTarget(rtBright);
        renderer.render(postScene, postCam);

        quad.material = blurMat;
        blurMat.uniforms.tDiffuse.value = rtBright.texture;
        blurMat.uniforms.dir.value.set(1.6 / bw, 0);
        renderer.setRenderTarget(rtBlurH);
        renderer.render(postScene, postCam);

        blurMat.uniforms.tDiffuse.value = rtBlurH.texture;
        blurMat.uniforms.dir.value.set(0, 1.6 / bh);
        renderer.setRenderTarget(rtBlurV);
        renderer.render(postScene, postCam);

        quad.material = compMat;
        renderer.setRenderTarget(null);
        renderer.render(postScene, postCam);
      },
      resize() {
        const nw = Math.max(1, Math.floor(window.innerWidth * dpr));
        const nh = Math.max(1, Math.floor(window.innerHeight * dpr));
        bw = Math.max(1, Math.floor(nw * 0.5));
        bh = Math.max(1, Math.floor(nh * 0.5));
        rtScene.setSize(nw, nh);
        rtBright.setSize(bw, bh);
        rtBlurH.setSize(bw, bh);
        rtBlurV.setSize(bw, bh);
      },
    };
  }

  let bloomPipeline = null;
  try {
    bloomPipeline = createBloomPipeline();
  } catch (e) {
    bloomPipeline = null;
  }

  /* ============================================================
     CHESS-INSPIRED MOON, TWILIGHT WATER & SANCTUARY PLATFORM
     ============================================================ */
  const GLSL_NOISE = `
    float hash21(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }
    float vnoise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      float a = hash21(i);
      float b = hash21(i + vec2(1.0, 0.0));
      float c = hash21(i + vec2(0.0, 1.0));
      float d = hash21(i + vec2(1.0, 1.0));
      return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }
    float fbm(vec2 p) {
      float v = 0.0;
      float a = 0.5;
      mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
      for (int i = 0; i < 6; i++) {
        v += a * vnoise(p);
        p = rot * p * 2.04 + vec2(13.1, 7.7);
        a *= 0.5;
      }
      return v;
    }
  `;

  // 1. Starry Nebula Night Sky Dome
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {},
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      varying vec3 vWorldPos;
      ${GLSL_NOISE}
      void main() {
        vec3 dir = normalize(vWorldPos - vec3(0.0, ${WATER_Y.toFixed(2)}, 0.0));
        float h = clamp(dir.y, 0.0, 1.0);
        vec3 horizonCol = vec3(0.22, 0.06, 0.36);
        vec3 midCol = vec3(0.10, 0.024, 0.21);
        vec3 zenithCol = vec3(0.025, 0.006, 0.072);
        vec3 col = mix(horizonCol, midCol, smoothstep(0.0, 0.24, h));
        col = mix(col, zenithCol, smoothstep(0.20, 0.72, h));

        vec2 nebUv = vec2(atan(dir.x, -dir.z) * 1.9, dir.y * 5.2);
        float n1 = fbm(nebUv * 1.35 + vec2(1.4, 2.2));
        float n2 = fbm(nebUv * 2.8 - vec2(4.1, 0.9));
        float neb = smoothstep(0.42, 0.82, n1 * 0.65 + n2 * 0.35) * smoothstep(0.01, 0.16, h);
        col += vec3(0.28, 0.06, 0.42) * neb * 0.72;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(190, 32, 20), skyMat);
  skyDome.renderOrder = -2;
  scene.add(skyDome);

  // 2. Moon Halo & Organic 3D Cratered Rising Full/Half Moon
  function createGlowTexture(innerHex, midHex) {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d");
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0.0, innerHex);
    grad.addColorStop(0.3, midHex);
    grad.addColorStop(0.68, "rgba(168,85,247,0.08)");
    grad.addColorStop(1.0, "rgba(0,0,0,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  const moonHalo = new THREE.Mesh(
    new THREE.PlaneGeometry(78, 78),
    new THREE.MeshBasicMaterial({
      map: createGlowTexture("rgba(244,230,255,0.45)", "rgba(192,132,252,0.22)"),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    })
  );
  moonHalo.position.set(0, 9.5, -108);
  moonHalo.renderOrder = -1;
  scene.add(moonHalo);

  const moonMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    fog: false,
    uniforms: {},
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      ${GLSL_NOISE}
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r2 = dot(p, p);
        float r = sqrt(r2);
        float edgeAlpha = smoothstep(1.0, 0.976, r);
        if (edgeAlpha <= 0.001) discard;

        vec3 sp = vec3(p, sqrt(max(0.0, 1.0 - r2)));
        vec2 sphereUv = sp.xy / (0.65 + sp.z * 0.55);

        float mariaMask = fbm(sphereUv * 2.1 + vec2(3.7, 1.2));
        float ridgeDetail = fbm(sphereUv * 6.8 - vec2(2.3, 5.1));
        float microDetail = fbm(sphereUv * 18.0 + vec2(8.4, 3.9));

        vec2 rayCenter = vec2(-0.18, 0.16);
        vec2 dRay = p - rayCenter;
        float rayDist = length(dRay);
        float rayAng = atan(dRay.y, dRay.x);
        float streaks = pow(vnoise(vec2(rayAng * 9.0, rayDist * 3.5)), 2.2) * exp(-rayDist * 2.8);
        float craterCore = exp(-rayDist * rayDist * 65.0);

        float eps = 0.015;
        float hC = ridgeDetail * 0.65 + microDetail * 0.35;
        float hX = fbm((sphereUv + vec2(eps, 0.0)) * 6.8 - vec2(2.3, 5.1));
        float hY = fbm((sphereUv + vec2(0.0, eps)) * 6.8 - vec2(2.3, 5.1));
        vec3 bumpN = normalize(vec3((hC - hX) * 5.0, (hC - hY) * 5.0, 1.0));
        float sunDot = clamp(dot(normalize(sp + bumpN * 0.25), normalize(vec3(-0.22, 0.32, 0.92))), 0.0, 1.0);

        float maria = smoothstep(0.42, 0.68, mariaMask);
        vec3 mariaCol = vec3(0.58, 0.45, 0.75);
        vec3 highlandCol = vec3(0.96, 0.92, 1.0);
        vec3 baseCol = mix(highlandCol, mariaCol, maria * 0.72);
        baseCol *= 0.80 + 0.28 * (ridgeDetail * 0.55 + microDetail * 0.45);
        baseCol = mix(baseCol, vec3(1.0, 0.98, 1.0), clamp(streaks * 0.52 + craterCore * 0.65, 0.0, 0.75));
        baseCol *= 0.76 + 0.34 * pow(sunDot, 0.65);

        float rim = pow(1.0 - sp.z, 2.8);
        vec3 finalCol = mix(baseCol, vec3(1.0, 0.97, 1.0), rim * 0.48);
        gl_FragColor = vec4(finalCol, edgeAlpha);
      }
    `,
  });
  const moonMesh = new THREE.Mesh(new THREE.CircleGeometry(21.5, 96), moonMat);
  moonMesh.position.set(0, 7.5, -106);
  moonMesh.renderOrder = 0;
  scene.add(moonMesh);

  // 3. Twinkling Starfield
  const starCount = 980;
  const starPositions = new Float32Array(starCount * 3);
  const starColors = new Float32Array(starCount * 3);
  const starPhases = new Float32Array(starCount);
  const starSizes = new Float32Array(starCount);
  const starPalette = [
    new THREE.Color(0xffffff),
    new THREE.Color(0xf5d0fe),
    new THREE.Color(0xe879f9),
    new THREE.Color(0xc084fc),
    new THREE.Color(0xf472b6),
  ];
  for (let i = 0; i < starCount; i++) {
    const az = Math.random() * Math.PI * 2;
    const el = 0.02 + Math.pow(Math.random(), 1.45) * 0.9;
    const rad = 135 + Math.random() * 26;
    const cosEl = Math.cos(el);
    starPositions[i * 3] = Math.cos(az) * cosEl * rad;
    starPositions[i * 3 + 1] = WATER_Y + Math.sin(el) * rad;
    starPositions[i * 3 + 2] = Math.sin(az) * cosEl * rad;
    const col = starPalette[i % starPalette.length];
    starColors[i * 3] = col.r;
    starColors[i * 3 + 1] = col.g;
    starColors[i * 3 + 2] = col.b;
    starPhases[i] = Math.random() * Math.PI * 2;
    starSizes[i] = 2.0 + Math.pow(Math.random(), 2.2) * 7.5;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute("position", new THREE.BufferAttribute(starPositions, 3));
  starGeo.setAttribute("aColor", new THREE.BufferAttribute(starColors, 3));
  starGeo.setAttribute("aPhase", new THREE.BufferAttribute(starPhases, 1));
  starGeo.setAttribute("aSize", new THREE.BufferAttribute(starSizes, 1));
  const starMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
    uniforms: { uTime: { value: 0 } },
    vertexShader: `
      attribute vec3 aColor;
      attribute float aPhase;
      attribute float aSize;
      uniform float uTime;
      varying vec3 vColor;
      varying float vAlpha;
      varying float vSpark;
      void main() {
        vColor = aColor;
        vAlpha = 0.42 + 0.58 * (0.5 + 0.5 * sin(uTime * 1.4 + aPhase));
        vSpark = step(4.6, aSize);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vAlpha;
      varying float vSpark;
      void main() {
        vec2 q = gl_PointCoord - vec2(0.5);
        float d = length(q);
        if (d > 0.5) discard;
        float core = exp(-d * d * 38.0);
        float crossRay = (exp(-abs(q.x) * 26.0) * exp(-abs(q.y) * 5.5) + exp(-abs(q.y) * 26.0) * exp(-abs(q.x) * 5.5)) * 0.42 * vSpark;
        float glow = clamp(core + crossRay, 0.0, 1.0);
        gl_FragColor = vec4(mix(vColor, vec3(1.0), smoothstep(0.16, 0.0, d)), glow * vAlpha);
      }
    `,
  });
  const starField = new THREE.Points(starGeo, starMat);
  starField.renderOrder = -1;
  scene.add(starField);

  // 4. Ray-Reflected Twilight Purple Water Plane with Moon Reflection & Platform Ripple
  const waterMat = new THREE.ShaderMaterial({
    transparent: false,
    depthWrite: true,
    fog: false,
    uniforms: { uTime: { value: 0 } },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec3 vWorldPos;
      ${GLSL_NOISE}

      float waterHeight(vec2 p) {
        float h = 0.0;
        h += 0.58 * vnoise(vec2(p.x * 0.8 + uTime * 0.06, p.y * 2.2 + uTime * 0.25));
        h += 0.28 * vnoise(vec2(p.x * 1.8 - uTime * 0.08, p.y * 5.0 - uTime * 0.36));
        return h;
      }

      void main() {
        vec2 p = vWorldPos.xz;
        float dist = length(p);
        vec3 I = normalize(vWorldPos - cameraPosition);

        float eps = 0.08;
        float h0 = waterHeight(p);
        float hx = waterHeight(p + vec2(eps, 0.0));
        float hz = waterHeight(p + vec2(0.0, eps));
        float waveAmp = mix(0.042, 0.012, smoothstep(28.0, 90.0, dist));
        vec2 grad = vec2((h0 - hx) / eps, (h0 - hz) / eps) * waveAmp;

        vec3 N = normalize(vec3(grad.x, 1.0, grad.y));
        vec3 R = reflect(I, N);
        R.y = abs(R.y);

        float ndotv = clamp(dot(-I, N), 0.02, 1.0);
        float fresnel = 0.1 + 0.82 * pow(1.0 - ndotv, 3.0);

        vec3 baseBody = vec3(0.11, 0.04, 0.21);
        vec3 reflHorizon = vec3(0.50, 0.36, 0.68);
        vec3 reflSky = vec3(0.20, 0.08, 0.35);
        vec3 reflCol = mix(reflHorizon, reflSky, smoothstep(0.0, 0.28, R.y));

        if (R.z < -0.001) {
          float tMoon = (-106.0 - vWorldPos.z) / R.z;
          if (tMoon > 0.0) {
            vec3 hit = vWorldPos + R * tMoon;
            vec2 mOff = hit.xy - vec2(0.0, 7.5);
            float mr = length(mOff);
            float diskMask = smoothstep(22.5, 20.5, mr);
            float haloMask = exp(-pow(mr / 30.0, 2.0)) * 0.38;
            vec3 moonGlow = vec3(0.96, 0.90, 1.0) * diskMask + vec3(0.76, 0.56, 0.95) * haloMask;
            reflCol += moonGlow * 0.92;
          }
        }

        vec3 col = mix(baseBody, reflCol, fresnel);
        col = mix(col, vec3(0.42, 0.28, 0.58), smoothstep(32.0, 105.0, dist) * 0.55);

        // Soft glowing water boundary ring on the moonlit water surface (playable arena edge)
        float rimBand = exp(-pow((dist - 27.5) / 0.55, 2.0));
        float innerRipple = 0.5 + 0.5 * sin(dist * 1.4 - uTime * 2.2);
        float centerRipple = exp(-max(0.0, dist - 2.2) * 0.45) * innerRipple * 0.35;
        col += vec3(0.76, 0.32, 0.98) * (rimBand * 0.65 + centerRipple);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), waterMat);
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.set(0, WATER_Y, 0);
  waterMesh.renderOrder = 1;
  scene.add(waterMesh);

  // Subtle translucent water boundary rune ring (platform is purely the moonlit water)
  const waterArenaRing = new THREE.Mesh(
    new THREE.RingGeometry(ARENA_RADIUS - 0.12, ARENA_RADIUS + 0.28, 72),
    new THREE.MeshBasicMaterial({
      color: 0xa855f7,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.46,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  waterArenaRing.rotation.x = -Math.PI / 2;
  waterArenaRing.position.y = 0.02;
  scene.add(waterArenaRing);

  // Obstacle collider list (central Magic Tree CPU resting on the water)
  const obstacles = [{ shape: "circle", x: 0, z: 0, r: 2.35 }];

  // Solid hitboxes for every prop resting on the Potions Classroom round table
  const potionsObstacles = [
    { shape: "circle", name: "lamp", x: 0.2, z: -0.02, r: 1.48 },
    { shape: "box", name: "testTubes", minX: -0.25, maxX: 4.12, minZ: 4.65, maxZ: 5.52 },
    { shape: "circle", name: "yellowJar", x: -4.37, z: 4.13, r: 1.72 },
    { shape: "circle", name: "cauldron", x: -0.07, z: 8.8, r: 1.52 },
    { shape: "circle", name: "mortar", x: 3.47, z: 9.85, r: 1.18 },
    { shape: "circle", name: "greenFlask", x: -3.48, z: 8.72, r: 1.05 },
    { shape: "circle", name: "booksBack", x: -7.35, z: 6.45, r: 1.82 },
    { shape: "circle", name: "booksFront", x: -5.65, z: 8.85, r: 1.82 },
    { shape: "circle", name: "lilyVase", x: 7.75, z: 6.55, r: 1.38 },
    { shape: "circle", name: "redBottle", x: 6.0, z: 8.2, r: 0.88 },
  ];

  function hitsPotionsObstacle(x, z, r = 0.16) {
    if (state.arenaMode !== "potions") return false;
    for (const ob of potionsObstacles) {
      if (ob.shape === "box") {
        const nx = Math.max(ob.minX, Math.min(ob.maxX, x));
        const nz = Math.max(ob.minZ, Math.min(ob.maxZ, z));
        const dx = x - nx;
        const dz = z - nz;
        if (dx * dx + dz * dz < r * r) return true;
      } else {
        const dx = x - ob.x;
        const dz = z - ob.z;
        const hitR = ob.r + r;
        if (dx * dx + dz * dz < hitR * hitR) return true;
      }
    }
    return false;
  }

  function reflectOffPotionsObstacle(ep, r = 0.16) {
    if (state.arenaMode !== "potions") return false;
    for (const ob of potionsObstacles) {
      if (ob.shape === "box") {
        const nearX = Math.max(ob.minX, Math.min(ob.maxX, ep.x));
        const nearZ = Math.max(ob.minZ, Math.min(ob.maxZ, ep.z));
        const dx = ep.x - nearX;
        const dz = ep.z - nearZ;
        const d2 = dx * dx + dz * dz;
        if (d2 < r * r) {
          let nx = 0;
          let nz = 0;
          if (d2 > 1e-6) {
            const d = Math.sqrt(d2);
            nx = dx / d;
            nz = dz / d;
          } else {
            const dL = Math.abs(ep.x - ob.minX);
            const dR = Math.abs(ob.maxX - ep.x);
            const dT = Math.abs(ep.z - ob.minZ);
            const dB = Math.abs(ob.maxZ - ep.z);
            const m = Math.min(dL, dR, dT, dB);
            if (m === dL) nx = -1;
            else if (m === dR) nx = 1;
            else if (m === dT) nz = -1;
            else nz = 1;
          }
          ep.x = nearX + nx * (r + 0.06);
          ep.z = nearZ + nz * (r + 0.06);
          const dot = ep.vx * nx + ep.vz * nz;
          if (dot < 0) {
            ep.vx -= 2 * dot * nx;
            ep.vz -= 2 * dot * nz;
            ep.angle = Math.atan2(ep.vz, ep.vx);
            ep.turnRate = 0;
          }
          ep.bounces -= 1;
          return true;
        }
      } else {
        const dx = ep.x - ob.x;
        const dz = ep.z - ob.z;
        const hitR = ob.r + r;
        const d2 = dx * dx + dz * dz;
        if (d2 < hitR * hitR) {
          const d = Math.sqrt(d2);
          const nx = d > 1e-5 ? dx / d : 1;
          const nz = d > 1e-5 ? dz / d : 0;
          ep.x = ob.x + nx * (hitR + 0.06);
          ep.z = ob.z + nz * (hitR + 0.06);
          const dot = ep.vx * nx + ep.vz * nz;
          if (dot < 0) {
            ep.vx -= 2 * dot * nx;
            ep.vz -= 2 * dot * nz;
            ep.angle = Math.atan2(ep.vz, ep.vx);
            ep.turnRate = 0;
          }
          ep.bounces -= 1;
          return true;
        }
      }
    }
    return false;
  }

  function triggerBossFadeIn() {
    if (!bossFadeOverlay) return;
    bossFadeOverlay.classList.add("is-black");
    void bossFadeOverlay.offsetWidth;
    requestAnimationFrame(() => {
      bossFadeOverlay.classList.remove("is-black");
    });
  }

  // Drifting Purple Fireflies over Moonlit Water & Sanctuary
  const ffCount = 95;
  const ffGeo = new THREE.BufferGeometry();
  const ffPos = new Float32Array(ffCount * 3);
  for (let i = 0; i < ffCount; i++) {
    const a = Math.random() * Math.PI * 2;
    const d = 3 + Math.random() * (ARENA_RADIUS + 14);
    ffPos[i * 3] = Math.cos(a) * d;
    ffPos[i * 3 + 1] = 0.4 + Math.random() * 5.2;
    ffPos[i * 3 + 2] = Math.sin(a) * d;
  }
  ffGeo.setAttribute("position", new THREE.BufferAttribute(ffPos, 3));
  const ffPoints = new THREE.Points(
    ffGeo,
    new THREE.PointsMaterial({ color: 0xf0abfc, size: 0.22, transparent: true, opacity: 0.82, depthWrite: false })
  );
  scene.add(ffPoints);

  function getCurrentArenaRadius() {
    return state.arenaMode === "potions" ? POTIONS_ARENA_RADIUS : ARENA_RADIUS;
  }

  /* ============================================================
     POTIONS CLASSROOM 1v1 DUEL ARENA & BOSS ULTIMATE SHIELD.GLB
     ============================================================ */
  const potionsArenaGroup = new THREE.Group();
  potionsArenaGroup.visible = false;
  scene.add(potionsArenaGroup);

  const potionsHemiLight = new THREE.HemisphereLight(0xfff1d6, 0x1b2b20, 1.05);
  potionsArenaGroup.add(potionsHemiLight);

  const potionsLampLight = new THREE.PointLight(0xffdf99, 2.4, 38);
  potionsLampLight.position.set(0, 9.5, -1.5);
  potionsArenaGroup.add(potionsLampLight);

  const potionsCauldronLight = new THREE.PointLight(0x4ade80, 1.35, 22);
  potionsCauldronLight.position.set(-2.5, 3.2, 2.2);
  potionsArenaGroup.add(potionsCauldronLight);

  const potionsTableRimRing = new THREE.Mesh(
    new THREE.RingGeometry(POTIONS_ARENA_RADIUS - 0.14, POTIONS_ARENA_RADIUS + 0.16, 64),
    new THREE.MeshBasicMaterial({
      color: 0xd8b4fe,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  potionsTableRimRing.rotation.x = -Math.PI / 2;
  potionsTableRimRing.position.y = 0.03;
  potionsArenaGroup.add(potionsTableRimRing);

  const potionsAsset = { loaded: false, loading: false, model: null };
  const shieldAsset = { loaded: false, loading: false, template: null };

  function loadPotionsClassroomModel() {
    if (potionsAsset.loading || potionsAsset.loaded) return;
    potionsAsset.loading = true;
    loadGlbWithBase64("POTIONS_CLASSROOM_MODEL_BASE64", "assets/potions-classroom.glb", (gltf) => {
      const root = gltf.scene;
      root.updateMatrixWorld(true);

      let tableMesh = null;
      let floorMesh = null;
      root.traverse((o) => {
        if (o.isMesh) {
          o.frustumCulled = false;
          o.receiveShadow = true;
          const nm = (o.name || "").toLowerCase();
          if (nm.includes("tableset")) tableMesh = o;
          if (nm.includes("floor_pk")) floorMesh = o;
          if (o.material) {
            const fixMat = (mat) => {
              if (mat.map && "encoding" in mat.map) mat.map.encoding = THREE.sRGBEncoding;
              const mn = (mat.name || "").toLowerCase();
              if (mn.includes("lamp") || mn.includes("candle") || mn.includes("fire") || mn.includes("liquid")) {
                if ("emissiveIntensity" in mat) mat.emissiveIntensity = Math.max(mat.emissiveIntensity || 0, 0.75);
              }
              mat.needsUpdate = true;
              return mat;
            };
            o.material = Array.isArray(o.material) ? o.material.map(fixMat) : fixMat(o.material);
          }
        }
      });

      const wrapper = new THREE.Group();
      wrapper.add(root);
      wrapper.updateMatrixWorld(true);

      // Compute exact world position & radius of the round wooden tabletop (mesh local center -3.32, 0.68, -0.015, r = 1.00)
      let tableCenterW = new THREE.Vector3(0, 0, 0);
      let rawTableRadius = 1.25;
      let openDir = new THREE.Vector3(0, 0, 1);

      if (tableMesh) {
        tableCenterW = new THREE.Vector3(-3.32, 0.68, -0.015);
        tableMesh.localToWorld(tableCenterW);
        const rimW = new THREE.Vector3(-2.32, 0.68, -0.015);
        tableMesh.localToWorld(rimW);
        rawTableRadius = Math.max(0.001, Math.hypot(rimW.x - tableCenterW.x, rimW.z - tableCenterW.z));

        // Open side of the room is toward +X in raw classroom coords (opposite the curved potion shelves wall at -X)
        const openRefW = floorMesh
          ? floorMesh.localToWorld(new THREE.Vector3(2.2, 0, 0))
          : tableMesh.localToWorld(new THREE.Vector3(0.0, 0.68, -0.015));
        openDir.set(openRefW.x - tableCenterW.x, 0, openRefW.z - tableCenterW.z);
        if (openDir.lengthSq() > 1e-6) openDir.normalize();
        else openDir.set(0, 0, 1);
      }

      // Rotate so open room faces +Z (camera side) and potion shelves frame the background (-Z) like the reference view
      const curAngle = Math.atan2(openDir.x, openDir.z);
      const rotY = -curAngle;
      const s = POTIONS_ARENA_RADIUS / rawTableRadius;

      const stage = new THREE.Group();
      stage.add(wrapper);
      wrapper.position.set(-tableCenterW.x, -tableCenterW.y, -tableCenterW.z);
      stage.rotation.y = rotY;
      stage.scale.setScalar(s);

      potionsArenaGroup.add(stage);
      potionsAsset.model = stage;
      potionsAsset.loaded = true;
      potionsAsset.loading = false;
    });
  }

  function loadShieldModel() {
    if (shieldAsset.loading || shieldAsset.loaded) return;
    shieldAsset.loading = true;
    loadGlbWithBase64("SHIELD_MODEL_BASE64", "assets/shield.glb", (gltf) => {
      shieldAsset.template = gltf.scene;
      shieldAsset.loaded = true;
      shieldAsset.loading = false;
    });
  }

  function createBossShieldMesh(radius = 2.65, tintHex = 0x38bdf8) {
    const grp = new THREE.Group();
    const mats = [];

    if (shieldAsset.loaded && shieldAsset.template) {
      // shield.glb is a SkinnedMesh with force_shield_phase_1 emissive+alpha texture -> clone skeleton & keep MeshStandardMaterial
      for (let k = 0; k < 3; k++) {
        const panel = cloneSkinnedGltfScene(shieldAsset.template);
        panel.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(panel);
        const size = new THREE.Vector3();
        box.getSize(size);
        const span = Math.max(0.1, Math.max(size.x, size.y));
        const s = (radius * 1.9) / span;
        panel.scale.setScalar(s);
        panel.position.set(
          -((box.min.x + box.max.x) * 0.5) * s,
          -((box.min.y + box.max.y) * 0.5) * s,
          -((box.min.z + box.max.z) * 0.5) * s
        );

        panel.traverse((o) => {
          if (o.isMesh && o.material) {
            const buildShieldMat = (mat) => {
              const m = mat.clone();
              if (m.map && "encoding" in m.map) m.map.encoding = THREE.sRGBEncoding;
              if (m.emissiveMap && "encoding" in m.emissiveMap) m.emissiveMap.encoding = THREE.sRGBEncoding;
              if ("color" in m && m.color) m.color.setHex(tintHex).lerp(new THREE.Color(0xffffff), 0.35);
              if ("emissive" in m && m.emissive) {
                m.emissive.setHex(tintHex);
                m.emissiveIntensity = 1.65;
              }
              m.transparent = true;
              m.opacity = 0.88;
              m.side = THREE.DoubleSide;
              m.depthWrite = false;
              if (o.isSkinnedMesh) m.skinning = true;
              m.needsUpdate = true;
              mats.push(m);
              return m;
            };
            o.material = Array.isArray(o.material) ? o.material.map(buildShieldMat) : buildShieldMat(o.material);
            o.frustumCulled = false;
          }
        });

        const holder = new THREE.Group();
        const ang = (k / 3) * Math.PI * 2;
        holder.position.set(Math.sin(ang) * radius * 0.96, radius * 0.78, Math.cos(ang) * radius * 0.96);
        holder.rotation.y = ang;
        holder.add(panel);
        grp.add(holder);
      }
    } else {
      const domeMat = new THREE.MeshBasicMaterial({
        color: tintHex,
        wireframe: true,
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      mats.push(domeMat);
      const dome = new THREE.Mesh(new THREE.IcosahedronGeometry(radius * 0.92, 2), domeMat);
      dome.position.y = radius * 0.72;
      grp.add(dome);
    }

    const baseRingMat = new THREE.MeshBasicMaterial({
      color: tintHex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    mats.push(baseRingMat);
    const baseRing = new THREE.Mesh(new THREE.RingGeometry(radius * 0.84, radius * 0.96, 40), baseRingMat);
    baseRing.rotation.x = -Math.PI / 2;
    baseRing.position.y = 0.12;
    grp.add(baseRing);

    grp.userData.shieldData = { mats, baseColor: new THREE.Color(tintHex), hitFlash: 0, hasGlb: shieldAsset.loaded };
    return grp;
  }

  function attachBossUltimateShield(boss, tintHex) {
    if (!boss || !boss.mesh) return;
    removeBossUltimateShield(boss);
    const shieldRadius = boss.bossType === "gremlin" ? 3.05 : 2.55;
    const shieldMesh = createBossShieldMesh(shieldRadius, tintHex);
    boss.mesh.add(shieldMesh);
    boss.ultimateShield = shieldMesh;
  }

  function removeBossUltimateShield(boss, shatter = false) {
    if (!boss || !boss.ultimateShield) return;
    if (shatter) {
      spawnExplosion(boss.x, 1.6, boss.z, 0xc084fc, 2.2);
      spawnParticles(boss.x, 1.8, boss.z, 0x38bdf8, 18, 8.5);
    }
    if (boss.mesh) boss.mesh.remove(boss.ultimateShield);
    boss.ultimateShield = null;
  }

  function triggerTeleportFlash() {
    fxOverlay.classList.add("is-teleport");
    setTimeout(() => fxOverlay.classList.remove("is-teleport"), 420);
  }

  function clearNonBossViruses() {
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      if (!e.isBoss) {
        spawnParticles(e.x, 1.0, e.z, 0xa855f7, 4, 3.8);
        worldFxGroup.remove(e.mesh);
        enemies.splice(i, 1);
      }
    }
    pendingRiftSpawns.length = 0;
    for (let i = virusRifts.length - 1; i >= 0; i--) {
      worldFxGroup.remove(virusRifts[i].mesh);
      virusRifts.splice(i, 1);
    }
  }

  function setSanctuaryVisible(vis) {
    skyDome.visible = vis;
    moonMesh.visible = vis;
    moonHalo.visible = vis;
    starField.visible = vis;
    waterMesh.visible = vis;
    waterArenaRing.visible = vis;
    treeCoreGroup.visible = vis;
    spiderGroup.visible = vis;
    if (!vis) repairBeam.visible = false;
    ffPoints.visible = vis;
    treeCoreLight.visible = vis;
    moonRimLight.visible = vis;
  }

  function enterPotionsDuelArena() {
    if (state.arenaMode === "potions") return;
    state.sanctuaryReturnPos = { x: player.x, z: player.z };
    clearNonBossViruses();
    for (let i = enemyProjectiles.length - 1; i >= 0; i--) {
      worldFxGroup.remove(enemyProjectiles[i].mesh);
      enemyProjectiles.splice(i, 1);
    }
    for (let i = enemyLasers.length - 1; i >= 0; i--) {
      if (enemyLasers[i].grp) worldFxGroup.remove(enemyLasers[i].grp);
      enemyLasers.splice(i, 1);
    }
    for (let i = telegraphs.length - 1; i >= 0; i--) {
      worldFxGroup.remove(telegraphs[i].fill);
      worldFxGroup.remove(telegraphs[i].ring);
      telegraphs.splice(i, 1);
    }

    state.arenaMode = "potions";
    setSanctuaryVisible(false);
    if (treeBar) treeBar.hidden = true;

    // Place miniature Kurizu on the open right-front wood surface of the round Potions Classroom table
    playerGroup.scale.setScalar(POTIONS_MINI_SCALE);
    player.x = 4.4;
    player.z = 2.1;
    clampWithObstacles(player, getPlayerMoveRadius());
    playerGroup.position.set(player.x, 0, player.z);
    if (typeof aimPlane !== "undefined") aimPlane.constant = -0.68;

    potionsArenaGroup.visible = true;
    playerGroup.visible = true;
    worldFxGroup.visible = true;
    scene.background = new THREE.Color(0x111915);
    scene.fog = new THREE.FogExp2(0x141f1a, 0.0042);
    triggerBossFadeIn();
  }

  function exitPotionsDuelArena(silent = false) {
    playerGroup.visible = true;
    playerGroup.scale.setScalar(1);
    if (typeof aimPlane !== "undefined") aimPlane.constant = -1.15;
    worldFxGroup.visible = true;
    if (bossFadeOverlay) bossFadeOverlay.classList.remove("is-black");
    if (bossGlitchOverlay) bossGlitchOverlay.classList.remove("is-active", "is-exit");
    fxOverlay.classList.remove("is-glitch");
    state.bossCutscene = null;
    if (typeof clearPlayerDebuffs === "function") clearPlayerDebuffs();
    if (state.arenaMode !== "potions") return;
    for (let i = enemyProjectiles.length - 1; i >= 0; i--) {
      worldFxGroup.remove(enemyProjectiles[i].mesh);
      enemyProjectiles.splice(i, 1);
    }
    for (let i = enemyLasers.length - 1; i >= 0; i--) {
      if (enemyLasers[i].grp) worldFxGroup.remove(enemyLasers[i].grp);
      enemyLasers.splice(i, 1);
    }
    for (let i = telegraphs.length - 1; i >= 0; i--) {
      worldFxGroup.remove(telegraphs[i].fill);
      worldFxGroup.remove(telegraphs[i].ring);
      telegraphs.splice(i, 1);
    }

    state.arenaMode = "sanctuary";
    potionsArenaGroup.visible = false;
    setSanctuaryVisible(true);
    scene.background = new THREE.Color(0x090216);
    scene.fog = new THREE.FogExp2(0x16062c, 0.0085);
    if (treeBar) treeBar.hidden = false;

    player.x = state.sanctuaryReturnPos?.x ?? 0;
    player.z = state.sanctuaryReturnPos?.z ?? 7.2;
    clampWithObstacles(player, getPlayerMoveRadius());
    playerGroup.position.set(player.x, 0, player.z);
    camera.position.set(player.x * 0.68, 11.4, player.z * 0.68 + 18.2);
    camLookInitialized = false;
    if (!silent && bossGlitchOverlay) {
      if (bossGlitchTag) bossGlitchTag.textContent = "RETURNING TO MOONLIT SANCTUARY...";
      bossGlitchOverlay.classList.remove("is-active", "is-exit");
      void bossGlitchOverlay.offsetWidth;
      bossGlitchOverlay.classList.add("is-exit");
      window.setTimeout(() => bossGlitchOverlay.classList.remove("is-exit"), 480);
    }
    if (!silent) {
      triggerTeleportFlash();
      spawnExplosion(player.x, 1.1, player.z, 0xc084fc, 1.4);
      spawnDamagePop(player.x, 2.5, player.z, "RETURNED TO SANCTUARY!", "crit");
    }
  }

  /* ============================================================
     SHARED GLB HELPERS (BASE64 + SKINNED CLONING)
     ============================================================ */
  function base64ToArrayBuffer(base64) {
    const binStr = atob(base64);
    const len = binStr.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) bytes[i] = binStr.charCodeAt(i);
    return bytes.buffer;
  }

  function loadGlbWithBase64(b64GlobalName, url, onSuccess, onFail) {
    const loader = new THREE.GLTFLoader();
    const tryFile = () => {
      loader.load(url, onSuccess, undefined, () => {
        if (typeof onFail === "function") onFail();
      });
    };
    const b64 = typeof window !== "undefined" && window[b64GlobalName] ? window[b64GlobalName] : null;
    if (b64) {
      try {
        loader.parse(base64ToArrayBuffer(b64), "", onSuccess, () => tryFile());
      } catch {
        tryFile();
      }
    } else {
      tryFile();
    }
  }

  function cloneSkinnedGltfScene(source) {
    source.updateMatrixWorld(true);
    const srcNodes = [];
    source.traverse((n) => srcNodes.push(n));

    const cloned = source.clone(true);
    cloned.updateMatrixWorld(true);
    const dstNodes = [];
    cloned.traverse((n) => dstNodes.push(n));

    const nodeMap = new Map();
    for (let i = 0; i < srcNodes.length && i < dstNodes.length; i++) {
      nodeMap.set(srcNodes[i], dstNodes[i]);
    }

    cloned.traverse((o) => {
      if (o.isSkinnedMesh && o.skeleton) {
        const bones = o.skeleton.bones.map((b) => nodeMap.get(b) || cloned.getObjectByName(b.name) || b);
        const inverses = o.skeleton.boneInverses.map((inv) => inv.clone());
        const bindMat = o.bindMatrix ? o.bindMatrix.clone() : o.matrixWorld.clone();
        o.bind(new THREE.Skeleton(bones, inverses), bindMat);
      }
    });
    return cloned;
  }

  function animateGlitchChildren(mesh, time, intensity = 1) {
    if (!mesh) return;
    mesh.traverse((child) => {
      const gp = child.userData?.glitchPart;
      if (!gp) return;
      if (gp.baseX === undefined) gp.baseX = child.position.x;
      if (gp.baseZ === undefined) gp.baseZ = child.position.z;
      if (settings.glitchFx) {
        const tickStep = Math.floor(time * 22);
        const h = Math.sin(tickStep * 12.9898 + gp.baseY * 78.233);
        if (Math.abs(h) > 0.72) {
          child.position.set(
            gp.baseX + (Math.random() - 0.5) * gp.amp * intensity,
            gp.baseY + (Math.random() - 0.5) * gp.amp * 0.5,
            gp.baseZ + (Math.random() - 0.5) * gp.amp * intensity
          );
          child.scale.set(0.75 + Math.random() * 0.75, 0.75 + Math.random() * 0.7, 0.75 + Math.random() * 0.75);
          child.visible = Math.random() > 0.14;
          return;
        }
      }
      child.position.set(gp.baseX, gp.baseY, gp.baseZ);
      child.scale.set(1, 1, 1);
      child.visible = true;
    });
  }

  /* ============================================================
     CENTRAL DESTROYED MAGIC TREE (CPU CORE) & SPIDER REPAIR BOT
     ============================================================ */
  const treeCoreGroup = new THREE.Group();
  scene.add(treeCoreGroup);

  const treeAsset = {
    loaded: false,
    loading: false,
    model: null,
    mixer: null,
    mats: [],
    gemMats: [],
    leafMats: [],
  };

  const treeFloorRing = new THREE.Mesh(
    new THREE.RingGeometry(2.15, 2.55, 48),
    new THREE.MeshBasicMaterial({ color: 0xc084fc, side: THREE.DoubleSide, transparent: true, opacity: 0.72 })
  );
  treeFloorRing.rotation.x = -Math.PI / 2;
  treeFloorRing.position.y = 0.06;
  treeCoreGroup.add(treeFloorRing);

  const treePlaceholder = new THREE.Mesh(
    new THREE.ConeGeometry(1.4, 4.2, 7),
    new THREE.MeshStandardMaterial({ color: 0x4c1d95, emissive: 0xa855f7, emissiveIntensity: 0.5 })
  );
  treePlaceholder.position.y = 2.1;
  treeCoreGroup.add(treePlaceholder);

  function loadMagicTreeModel() {
    if (treeAsset.loading || treeAsset.loaded) return;
    treeAsset.loading = true;
    loadGlbWithBase64("MAGIC_TREE_MODEL_BASE64", "assets/magic-tree.glb", (gltf) => {
      treeCoreGroup.remove(treePlaceholder);
      const model = gltf.scene;
      let baseStoneMesh = null;
      let baseGemMesh = null;
      // Hide backdrop/shadow plane ("drop") and rest pose before measuring bounds
      model.traverse((o) => {
        if (o.isMesh && o.material) {
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          const isDropPlane = mats.some((m) => (m.name || "").toLowerCase() === "drop") || (o.name || "").toLowerCase().includes("plane.007");
          if (isDropPlane) {
            o.visible = false;
            return;
          }
          const mNames = mats.map((m) => (m.name || "").toUpperCase()).join(" ");
          if (mNames.includes("KAMIEN")) baseStoneMesh = o;
          if (mNames.includes("GEM")) baseGemMesh = o;
          const setupMat = (mat) => {
            const m = mat.clone();
            if (m.map && "encoding" in m.map) m.map.encoding = THREE.sRGBEncoding;
            const nm = (m.name || "").toUpperCase();
            if (nm.includes("GEM")) {
              m.emissive = new THREE.Color(0xc084fc);
              m.emissiveIntensity = 1.0;
              treeAsset.gemMats.push(m);
            } else if (nm.includes("LEAVES") || nm.includes("FOLIAGE")) {
              m.emissive = new THREE.Color(0x9333ea);
              m.emissiveIntensity = 0.28;
              treeAsset.leafMats.push(m);
            } else {
              m.emissive = new THREE.Color(0x3b0764);
              m.emissiveIntensity = 0.16;
            }
            m.needsUpdate = true;
            treeAsset.mats.push(m);
            return m;
          };
          o.material = Array.isArray(o.material) ? o.material.map(setupMat) : setupMat(o.material);
          o.frustumCulled = false;
          o.castShadow = true;
        }
      });

      // Evaluate animation pose frame 0 so SkinnedMesh bones match rest root height, then anchor rocks on water
      let preMixer = null;
      if (gltf.animations && gltf.animations[0]) {
        preMixer = new THREE.AnimationMixer(model);
        const preAct = preMixer.clipAction(gltf.animations[0]);
        preAct.play();
        preMixer.update(0.016);
      }

      model.updateMatrixWorld(true);
      // Anchor strictly using non-skinned base stone/gem bounds so un-posed SkinnedMesh bounds never float the tree!
      const anchorBox = new THREE.Box3();
      if (baseStoneMesh) anchorBox.expandByObject(baseStoneMesh);
      if (baseGemMesh) anchorBox.expandByObject(baseGemMesh);
      const fullBox = new THREE.Box3();
      model.traverse((o) => {
        if (o.isMesh && o.visible) fullBox.expandByObject(o);
      });
      if (anchorBox.isEmpty()) anchorBox.copy(fullBox);
      const minBaseY = anchorBox.min.y;
      const topY = Math.max(anchorBox.max.y + 120, fullBox.max.y);
      const effectiveH = Math.max(0.1, topY - minBaseY);
      const s = 6.8 / effectiveH;
      model.scale.setScalar(s);
      model.position.set(
        -((anchorBox.min.x + anchorBox.max.x) * 0.5) * s,
        -minBaseY * s - 0.18,
        -((anchorBox.min.z + anchorBox.max.z) * 0.5) * s
      );

      treeCoreGroup.add(model);
      treeAsset.model = model;
      if (gltf.animations && gltf.animations[0]) {
        const mixer = new THREE.AnimationMixer(model);
        const act = mixer.clipAction(gltf.animations[0]);
        act.setLoop(THREE.LoopRepeat, Infinity);
        act.play();
        treeAsset.mixer = mixer;
      }
      treeAsset.loaded = true;
      treeAsset.loading = false;
    });
  }

  // Cute Cat Spider Robot fixing the Destroyed Magic Tree
  const spiderGroup = new THREE.Group();
  spiderGroup.position.set(2.9, 0, 1.2);
  scene.add(spiderGroup);

  const spiderBot = {
    loaded: false,
    loading: false,
    model: null,
    x: 2.9,
    z: 1.2,
    orbitAngle: 0.4,
    repairSparkTimer: 0,
    isStalled: false,
  };

  // Welding repair laser connecting Spider Bot to the Magic Tree trunk (purple/black cyber beam)
  const repairBeamMat = new THREE.MeshBasicMaterial({
    color: 0xa855f7,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const repairBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.08, 1, 8), repairBeamMat);
  repairBeam.rotation.x = Math.PI / 2;
  scene.add(repairBeam);

  function loadSpiderBotModel() {
    if (spiderBot.loading || spiderBot.loaded) return;
    spiderBot.loading = true;
    loadGlbWithBase64("SPIDER_BOT_MODEL_BASE64", "assets/spider-bot.glb", (gltf) => {
      const model = gltf.scene.clone(true);
      model.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(model);
      const size = new THREE.Vector3();
      box.getSize(size);
      const h = Math.max(0.1, size.y);
      const s = 1.75 / h;
      model.scale.setScalar(s);
      model.position.set(
        -((box.min.x + box.max.x) * 0.5) * s,
        -box.min.y * s,
        -((box.min.z + box.max.z) * 0.5) * s
      );
      model.traverse((o) => {
        if (o.isMesh && o.material) {
          const boostMat = (mat) => {
            if (mat.map && "encoding" in mat.map) mat.map.encoding = THREE.sRGBEncoding;
            const m = mat.clone();
            if ("emissive" in m) {
              const nm = (m.name || "").toLowerCase();
              if (nm.includes("lumirere") || nm.includes("ecrran") || nm.includes("pink")) {
                m.emissive = new THREE.Color(0xa855f7);
                m.emissiveIntensity = 1.35;
              } else if (nm.includes("earpurple") || nm.includes("corps")) {
                m.emissive = new THREE.Color(0x581c87);
                m.emissiveIntensity = 0.38;
              }
            }
            return m;
          };
          o.material = Array.isArray(o.material) ? o.material.map(boostMat) : boostMat(o.material);
          o.frustumCulled = false;
          o.castShadow = true;
        }
      });
      spiderGroup.add(model);
      // Black & purple cyber-glitch cubes around the Cat Spider Bot
      for (let k = 0; k < 4; k++) {
        const ang = (k / 4) * Math.PI * 2;
        const sh = new THREE.Mesh(
          new THREE.BoxGeometry(0.22, 0.22, 0.22),
          new THREE.MeshBasicMaterial({ color: k % 2 === 0 ? 0xa855f7 : 0x090412, wireframe: k % 2 === 0 })
        );
        sh.position.set(Math.cos(ang) * 0.95, 0.5 + k * 0.22, Math.sin(ang) * 0.95);
        sh.userData.glitchPart = { baseY: 0.5 + k * 0.22, amp: 0.35 };
        spiderGroup.add(sh);
      }
      spiderBot.model = model;
      spiderBot.loaded = true;
      spiderBot.loading = false;
    });
  }

  function updateTreeAndSpider(dt) {
    // Check if enemies are attacking right near the Tree/Spider Bot
    let threatsNearTree = 0;
    for (const e of enemies) {
      if (Math.hypot(e.x, e.z) < 5.0) threatsNearTree += 1;
    }
    spiderBot.isStalled = threatsNearTree > 0;
    if (state.treeUnderAttackTimer > 0) state.treeUnderAttackTimer = Math.max(0, state.treeUnderAttackTimer - dt);

    // Repair progression (pauses/slows to 15% if overrun at the trunk; faster in Boss Rush)
    if (state.phase === "playing" && state.repairProgress < 100) {
      const baseRate = state.mode === "bossrush" ? 2.1 : 1.15;
      const rateMult = spiderBot.isStalled ? 0.15 : 1.0;
      state.repairProgress = Math.min(100, state.repairProgress + baseRate * rateMult * dt);
    }

    const repFrac = state.repairProgress / 100;

    // Damaged -> Restored Tree visuals
    if (treeAsset.model) {
      const damageTilt = (1 - repFrac) * 0.16;
      const shake = state.treeUnderAttackTimer > 0 ? Math.sin(state.time * 48) * 0.04 : 0;
      treeCoreGroup.rotation.z = -damageTilt + shake;
      treeCoreGroup.rotation.x = damageTilt * 0.45;
      if (treeAsset.mixer) treeAsset.mixer.update(dt * (0.25 + repFrac * 0.95));
      for (const m of treeAsset.leafMats) {
        m.emissive.setHex(repFrac > 0.75 ? 0xd946ef : 0x7e22ce);
        m.emissiveIntensity = 0.08 + repFrac * 0.75;
      }
      for (const m of treeAsset.gemMats) {
        m.emissiveIntensity = 0.45 + repFrac * 1.45;
      }
    }
    treeFloorRing.material.color.setHex(
      state.treeUnderAttackTimer > 0 ? 0x7e22ce : repFrac >= 0.99 ? 0xc084fc : 0x9333ea
    );
    treeFloorRing.material.opacity = 0.36;
    treeFloorRing.position.y = 0.025;
    treeCoreLight.color.setHex(repFrac >= 0.99 ? 0xc084fc : 0x9333ea);
    treeCoreLight.intensity = 1.4 + repFrac * 1.6;

    // Spider Bot orbits trunk, faces Tree, bounces & glitches while welding
    spiderBot.orbitAngle += dt * (spiderBot.isStalled ? 0.25 : 0.72);
    const orbitR = 3.1;
    spiderBot.x = Math.cos(spiderBot.orbitAngle) * orbitR;
    spiderBot.z = Math.sin(spiderBot.orbitAngle) * orbitR;
    spiderGroup.position.set(spiderBot.x, Math.abs(Math.sin(state.time * 9.5)) * 0.09, spiderBot.z);
    spiderGroup.lookAt(0, 0, 0);
    animateGlitchChildren(spiderGroup, state.time + 3.1, 0.85);
    if (spiderBot.model) {
      spiderBot.model.rotation.z = Math.sin(state.time * 11) * 0.05;
    }

    // Welding Laser Beam from Spider Bot -> Magic Tree Trunk
    if (state.phase === "playing" && state.repairProgress < 100) {
      repairBeam.visible = true;
      const start = new THREE.Vector3(spiderBot.x * 0.78, 0.95, spiderBot.z * 0.78);
      const end = new THREE.Vector3(spiderBot.x * 0.12, 1.85 + Math.sin(state.time * 8) * 0.35, spiderBot.z * 0.12);
      const mid = start.clone().add(end).multiplyScalar(0.5);
      const len = start.distanceTo(end);
      repairBeam.position.copy(mid);
      repairBeam.lookAt(end);
      repairBeam.scale.set(1, 1, len);
      repairBeamMat.color.setHex(spiderBot.isStalled ? 0x581c87 : 0xa855f7);
      repairBeamMat.opacity = 0.45 + Math.abs(Math.sin(state.time * 24)) * 0.45;

      spiderBot.repairSparkTimer -= dt;
      if (spiderBot.repairSparkTimer <= 0) {
        spiderBot.repairSparkTimer = spiderBot.isStalled ? 0.35 : 0.12;
        spawnParticles(end.x, end.y, end.z, spiderBot.isStalled ? 0x581c87 : 0xa855f7, 2, 4.2);
      }
    } else {
      repairBeam.visible = false;
    }
  }

  /* ============================================================
     KURIZU / WISTERIA 3D HERO + ROCKETS_GUN.GLB SHOOTER RIG
     ============================================================ */
  const playerGroup = new THREE.Group();
  scene.add(playerGroup);

  const playerGroundRing = new THREE.Mesh(
    new THREE.RingGeometry(0.62, 0.72, 32),
    new THREE.MeshBasicMaterial({ color: 0xa855f7, side: THREE.DoubleSide, transparent: true, opacity: 0.34, depthWrite: false })
  );
  playerGroundRing.rotation.x = -Math.PI / 2;
  playerGroundRing.position.y = 0.04;
  playerGroup.add(playerGroundRing);

  // Touhou-Style Small Precision Hitbox Dot (smaller size & subtle 30% opacity)
  const touhouHitboxGroup = new THREE.Group();
  touhouHitboxGroup.position.set(0, 1.05, 0);
  playerGroup.add(touhouHitboxGroup);

  const touhouCoreDot = new THREE.Mesh(
    new THREE.SphereGeometry(PLAYER_HITBOX_RADIUS * 0.8, 14, 14),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.3, depthTest: false, depthWrite: false })
  );
  touhouCoreDot.renderOrder = 999;
  touhouHitboxGroup.add(touhouCoreDot);

  const touhouRimRing = new THREE.Mesh(
    new THREE.RingGeometry(PLAYER_HITBOX_RADIUS * 0.85, PLAYER_HITBOX_RADIUS * 1.38, 24),
    new THREE.MeshBasicMaterial({ color: 0xff2a85, side: THREE.DoubleSide, transparent: true, opacity: 0.3, depthTest: false, depthWrite: false })
  );
  touhouRimRing.renderOrder = 998;
  touhouHitboxGroup.add(touhouRimRing);

  const touhouFocusHalo = new THREE.Mesh(
    new THREE.RingGeometry(PLAYER_HITBOX_RADIUS * 1.9, PLAYER_HITBOX_RADIUS * 2.18, 6),
    new THREE.MeshBasicMaterial({ color: 0xf472b6, side: THREE.DoubleSide, transparent: true, opacity: 0.3, depthTest: false, depthWrite: false })
  );
  touhouFocusHalo.renderOrder = 997;
  touhouHitboxGroup.add(touhouFocusHalo);

  const touhouGroundDot = new THREE.Mesh(
    new THREE.CircleGeometry(PLAYER_HITBOX_RADIUS * 0.9, 16),
    new THREE.MeshBasicMaterial({ color: 0xff2a85, side: THREE.DoubleSide, transparent: true, opacity: 0.3, depthWrite: false })
  );
  touhouGroundDot.rotation.x = -Math.PI / 2;
  touhouGroundDot.position.y = 0.05;
  playerGroup.add(touhouGroundDot);

  // Held Rocket Blaster Container (tracked directly to Wisteria's right hand grip + aimed forward)
  const heldGunPivot = new THREE.Group();
  heldGunPivot.position.set(-0.24, 0.96, 0.26);
  playerGroup.add(heldGunPivot);

  const heldGunGroup = new THREE.Group();
  heldGunGroup.position.set(0, 0, 0);
  heldGunPivot.add(heldGunGroup);

  const gunPlaceholder = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.24, 1.15),
    new THREE.MeshStandardMaterial({ color: 0x0d041a, emissive: 0xa855f7, emissiveIntensity: 0.65 })
  );
  gunPlaceholder.position.z = 0.48;
  heldGunGroup.add(gunPlaceholder);

  const muzzleFlashMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.26, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xe9d5ff, transparent: true, opacity: 0 })
  );
  muzzleFlashMesh.position.set(0, 0.06, 1.18);
  heldGunGroup.add(muzzleFlashMesh);

  // 3D Canon Spell Debuff FX attached to Kurizu (Stupefy orbiting dizzy stars, Crucio agony aura, Sectumsempra crimson slash ring)
  const stunStarsGroup = new THREE.Group();
  stunStarsGroup.position.y = 2.08;
  stunStarsGroup.visible = false;
  for (let s = 0; s < 4; s++) {
    const ang = (s / 4) * Math.PI * 2;
    const star = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.14, 0),
      new THREE.MeshBasicMaterial({ color: s % 2 === 0 ? 0xfacc15 : 0xef4444 })
    );
    star.position.set(Math.cos(ang) * 0.52, 0, Math.sin(ang) * 0.52);
    stunStarsGroup.add(star);
  }
  const stunHaloRing = new THREE.Mesh(
    new THREE.RingGeometry(0.46, 0.56, 24),
    new THREE.MeshBasicMaterial({ color: 0xfde047, side: THREE.DoubleSide, transparent: true, opacity: 0.78, depthWrite: false })
  );
  stunHaloRing.rotation.x = -Math.PI / 2;
  stunStarsGroup.add(stunHaloRing);
  playerGroup.add(stunStarsGroup);

  const crucioAuraRing = new THREE.Mesh(
    new THREE.RingGeometry(0.68, 0.95, 10),
    new THREE.MeshBasicMaterial({
      color: 0xa855f7,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  crucioAuraRing.rotation.x = -Math.PI / 2;
  crucioAuraRing.position.y = 0.75;
  crucioAuraRing.visible = false;
  playerGroup.add(crucioAuraRing);

  const bleedSlashRing = new THREE.Mesh(
    new THREE.RingGeometry(0.58, 0.76, 18),
    new THREE.MeshBasicMaterial({
      color: 0xf43f5e,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  bleedSlashRing.rotation.x = -Math.PI / 2;
  bleedSlashRing.position.y = 0.14;
  bleedSlashRing.visible = false;
  playerGroup.add(bleedSlashRing);

  const gunAsset = { loaded: false, loading: false, muzzleZ: 1.18 };

  function loadRocketsGunModel() {
    if (gunAsset.loading || gunAsset.loaded) return;
    gunAsset.loading = true;
    loadGlbWithBase64("ROCKETS_GUN_MODEL_BASE64", "assets/rockets-gun.glb", (gltf) => {
      heldGunGroup.remove(gunPlaceholder);
      const gun = gltf.scene.clone(true);
      // GLTFLoader already applies Sketchfab -90 X matrix: muzzle is at -Z (-493), top rail +Y (+178)
      // Only rotate 180 deg around Y so muzzle flips to +Z (forward) while keeping upright (+Y)
      const gunOuter = new THREE.Group();
      gunOuter.rotation.y = Math.PI;
      gunOuter.add(gun);

      gunOuter.updateMatrixWorld(true);
      const rawBox = new THREE.Box3().setFromObject(gunOuter);
      const rawSize = new THREE.Vector3();
      rawBox.getSize(rawSize);
      const maxSpan = Math.max(0.01, Math.max(rawSize.x, rawSize.y, rawSize.z));
      const s = 1.18 / maxSpan;
      gunOuter.scale.setScalar(s);

      // Anchor the actual rear pistol grip (~28% from rear buttpad, ~36% up from bottom) right inside Kurizu's right hand (0, 0, 0)
      const gripZ = rawBox.min.z + rawSize.z * 0.28;
      const gripY = rawBox.min.y + rawSize.y * 0.36;
      gunOuter.position.set(
        -((rawBox.min.x + rawBox.max.x) * 0.5) * s,
        -gripY * s,
        -gripZ * s
      );
      gunOuter.traverse((o) => {
        if (o.isMesh && o.material) {
          const cloneG = (mat) => {
            if (mat.map && "encoding" in mat.map) mat.map.encoding = THREE.sRGBEncoding;
            const m = mat.clone();
            if (m.color) m.color.lerp(new THREE.Color(0xd8b4fe), 0.25);
            if ("emissive" in m) {
              m.emissive = new THREE.Color(0x9333ea);
              m.emissiveIntensity = 0.38;
            }
            return m;
          };
          o.material = Array.isArray(o.material) ? o.material.map(cloneG) : cloneG(o.material);
          o.frustumCulled = false;
          o.castShadow = true;
        }
      });
      heldGunGroup.add(gunOuter);
      muzzleFlashMesh.position.set(
        0,
        (rawBox.min.y + rawSize.y * 0.68 - gripY) * s,
        (rawBox.max.z - gripZ) * s + 0.05
      );
      gunAsset.loaded = true;
      gunAsset.loading = false;
    });
  }

  const rig = {
    loaded: false,
    usingFallback: false,
    model: null,
    mixer: null,
    sprintAction: null,
    flipAction: null,
    bones: {},
    bind: {},
    runBlend: 0,
    facingYaw: 0,
    recoilTimer: 0,
    muzzleTimer: 0,
    hitFlash: 0,
  };

  function createFallbackHeroMesh() {
    const g = new THREE.Group();
    const robe = new THREE.Mesh(
      new THREE.ConeGeometry(0.45, 1.4, 8),
      new THREE.MeshStandardMaterial({ color: 0x9333ea, emissive: 0x3b0764, emissiveIntensity: 0.4 })
    );
    robe.position.y = 0.75;
    robe.castShadow = true;
    g.add(robe);
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 16, 16),
      new THREE.MeshStandardMaterial({ color: 0xfce7f3 })
    );
    head.position.y = 1.68;
    head.castShadow = true;
    g.add(head);
    return g;
  }

  function setupLoadedModel(gltf) {
    const model = gltf.scene;
    rig.model = model;
    model.updateMatrixWorld(true);

    const bones = {};
    model.traverse((o) => {
      if (o.isBone) bones[o.name] = o;
    });
    rig.bones = bones;

    const box = new THREE.Box3();
    const v = new THREE.Vector3();
    Object.keys(bones).forEach((k) => {
      bones[k].getWorldPosition(v);
      box.expandByPoint(v);
    });
    const height = Math.max(0.001, (box.max.y - box.min.y) * 1.42);
    const scale = 2.15 / height;
    model.scale.setScalar(scale);
    model.position.y = -box.min.y * scale + 0.02;

    model.traverse((o) => {
      if (o.isMesh) {
        o.frustumCulled = false;
        o.castShadow = true;
        o.receiveShadow = false;
        if (o.material && o.material.isMeshStandardMaterial) {
          if (o.material.map && "encoding" in o.material.map) {
            o.material.map.encoding = THREE.sRGBEncoding;
          }
          o.material.emissive = new THREE.Color(0xffffff);
          if (o.material.map) o.material.emissiveMap = o.material.map;
          o.material.emissiveIntensity = 0.14;
          o.material.roughness = 0.72;
          o.material.metalness = 0.0;
          o.material.needsUpdate = true;
        }
      }
      if (o.isBone) {
        rig.bind[o.name] = {
          q: o.quaternion.clone(),
          p: o.position.clone(),
        };
      }
    });

    playerGroup.add(model);

    const mixer = new THREE.AnimationMixer(model);
    rig.mixer = mixer;
    rig.animNames = (gltf.animations || []).map((a) => a.name);

    const sprintClip = THREE.AnimationClip.findByName(gltf.animations || [], "Sprint");
    const flipClip = THREE.AnimationClip.findByName(gltf.animations || [], "Jog To Flip");

    if (sprintClip) {
      const act = mixer.clipAction(sprintClip);
      act.setLoop(THREE.LoopRepeat, Infinity);
      act.enabled = true;
      act.setEffectiveWeight(0);
      act.play();
      rig.sprintAction = act;
    }
    if (flipClip) {
      const act = mixer.clipAction(flipClip);
      act.setLoop(THREE.LoopOnce, 1);
      act.clampWhenFinished = true;
      act.enabled = true;
      act.setEffectiveWeight(0);
      rig.flipAction = act;
    }

    rig.loaded = true;
    markBootReady(true);
  }

  function markBootReady(okModel) {
    bootModelLine.textContent = okModel
      ? "> bound hero 3D rig (Sprint & Flip-Dash + Rocket Blaster ready)"
      : "> bound procedural fallback rig";
    bootModelLine.classList.add("is-done");
    bootStatusLine.textContent = "> moonlit core sanctuary armed · DEFEND THE TREE!";
    bootStatusLine.classList.add("is-done");
    btnStartNormal.disabled = false;
    btnStartBossRush.disabled = false;
  }

  function loadHeroModel() {
    const loader = new THREE.GLTFLoader();
    const b64 = typeof window !== "undefined" && window.PLAYER_MODEL_BASE64 ? window.PLAYER_MODEL_BASE64 : null;

    const tryGlbFile = () => {
      loader.load(
        "../game/rigged-modelkurizu.glb",
        setupLoadedModel,
        undefined,
        () => {
          rig.usingFallback = true;
          rig.model = createFallbackHeroMesh();
          playerGroup.add(rig.model);
          rig.loaded = true;
          markBootReady(false);
        }
      );
    };

    if (b64) {
      try {
        loader.parse(base64ToArrayBuffer(b64), "", setupLoadedModel, () => tryGlbFile());
      } catch {
        tryGlbFile();
      }
    } else {
      tryGlbFile();
    }
  }

  const _tmpEul = new THREE.Euler();
  const _tmpQuat = new THREE.Quaternion();
  function setBoneIdleOffset(boneName, rx, ry, rz, blendWeight) {
    const b = rig.bones[boneName];
    const bind = rig.bind[boneName];
    if (!b || !bind || blendWeight <= 0.01) return;
    _tmpEul.set(rx, ry, rz, "XYZ");
    _tmpQuat.setFromEuler(_tmpEul).premultiply(bind.q);
    b.quaternion.slerp(_tmpQuat, Math.min(1, blendWeight));
  }

  function pointArmToward(armBone, handChild, targetModelDir, blend) {
    if (!armBone || !handChild || !rig.model || blend <= 0.01) return;
    armBone.updateMatrixWorld(true);
    const pArm = armBone.getWorldPosition(new THREE.Vector3());
    const pHand = handChild.getWorldPosition(new THREE.Vector3());
    const curDir = pHand.sub(pArm);
    if (curDir.lengthSq() < 1e-6) return;
    curDir.normalize();
    const modelQuat = rig.model.getWorldQuaternion(new THREE.Quaternion());
    const desiredWorld = targetModelDir.clone().applyQuaternion(modelQuat).normalize();
    const deltaWorld = new THREE.Quaternion().setFromUnitVectors(curDir, desiredWorld);
    const armWorldQ = armBone.getWorldQuaternion(new THREE.Quaternion());
    const parentWorldQ = armBone.parent ? armBone.parent.getWorldQuaternion(new THREE.Quaternion()) : new THREE.Quaternion();
    const targetLocalQ = parentWorldQ.invert().multiply(deltaWorld).multiply(armWorldQ);
    armBone.quaternion.slerp(targetLocalQ, Math.min(1, blend));
  }

  function updateHeroAnimation(dt, isMoving, speedRatio, aimAngle, moveDirX = 0, moveDirZ = 0) {
    if (!rig.loaded) return;

    const dashing = false; // Blink is an instant teleport, no mid-air flip override
    const targetRun = isMoving && !dashing ? 1 : 0;
    rig.runBlend += (targetRun - rig.runBlend) * Math.min(1, dt * 12);

    // Face Wisteria crisply toward her aim direction first so hands & gun stay locked in alignment
    const gunYaw = Math.atan2(Math.cos(aimAngle), Math.sin(aimAngle));
    const targetYaw = dashing ? rig.facingYaw : gunYaw;
    if (rig.model) {
      const curY = rig.model.rotation.y;
      let diff = targetYaw - curY;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      rig.model.rotation.y = curY + diff * Math.min(1, dt * 24);
      rig.model.updateMatrixWorld(true);
    }

    if (rig.mixer) {
      if (rig.flipAction) {
        if (dashing) {
          rig.flipAction.enabled = true;
          rig.flipAction.setEffectiveWeight(1);
          rig.flipAction.setEffectiveTimeScale(1.8);
          if (rig.sprintAction) rig.sprintAction.setEffectiveWeight(0);
        } else {
          rig.flipAction.setEffectiveWeight(Math.max(0, rig.flipAction.getEffectiveWeight() - dt * 10));
        }
      }

      if (rig.sprintAction && !dashing) {
        rig.sprintAction.enabled = true;
        rig.sprintAction.setEffectiveWeight(rig.runBlend);
        rig.sprintAction.setEffectiveTimeScale(0.75 + speedRatio * 0.45);
      }

      rig.mixer.update(dt);
    }

    const idleW = dashing ? 0 : Math.max(0, 1 - rig.runBlend);
    const holdW = dashing ? 0 : 0.94;
    if (!rig.usingFallback) {
      const t = state.time;
      const breath = Math.sin(t * 2.4);
      const bob = Math.sin(t * 1.3);
      if (idleW > 0.02) {
        setBoneIdleOffset("mixamorigSpine", breath * 0.02, 0, 0, idleW);
        setBoneIdleOffset("mixamorigSpine1", breath * 0.025, bob * 0.03, 0, idleW);
        setBoneIdleOffset("mixamorigHead", -0.03 + Math.sin(t * 1.1) * 0.04, bob * 0.08, 0, idleW);
        setBoneIdleOffset("mixamorigLeftUpLeg", 0.03, 0, -0.04, idleW);
        setBoneIdleOffset("mixamorigRightUpLeg", -0.03, 0, 0.04, idleW);
      }
      if (holdW > 0.02 && player.disarmTimer <= 0) {
        // Two-handed blaster grip: right hand (-X) holds rear pistol grip in front of right waist, left hand (+X) supports forward foregrip
        pointArmToward(rig.bones.mixamorigRightArm, rig.bones.mixamorigRightHand, new THREE.Vector3(0.06, -0.34, 0.93), holdW);
        pointArmToward(rig.bones.mixamorigRightForeArm, rig.bones.mixamorigRightHand, new THREE.Vector3(0.04, -0.04, 0.99), holdW * 0.88);
        pointArmToward(rig.bones.mixamorigLeftArm, rig.bones.mixamorigLeftHand, new THREE.Vector3(-0.46, -0.34, 0.82), holdW * 0.92);
        pointArmToward(rig.bones.mixamorigLeftForeArm, rig.bones.mixamorigLeftHand, new THREE.Vector3(-0.56, -0.04, 0.82), holdW * 0.86);
      }
      rig.model.updateMatrixWorld(true);
    }

    // Lock heldGunPivot directly onto Kurizu's right hand grip and match her facing yaw so the gun never twists out of her hands!
    const alignedYaw = rig.model && !dashing ? rig.model.rotation.y : gunYaw;
    if (rig.bones.mixamorigRightHand && !dashing) {
      const handWorld = rig.bones.mixamorigRightHand.getWorldPosition(new THREE.Vector3());
      playerGroup.updateMatrixWorld(true);
      playerGroup.worldToLocal(handWorld);
      heldGunPivot.position.copy(handWorld);
    } else {
      heldGunPivot.position.set(-0.22, 0.96, 0.28);
    }

    heldGunPivot.rotation.y = alignedYaw;

    if (rig.recoilTimer > 0) {
      rig.recoilTimer = Math.max(0, rig.recoilTimer - dt);
      const p = rig.recoilTimer / 0.12;
      heldGunGroup.position.z = -p * 0.14;
      heldGunGroup.rotation.x = -p * 0.16;
    } else {
      heldGunGroup.position.z = 0;
      heldGunGroup.rotation.x = Math.sin(state.time * 3) * 0.015;
    }

    if (rig.muzzleTimer > 0) {
      rig.muzzleTimer = Math.max(0, rig.muzzleTimer - dt);
      muzzleFlashMesh.material.opacity = rig.muzzleTimer / 0.08;
      muzzleFlashMesh.scale.setScalar(0.8 + (1 - rig.muzzleTimer / 0.08) * 0.9);
    } else {
      muzzleFlashMesh.material.opacity = 0;
    }

    if (rig.hitFlash > 0) {
      rig.hitFlash -= dt;
      playerGroundRing.material.color.setHex(0x7e22ce);
    } else {
      playerGroundRing.material.color.setHex(dashing ? 0xc084fc : 0xa855f7);
    }
  }

  /* ============================================================
     PLAYER SHOOTER STATE & POOL CONTAINERS
     ============================================================ */
  const player = {
    x: 0,
    z: 7.2,
    hp: 120,
    maxHp: 120,
    speed: 7.8,
    damageMult: 1.0,
    invuln: 0,
    dashCooldown: 0,
    dashTime: 0,
    dashTrailTimer: 0,
    dashDirX: 0,
    dashDirZ: 1,
    aimX: 0,
    aimZ: -1,
    fireTimer: 0,
    rocketCooldown: 0,
    mouseDown: false,
    stunTimer: 0,
    disarmTimer: 0,
    bleedTimer: 0,
    bleedTick: 0,
    crucioTimer: 0,
    crucioTick: 0,
    knockVx: 0,
    knockVz: 0,
  };

  const worldFxGroup = new THREE.Group();
  scene.add(worldFxGroup);

  const enemies = [];
  const projectiles = [];
  const enemyProjectiles = [];
  const enemyLasers = [];
  const telegraphs = [];
  const fxEffects = [];
  const particles = [];
  let activeBoss = null;

  const sparkGeo = new THREE.OctahedronGeometry(0.11, 0);
  const orbCoreGeo = new THREE.SphereGeometry(1, 12, 12);
  const fireballCoreGeo = new THREE.IcosahedronGeometry(1, 1);

  const texLoader = new THREE.TextureLoader();
  const gremlinTex = texLoader.load("assets/gremlin-boss.png");
  if (gremlinTex && "encoding" in gremlinTex) gremlinTex.encoding = THREE.sRGBEncoding;

  function spawnParticles(x, y, z, colorHex, count = 10, speed = 5.5) {
    for (let i = 0; i < count; i++) {
      if (particles.length >= 165) break;
      const m = new THREE.Mesh(sparkGeo, new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 1 }));
      m.position.set(x, y, z);
      const a = Math.random() * Math.PI * 2;
      const vy = (0.35 + Math.random() * 0.9) * speed;
      const spd = (0.35 + Math.random() * 0.8) * speed;
      worldFxGroup.add(m);
      particles.push({
        mesh: m,
        vx: Math.cos(a) * spd,
        vy,
        vz: Math.sin(a) * spd,
        life: 0.28 + Math.random() * 0.25,
        maxLife: 0.45,
      });
    }
  }

  /* ============================================================
     FLOATING DAMAGE NUMBERS
     ============================================================ */
  const dmgPool = [];
  const _projVec = new THREE.Vector3();
  function spawnDamagePop(wx, wy, wz, text, kind = "") {
    if (dmgPool.length > 42) return;
    const el = document.createElement("div");
    el.className = "dmg-pop" + (kind ? ` dmg-pop--${kind}` : "");
    el.textContent = text;
    dmgLayer.appendChild(el);
    dmgPool.push({ el, x: wx, y: wy, z: wz, life: 0.65, maxLife: 0.65 });
  }

  function updateDamagePops(dt) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    for (let i = dmgPool.length - 1; i >= 0; i--) {
      const p = dmgPool[i];
      p.life -= dt;
      p.y += dt * 1.4;
      if (p.life <= 0) {
        p.el.remove();
        dmgPool.splice(i, 1);
        continue;
      }
      _projVec.set(p.x, p.y, p.z).project(camera);
      if (_projVec.z > 1) {
        p.el.style.opacity = "0";
        continue;
      }
      p.el.style.left = `${Math.round((_projVec.x * 0.5 + 0.5) * w)}px`;
      p.el.style.top = `${Math.round((-_projVec.y * 0.5 + 0.5) * h)}px`;
      p.el.style.opacity = String(Math.min(1, p.life / 0.25));
    }
  }

  /* ============================================================
     GUN-BOT VARIANTS (SMALL, MEDIUM, LARGE WITH WALK & IDLE ANIMS)
     ============================================================ */
  const gunBotAsset = {
    loaded: false,
    loading: false,
    template: null,
    idleClip: null,
    walkClip: null,
  };

  function loadGunBotModel() {
    if (gunBotAsset.loading || gunBotAsset.loaded) return;
    gunBotAsset.loading = true;
    loadGlbWithBase64("GUN_BOT_MODEL_BASE64", "assets/gun-bot.glb", (gltf) => {
      gunBotAsset.template = gltf.scene;
      gunBotAsset.idleClip =
        THREE.AnimationClip.findByName(gltf.animations || [], "Idel_Animation") ||
        THREE.AnimationClip.findByName(gltf.animations || [], "Default Take") ||
        null;
      gunBotAsset.walkClip =
        THREE.AnimationClip.findByName(gltf.animations || [], "Walkcycle_Animation") ||
        THREE.AnimationClip.findByName(gltf.animations || [], "Default Take") ||
        null;
      gunBotAsset.loaded = true;
      gunBotAsset.loading = false;

      // Upgrade any Gun-Bots already spawned before load finished
      for (const e of enemies) {
        if (e.isGunBot && !e.hasGunBotGlb) {
          const pos = e.mesh.position.clone();
          const rotY = e.mesh.rotation.y;
          worldFxGroup.remove(e.mesh);
          const built = createGunBotInstance(e.kind);
          e.mesh = built.group;
          e.modelRef = built.model;
          e.baseScale = built.baseScale;
          e.baseEmissive = built.baseEmissive;
          e.botMats = built.botMats;
          e.botMixer = built.mixer;
          e.walkAct = built.walkAct;
          e.idleAct = built.idleAct;
          e.hasGunBotGlb = built.hasGlb;
          e.mesh.position.copy(pos);
          e.mesh.rotation.y = rotY;
          worldFxGroup.add(e.mesh);
        }
      }
    });
  }

  function createGunBotInstance(variant = "small") {
    const g = new THREE.Group();
    const targetH = variant === "large" ? 3.55 : variant === "medium" ? 2.4 : 1.55;
    // Strictly Black & Purple palette for Gun-Bot spider variants
    const armorHex = variant === "large" ? 0x06020b : variant === "medium" ? 0x2e1065 : 0x11091f;
    const emissiveHex = variant === "large" ? 0xa855f7 : variant === "medium" ? 0x9333ea : 0x6b21a8;
    const botMats = [];

    const addBotGlitchShards = () => {
      for (let k = 0; k < 6; k++) {
        const ang = (k / 6) * Math.PI * 2;
        const dist = targetH * (0.34 + (k % 2) * 0.16);
        const s = targetH * (0.11 + (k % 3) * 0.03);
        const shard = new THREE.Mesh(
          new THREE.BoxGeometry(s, s * 0.7, s),
          new THREE.MeshBasicMaterial({
            color: k % 2 === 0 ? 0x050208 : 0xa855f7,
            wireframe: k % 2 === 1,
            transparent: true,
            opacity: 0.85,
          })
        );
        const by = targetH * (0.32 + (k % 3) * 0.24);
        shard.position.set(Math.cos(ang) * dist, by, Math.sin(ang) * dist);
        shard.userData.glitchPart = { baseY: by, amp: targetH * 0.26 };
        g.add(shard);
      }
    };

    if (gunBotAsset.loaded && gunBotAsset.template) {
      const model = cloneSkinnedGltfScene(gunBotAsset.template);
      model.traverse((o) => {
        if (o.isMesh && o.material) {
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          const isGrass = mats.some((m) => (m.name || "").toLowerCase().includes("grass"));
          if (isGrass) {
            o.visible = false;
            return;
          }
          const tintMat = (mat) => {
            if (mat.map && "encoding" in mat.map) mat.map.encoding = THREE.sRGBEncoding;
            const m = mat.clone();
            if (m.color) m.color.setHex(armorHex);
            if ("emissive" in m) {
              m.emissive = new THREE.Color(emissiveHex);
              m.emissiveIntensity = variant === "large" ? 0.52 : variant === "medium" ? 0.42 : 0.34;
            }
            botMats.push(m);
            return m;
          };
          o.material = Array.isArray(o.material) ? o.material.map(tintMat) : tintMat(o.material);
          o.frustumCulled = false;
          o.castShadow = true;
        }
      });

      model.updateMatrixWorld(true);
      const box = new THREE.Box3();
      model.traverse((o) => {
        if (o.isMesh && o.visible) box.expandByObject(o);
      });
      if (box.isEmpty()) box.setFromObject(model);
      const size = new THREE.Vector3();
      box.getSize(size);
      const h = Math.max(0.05, size.y);
      const s = targetH / h;
      model.scale.setScalar(s);
      model.position.set(
        -((box.min.x + box.max.x) * 0.5) * s,
        -box.min.y * s + 0.02,
        -((box.min.z + box.max.z) * 0.5) * s
      );

      g.add(model);
      addBotGlitchShards();

      // Subtle purple-black water ripple ring on floor
      const footRing = new THREE.Mesh(
        new THREE.RingGeometry(targetH * 0.32, targetH * 0.39, 24),
        new THREE.MeshBasicMaterial({ color: emissiveHex, side: THREE.DoubleSide, transparent: true, opacity: 0.62 })
      );
      footRing.rotation.x = -Math.PI / 2;
      footRing.position.y = 0.04;
      g.add(footRing);

      const mixer = new THREE.AnimationMixer(model);
      let walkAct = null;
      let idleAct = null;
      if (gunBotAsset.walkClip) {
        walkAct = mixer.clipAction(gunBotAsset.walkClip);
        walkAct.setLoop(THREE.LoopRepeat, Infinity);
        walkAct.enabled = true;
        walkAct.setEffectiveWeight(1);
        walkAct.play();
      }
      if (gunBotAsset.idleClip) {
        idleAct = mixer.clipAction(gunBotAsset.idleClip);
        idleAct.setLoop(THREE.LoopRepeat, Infinity);
        idleAct.enabled = true;
        idleAct.setEffectiveWeight(0);
        idleAct.play();
      }
      return { group: g, model, baseScale: s, baseEmissive: variant === "large" ? 0.52 : variant === "medium" ? 0.42 : 0.34, botMats, mixer, walkAct, idleAct, hasGlb: true };
    }

    // Brief pre-load fallback chassis
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(targetH * 0.55, targetH * 0.65, targetH * 0.55),
      new THREE.MeshStandardMaterial({ color: armorHex, emissive: emissiveHex, emissiveIntensity: 0.55 })
    );
    body.position.y = targetH * 0.45;
    g.add(body);
    addBotGlitchShards();
    return { group: g, model: body, baseScale: 1, baseEmissive: 0.55, botMats: [body.material], mixer: null, walkAct: null, idleAct: null, hasGlb: false };
  }

  /* ============================================================
     MAGIC CIRCLE, RIFT PORTALS & STAGED ENEMY SPAWNING
     ============================================================ */
  const malfoidAsset = { loaded: false, loading: false, template: null };
  const magicCircleAsset = { loaded: false, loading: false, template: null, clip: null };
  const riftAsset = { loaded: false, loading: false, template: null };

  const virusRifts = [];
  const pendingRiftSpawns = [];

  function spawnVirusRiftPortal(x, z, duration = 4.2) {
    for (const rf of virusRifts) {
      if (Math.hypot(rf.x - x, rf.z - z) < 4.5 && rf.life > 0.8) {
        rf.life = Math.max(rf.life, duration);
        rf.pulse = 1.0;
        spawnParticles(rf.x, 2.0, rf.z, 0xd946ef, 6, 4.5);
        return rf;
      }
    }
    if (virusRifts.length >= 5) {
      const oldest = virusRifts.shift();
      worldFxGroup.remove(oldest.mesh);
    }

    const wrap = new THREE.Group();
    let innerVeil = null;
    if (riftAsset.loaded && riftAsset.template) {
      const model = riftAsset.template.clone(true);
      model.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(model);
      const size = new THREE.Vector3();
      box.getSize(size);
      const s = 5.4 / Math.max(0.1, size.y);
      model.scale.setScalar(s);
      model.position.set(
        -((box.min.x + box.max.x) * 0.5) * s,
        -box.min.y * s + 0.25,
        -((box.min.z + box.max.z) * 0.5) * s
      );
      model.traverse((o) => {
        if (o.isMesh && o.material) {
          const cm = (mat) => {
            if (mat.map && "encoding" in mat.map) mat.map.encoding = THREE.sRGBEncoding;
            const isBg = (mat.name || "").toLowerCase().includes("background") || Boolean(mat.map);
            return new THREE.MeshBasicMaterial({
              color: isBg ? 0xd8b4fe : 0xff7be6,
              map: mat.map || null,
              transparent: true,
              opacity: isBg ? 0.92 : 1.0,
              depthWrite: false,
              side: THREE.DoubleSide,
              blending: THREE.AdditiveBlending,
            });
          };
          o.material = Array.isArray(o.material) ? o.material.map(cm) : cm(o.material);
          o.frustumCulled = false;
        }
      });
      model.rotation.y = Math.PI / 2;
      wrap.add(model);
    }

    innerVeil = new THREE.Mesh(
      new THREE.CircleGeometry(1.0, 24),
      new THREE.MeshBasicMaterial({
        color: 0xa855f7,
        transparent: true,
        opacity: 0.56,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      })
    );
    innerVeil.scale.set(0.58, 1.95, 1);
    innerVeil.position.y = 2.6;
    wrap.add(innerVeil);

    const baseGlow = new THREE.Mesh(
      new THREE.RingGeometry(1.05, 1.24, 32),
      new THREE.MeshBasicMaterial({ color: 0xe879f9, side: THREE.DoubleSide, transparent: true, opacity: 0.72, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    baseGlow.rotation.x = -Math.PI / 2;
    baseGlow.position.y = 0.08;
    wrap.add(baseGlow);

    wrap.position.set(x, 0, z);
    wrap.lookAt(camera.position.x, 0, camera.position.z);
    wrap.scale.setScalar(0.15);
    worldFxGroup.add(wrap);

    const riftObj = { x, z, life: duration, maxLife: duration, age: 0, pulse: 1.0, sparkTimer: 0.12, mesh: wrap, innerVeil, baseGlow };
    virusRifts.push(riftObj);
    spawnParticles(x, 2.0, z, 0xa855f7, 8, 5.0);
    return riftObj;
  }

  function getDifficultyProfile() {
    // Gradual escalation from a few small spider viruses at the start into larger waves & variants
    const progress =
      state.mode === "bossrush"
        ? 0.55 + Math.min(0.9, state.time / 90)
        : Math.min(2.0, (state.time / 95) * 0.65 + (state.repairProgress / 100) * 0.65);

    const waveLevel = Math.max(1, Math.floor(progress * 5) + 1);
    const maxBots = state.mode === "bossrush"
      ? 10
      : Math.min(34, Math.round(4 + progress * 16));
    const spawnInterval = state.mode === "bossrush"
      ? 2.4
      : Math.max(0.68, 3.1 - progress * 1.45);
    const batchCount = state.mode === "bossrush"
      ? 1
      : progress < 0.42
        ? 1
        : progress < 0.85
          ? (Math.random() < 0.45 ? 2 : 1)
          : (Math.random() < 0.35 ? 3 : 2);
    const mediumChance = state.mode === "bossrush"
      ? 0.35
      : progress < 0.2
        ? 0
        : Math.min(0.45, (progress - 0.18) * 0.72);
    const largeChance = state.mode === "bossrush"
      ? 0.18
      : progress < 0.48
        ? 0
        : Math.min(0.28, (progress - 0.45) * 0.48);

    const hpMult = 0.85 + progress * 0.48;
    const speedMult = 0.9 + Math.min(0.28, progress * 0.16);
    const shootCdMult = Math.max(0.74, 1.24 - progress * 0.32);

    return {
      progress,
      waveLevel,
      maxBots,
      spawnInterval,
      batchCount,
      mediumChance,
      largeChance,
      hpMult,
      speedMult,
      shootCdMult,
    };
  }

  function materializeEnemyAt(kind, x, z) {
    if (enemies.length >= 48) return;
    const diff = getDifficultyProfile();
    let hp = Math.round(38 * diff.hpMult);
    let speed = 4.35 * diff.speedMult;
    let radius = 0.68;
    let dmg = 10;
    let shootCd = 2.4 * diff.shootCdMult;
    let burstCount = 1;
    let hasLaser = false;

    if (kind === "medium") {
      hp = Math.round(95 * diff.hpMult);
      speed = 3.05 * diff.speedMult;
      radius = 0.92;
      dmg = 14;
      shootCd = 2.7 * diff.shootCdMult;
      burstCount = 2;
      hasLaser = true;
    } else if (kind === "large") {
      hp = Math.round(240 * diff.hpMult);
      speed = 2.05 * diff.speedMult;
      radius = 1.28;
      dmg = 22;
      shootCd = 3.1 * diff.shootCdMult;
      burstCount = 3;
      hasLaser = true;
    }

    const built = createGunBotInstance(kind);
    built.group.position.set(x, 0, z);
    worldFxGroup.add(built.group);

    enemies.push({
      id: Math.random(),
      kind,
      isBoss: false,
      isGunBot: true,
      hasGunBotGlb: built.hasGlb,
      botMixer: built.mixer,
      walkAct: built.walkAct,
      idleAct: built.idleAct,
      modelRef: built.model,
      baseScale: built.baseScale,
      baseEmissive: built.baseEmissive,
      botMats: built.botMats,
      targetType: Math.random() < 0.46 ? "tree" : "player",
      x,
      z,
      hp,
      maxHp: hp,
      speed,
      radius,
      dmg,
      shootTimer: 1.2 + Math.random() * 1.4,
      shootCd,
      burstCount,
      hasLaser,
      laserStopTimer: 0,
      mesh: built.group,
      flash: 0,
      glitchSeed: Math.random() * 10,
    });
  }

  function spawnEnemy(kind = "small", immediate = false) {
    if (enemies.length + pendingRiftSpawns.length >= 48) return;
    const ang = Math.random() * Math.PI * 2;
    const dist = 16.5 + Math.random() * 6.5;
    const x = Math.max(-ARENA_RADIUS + 2.2, Math.min(ARENA_RADIUS - 2.2, Math.cos(ang) * dist));
    const z = Math.max(-ARENA_RADIUS + 2.2, Math.min(ARENA_RADIUS - 2.2, Math.sin(ang) * dist));

    if (immediate) {
      materializeEnemyAt(kind, x, z);
      return;
    }

    const rf = spawnVirusRiftPortal(x, z, 4.2);
    pendingRiftSpawns.push({ kind, x: rf.x, z: rf.z, delay: 0.72, rift: rf });
  }

  function updateVirusRifts(dt) {
    for (let i = virusRifts.length - 1; i >= 0; i--) {
      const rf = virusRifts[i];
      rf.age += dt;
      rf.life -= dt;
      if (rf.pulse > 0) rf.pulse = Math.max(0, rf.pulse - dt * 2.5);
      const openP = Math.min(1, rf.age / 0.35);
      const closeP = Math.min(1, Math.max(0, rf.life / 0.45));
      const s = openP * closeP * (1 + rf.pulse * 0.16 + Math.sin(state.time * 5 + rf.x) * 0.04);
      rf.mesh.scale.setScalar(Math.max(0.01, s));
      if (rf.baseGlow) rf.baseGlow.rotation.z += dt * 2.4;
      if (rf.innerVeil) rf.innerVeil.material.opacity = 0.44 + Math.sin(state.time * 8 + rf.z) * 0.16;

      rf.sparkTimer -= dt;
      if (rf.sparkTimer <= 0 && rf.life > 0.35) {
        rf.sparkTimer = 0.24;
        spawnParticles(rf.x + (Math.random() - 0.5) * 1.1, 1.2 + Math.random() * 2.2, rf.z + (Math.random() - 0.5) * 1.1, 0xd946ef, 2, 3.4);
      }

      if (rf.life <= 0) {
        worldFxGroup.remove(rf.mesh);
        virusRifts.splice(i, 1);
      }
    }

    for (let i = pendingRiftSpawns.length - 1; i >= 0; i--) {
      const ps = pendingRiftSpawns[i];
      ps.delay -= dt;
      if (ps.delay <= 0) {
        if (ps.rift) ps.rift.pulse = 1.0;
        spawnParticles(ps.x, 1.5, ps.z, 0xe879f9, 10, 5.8);
        materializeEnemyAt(ps.kind, ps.x, ps.z);
        pendingRiftSpawns.splice(i, 1);
      }
    }
  }

  /* ============================================================
     MALFOID.EXE CHIBI DRACO RIG, LIMB WALK & MAGIC CIRCLE
     ============================================================ */
  function buildMagicCircleInstance(targetDiameter = 6.4) {
    const wrap = new THREE.Group();
    const mats = [];
    let mixer = null;

    if (magicCircleAsset.loaded && magicCircleAsset.template) {
      const model = magicCircleAsset.template.clone(true);
      model.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(model);
      const size = new THREE.Vector3();
      box.getSize(size);
      const span = Math.max(0.05, Math.max(size.x, size.z));
      const normScale = targetDiameter / span;
      model.scale.setScalar(normScale);
      model.position.set(
        -((box.min.x + box.max.x) * 0.5) * normScale,
        -box.min.y * normScale + 0.14,
        -((box.min.z + box.max.z) * 0.5) * normScale
      );

      model.traverse((o) => {
        if (o.isMesh && o.material) {
          const mg = (mat) => {
            if (mat.map && "encoding" in mat.map) mat.map.encoding = THREE.sRGBEncoding;
            const m = new THREE.MeshBasicMaterial({
              color: 0x4ade80,
              map: mat.map || null,
              transparent: true,
              opacity: 0.95,
              depthWrite: false,
              side: THREE.DoubleSide,
              blending: THREE.AdditiveBlending,
            });
            mats.push(m);
            return m;
          };
          o.material = Array.isArray(o.material) ? o.material.map(mg) : mg(o.material);
          o.frustumCulled = false;
          o.renderOrder = 3;
        }
      });

      wrap.add(model);
      if (magicCircleAsset.clip) {
        mixer = new THREE.AnimationMixer(model);
        const act = mixer.clipAction(magicCircleAsset.clip);
        act.setLoop(THREE.LoopRepeat, Infinity);
        act.play();
        mixer.update(0.45);
      }
    }
    return { group: wrap, mixer, mats, hasGlb: Boolean(magicCircleAsset.loaded && magicCircleAsset.template) };
  }

  function cloneModelHierarchyWithMaterials(srcRoot, isClone) {
    const cloned = srcRoot.clone(true);
    cloned.traverse((o) => {
      if (o.isMesh && o.material) {
        const toStdMat = (mat) => {
          if (mat.map && "encoding" in mat.map) mat.map.encoding = THREE.sRGBEncoding;
          const m = new THREE.MeshStandardMaterial({
            color: mat.color ? mat.color.clone() : new THREE.Color(0xffffff),
            map: mat.map || null,
            side: mat.side ?? THREE.DoubleSide,
            emissive: new THREE.Color(isClone ? 0xa855f7 : 0x22c55e),
            emissiveMap: mat.map || null,
            emissiveIntensity: isClone ? 0.52 : 0.34,
            roughness: 0.58,
            metalness: 0.08,
            transparent: isClone || Boolean(mat.transparent),
            opacity: isClone ? 0.84 : (mat.opacity ?? 1),
            alphaTest: mat.alphaTest || 0,
          });
          m.needsUpdate = true;
          return m;
        };
        o.material = Array.isArray(o.material) ? o.material.map(toStdMat) : toStdMat(o.material);
        o.frustumCulled = false;
        o.castShadow = !isClone;
        o.receiveShadow = false;
      }
    });
    return cloned;
  }

  function splitSymmetricalMesh(parentNode, opts = {}) {
    if (!parentNode) return null;
    const origMesh = parentNode.children.find((c) => c.isMesh && c.geometry);
    if (!origMesh || !origMesh.geometry) return null;

    const geo = origMesh.geometry;
    const posAttr = geo.attributes.position;
    if (!posAttr) return null;
    const normAttr = geo.attributes.normal || null;
    const uvAttr = geo.attributes.uv || null;
    const indexAttr = geo.index;

    const leftBuckets = { pos: [], norm: [], uv: [], min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
    const rightBuckets = { pos: [], norm: [], uv: [], min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };

    const triCount = indexAttr ? indexAttr.count / 3 : posAttr.count / 3;
    for (let t = 0; t < triCount; t++) {
      const i0 = indexAttr ? indexAttr.getX(t * 3) : t * 3;
      const i1 = indexAttr ? indexAttr.getX(t * 3 + 1) : t * 3 + 1;
      const i2 = indexAttr ? indexAttr.getX(t * 3 + 2) : t * 3 + 2;
      const cx = (posAttr.getX(i0) + posAttr.getX(i1) + posAttr.getX(i2)) / 3;
      const bucket = cx < 0 ? leftBuckets : rightBuckets;
      for (const idx of [i0, i1, i2]) {
        const vx = posAttr.getX(idx);
        const vy = posAttr.getY(idx);
        const vz = posAttr.getZ(idx);
        bucket.pos.push(vx, vy, vz);
        if (vx < bucket.min[0]) bucket.min[0] = vx;
        if (vy < bucket.min[1]) bucket.min[1] = vy;
        if (vz < bucket.min[2]) bucket.min[2] = vz;
        if (vx > bucket.max[0]) bucket.max[0] = vx;
        if (vy > bucket.max[1]) bucket.max[1] = vy;
        if (vz > bucket.max[2]) bucket.max[2] = vz;
        if (normAttr) bucket.norm.push(normAttr.getX(idx), normAttr.getY(idx), normAttr.getZ(idx));
        if (uvAttr) bucket.uv.push(uvAttr.getX(idx), uvAttr.getY(idx));
      }
    }

    if (!leftBuckets.pos.length || !rightBuckets.pos.length) return null;

    const buildPivotSide = (b, isLeft) => {
      const px = opts.pivotXMode === "inner" ? (isLeft ? b.max[0] : b.min[0]) : (b.min[0] + b.max[0]) * 0.5;
      const py = (b.min[1] + b.max[1]) * 0.5;
      const pz = b.max[2] - (b.max[2] - b.min[2]) * (opts.pivotZInset ?? 0.1);

      const shifted = new Float32Array(b.pos.length);
      for (let i = 0; i < b.pos.length; i += 3) {
        shifted[i] = b.pos[i] - px;
        shifted[i + 1] = b.pos[i + 1] - py;
        shifted[i + 2] = b.pos[i + 2] - pz;
      }

      const sideGeo = new THREE.BufferGeometry();
      sideGeo.setAttribute("position", new THREE.BufferAttribute(shifted, 3));
      if (b.norm.length) sideGeo.setAttribute("normal", new THREE.Float32BufferAttribute(b.norm, 3));
      if (b.uv.length) sideGeo.setAttribute("uv", new THREE.Float32BufferAttribute(b.uv, 2));
      sideGeo.computeBoundingSphere();

      const sideMesh = new THREE.Mesh(sideGeo, origMesh.material);
      sideMesh.castShadow = origMesh.castShadow;
      sideMesh.receiveShadow = origMesh.receiveShadow;
      sideMesh.frustumCulled = false;

      const pivot = new THREE.Group();
      pivot.position.set(px, py, pz);
      pivot.add(sideMesh);
      parentNode.add(pivot);
      return pivot;
    };

    const left = buildPivotSide(leftBuckets, true);
    const right = buildPivotSide(rightBuckets, false);
    origMesh.visible = false;
    return { left, right };
  }

  function buildMalfoidModelInstance(isClone = false) {
    const root = new THREE.Group();
    const scaleTargetH = isClone ? 2.65 : 3.25;

    const rigRoot = new THREE.Group();
    root.add(rigRoot);

    const ghostGroup = new THREE.Group();
    ghostGroup.visible = false;
    rigRoot.add(ghostGroup);

    const parts = {};
    const limbs = { legs: null, arms: null, sleeves: null };
    let wandTipMarker = null;
    let wandAttached = false;
    let hasGlb = false;

    if (malfoidAsset.loaded && malfoidAsset.template) {
      hasGlb = true;
      const model = cloneModelHierarchyWithMaterials(malfoidAsset.template, isClone);
      model.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(model);
      const size = new THREE.Vector3();
      box.getSize(size);
      const h = Math.max(0.01, size.y);
      const normScale = scaleTargetH / h;

      const wrap = new THREE.Group();
      model.scale.setScalar(normScale);
      model.position.set(
        -((box.min.x + box.max.x) * 0.5) * normScale,
        -box.min.y * normScale,
        -((box.min.z + box.max.z) * 0.5) * normScale
      );
      wrap.add(model);
      rigRoot.add(wrap);

      model.traverse((node) => {
        const nm = node.name;
        if (!nm) return;
        const canonical =
          nm === "Jacket_Hands" || nm === "Jacket Hands"
            ? "Jacket Hands"
            : nm === "Cylinder007" || nm === "Cylinder.007"
              ? "Cylinder.007"
              : nm;
        if (["Head", "Hair", "Cloak", "Arms", "Jacket Hands", "Cylinder.007", "Legs", "Jacket", "Skirt"].includes(canonical)) {
          parts[canonical] = {
            node,
            basePos: node.position.clone(),
            baseRot: node.rotation.clone(),
            baseScale: node.scale.clone(),
          };
        }
      });

      limbs.legs = splitSymmetricalMesh(parts.Legs?.node, { pivotXMode: "center", pivotZInset: 0.08 });
      limbs.arms = splitSymmetricalMesh(parts.Arms?.node, { pivotXMode: "inner", pivotZInset: 0.14 });
      limbs.sleeves = splitSymmetricalMesh(parts["Jacket Hands"]?.node, { pivotXMode: "inner", pivotZInset: 0.14 });

      // Attach Malfoy's wand (Cylinder.007) directly to her wand-holding arm (-X -> limbs.arms.left) so every spell flick swings her wand!
      if (parts["Cylinder.007"]?.node && limbs.arms?.left) {
        root.updateMatrixWorld(true);
        const wandNode = parts["Cylinder.007"].node;
        limbs.arms.left.attach(wandNode);
        wandAttached = true;
        // Refresh saved base transform in its new parent (limbs.arms.left) local space!
        parts["Cylinder.007"].basePos.copy(wandNode.position);
        parts["Cylinder.007"].baseRot.copy(wandNode.rotation);
        parts["Cylinder.007"].baseScale.copy(wandNode.scale);

        let wandMesh = null;
        wandNode.traverse((o) => {
          if (!wandMesh && o.isMesh && o.geometry) wandMesh = o;
        });
        wandTipMarker = new THREE.Object3D();
        if (wandMesh) {
          wandMesh.geometry.computeBoundingBox();
          const wb = wandMesh.geometry.boundingBox;
          if (wb) {
            wandTipMarker.position.set(
              (wb.min.x + wb.max.x) * 0.5,
              (wb.min.y + wb.max.y) * 0.5,
              wb.max.z
            );
          }
        }
        wandNode.add(wandTipMarker);
      }

      const ghostMat = new THREE.MeshBasicMaterial({
        color: isClone ? 0xff4fa3 : 0x22c55e,
        wireframe: true,
        transparent: true,
        opacity: 0.58,
      });
      const ghostModel = malfoidAsset.template.clone(true);
      ghostModel.traverse((o) => {
        if (o.isMesh) {
          o.material = ghostMat;
          o.frustumCulled = false;
        }
      });
      ghostModel.scale.copy(model.scale);
      ghostModel.position.copy(model.position);
      ghostGroup.add(ghostModel);
      ghostGroup.userData.ghostMat = ghostMat;
    } else {
      const robe = new THREE.Mesh(
        new THREE.ConeGeometry(isClone ? 0.9 : 1.2, isClone ? 2.4 : 3.0, 6),
        new THREE.MeshStandardMaterial({ color: 0x091a10, emissive: 0x16a34a, emissiveIntensity: 0.45 })
      );
      robe.position.y = isClone ? 1.2 : 1.5;
      rigRoot.add(robe);
    }

    const wandOrb = new THREE.Group();
    const wandCoreMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.96 });
    const wandCore = new THREE.Mesh(new THREE.SphereGeometry(isClone ? 0.08 : 0.11, 10, 10), wandCoreMat);
    wandOrb.add(wandCore);

    const wandAuraMat = new THREE.MeshBasicMaterial({
      color: 0x22c55e,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const wandAura = new THREE.Mesh(new THREE.SphereGeometry(isClone ? 0.17 : 0.23, 10, 10), wandAuraMat);
    wandOrb.add(wandAura);

    const wandRingMat = new THREE.MeshBasicMaterial({
      color: 0x86efac,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const wandRing = new THREE.Mesh(new THREE.RingGeometry(isClone ? 0.16 : 0.22, isClone ? 0.25 : 0.34, 18), wandRingMat);
    wandOrb.add(wandRing);

    wandOrb.position.set(isClone ? -0.22 : -0.28, isClone ? 1.7 : 2.15, isClone ? 0.48 : 0.62);
    rigRoot.add(wandOrb);

    const castCircle = new THREE.Mesh(
      new THREE.RingGeometry(isClone ? 1.0 : 1.65, isClone ? 1.2 : 1.95, 32),
      new THREE.MeshBasicMaterial({ color: 0x22c55e, side: THREE.DoubleSide, transparent: true, opacity: 0.45 })
    );
    castCircle.rotation.x = -Math.PI / 2;
    castCircle.position.y = 0.08;
    castCircle.visible = !isClone && !magicCircleAsset.loaded;
    root.add(castCircle);

    const magicCircle = buildMagicCircleInstance(isClone ? 4.4 : 6.4);
    root.add(magicCircle.group);

    if (!isClone) {
      for (let i = 0; i < 4; i++) {
        const blk = new THREE.Mesh(
          new THREE.BoxGeometry(0.36, 0.36, 0.36),
          new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0x22c55e : 0xff2a6d, wireframe: true })
        );
        blk.userData.orbitIdx = i;
        root.add(blk);
      }
    }

    root.userData.malfoidRig = {
      isClone,
      hasGlb,
      rigRoot,
      ghostGroup,
      parts,
      limbs,
      wandOrb,
      wandAuraMat,
      wandRingMat,
      wandRing,
      wandTipMarker,
      wandAttached,
      castCircle,
      magicCircle,
    };
    return root;
  }

  function swapLiveMalfoidsWithLoadedGlb() {
    for (const e of enemies) {
      const mr = e.mesh.userData?.malfoidRig;
      const needsModel = !mr?.hasGlb && malfoidAsset.loaded;
      const needsCircle = !mr?.magicCircle?.hasGlb && magicCircleAsset.loaded;
      if ((e.bossType === "malfoy" || e.isMalfoyClone) && (needsModel || needsCircle)) {
        const pos = e.mesh.position.clone();
        const rotY = e.mesh.rotation.y;
        const oldScale = e.mesh.scale.clone();
        worldFxGroup.remove(e.mesh);
        e.mesh = buildMalfoidModelInstance(Boolean(e.isMalfoyClone));
        e.mesh.position.copy(pos);
        e.mesh.rotation.y = rotY;
        e.mesh.scale.copy(oldScale);
        worldFxGroup.add(e.mesh);
      }
    }
  }

  function loadMalfoidModel() {
    if (malfoidAsset.loading || malfoidAsset.loaded) return;
    malfoidAsset.loading = true;
    loadGlbWithBase64("MALFOID_MODEL_BASE64", "assets/malfoid-boss.glb", (gltf) => {
      malfoidAsset.template = gltf.scene;
      malfoidAsset.loaded = true;
      malfoidAsset.loading = false;
      swapLiveMalfoidsWithLoadedGlb();
    });
  }

  function loadMagicCircleModel() {
    if (magicCircleAsset.loading || magicCircleAsset.loaded) return;
    magicCircleAsset.loading = true;
    loadGlbWithBase64("MAGIC_CIRCLE_MODEL_BASE64", "assets/light-magic-circle.glb", (gltf) => {
      magicCircleAsset.template = gltf.scene;
      magicCircleAsset.clip = (gltf.animations && gltf.animations[0]) || null;
      magicCircleAsset.loaded = true;
      magicCircleAsset.loading = false;
      swapLiveMalfoidsWithLoadedGlb();
    });
  }

  function loadRiftModel() {
    if (riftAsset.loading || riftAsset.loaded) return;
    riftAsset.loading = true;
    loadGlbWithBase64("RIFT_MODEL_BASE64", "assets/rift.glb", (gltf) => {
      riftAsset.template = gltf.scene;
      riftAsset.loaded = true;
      riftAsset.loading = false;
    });
  }

  const _tmpWandWorld = new THREE.Vector3();
  const _tmpWandLocal = new THREE.Vector3();

  function getMalfoidWandTipWorld(b) {
    const r = b?.mesh?.userData?.malfoidRig;
    if (b?.mesh && r) {
      b.mesh.updateMatrixWorld(true);
      if (r.wandTipMarker) {
        r.wandTipMarker.getWorldPosition(_tmpWandWorld);
        return { x: _tmpWandWorld.x, y: _tmpWandWorld.y, z: _tmpWandWorld.z };
      }
      if (r.wandOrb) {
        r.wandOrb.getWorldPosition(_tmpWandWorld);
        return { x: _tmpWandWorld.x, y: _tmpWandWorld.y, z: _tmpWandWorld.z };
      }
    }
    return { x: b?.x || 0, y: 1.9, z: b?.z || 0 };
  }

  function animateMalfoidRig(e, dt) {
    const r = e.mesh?.userData?.malfoidRig;
    if (!r) return;
    const t = state.time + (e.glitchSeed || 0);
    if (e.castAnim > 0) e.castAnim = Math.max(0, e.castAnim - dt);
    if (e.avadaTimer > 0) e.avadaTimer = Math.max(0, e.avadaTimer - dt);

    if (typeof e.prevX !== "number") {
      e.prevX = e.x;
      e.prevZ = e.z;
      e.walkBlend = 0;
      e.walkPhase = 0;
      e.stepSign = 1;
    }
    const moveDist = Math.hypot(e.x - e.prevX, e.z - e.prevZ);
    const instSpeed = Math.min(9.0, moveDist / Math.max(0.001, dt));
    e.prevX = e.x;
    e.prevZ = e.z;

    const isChanneling = Boolean(e.activeCast);
    const isIntroPose = Boolean(state.bossCutscene && state.bossCutscene.bossType === "malfoy");
    const targetWalk = isChanneling || isIntroPose ? 0 : Math.min(1, instSpeed / 2.0);
    e.walkBlend += (targetWalk - e.walkBlend) * Math.min(1, dt * 10);
    e.walkPhase += dt * (4.4 + Math.min(6, instSpeed) * 2.0) * Math.max(0.28, e.walkBlend);

    const wBlend = e.walkBlend;
    const strideSin = Math.sin(e.walkPhase);
    const strideCos = Math.cos(e.walkPhase);
    const castPhase = e.castAnim > 0 ? Math.min(1, e.castAnim / 0.55) : 0;
    const castWave = castPhase > 0 ? Math.sin(castPhase * Math.PI) : 0;
    const castFlick = castPhase > 0 ? Math.sin(castPhase * Math.PI * 2) : 0;

    const walkY = Math.abs(strideSin) * 0.22 * wBlend;
    const channelY = isChanneling ? 0.42 + Math.sin(t * 3.8) * 0.14 : (1 - wBlend) * (0.08 + Math.sin(t * 2.8) * 0.05);
    r.rigRoot.position.y = Math.max(walkY, channelY);
    r.rigRoot.rotation.z = strideCos * 0.1 * wBlend + (1 - wBlend) * Math.sin(t * 2.1) * 0.04;
    r.rigRoot.rotation.x = 0.08 * wBlend - castWave * 0.06;
    r.rigRoot.rotation.y = strideSin * 0.09 * wBlend - castWave * 0.18;

    const signNow = strideSin >= 0 ? 1 : -1;
    if (wBlend > 0.45 && signNow !== e.stepSign && !r.isClone) {
      spawnParticles(e.x, 0.08, e.z, 0x22c55e, 2, 2.4);
    }
    e.stepSign = signNow;

    const p = r.parts;
    const legs = r.limbs?.legs;
    if (legs) {
      const hoverTuck = isChanneling ? Math.sin(t * 3.2) * 0.16 : 0;
      legs.left.rotation.x = strideSin * 0.72 * wBlend + hoverTuck;
      legs.right.rotation.x = -strideSin * 0.72 * wBlend - hoverTuck;
    }

    // Wand arm is limbs.arms.left (-X side in model space); negative X rotation lifts her wand forward & upward!
    let wandArmRotX = -0.32 - strideSin * 0.24 * wBlend + Math.sin(t * 2.6) * 0.05;
    let wandArmRotZ = -0.06 + Math.cos(t * 2.2) * 0.04;
    let wandArmRotY = 0;
    if (isChanneling) {
      wandArmRotX = -1.62 + Math.sin(t * 7.5) * 0.12;
      wandArmRotZ = Math.sin(t * 5.2) * 0.18;
      wandArmRotY = Math.cos(t * 4.4) * 0.14;
    } else if (e.avadaTimer > 0) {
      // Aim wand straight forward with recoil tremor while charging & blasting Avada Kedavra laser!
      wandArmRotX = -1.48 + Math.sin(t * 30) * 0.05;
      wandArmRotZ = Math.cos(t * 26) * 0.06;
      wandArmRotY = 0.08;
    } else if (castWave > 0.01) {
      wandArmRotX = -0.82 - castWave * 0.92;
      wandArmRotZ = castFlick * 0.34;
      wandArmRotY = castWave * 0.24;
    } else if (isIntroPose) {
      wandArmRotX = -0.78 + Math.sin(t * 3.2) * 0.08;
      wandArmRotZ = -0.1 + Math.sin(t * 2.4) * 0.06;
    }
    const offArmRotX = strideSin * 0.48 * wBlend - (isChanneling ? 0.42 : castWave * 0.22);

    if (r.limbs?.arms) {
      r.limbs.arms.left.rotation.set(wandArmRotX, wandArmRotY, wandArmRotZ);
      r.limbs.arms.right.rotation.set(offArmRotX, 0, 0);
    }
    if (r.limbs?.sleeves) {
      r.limbs.sleeves.left.rotation.set(wandArmRotX, wandArmRotY, wandArmRotZ);
      r.limbs.sleeves.right.rotation.set(offArmRotX, 0, 0);
    }

    if (p.Cloak) p.Cloak.node.rotation.x = p.Cloak.baseRot.x + Math.sin(e.walkPhase * 2) * 0.11 * wBlend + Math.sin(t * 4.5) * 0.05;
    if (p.Skirt) p.Skirt.node.rotation.x = p.Skirt.baseRot.x + Math.sin(e.walkPhase * 2) * 0.08 * wBlend;
    if (p.Head) {
      p.Head.node.rotation.z = p.Head.baseRot.z + strideCos * 0.07 * wBlend + Math.sin(t * 2.4) * 0.04;
      if (p.Hair) p.Hair.node.rotation.z = p.Hair.baseRot.z + strideCos * 0.07 * wBlend + Math.sin(t * 2.4) * 0.04;
    }

    // Track exact wand tip in world space so wandOrb glow & flare ride right on her wand tip!
    const spellColor = e.spellTint || (isChanneling ? (e.activeCast.kind === "system32" ? 0x3b82f6 : 0xff4fa3) : 0x22c55e);
    if (r.wandTipMarker) {
      e.mesh.updateMatrixWorld(true);
      r.wandTipMarker.getWorldPosition(_tmpWandWorld);
      _tmpWandLocal.copy(_tmpWandWorld);
      r.rigRoot.worldToLocal(_tmpWandLocal);
      r.wandOrb.position.copy(_tmpWandLocal);
    } else {
      r.wandOrb.position.set(r.isClone ? -0.22 : -0.28, (r.isClone ? 1.7 : 2.15) + castWave * 0.35, (r.isClone ? 0.48 : 0.62) + castWave * 0.3);
    }
    if (r.wandAuraMat) r.wandAuraMat.color.setHex(spellColor);
    if (r.wandRingMat) {
      r.wandRingMat.color.setHex(spellColor);
      r.wandRingMat.opacity = isChanneling ? 0.95 : castWave > 0.05 ? 0.85 : 0.38;
    }
    if (r.wandRing) {
      r.wandRing.lookAt(camera.position);
      r.wandRing.rotation.z = t * (isChanneling ? 8.5 : castWave > 0.05 ? 6.0 : 2.2);
    }
    const orbScale = isIntroPose
      ? 0.42 + Math.sin(t * 6) * 0.06
      : 0.68 + castWave * 1.35 + (e.avadaTimer > 0 ? 1.15 + Math.sin(t * 26) * 0.25 : 0) + (isChanneling ? 0.78 + Math.sin(t * 15) * 0.28 : 0);
    r.wandOrb.scale.setScalar(orbScale);

    // Emit wand-tip magic sparks while casting or channeling
    if (!r.isClone && (isChanneling || castWave > 0.25)) {
      e.wandSparkTimer = (e.wandSparkTimer || 0) - dt;
      if (e.wandSparkTimer <= 0) {
        e.wandSparkTimer = isChanneling ? 0.06 : 0.09;
        const wt = getMalfoidWandTipWorld(e);
        spawnParticles(wt.x, wt.y, wt.z, spellColor, isChanneling ? 3 : 2, isChanneling ? 4.4 : 3.2);
      }
    }

    if (r.castCircle) {
      r.castCircle.material.color.setHex(spellColor);
      r.castCircle.rotation.z += dt * (isChanneling ? 3.8 : 1.1);
      r.castCircle.scale.setScalar(isChanneling ? 1.35 + Math.sin(t * 10) * 0.12 : 1.0);
    }

    if (r.magicCircle && r.magicCircle.hasGlb) {
      const mc = r.magicCircle;
      const isCastingNow = isChanneling || castWave > 0.05;
      const circleScale = isChanneling ? 1.25 + Math.sin(t * 9) * 0.08 : castWave > 0.05 ? 1.0 + castWave * 0.25 : r.isClone ? 0.8 : 0.96;
      mc.group.scale.setScalar(circleScale);
      mc.group.rotation.y += dt * (isChanneling ? 1.9 : isCastingNow ? 1.3 : 0.55);
      if (mc.mixer) mc.mixer.update(dt * (isCastingNow ? 1.35 : 0.7));
      for (const mat of mc.mats) {
        mat.color.setHex(spellColor);
        mat.opacity = isCastingNow ? 0.98 : 0.74;
      }
    }

    const glitchPower = isChanneling ? 1.8 : e.flash > 0 ? 1.9 : 1.0;
    const gTrig = settings.glitchFx && (Math.sin(t * 29.3) > 0.72 || (isChanneling && Math.sin(t * 41.0) > 0.35));
    if (gTrig) {
      r.ghostGroup.visible = true;
      r.ghostGroup.position.set(
        (Math.random() - 0.5) * 0.46 * glitchPower,
        (Math.random() - 0.5) * 0.18 * glitchPower,
        (Math.random() - 0.5) * 0.46 * glitchPower
      );
      if (r.ghostGroup.userData.ghostMat) {
        const cols = [0x22c55e, 0xff2a85, 0x38bdf8, 0xfde047];
        r.ghostGroup.userData.ghostMat.color.setHex(cols[(Math.random() * cols.length) | 0]);
      }
      r.rigRoot.scale.set(1 + (Math.random() - 0.5) * 0.22, 1 + (Math.random() - 0.5) * 0.1, 1 + (Math.random() - 0.5) * 0.22);
      ["Head", "Hair", "Cloak"].forEach((gn) => {
        const part = p[gn];
        if (!part || Math.random() <= 0.45) return;
        part.node.position.set(
          part.basePos.x + (Math.random() - 0.5) * 0.14 * glitchPower,
          part.basePos.y + (Math.random() - 0.5) * 0.08 * glitchPower,
          part.basePos.z + (Math.random() - 0.5) * 0.14 * glitchPower
        );
      });
    } else {
      r.ghostGroup.visible = false;
      r.rigRoot.scale.set(1, 1, 1);
      Object.values(p).forEach((part) => part.node.position.copy(part.basePos));
    }
  }

  /* ============================================================
     BOSS SPAWNING (MALFOID.EXE & GREMLIN.EXE)
     ============================================================ */
  function createBossMesh(bossType) {
    if (bossType === "malfoy") return buildMalfoidModelInstance(false);
    const g = new THREE.Group();
    const pillar = new THREE.Mesh(
      new THREE.OctahedronGeometry(1.55, 1),
      new THREE.MeshStandardMaterial({ color: 0x0d0217, emissive: 0xff2a85, emissiveIntensity: 0.75, wireframe: true })
    );
    pillar.position.y = 2.1;
    pillar.castShadow = true;
    g.add(pillar);

    for (let k = 0; k < 4; k++) {
      const shard = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.55, 0),
        new THREE.MeshBasicMaterial({ color: k % 2 === 0 ? 0xff4fa3 : 0xa855f7 })
      );
      shard.position.y = 1.4 + k * 0.65;
      shard.userData.glitchPart = { baseY: 1.4 + k * 0.65, amp: 0.48 };
      g.add(shard);
    }

    const facePlate = new THREE.Mesh(
      new THREE.PlaneGeometry(2.45, 2.45),
      new THREE.MeshBasicMaterial({ map: gremlinTex, side: THREE.DoubleSide })
    );
    facePlate.position.set(0, 2.8, 0);
    facePlate.userData.billboard = true;
    g.add(facePlate);

    const ringA = new THREE.Mesh(new THREE.TorusGeometry(2.05, 0.08, 8, 36), new THREE.MeshBasicMaterial({ color: 0xff4fa3 }));
    ringA.position.y = 2.4;
    ringA.userData.spinAxis = "x";
    g.add(ringA);

    const ringB = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.08, 8, 36), new THREE.MeshBasicMaterial({ color: 0xa855f7 }));
    ringB.position.y = 2.4;
    ringB.userData.spinAxis = "y";
    g.add(ringB);
    return g;
  }

  function finalizeMalfoyPotionsSpawn() {
    enterPotionsDuelArena();
    const bx = -4.6;
    const bz = -2.8;
    const maxHp = 2200;
    const mesh = createBossMesh("malfoy");
    mesh.position.set(bx, 0, bz);
    mesh.scale.setScalar(POTIONS_MINI_SCALE);
    mesh.rotation.y = Math.atan2(player.x - bx, player.z - bz);
    worldFxGroup.add(mesh);

    const boss = {
      id: "malfoy",
      kind: "malfoy",
      isBoss: true,
      bossType: "malfoy",
      name: "MALFOID.EXE",
      subtitle: "Potions Table 1v1 · Bullet-Hell Curse",
      x: bx,
      z: bz,
      hp: maxHp,
      maxHp,
      speed: 3.2,
      radius: 1.45 * POTIONS_MINI_SCALE,
      dmg: 18,
      mesh,
      flash: 0,
      attackTimer: 1.4,
      attackIndex: 0,
      charging: 0,
      chargeVx: 0,
      chargeVz: 0,
      glitchSeed: 0,
      preferredDist: 8.2,
      orbitDir: 1,
      blinkCooldown: 2.0,
      cloneCooldown: 7.5,
      signatureCooldown: 8.5,
      nextSignature: "melt",
      activeCast: null,
      ultimateShield: null,
      spellQueue: [],
      castAnim: 0,
      spellTint: 0x22c55e,
    };

    enemies.push(boss);
    activeBoss = boss;

    bossPortrait.src = "../assets/images/project-malfoy.webp";
    bossName.textContent = boss.name;
    bossPhase.textContent = "POTIONS TABLE 1v1 · WIZARD DUEL";
    bossTaunt.textContent = "\"Welcome to my Potions Classroom! Just you and me — DODGE MY CURSES!\"";
    bossHpFill.style.width = "100%";
    if (bossHpTrail) bossHpTrail.style.width = "100%";
    bossCastBox.hidden = true;
    bossBar.hidden = false;

    bossIntroTag.textContent = "POTIONS CLASSROOM · 1v1 DUEL";
    bossIntroTitle.textContent = boss.name;
    bossIntroSub.textContent = boss.subtitle;
    bossIntroBanner.hidden = false;

    const fy = mesh.rotation.y;
    const ms = POTIONS_MINI_SCALE;
    camera.position.set(bx + Math.sin(fy) * (3.75 * ms), 2.52 * ms, bz + Math.cos(fy) * (3.75 * ms));
    camera.lookAt(bx, 2.38 * ms, bz);
    camLookInitialized = false;
    state.cameraShake = 0.5;
    playSfx("bossIntro");
  }

  function spawnBoss(bossType) {
    if (activeBoss || state.bossCutscene) return;
    const isMalfoy = bossType === "malfoy";

    // Stop and clear all regular viruses whenever a boss arrives
    clearNonBossViruses();

    if (isMalfoy) {
      // Phase 1: Glitch-Out teleport transition out of the Moonlit Sanctuary before arriving in MALFOID.EXE's Potions Classroom!
      document.body.classList.add("is-boss-intro");
      fxOverlay.classList.add("is-glitch");
      if (bossGlitchTag) bossGlitchTag.textContent = "ERR_0x09 // TRANSPORTING TO POTIONS_CLASSROOM.EXE...";
      if (bossGlitchOverlay) {
        bossGlitchOverlay.classList.remove("is-active", "is-exit");
        void bossGlitchOverlay.offsetWidth;
        bossGlitchOverlay.classList.add("is-active");
      }
      state.bossCutscene = {
        phase: "glitchOut",
        timer: 0,
        glitchDur: 0.78,
        closeupDur: 1.85,
        bossType: "malfoy",
      };
      state.bossIntroTimer = 2.65;
      state.cameraShake = 0.75;
      playSfx("glitch");
      return;
    }

    const ang = Math.atan2(player.z, player.x) + Math.PI;
    const bx = Math.max(-20, Math.min(20, Math.cos(ang) * 14));
    const bz = Math.max(-20, Math.min(20, Math.sin(ang) * 14));
    const maxHp = 2800;
    const mesh = createBossMesh(bossType);
    mesh.position.set(bx, 0, bz);
    worldFxGroup.add(mesh);
    spawnVirusRiftPortal(bx, bz, 4.0);

    const boss = {
      id: bossType,
      kind: bossType,
      isBoss: true,
      bossType,
      name: "GREMLIN.EXE",
      subtitle: "Metaverse Glitch Sovereign",
      x: bx,
      z: bz,
      hp: maxHp,
      maxHp,
      speed: 3.55,
      radius: 1.45,
      dmg: 24,
      mesh,
      flash: 0,
      attackTimer: 2.2,
      attackIndex: 0,
      charging: 0,
      chargeVx: 0,
      chargeVz: 0,
      glitchSeed: 0,
      preferredDist: 10.8,
      orbitDir: 1,
      blinkCooldown: 2.0,
      cloneCooldown: 7.5,
      signatureCooldown: 9.2,
      nextSignature: "overload",
      activeCast: null,
      ultimateShield: null,
      spellQueue: [],
      castAnim: 0,
      spellTint: 0x22c55e,
    };

    enemies.push(boss);
    activeBoss = boss;

    bossPortrait.src = "assets/gremlin-boss.png";
    bossName.textContent = boss.name;
    bossPhase.textContent = "FINAL BOSS · METAVERSE GDI";
    bossTaunt.textContent = "\"METAVERSE.EXE IS CRUSHING YOUR TREE CORE!!\"";
    bossHpFill.style.width = "100%";
    if (bossHpTrail) bossHpTrail.style.width = "100%";
    bossCastBox.hidden = true;
    bossBar.hidden = false;

    bossIntroTag.textContent = "CRITICAL GLITCH · FINAL BOSS";
    bossIntroTitle.textContent = boss.name;
    bossIntroSub.textContent = boss.subtitle;
    bossIntroBanner.hidden = false;
    document.body.classList.add("is-boss-intro");
    state.bossIntroTimer = 1.9;
    state.cameraShake = 0.55;
    playSfx("bossIntro");
  }

  /* ============================================================
     GLOWING CIRCLE PROJECTILES, ENEMY LASERS, EXPLOSIONS, MELT & BSOD
     ============================================================ */
  function buildGlowingOrbMesh(colorHex, r) {
    const grp = new THREE.Group();
    const hotCore = new THREE.Mesh(orbCoreGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }));
    hotCore.scale.setScalar(r * 0.62);
    grp.add(hotCore);

    const aura = new THREE.Mesh(
      orbCoreGeo,
      new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.8,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    aura.scale.setScalar(r * 1.24);
    grp.add(aura);

    const corona = new THREE.Mesh(
      orbCoreGeo,
      new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    corona.scale.setScalar(r * 1.75);
    grp.add(corona);

    grp.userData.aura = aura;
    grp.userData.corona = corona;
    grp.userData.baseRadius = r;
    return grp;
  }

  function spawnMagicBullet(x, z, angle, speed, opts = {}) {
    if (enemyProjectiles.length >= 260) return;
    const isPotions = state.arenaMode === "potions";
    const color = opts.color ?? 0x22c55e;
    const r = (opts.radius ?? 0.24) * (isPotions ? 0.76 : 1.05);
    const effSpeed = isPotions ? speed * 0.84 : speed;
    const startY = typeof opts.startY === "number" ? opts.startY : isPotions ? 0.72 : 1.15;
    const mesh = buildGlowingOrbMesh(color, r);
    mesh.position.set(x, startY, z);
    worldFxGroup.add(mesh);

    enemyProjectiles.push({
      x,
      y: startY,
      z,
      angle,
      speed: effSpeed,
      vx: Math.cos(angle) * effSpeed,
      vz: Math.sin(angle) * effSpeed,
      turnRate: opts.turnRate ?? 0,
      dmg: opts.dmg ?? 12,
      bulletRadius: r,
      hitRadius: opts.hitRadius ?? (r * 0.65 + getPlayerHitboxRadius()),
      grazed: false,
      bounces: opts.bounces ?? (isPotions ? 2 : 0),
      life: opts.life ?? (isPotions ? 5.8 : 4.8),
      spellEffect: opts.spellEffect || null,
      isGlowOrb: true,
      color,
      trailTimer: Math.random() * 0.04,
      mesh,
    });
  }

  // Telegraph + Active Laser Beam Attack (Gun-Bots & Malfoy's Object-Piercing AVADA KEDAVRA Death Beam)
  function spawnEnemyLaser(sx, sz, angle, length, width, warnTime, colorHex, dmg, opts = {}) {
    if (enemyLasers.length >= 16) return null;
    const isAvada = Boolean(opts.isAvada);
    const piercesObjects = Boolean(opts.piercesObjects ?? isAvada);
    const startY = typeof opts.startY === "number" ? opts.startY : isAvada ? 1.35 : 1.1;
    const fireDuration = opts.fireDuration ?? (isAvada ? 0.54 : 0.24);

    const grp = new THREE.Group();
    grp.position.set(sx, startY, sz);
    grp.rotation.y = -angle;

    let beamMesh;
    let midMesh = null;
    let coreLine;
    let chargeOrb = null;
    let chargeRing = null;
    const pulseRings = [];

    if (isAvada) {
      // Massive piercing Avada Kedavra emerald laser: rich vivid emerald outer aura + neon green sheath + crisp core + shock rings!
      const outerGeo = new THREE.CylinderGeometry(width * 0.86, width * 0.86, length, 14, 1, true);
      outerGeo.rotateZ(Math.PI / 2);
      beamMesh = new THREE.Mesh(
        outerGeo,
        new THREE.MeshBasicMaterial({
          color: 0x00e640,
          transparent: true,
          opacity: 0.22,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      beamMesh.position.x = length * 0.5;
      beamMesh.scale.set(1, 0.16, 0.16);
      grp.add(beamMesh);

      const midGeo = new THREE.CylinderGeometry(width * 0.44, width * 0.44, length, 12, 1, true);
      midGeo.rotateZ(Math.PI / 2);
      midMesh = new THREE.Mesh(
        midGeo,
        new THREE.MeshBasicMaterial({
          color: 0x16a34a,
          transparent: true,
          opacity: 0.0,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      midMesh.position.x = length * 0.5;
      grp.add(midMesh);

      const coreGeo = new THREE.CylinderGeometry(width * 0.13, width * 0.13, length, 10, 1, true);
      coreGeo.rotateZ(Math.PI / 2);
      coreLine = new THREE.Mesh(
        coreGeo,
        new THREE.MeshBasicMaterial({
          color: 0xbbf7d0,
          transparent: true,
          opacity: 0.45,
          depthWrite: false,
        })
      );
      coreLine.position.x = length * 0.5;
      coreLine.scale.set(1, 0.22, 0.22);
      grp.add(coreLine);

      chargeOrb = new THREE.Mesh(
        new THREE.SphereGeometry(width * 0.52, 12, 12),
        new THREE.MeshBasicMaterial({
          color: 0x16a34a,
          transparent: true,
          opacity: 0.9,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      grp.add(chargeOrb);

      chargeRing = new THREE.Mesh(
        new THREE.RingGeometry(width * 0.48, width * 0.72, 24),
        new THREE.MeshBasicMaterial({
          color: 0x00ff44,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.85,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      chargeRing.rotation.y = Math.PI / 2;
      grp.add(chargeRing);

      for (let r = 0; r < 5; r++) {
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(width * 0.52, width * 0.92, 18),
          new THREE.MeshBasicMaterial({
            color: r % 2 === 0 ? 0x00ff44 : 0x22c55e,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
          })
        );
        ring.rotation.y = Math.PI / 2;
        ring.position.x = 1.6 + r * (length / 5.5);
        grp.add(ring);
        pulseRings.push(ring);
      }
    } else {
      beamMesh = new THREE.Mesh(
        new THREE.BoxGeometry(length, width, width),
        new THREE.MeshBasicMaterial({
          color: colorHex,
          transparent: true,
          opacity: 0.32,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      beamMesh.position.x = length * 0.5;
      grp.add(beamMesh);

      coreLine = new THREE.Mesh(
        new THREE.BoxGeometry(length, width * 0.35, width * 0.35),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.25 })
      );
      coreLine.position.x = length * 0.5;
      grp.add(coreLine);
    }

    worldFxGroup.add(grp);
    const laserObj = {
      sx,
      sz,
      startY,
      angle,
      dx: Math.cos(angle),
      dz: Math.sin(angle),
      length,
      width,
      warnTime,
      maxWarnTime: Math.max(0.01, warnTime),
      fireTime: fireDuration,
      maxFireTime: fireDuration,
      color: colorHex,
      dmg,
      isAvada,
      piercesObjects,
      owner: opts.owner || null,
      trackAim: Boolean(opts.trackAim),
      fired: false,
      hitDone: false,
      sparkTick: 0,
      grp,
      beamMesh,
      midMesh,
      coreLine,
      chargeOrb,
      chargeRing,
      pulseRings,
    };
    enemyLasers.push(laserObj);
    return laserObj;
  }

  function spawnMalfoidClones(boss, count = 2) {
    const existing = enemies.filter((e) => e.isMalfoyClone).length;
    const toSpawn = Math.min(count, Math.max(0, 3 - existing));
    if (toSpawn <= 0) return;

    const baseAng = Math.atan2(boss.z - player.z, boss.x - player.x);
    for (let i = 0; i < toSpawn; i++) {
      const ang = baseAng + (i % 2 === 0 ? 1 : -1) * (1.2 + i * 0.7);
      const dist = 12.0;
      const cx = Math.max(-ARENA_RADIUS + 2.5, Math.min(ARENA_RADIUS - 2.5, player.x + Math.cos(ang) * dist));
      const cz = Math.max(-ARENA_RADIUS + 2.5, Math.min(ARENA_RADIUS - 2.5, player.z + Math.sin(ang) * dist));

      const mesh = buildMalfoidModelInstance(true);
      mesh.position.set(cx, 0, cz);
      if (state.arenaMode === "potions") mesh.scale.setScalar(POTIONS_MINI_SCALE);
      worldFxGroup.add(mesh);
      spawnVirusRiftPortal(cx, cz, 3.2);
      spawnExplosion(cx, 1.1, cz, 0xa855f7, 1.1);

      enemies.push({
        id: Math.random(),
        kind: "malfoy_clone",
        isBoss: false,
        isMalfoyClone: true,
        x: cx,
        z: cz,
        hp: 260,
        maxHp: 260,
        speed: 3.85,
        radius: 1.05,
        dmg: 14,
        mesh,
        flash: 0,
        shootTimer: 1.1 + i * 0.45,
        castAnim: 0,
        spellTint: 0xa855f7,
        orbitDir: i % 2 === 0 ? 1 : -1,
        glitchSeed: Math.random() * 15,
      });
    }
  }

  // Screen Melt & CMD Hydra & BSOD
  const meltState = {
    active: false,
    timer: 0,
    duration: 7.5,
    cols: 96,
    colW: 10,
    offsets: [],
    speeds: [],
    srcCanvas: document.createElement("canvas"),
  };
  const meltSrcCtx = meltState.srcCanvas.getContext("2d");

  function stopScreenMelt() {
    meltState.active = false;
    meltState.timer = 0;
    if (meltCanvas) {
      meltCanvas.hidden = true;
      meltCanvas.style.opacity = "1";
    }
  }

  function startScreenMelt(duration = 7.5) {
    if (!meltCanvas || !meltCtx) return;
    const w = Math.max(320, window.innerWidth);
    const h = Math.max(200, window.innerHeight);
    meltCanvas.width = w;
    meltCanvas.height = h;
    meltState.srcCanvas.width = w;
    meltState.srcCanvas.height = h;
    try {
      meltSrcCtx.drawImage(canvas, 0, 0, w, h);
    } catch {
      meltSrcCtx.fillStyle = "#160426";
      meltSrcCtx.fillRect(0, 0, w, h);
    }
    meltCtx.drawImage(meltState.srcCanvas, 0, 0);

    meltState.cols = 96;
    meltState.colW = Math.ceil(w / meltState.cols);
    meltState.offsets = new Array(meltState.cols).fill(0);
    meltState.speeds = Array.from({ length: meltState.cols }, (_, idx) => {
      const centerBoost = 1 - Math.abs(idx / meltState.cols - 0.5) * 0.35;
      return (85 + Math.random() * 190) * centerBoost;
    });
    meltState.duration = duration;
    meltState.timer = duration;
    meltState.active = true;
    meltCanvas.style.opacity = "1";
    meltCanvas.hidden = false;
    triggerGlitchFlash();
  }

  function updateScreenMelt(dt) {
    if (!meltState.active || !meltCanvas || !meltCtx) return;
    meltState.timer -= dt;
    const w = meltCanvas.width;
    const h = meltCanvas.height;

    if (Math.random() < 0.25) {
      try {
        meltSrcCtx.drawImage(canvas, 0, 0, w, h);
      } catch { /* noop */ }
    }

    const cw = meltState.colW;
    for (let c = 0; c < meltState.cols; c++) {
      const x = c * cw;
      meltState.offsets[c] += meltState.speeds[c] * dt * (0.7 + Math.random() * 0.8);
      if (meltState.offsets[c] > h * 1.15) meltState.offsets[c] = -Math.random() * 40;
      const y = meltState.offsets[c];
      const sw = Math.min(cw, w - x);
      if (sw <= 0) continue;
      meltCtx.drawImage(meltState.srcCanvas, x, 0, sw, h, x, y, sw, h);
      if (y > 0) {
        meltCtx.fillStyle = c % 3 === 0 ? "rgba(255, 42, 133, 0.22)" : "rgba(34, 197, 94, 0.16)";
        meltCtx.fillRect(x, 0, sw, Math.min(y, 18));
      }
    }

    if (meltState.timer < 1.2) meltCanvas.style.opacity = String(Math.max(0, meltState.timer / 1.2));
    if (meltState.timer <= 0) stopScreenMelt();
  }

  const fakeDeletePaths = [
    "C:\\Windows\\System32\\ntoskrnl.exe",
    "C:\\Windows\\System32\\hal.dll",
    "C:\\Windows\\System32\\kernel32.dll",
    "C:\\Windows\\System32\\drivers\\acpi.sys",
    "C:\\Windows\\System32\\winload.exe",
    "C:\\Windows\\System32\\user32.dll",
    "C:\\Windows\\System32\\config\\SYSTEM",
    "C:\\Windows\\System32\\csrss.exe",
  ];
  let cmdUid = 0;

  function clearCmdWindows() {
    if (cmdLayer) cmdLayer.innerHTML = "";
  }

  function spawnFakeCmdWindow(fromMultiply = false) {
    if (!cmdLayer) return;
    if (cmdLayer.children.length >= 10) cmdLayer.removeChild(cmdLayer.firstElementChild);
    cmdUid += 1;
    const win = document.createElement("div");
    win.className = "cmd-win" + (fromMultiply ? " is-shaking" : "");
    const maxX = Math.max(12, window.innerWidth - 380);
    const maxY = Math.max(70, window.innerHeight - 230);
    win.style.left = `${Math.round(12 + Math.random() * maxX)}px`;
    win.style.top = `${Math.round(64 + Math.random() * maxY)}px`;

    const sampleA = fakeDeletePaths[(cmdUid * 3) % fakeDeletePaths.length];
    const sampleB = fakeDeletePaths[(cmdUid * 5 + 1) % fakeDeletePaths.length];
    win.innerHTML = `
      <div class="cmd-win__bar">
        <span class="cmd-win__title">Administrator: C:\\Windows\\System32\\cmd.exe [PID ${1024 + cmdUid * 17}]</span>
        <button type="button" class="cmd-win__close" title="Close CMD">X</button>
      </div>
      <div class="cmd-win__body">
        <div>Microsoft Windows [Version 10.0.22631]</div>
        <div>&gt; MALFOID.EXE --purge C:\\Windows\\System32 /F /Q</div>
        <div class="cmd-win__err">${fromMultiply ? "ACCESS DENIED! CANNOT DELETE CMD — MULTIPLIED!" : "DELETING: " + sampleA + " ... OK"}</div>
        <div>ERASING: ${sampleB} ...</div>
        <div class="cmd-win__err">SHOOT MALFOID IN 3D ARENA TO ABORT BSOD!</div>
      </div>
      <div class="cmd-win__foot">
        <span>STATUS: SYSTEM32_WIPE_ACTIVE</span>
        <button type="button" class="cmd-win__abort">DELETE CMD</button>
      </div>
    `;

    const onHydraMultiply = (ev) => {
      ev.stopPropagation();
      if (state.phase === "bsod" || state.phase === "gameover" || state.phase === "victory") return;
      playSfx("cmdErr");
      triggerGlitchFlash();
      win.classList.remove("is-shaking");
      void win.offsetWidth;
      win.classList.add("is-shaking");
      if (activeBoss && activeBoss.bossType === "malfoy") {
        bossTaunt.textContent = "\"HAHA! Closing CMD only MULTIPLIES it! Shoot ME to stop it!\"";
      }
      spawnFakeCmdWindow(true);
      spawnFakeCmdWindow(true);
    };

    win.querySelector(".cmd-win__close")?.addEventListener("click", onHydraMultiply);
    win.querySelector(".cmd-win__abort")?.addEventListener("click", onHydraMultiply);
    cmdLayer.appendChild(win);
  }

  let bsodTimerId = 0;
  function resetBsodOverlay() {
    if (bsodTimerId) {
      clearInterval(bsodTimerId);
      bsodTimerId = 0;
    }
    if (bsodOverlay) bsodOverlay.hidden = true;
    if (bsodShutdown) bsodShutdown.hidden = true;
    if (bsodPct) bsodPct.textContent = "0";
  }

  function triggerFakeBsod() {
    if (state.phase === "bsod") return;
    state.phase = "bsod";
    clearCmdWindows();
    stopScreenMelt();
    bossCastBox.hidden = true;
    playSfx("bsod");
    if (bsodPct) bsodPct.textContent = "0";
    if (bsodShutdown) bsodShutdown.hidden = true;
    if (bsodOverlay) bsodOverlay.hidden = false;

    let pct = 0;
    if (bsodTimerId) clearInterval(bsodTimerId);
    bsodTimerId = window.setInterval(() => {
      pct = Math.min(100, pct + 10);
      if (bsodPct) bsodPct.textContent = String(pct);
      if (pct >= 100) {
        clearInterval(bsodTimerId);
        bsodTimerId = 0;
        if (window.parent && window.parent !== window) {
          try {
            window.parent.postMessage({ type: "kurizu-laststand-bsod-close" }, "*");
          } catch { /* noop */ }
        }
        try {
          window.close();
        } catch { /* noop */ }
        window.setTimeout(() => {
          if (bsodShutdown && state.phase === "bsod") bsodShutdown.hidden = false;
        }, 240);
      }
    }, 240);
  }

  function startBossCast(boss, kind) {
    if (!boss || boss.activeCast) return;
    const isSys32 = kind === "system32";
    const isOverload = kind === "overload";
    const duration = isSys32 ? 10.5 : isOverload ? 7.2 : 7.5;
    const maxBreakHp = isSys32 ? 300 : isOverload ? 280 : 240;
    boss.activeCast = { kind, timer: 0, duration, breakHp: maxBreakHp, maxBreakHp, cmdTick: 3.4 };
    boss.spellTint = isSys32 ? 0x38bdf8 : isOverload ? 0xd946ef : 0xff4fa3;
    boss.castAnim = 1.0;

    // Wrap the boss in the 3D shield.glb energy barrier while casting its ultimate move
    attachBossUltimateShield(boss, boss.spellTint);

    bossCastBox.hidden = false;
    bossCastBox.classList.remove("is-melt", "is-system32");
    bossCastBox.classList.add(isSys32 ? "is-system32" : "is-melt");
    bossCastLabel.textContent = isSys32
      ? "CASTING: DEL C:\\Windows\\System32"
      : isOverload
        ? "CASTING: METAVERSE_OVERLOAD.EXE"
        : "CASTING: SCREEN_MELT.EXE";
    bossCastHint.textContent = isSys32
      ? "BREAK SHIELD TO STOP BSOD!"
      : isOverload
        ? "BREAK SHIELD TO STOP OVERLOAD!"
        : "BREAK SHIELD TO STOP MELT!";
    bossCastFill.style.width = "0%";
    bossCastBreakFill.style.width = "100%";

    bossTaunt.textContent = isSys32
      ? "\"PROTEGO MAXIMA!! DEL C:\\Windows\\System32 — BREAK MY SHIELD OR BLUE SCREEN!!\""
      : isOverload
        ? "\"SHIELD UP!! METAVERSE_OVERLOAD.EXE — BREAK MY BARRIER IF YOU CAN!!\""
        : "\"PROTEGO!! SCREEN_MELT.EXE — BREAK MY SHIELD BEFORE YOUR SCREEN MELTS!!\"";
    playSfx("bossIntro");
    if (isSys32) spawnFakeCmdWindow(false);
  }

  function interruptBossCast(boss) {
    if (!boss || !boss.activeCast) return;
    boss.activeCast = null;
    boss.attackTimer = 1.65;
    boss.spellTint = 0x22c55e;
    removeBossUltimateShield(boss, true);
    bossCastBox.hidden = true;
    clearCmdWindows();
    spawnDamagePop(boss.x, 3.2, boss.z, "SHIELD BROKEN!", "crit");
    bossTaunt.textContent = "\"TCH! YOU SHATTERED MY SHIELD... DODGE THIS!!\"";
    playSfx("castInterrupt");
  }

  /* ============================================================
     EXPLOSIONS, PICKUPS & KURIZU ROCKET BLASTER SHOOTING
     ============================================================ */
  function spawnExplosion(x, y, z, color, size = 1.0) {
    const expColor = color || 0xa855f7;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.2, 0.48, 24),
      new THREE.MeshBasicMaterial({ color: 0xc084fc, side: THREE.DoubleSide, transparent: true, opacity: 0.92 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.06, z);
    worldFxGroup.add(ring);
    fxEffects.push({ type: "ring", mesh: ring, life: 0.34, maxLife: 0.34, maxScale: size * 2.8 });

    const flash = new THREE.Mesh(
      new THREE.SphereGeometry(0.24 * size, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xf5d0fe, transparent: true, opacity: 0.95 })
    );
    flash.position.set(x, y, z);
    worldFxGroup.add(flash);
    fxEffects.push({ type: "pop", mesh: flash, life: 0.15, maxLife: 0.15, maxScale: size * 1.35 });

    const fireBall = new THREE.Mesh(
      fireballCoreGeo,
      new THREE.MeshBasicMaterial({ color: expColor, transparent: true, opacity: 0.78 })
    );
    fireBall.scale.setScalar(0.26 * size);
    fireBall.position.set(x, y, z);
    fireBall.rotation.set(Math.random() * 3, Math.random() * 3, 0);
    worldFxGroup.add(fireBall);
    fxEffects.push({ type: "plume", mesh: fireBall, life: 0.32, maxLife: 0.32, maxScale: size * 1.05, rise: 1.4 * size });

    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2 + Math.random() * 0.7;
      const puff = new THREE.Mesh(
        fireballCoreGeo,
        new THREE.MeshBasicMaterial({ color: k === 0 ? 0xe879f9 : k === 1 ? 0x7e22ce : 0x1e0938, transparent: true, opacity: 0.82 })
      );
      puff.scale.setScalar(0.18 * size);
      puff.position.set(x + Math.cos(a) * 0.22 * size, y + 0.1 * size, z + Math.sin(a) * 0.22 * size);
      worldFxGroup.add(puff);
      fxEffects.push({ type: "plume", mesh: puff, life: 0.3, maxLife: 0.3, maxScale: size * 0.85, rise: (1.6 + k * 0.4) * size });
    }

    spawnParticles(x, y, z, 0xa855f7, Math.min(12, Math.max(4, Math.round(size * 6))), 6.8 * Math.min(1.5, Math.max(0.7, size)));
  }

  function findNearestEnemy(maxRange = 36) {
    let best = null;
    let bestD2 = maxRange * maxRange;
    for (const e of enemies) {
      const dx = e.x - player.x;
      const dz = e.z - player.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = e;
      }
    }
    return best;
  }

  function getAimAngle() {
    if (settings.autoAim) {
      const target = findNearestEnemy(34);
      if (target) return Math.atan2(target.z - player.z, target.x - player.x);
    }
    return Math.atan2(player.aimZ, player.aimX);
  }

  function damageEnemy(e, amount, crit = false, knockX = 0, knockZ = 0) {
    e.hp -= amount;
    e.flash = 0.12;
    if (!e.isBoss && (knockX || knockZ)) {
      e.x += knockX;
      e.z += knockZ;
    }
    spawnDamagePop(e.x, e.isBoss ? 2.4 : 1.4, e.z, String(Math.round(amount)), crit ? "crit" : "");

    if (e.isBoss && e === activeBoss) {
      const hpPct = `${Math.max(0, (e.hp / e.maxHp) * 100)}%`;
      bossHpFill.style.width = hpPct;
      if (bossHpTrail) bossHpTrail.style.width = hpPct;
      if (e.activeCast && e.hp > 0) {
        if (e.ultimateShield?.userData?.shieldData) {
          e.ultimateShield.userData.shieldData.hitFlash = 0.14;
        }
        e.activeCast.breakHp = Math.max(0, e.activeCast.breakHp - amount);
        bossCastBreakFill.style.width = `${Math.max(0, (e.activeCast.breakHp / e.activeCast.maxBreakHp) * 100)}%`;
        if (e.activeCast.breakHp <= 0) interruptBossCast(e);
      }
    }
    if (e.hp <= 0) handleEnemyDeath(e);
  }

  function handleEnemyDeath(e) {
    const idx = enemies.indexOf(e);
    if (idx !== -1) enemies.splice(idx, 1);
    worldFxGroup.remove(e.mesh);
    state.kills += 1;

    spawnExplosion(e.x, 0.9, e.z, e.isBoss ? 0xc084fc : 0xa855f7, e.isBoss ? 2.4 : 0.95);

    if (e.isBoss) {
      removeBossUltimateShield(e, false);
      player.hp = Math.min(player.maxHp, player.hp + 25);
      state.coreHp = Math.min(state.maxCoreHp, state.coreHp + 40);
      activeBoss = null;
      bossBar.hidden = true;
      bossCastBox.hidden = true;
      state.cameraShake = 0.7;
      playSfx("bossKill");

      if (e.bossType === "malfoy") {
        clearCmdWindows();
        stopScreenMelt();
        for (let c = enemies.length - 1; c >= 0; c--) {
          if (enemies[c].isMalfoyClone) {
            const cl = enemies[c];
            spawnExplosion(cl.x, 0.8, cl.z, 0x22c55e, 1.1);
            worldFxGroup.remove(cl.mesh);
            enemies.splice(c, 1);
          }
        }
        state.malfoidDefeated = true;
        state.repairProgress = Math.min(100, state.repairProgress + 12);
        // Teleport Kurizu back from the Potions Classroom table to the Moonlit Water Sanctuary
        exitPotionsDuelArena(false);
        if (state.mode === "bossrush") state.nextBossTimer = 1.25;
      } else if (e.bossType === "gremlin") {
        state.gremlinDefeated = true;
        state.repairProgress = Math.min(100, state.repairProgress + 16);
        if (state.mode === "bossrush" && !state.endless) {
          state.repairProgress = 100;
          endGame(true);
        }
      }
    }
  }

  // Primary Rapid Plasma/Light Shots from Rockets Gun (fired out of actual held barrel tip)
  function firePrimaryGun() {
    if (player.stunTimer > 0 || player.disarmTimer > 0) return;
    const a = getAimAngle();
    muzzleFlashMesh.updateMatrixWorld(true);
    const mw = muzzleFlashMesh.getWorldPosition(new THREE.Vector3());
    const muzzleX = Number.isFinite(mw.x) ? mw.x : player.x + Math.cos(a) * 0.9;
    const muzzleZ = Number.isFinite(mw.z) ? mw.z : player.z + Math.sin(a) * 0.9;
    const muzzleY = Number.isFinite(mw.y) && mw.y > 0.35 ? mw.y : 1.08;

    const beamGroup = new THREE.Group();
    const beamCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 1.35, 8),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    beamCore.rotation.z = Math.PI / 2;
    beamGroup.add(beamCore);

    const beamAura = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.15, 1.55, 8),
      new THREE.MeshBasicMaterial({ color: 0xc084fc, transparent: true, opacity: 0.72, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    beamAura.rotation.z = Math.PI / 2;
    beamGroup.add(beamAura);

    const tipOrb = new THREE.Mesh(orbCoreGeo, new THREE.MeshBasicMaterial({ color: 0xe879f9 }));
    tipOrb.scale.setScalar(0.14);
    tipOrb.position.x = 0.65;
    beamGroup.add(tipOrb);

    const isPotions = state.arenaMode === "potions";
    beamGroup.rotation.y = -a;
    beamGroup.position.set(muzzleX, isPotions ? Math.min(muzzleY, 0.85) : muzzleY, muzzleZ);
    if (isPotions) beamGroup.scale.setScalar(POTIONS_MINI_SCALE);
    worldFxGroup.add(beamGroup);

    projectiles.push({
      x: muzzleX,
      z: muzzleZ,
      vx: Math.cos(a) * 26,
      vz: Math.sin(a) * 26,
      dmg: 28 * player.damageMult,
      pierce: 1,
      isRocket: false,
      splashR: 0,
      hitIds: new Set(),
      life: 1.35,
      trailTimer: 0.02,
      mesh: beamGroup,
    });

    rig.recoilTimer = 0.11;
    rig.muzzleTimer = 0.08;
    playSfx("shoot");
  }

  // Heavy Explosive Rocket Salvo (Right-Click / E)
  function fireRocketSalvo() {
    if (state.phase !== "playing" || state.bossCutscene || player.stunTimer > 0 || player.disarmTimer > 0 || player.rocketCooldown > 0) return;
    player.rocketCooldown = 3.2;
    const baseAngle = getAimAngle();
    muzzleFlashMesh.updateMatrixWorld(true);
    const mw = muzzleFlashMesh.getWorldPosition(new THREE.Vector3());
    const startX = Number.isFinite(mw.x) ? mw.x : player.x + Math.cos(baseAngle) * 0.9;
    const startZ = Number.isFinite(mw.z) ? mw.z : player.z + Math.sin(baseAngle) * 0.9;
    const startY = Number.isFinite(mw.y) && mw.y > 0.35 ? mw.y : 1.08;
    playSfx("rocket");
    rig.recoilTimer = 0.12;
    rig.muzzleTimer = 0.08;

    for (let i = -1; i <= 1; i++) {
      const a = baseAngle + i * 0.14;
      const mx = startX;
      const mz = startZ;

      const rMesh = buildGlowingOrbMesh(0xa855f7, state.arenaMode === "potions" ? 0.22 : 0.34);
      rMesh.position.set(mx, state.arenaMode === "potions" ? Math.min(startY, 0.85) : startY, mz);
      worldFxGroup.add(rMesh);

      projectiles.push({
        x: mx,
        z: mz,
        vx: Math.cos(a) * 19,
        vz: Math.sin(a) * 19,
        dmg: 72 * player.damageMult,
        pierce: 1,
        isRocket: true,
        splashR: 3.6,
        hitIds: new Set(),
        life: 1.8,
        trailTimer: 0.01,
        mesh: rMesh,
      });
    }
  }

  function spawnTelegraphCircle(x, z, radius, delay, color, dmg, onExplode, spellEffect = null) {
    const fill = new THREE.Mesh(
      new THREE.CircleGeometry(radius, 28),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.3 })
    );
    fill.rotation.x = -Math.PI / 2;
    fill.position.set(x, 0.06, z);
    worldFxGroup.add(fill);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(radius * 0.88, radius, 28),
      new THREE.MeshBasicMaterial({ color: 0xfde047, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.07, z);
    worldFxGroup.add(ring);

    telegraphs.push({ x, z, radius, delay, maxDelay: delay, color, dmg, fill, ring, onExplode, spellEffect });
  }

  function kiteRangedEntity(ent, dt, preferredDist, retreatDist, moveSpeed) {
    const dx = player.x - ent.x;
    const dz = player.z - ent.z;
    const d = Math.hypot(dx, dz) || 1;
    const dirX = dx / d;
    const dirZ = dz / d;
    const perpX = -dirZ * (ent.orbitDir || 1);
    const perpZ = dirX * (ent.orbitDir || 1);

    let radial = 0;
    if (d < retreatDist) radial = -1.05;
    else if (d < preferredDist - 1.5) radial = -0.35;
    else if (d > preferredDist + 3.2) radial = 0.55;

    const vx = dirX * radial + perpX * 0.92;
    const vz = dirZ * radial + perpZ * 0.92;
    const vLen = Math.hypot(vx, vz) || 1;
    ent.x += (vx / vLen) * moveSpeed * dt;
    ent.z += (vz / vLen) * moveSpeed * dt;
    return { dx, dz, d };
  }

  function updateMalfoidBulletHell(b, dt) {
    if (b.blinkCooldown > 0) b.blinkCooldown -= dt;
    if (b.cloneCooldown > 0) b.cloneCooldown -= dt;
    if (b.signatureCooldown > 0) b.signatureCooldown -= dt;

    const moveMult = b.activeCast ? 0.25 : 1.0;
    const arenaR = getCurrentArenaRadius();
    const prefDist = state.arenaMode === "potions" ? 7.8 : (b.preferredDist || 10.8);
    const minDist = state.arenaMode === "potions" ? 5.6 : 7.8;
    const { dx, dz, d } = kiteRangedEntity(b, dt, prefDist, minDist, b.speed * moveMult);
    b.mesh.rotation.y = Math.atan2(dx, dz);

    if (!b.activeCast && d < 4.6 && b.blinkCooldown <= 0) {
      b.blinkCooldown = 4.6;
      b.orbitDir = -(b.orbitDir || 1);
      spawnExplosion(b.x, 1.2, b.z, 0x22c55e, 1.3);
      const escapeAng = Math.atan2(-dz, -dx) + (Math.random() - 0.5) * 1.1;
      const targetR = state.arenaMode === "potions" ? 8.2 : 11.5;
      b.x = Math.max(-arenaR + 2.4, Math.min(arenaR - 2.4, player.x + Math.cos(escapeAng) * targetR));
      b.z = Math.max(-arenaR + 2.4, Math.min(arenaR - 2.4, player.z + Math.sin(escapeAng) * targetR));
      clampWithObstacles(b, b.radius);
      b.prevX = b.x;
      b.prevZ = b.z;
      spawnExplosion(b.x, 1.2, b.z, 0xa855f7, 1.2);
      bossTaunt.textContent = "\"APPARATE!! YOU CAN'T CATCH A PUREBLOOD WIZARD!\"";
    }

    animateMalfoidRig(b, dt);

    for (let q = b.spellQueue.length - 1; q >= 0; q--) {
      const sq = b.spellQueue[q];
      sq.delay -= dt;
      if (sq.delay <= 0) {
        sq.fn();
        b.spellQueue.splice(q, 1);
      }
    }

    if (b.activeCast) {
      const cast = b.activeCast;
      cast.timer += dt;
      bossCastFill.style.width = `${Math.min(100, (cast.timer / cast.duration) * 100)}%`;

      if (cast.kind === "system32") {
        cast.cmdTick -= dt;
        if (cast.cmdTick <= 0) {
          cast.cmdTick = 3.4;
          if (cmdLayer && cmdLayer.children.length < 4) spawnFakeCmdWindow(true);
        }
      }

      b.attackTimer -= dt;
      if (b.attackTimer <= 0) {
        b.attackTimer = 0.55;
        const baseA = state.time * 2.4;
        const wt = getMalfoidWandTipWorld(b);
        const ultCol = cast.kind === "system32" ? 0x3b82f6 : 0xff4fa3;
        spawnParticles(wt.x, wt.y, wt.z, ultCol, 5, 4.0);
        for (let k = 0; k < 8; k++) {
          spawnMagicBullet(wt.x, wt.z, baseA + (k / 8) * Math.PI * 2, 7.6, {
            color: ultCol,
            radius: 0.22,
            dmg: 11,
            startY: wt.y,
          });
        }
      }

      if (cast.timer >= cast.duration) {
        const finishedKind = cast.kind;
        b.activeCast = null;
        removeBossUltimateShield(b, false);
        bossCastBox.hidden = true;
        b.spellTint = 0x22c55e;
        b.attackTimer = 1.4;
        if (finishedKind === "melt") startScreenMelt(7.5);
        else triggerFakeBsod();
      }
      return;
    }

    // In Potions Table 1v1 duel, keep it purely Kurizu vs MALFOID.EXE (no clone adds)
    if (state.arenaMode !== "potions") {
      const activeClones = enemies.filter((en) => en.isMalfoyClone).length;
      if (b.cloneCooldown <= 0 && activeClones < 3) {
        b.cloneCooldown = 11.5;
        b.castAnim = 0.45;
        b.spellTint = 0xa855f7;
        bossTaunt.textContent = "\"GEMINIO!! MULTIPLY.EXE — FACE ALL OF ME!\"";
        playSfx("spell");
        spawnMalfoidClones(b, 2);
      }
    }

    if (b.signatureCooldown <= 0) {
      const kind = b.nextSignature || "melt";
      b.nextSignature = kind === "melt" ? "system32" : "melt";
      b.signatureCooldown = 14.5;
      startBossCast(b, kind);
      return;
    }

    const hpRatio = b.hp / b.maxHp;
    const rageMult = hpRatio < 0.55 ? 0.78 : 1.0;
    b.attackTimer -= dt;
    if (b.attackTimer <= 0) {
      b.attackIndex = (b.attackIndex + 1) % 4;
      b.attackTimer = 1.65 * rageMult;
      b.castAnim = 0.55;
      playSfx("spell");

      const fireFromWand = (angle, speed, opts) => {
        const wt = getMalfoidWandTipWorld(b);
        spawnMagicBullet(wt.x, wt.z, angle, speed, { ...opts, startY: wt.y });
      };
      const flashWandCast = (col) => {
        const wt = getMalfoidWandTipWorld(b);
        spawnParticles(wt.x, wt.y, wt.z, col, 6, 4.2);
      };

      if (b.attackIndex === 0) {
        b.spellTint = 0x22c55e;
        b.attackTimer = 2.15 * rageMult;
        bossTaunt.textContent = "\"AVADA KEDAVRA!! UNBLOCKABLE PIERCING DEATH BEAM!\"";
        const fireAvadaBeam = () => {
          b.castAnim = 0.85;
          b.avadaTimer = 1.25;
          const wt = getMalfoidWandTipWorld(b);
          const aim = Math.atan2(player.z - wt.z, player.x - wt.x);
          flashWandCast(0x22c55e);
          const isPot = state.arenaMode === "potions";
          spawnEnemyLaser(wt.x, wt.z, aim, 28, isPot ? 0.72 : 1.05, 0.72, 0x22c55e, 22, {
            isAvada: true,
            piercesObjects: true,
            owner: b,
            trackAim: true,
            startY: isPot ? Math.max(0.68, wt.y * 0.72) : Math.max(1.1, wt.y * 0.65),
            fireDuration: 0.54,
          });
        };
        fireAvadaBeam();
        if (hpRatio < 0.55) {
          b.spellQueue.push({ delay: 0.78, fn: () => fireAvadaBeam() });
        }
      } else if (b.attackIndex === 1) {
        b.spellTint = 0xf43f5e;
        bossTaunt.textContent = "\"SECTUMSEMPRA!! CURSED SLASHES — BLEED FOR ME!\"";
        for (let wave = 0; wave < 4; wave++) {
          b.spellQueue.push({
            delay: wave * 0.26,
            fn: () => {
              b.castAnim = 0.48;
              const col = wave % 2 === 0 ? 0xf43f5e : 0xbe123c;
              const wt = getMalfoidWandTipWorld(b);
              flashWandCast(col);
              const twist = wave * 0.28 + state.time;
              for (let k = 0; k < 12; k++) {
                spawnMagicBullet(wt.x, wt.z, twist + (k / 12) * Math.PI * 2, 8.8, {
                  color: col,
                  radius: 0.22,
                  turnRate: wave % 2 === 0 ? 0.35 : -0.35,
                  dmg: 11,
                  startY: wt.y,
                  spellEffect: "sectumsempra",
                });
              }
            },
          });
        }
      } else if (b.attackIndex === 2) {
        b.spellTint = 0xef4444;
        bossTaunt.textContent = "\"STUPEFY & EXPELLIARMUS!! STUN & DISARM!\"";
        const fireRing = (rotOff, col, spellEffect) => {
          b.castAnim = 0.55;
          const wt = getMalfoidWandTipWorld(b);
          flashWandCast(col);
          for (let k = 0; k < 16; k++) {
            spawnMagicBullet(wt.x, wt.z, rotOff + (k / 16) * Math.PI * 2, 8.2, {
              color: col,
              radius: 0.26,
              dmg: 12,
              startY: wt.y,
              spellEffect,
            });
          }
        };
        // Wave 1: Scarlet STUPEFY ring (stuns & knocks back!)
        fireRing(0, 0xef4444, "stupefy");
        b.spellQueue.push({
          delay: 0.42,
          fn: () => {
            b.spellTint = 0xfde047;
            // Wave 2: Crimson-Gold EXPELLIARMUS ring + aimed 3-bolt disarm burst (knocks gun away!)
            fireRing(Math.PI / 16, 0xf59e0b, "expelliarmus");
            const wt = getMalfoidWandTipWorld(b);
            const aim = Math.atan2(player.z - wt.z, player.x - wt.x);
            for (let i = -1; i <= 1; i++) {
              spawnMagicBullet(wt.x, wt.z, aim + i * 0.16, 11.4, {
                color: 0xfef08a,
                radius: 0.27,
                dmg: 13,
                startY: wt.y,
                spellEffect: i === 0 ? "stupefy" : "expelliarmus",
              });
            }
          },
        });
      } else {
        b.spellTint = 0xa855f7;
        bossTaunt.textContent = "\"CRUCIO!! WRITHE IN AGONY — YOU CANNOT RUN!\"";
        const wt = getMalfoidWandTipWorld(b);
        const aim = Math.atan2(player.z - wt.z, player.x - wt.x);
        flashWandCast(0xa855f7);
        for (let i = 0; i < 11; i++) {
          fireFromWand(aim + (i - 5) * 0.2, 9.2, {
            color: i % 2 === 0 ? 0xa855f7 : 0xf97316,
            radius: 0.24,
            dmg: 12,
            spellEffect: "crucio",
          });
        }
        for (let c = 0; c < 4; c++) {
          const ca = (c / 4) * Math.PI * 2 + Math.random() * 0.4;
          const cr = state.arenaMode === "potions" ? 1.45 : 2.0;
          spawnTelegraphCircle(player.x + Math.cos(ca) * 3.8, player.z + Math.sin(ca) * 3.8, cr, 1.05, 0xa855f7, 14, null, "crucio");
        }
      }
    }
  }

  function updateBossBehavior(b, dt) {
    if (!b) return;
    b.mesh.traverse((child) => {
      if (child.userData?.billboard) {
        child.lookAt(camera.position.x, child.getWorldPosition(new THREE.Vector3()).y, camera.position.z);
      }
      if (typeof child.userData?.orbitIdx === "number") {
        const a = state.time * 2.5 + (child.userData.orbitIdx * Math.PI) / 2;
        child.position.set(Math.cos(a) * 2.1, 2.2 + Math.sin(a * 2) * 0.3, Math.sin(a) * 2.1);
        child.rotation.x += dt * 3;
      }
      if (child.userData?.spinAxis === "x") child.rotation.x += dt * 1.9;
      if (child.userData?.spinAxis === "y") child.rotation.y += dt * 2.4;
    });

    // Animate 3D shield.glb energy barrier whenever a boss is casting its ultimate move
    if (b.ultimateShield) {
      b.ultimateShield.rotation.y += dt * 1.45;
      const sd = b.ultimateShield.userData?.shieldData;
      if (sd) {
        const pulse = 1.0 + Math.sin(state.time * 10) * 0.04;
        if (sd.hitFlash > 0) {
          sd.hitFlash = Math.max(0, sd.hitFlash - dt);
          b.ultimateShield.scale.setScalar(pulse * 1.06);
          for (const m of sd.mats) {
            if (m.color) m.color.setHex(0xffffff);
            if (m.emissive) {
              m.emissive.setHex(0xffffff);
              m.emissiveIntensity = 2.6;
            }
            m.opacity = 0.96;
          }
        } else {
          b.ultimateShield.scale.setScalar(pulse);
          for (const m of sd.mats) {
            if (m.color) m.color.copy(sd.baseColor).lerp(new THREE.Color(0xffffff), 0.35);
            if (m.emissive) {
              m.emissive.copy(sd.baseColor);
              m.emissiveIntensity = 1.55 + Math.sin(state.time * 8) * 0.25;
            }
            m.opacity = 0.82 + Math.sin(state.time * 8) * 0.08;
          }
        }
      }
    }

    if (b.bossType === "malfoy") {
      updateMalfoidBulletHell(b, dt);
      return;
    }

    if (b.signatureCooldown > 0) b.signatureCooldown -= dt;
    if (b.activeCast) {
      const cast = b.activeCast;
      cast.timer += dt;
      bossCastFill.style.width = `${Math.min(100, (cast.timer / cast.duration) * 100)}%`;
      if (cast.timer >= cast.duration) {
        b.activeCast = null;
        removeBossUltimateShield(b, false);
        bossCastBox.hidden = true;
        b.attackTimer = 1.8;
        triggerGlitchFlash();
        bossTaunt.textContent = "\"METAVERSE OVERLOAD DETONATED!!\"";
        for (let k = 0; k < 16; k++) {
          spawnMagicBullet(b.x, b.z, (k / 16) * Math.PI * 2, 10.2, { color: 0xd946ef, radius: 0.3, dmg: 18 });
        }
      }
      return;
    }

    if (b.signatureCooldown <= 0) {
      b.signatureCooldown = 13.5;
      startBossCast(b, "overload");
      return;
    }

    const dx = player.x - b.x;
    const dz = player.z - b.z;
    const d = Math.hypot(dx, dz) || 1;
    b.x += (dx / d) * b.speed * dt;
    b.z += (dz / d) * b.speed * dt;

    b.attackTimer -= dt;
    if (b.attackTimer <= 0) {
      b.attackIndex = (b.attackIndex + 1) % 3;
      b.attackTimer = 2.9;
      if (b.attackIndex === 0) {
        bossTaunt.textContent = "\"METAVERSE.EXE GDI PRISM NOVA!!\"";
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          const dist = i < 4 ? 3.8 : 7.2;
          spawnTelegraphCircle(b.x + Math.cos(a) * dist, b.z + Math.sin(a) * dist, 2.2, 1.0, 0xd946ef, 22, () => triggerGlitchFlash());
        }
      } else if (b.attackIndex === 1) {
        bossTaunt.textContent = "\"BOUNCING METAVERSE CUBES!!\"";
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + state.time;
          spawnMagicBullet(b.x, b.z, a, 9.5, { color: i % 2 === 0 ? 0xff4fa3 : 0xa855f7, radius: 0.32, bounces: 2, dmg: 16 });
        }
      } else {
        bossTaunt.textContent = "\"RSOD OVERWRITE!!\"";
        spawnTelegraphCircle(player.x, player.z, 3.2, 0.95, 0xef4444, 24, () => triggerGlitchFlash());
      }
    }
  }

  function triggerGlitchFlash() {
    if (!settings.glitchFx) return;
    fxOverlay.classList.add("is-glitch");
    setTimeout(() => fxOverlay.classList.remove("is-glitch"), 160);
  }

  /* ============================================================
     COLLISION, DAMAGE & LIFECYCLE
     ============================================================ */
  function clampWithObstacles(ent, radius) {
    const activeObs = state.arenaMode === "potions" ? potionsObstacles : obstacles;
    for (const ob of activeObs) {
      if (ob.shape === "box") {
        const nearestX = Math.max(ob.minX, Math.min(ob.maxX, ent.x));
        const nearestZ = Math.max(ob.minZ, Math.min(ob.maxZ, ent.z));
        const dx = ent.x - nearestX;
        const dz = ent.z - nearestZ;
        const d2 = dx * dx + dz * dz;
        if (d2 < radius * radius) {
          if (d2 > 1e-6) {
            const d = Math.sqrt(d2);
            ent.x = nearestX + (dx / d) * radius;
            ent.z = nearestZ + (dz / d) * radius;
          } else {
            // Inside box: push out along shallowest penetration axis
            const penL = Math.abs(ent.x - ob.minX);
            const penR = Math.abs(ob.maxX - ent.x);
            const penT = Math.abs(ent.z - ob.minZ);
            const penB = Math.abs(ob.maxZ - ent.z);
            const m = Math.min(penL, penR, penT, penB);
            if (m === penL) ent.x = ob.minX - radius;
            else if (m === penR) ent.x = ob.maxX + radius;
            else if (m === penT) ent.z = ob.minZ - radius;
            else ent.z = ob.maxZ + radius;
          }
        }
      } else {
        const dx = ent.x - ob.x;
        const dz = ent.z - ob.z;
        const minD = ob.r + radius;
        const d2 = dx * dx + dz * dz;
        if (d2 < minD * minD) {
          if (d2 < 1e-8) {
            const toCenterLen = Math.hypot(ob.x, ob.z) || 1;
            ent.x = ob.x - (ob.x / toCenterLen) * minD;
            ent.z = ob.z - (ob.z / toCenterLen) * minD;
          } else {
            const d = Math.sqrt(d2);
            ent.x = ob.x + (dx / d) * minD;
            ent.z = ob.z + (dz / d) * minD;
          }
        }
      }
    }
    const maxR = getCurrentArenaRadius() - radius;
    const rd = Math.hypot(ent.x, ent.z);
    if (rd > maxR) {
      ent.x = (ent.x / rd) * maxR;
      ent.z = (ent.z / rd) * maxR;
    }
  }

  function clearPlayerDebuffs() {
    player.stunTimer = 0;
    player.disarmTimer = 0;
    player.bleedTimer = 0;
    player.bleedTick = 0;
    player.crucioTimer = 0;
    player.crucioTick = 0;
    player.knockVx = 0;
    player.knockVz = 0;
    heldGunPivot.visible = true;
    stunStarsGroup.visible = false;
    crucioAuraRing.visible = false;
    bleedSlashRing.visible = false;
    fxOverlay.classList.remove("is-stun", "is-crucio", "is-bleed");
    if (statusDebuffBar) statusDebuffBar.innerHTML = "";
  }

  function applyCanonSpellEffect(effect, dirX = 0, dirZ = 0) {
    if (!effect || state.phase !== "playing") return;
    const len = Math.hypot(dirX, dirZ);
    const nx = len > 1e-4 ? dirX / len : 0;
    const nz = len > 1e-4 ? dirZ / len : 1;

    if (effect === "stupefy") {
      player.stunTimer = Math.max(player.stunTimer, 1.25);
      player.dashTime = 0;
      player.knockVx += nx * 13.5;
      player.knockVz += nz * 13.5;
      state.cameraShake = Math.max(state.cameraShake, 0.42);
      spawnExplosion(player.x, 1.5, player.z, 0xef4444, 1.0);
      spawnParticles(player.x, 1.85, player.z, 0xfacc15, 10, 5.2);
      spawnDamagePop(player.x, 2.75, player.z, "STUNNED! (STUPEFY)", "crit");
      fxOverlay.classList.add("is-stun");
      setTimeout(() => { if (player.stunTimer <= 0) fxOverlay.classList.remove("is-stun"); }, 320);
    } else if (effect === "expelliarmus") {
      const wasArmed = player.disarmTimer <= 0;
      player.disarmTimer = Math.max(player.disarmTimer, 2.5);
      player.knockVx += nx * 8.5;
      player.knockVz += nz * 8.5;
      heldGunPivot.visible = false;
      if (wasArmed) {
        // Visually blast sparks outward from Kurizu's blaster as Expelliarmus knocks it from her hands!
        spawnExplosion(player.x + nx * 0.6, 1.25, player.z + nz * 0.6, 0xf59e0b, 1.15);
        spawnParticles(player.x + nx * 0.9, 1.4, player.z + nz * 0.9, 0xef4444, 12, 7.2);
      }
      spawnDamagePop(player.x, 2.75, player.z, "DISARMED! (EXPELLIARMUS)", "crit");
    } else if (effect === "sectumsempra") {
      player.bleedTimer = Math.max(player.bleedTimer, 4.0);
      player.bleedTick = 0.65;
      spawnExplosion(player.x, 1.15, player.z, 0xf43f5e, 0.95);
      spawnParticles(player.x, 1.2, player.z, 0xbe123c, 10, 5.6);
      spawnDamagePop(player.x, 2.75, player.z, "BLEEDING! (SECTUMSEMPRA)", "hurt");
      fxOverlay.classList.add("is-bleed");
      setTimeout(() => { if (player.bleedTimer <= 0) fxOverlay.classList.remove("is-bleed"); }, 280);
    } else if (effect === "crucio") {
      player.crucioTimer = Math.max(player.crucioTimer, 2.8);
      player.crucioTick = 0.7;
      state.cameraShake = Math.max(state.cameraShake, 0.48);
      spawnExplosion(player.x, 1.1, player.z, 0xa855f7, 1.1);
      spawnParticles(player.x, 1.35, player.z, 0xf97316, 10, 5.0);
      spawnDamagePop(player.x, 2.75, player.z, "AGONY! (CRUCIO)", "hurt");
      fxOverlay.classList.add("is-crucio");
      setTimeout(() => { if (player.crucioTimer <= 0) fxOverlay.classList.remove("is-crucio"); }, 340);
    }
  }

  function damagePlayer(amount, opts = {}) {
    if (state.phase !== "playing") return false;
    if (!opts.bypassInvuln && (player.invuln > 0 || player.dashTime > 0)) return false;
    player.hp = Math.max(0, player.hp - amount);
    if (!opts.bypassInvuln) {
      player.invuln = 0.55;
      rig.hitFlash = 0.3;
      state.cameraShake = Math.max(state.cameraShake, 0.32);
      playSfx("hit");
      fxOverlay.classList.add("is-hit");
      setTimeout(() => fxOverlay.classList.remove("is-hit"), 180);
    }
    spawnDamagePop(player.x, 2.2, player.z, opts.label || `-${Math.round(amount)}`, "hurt");
    if (opts.spellEffect) {
      applyCanonSpellEffect(opts.spellEffect, opts.dirX || 0, opts.dirZ || 0);
    }
    if (player.hp <= 0) endGame(false, "hero");
    return true;
  }

  function damageTreeCore(amount) {
    if (state.phase !== "playing") return;
    state.coreHp = Math.max(0, state.coreHp - amount);
    state.treeUnderAttackTimer = 0.65;
    spawnDamagePop(0, 3.6, 0, `-${Math.round(amount)} CORE`, "hurt");
    if (state.coreHp <= 0) endGame(false, "tree");
  }

  function clearArenaEntities() {
    while (worldFxGroup.children.length) worldFxGroup.remove(worldFxGroup.children[0]);
    enemies.length = 0;
    projectiles.length = 0;
    enemyProjectiles.length = 0;
    enemyLasers.length = 0;
    telegraphs.length = 0;
    fxEffects.length = 0;
    particles.length = 0;
    virusRifts.length = 0;
    pendingRiftSpawns.length = 0;
    activeBoss = null;
    while (dmgPool.length) dmgPool.pop().el.remove();
    clearCmdWindows();
    stopScreenMelt();
    resetBsodOverlay();
    bossCastBox.hidden = true;
  }

  function startRun(mode = "normal") {
    ensureAudio();
    exitPotionsDuelArena(true);
    clearArenaEntities();
    document.body.classList.remove("is-boss-intro");
    bossIntroBanner.hidden = true;
    bossBar.hidden = true;
    pauseModal.hidden = true;
    endModal.hidden = true;
    titleScreen.hidden = true;
    hudEl.hidden = false;

    state.mode = mode;
    state.endless = false;
    state.time = 0;
    state.kills = 0;
    state.waveLevel = 1;
    state.repairProgress = mode === "bossrush" ? 25 : 0;
    state.coreHp = 500;
    state.maxCoreHp = 500;
    state.treeUnderAttackTimer = 0;
    state.spawnTimer = mode === "bossrush" ? 1.6 : 2.6;
    state.malfoidSpawned = false;
    state.malfoidDefeated = false;
    state.gremlinSpawned = false;
    state.gremlinDefeated = false;
    state.nextBossTimer = 0;
    state.bossIntroTimer = 0;
    state.cameraShake = 0;

    player.x = 0;
    player.z = 7.2;
    player.hp = mode === "bossrush" ? 160 : 120;
    player.maxHp = mode === "bossrush" ? 160 : 120;
    player.damageMult = mode === "bossrush" ? 1.35 : 1.0;
    player.invuln = 0;
    player.dashCooldown = 0;
    player.dashTime = 0;
    player.rocketCooldown = 0;
    player.fireTimer = 0.15;
    clearPlayerDebuffs();

    if (mode === "bossrush") {
      state.malfoidSpawned = true;
      spawnBoss("malfoy");
    } else {
      // Start gently with just 2 small spider bots; waves gradually escalate over time
      spawnEnemy("small", false);
      spawnEnemy("small", false);
    }

    playerGroup.position.set(player.x, 0, player.z);
    state.phase = "playing";
    refreshHud();
  }

  function endGame(victory, reason = "") {
    state.phase = victory ? "victory" : "gameover";
    bossBar.hidden = true;
    bossCastBox.hidden = true;
    clearCmdWindows();
    stopScreenMelt();
    const mins = Math.floor(state.time / 60);
    const secs = Math.floor(state.time % 60);
    endTime.textContent = `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
    endKills.textContent = String(state.kills);
    endLevel.textContent = `${Math.round(state.repairProgress)}%`;

    if (victory) {
      endBadge.textContent = "TREE RESTORED";
      endTitle.textContent = "MAGIC TREE PURIFIED!";
      endSubtitle.textContent = "The Spider Bot restored the Purple CPU Tree and banished Malfoy.exe & Gremlin.exe!";
      btnContinueEndless.hidden = false;
      playSfx("victory");
    } else {
      endBadge.textContent = reason === "tree" ? "CPU TREE DESTROYED" : "SANCTUARY BREACHED";
      endTitle.textContent = reason === "tree" ? "THE MAGIC TREE FELL!" : "KURIZU OVERWHELMED";
      endSubtitle.textContent =
        reason === "tree"
          ? "The Gun-Bots shattered the Magic Tree before the Spider Bot could finish!"
          : "Hold the line and defend the Spider Bot while blasting the Gun-Bots!";
      btnContinueEndless.hidden = true;
      playSfx("gameover");
    }
    endModal.hidden = false;
  }

  function refreshHud() {
    hudHpFill.style.width = `${Math.max(0, (player.hp / player.maxHp) * 100)}%`;
    hudHpText.textContent = `${Math.ceil(player.hp)} / ${player.maxHp}`;

    const mins = Math.floor(state.time / 60);
    const secs = Math.floor(state.time % 60);
    hudTimer.textContent = `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
    hudKills.textContent = String(state.kills);
    hudWave.textContent = String(state.waveLevel);

    const hpPct = Math.max(0, (state.coreHp / state.maxCoreHp) * 100);
    treeHpFill.style.width = `${hpPct}%`;
    treeHpText.textContent = `CORE HP ${Math.ceil(state.coreHp)} / ${state.maxCoreHp}`;

    const repPct = Math.min(100, Math.max(0, state.repairProgress));
    repairFill.style.width = `${repPct}%`;
    repairText.textContent = `REPAIRING TREE · ${Math.floor(repPct)}%`;
    spiderStatus.textContent = spiderBot.isStalled ? "STALLED — CLEAR BOTS!" : state.repairProgress >= 100 ? "TREE RESTORED!" : "SPIDER BOT REPAIRING";
    spiderStatus.classList.toggle("is-danger", spiderBot.isStalled);

    if (player.stunTimer > 0) {
      hudDashPill.classList.add("is-cooling");
      hudDashText.textContent = `STUNNED ${player.stunTimer.toFixed(1)}s`;
    } else if (player.dashCooldown > 0) {
      hudDashPill.classList.add("is-cooling");
      hudDashText.textContent = `BLINK ${player.dashCooldown.toFixed(1)}s`;
    } else {
      hudDashPill.classList.remove("is-cooling");
      hudDashText.textContent = "BLINK READY";
    }

    if (player.stunTimer > 0) {
      hudRocketPill.classList.add("is-cooling");
      hudRocketText.textContent = `STUNNED ${player.stunTimer.toFixed(1)}s`;
    } else if (player.disarmTimer > 0) {
      hudRocketPill.classList.add("is-cooling");
      hudRocketText.textContent = `DISARMED ${player.disarmTimer.toFixed(1)}s`;
    } else if (player.rocketCooldown > 0) {
      hudRocketPill.classList.add("is-cooling");
      hudRocketText.textContent = `ROCKET ${player.rocketCooldown.toFixed(1)}s`;
    } else {
      hudRocketPill.classList.remove("is-cooling");
      hudRocketText.textContent = "ROCKET READY";
    }

    if (statusDebuffBar) {
      const pills = [];
      if (player.stunTimer > 0) pills.push(`<span class="debuff-pill debuff-pill--stun">STUNNED · STUPEFY ${player.stunTimer.toFixed(1)}s</span>`);
      if (player.disarmTimer > 0) pills.push(`<span class="debuff-pill debuff-pill--disarm">DISARMED · EXPELLIARMUS ${player.disarmTimer.toFixed(1)}s</span>`);
      if (player.bleedTimer > 0) pills.push(`<span class="debuff-pill debuff-pill--bleed">BLEEDING · SECTUMSEMPRA ${player.bleedTimer.toFixed(1)}s</span>`);
      if (player.crucioTimer > 0) pills.push(`<span class="debuff-pill debuff-pill--crucio">AGONY SLOW · CRUCIO ${player.crucioTimer.toFixed(1)}s</span>`);
      const nextHtml = pills.join("");
      if (statusDebuffBar.dataset.lastHtml !== nextHtml) {
        statusDebuffBar.dataset.lastHtml = nextHtml;
        statusDebuffBar.innerHTML = nextHtml;
      }
    }
  }

  /* ============================================================
     INPUT HANDLING (WASD, CURSOR RAY AIM, LMB/AUTO-FIRE, RMB ROCKET)
     ============================================================ */
  const keys = new Set();
  const touchInput = { active: false, dx: 0, dz: 0, id: null };
  const raycaster = new THREE.Raycaster();
  const aimPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.15);
  const _aimHit = new THREE.Vector3();
  const _mouseNdc = new THREE.Vector2();

  const _camTargetPos = new THREE.Vector3();
  const _camLookTarget = new THREE.Vector3();
  const _camLookCurrent = new THREE.Vector3(0, 1.85, 2.5);
  let camLookInitialized = false;
  let blinkCamSoftTimer = 0;

  function triggerDash() {
    if (state.phase !== "playing" || state.bossCutscene || player.stunTimer > 0 || player.dashCooldown > 0) return;
    let dx = 0;
    let dz = 0;
    if (keys.has("KeyW") || keys.has("ArrowUp")) dz -= 1;
    if (keys.has("KeyS") || keys.has("ArrowDown")) dz += 1;
    if (keys.has("KeyA") || keys.has("ArrowLeft")) dx -= 1;
    if (keys.has("KeyD") || keys.has("ArrowRight")) dx += 1;
    if (touchInput.active && Math.hypot(touchInput.dx, touchInput.dz) > 0.15) {
      dx = touchInput.dx;
      dz = touchInput.dz;
    }
    if (!dx && !dz) {
      const aimA = getAimAngle();
      dx = Math.cos(aimA);
      dz = Math.sin(aimA);
    }
    const len = Math.hypot(dx, dz) || 1;
    const dirX = dx / len;
    const dirZ = dz / len;

    const oldX = player.x;
    const oldZ = player.z;
    const blinkDist = state.arenaMode === "potions" ? 4.2 : 6.4;

    // Departure blink afterimage burst
    spawnExplosion(oldX, 0.7, oldZ, 0xc084fc, 0.78);
    spawnParticles(oldX, 0.9, oldZ, 0x22d3ee, 14, 4.4);

    // Instant Blink Teleport + safe arena/obstacle clamp
    player.x = oldX + dirX * blinkDist;
    player.z = oldZ + dirZ * blinkDist;
    clampWithObstacles(player, getPlayerMoveRadius());

    // Luminous blink trail sparks connecting departure -> arrival
    for (let s = 1; s <= 4; s++) {
      const t = s / 5;
      const bx = oldX + (player.x - oldX) * t;
      const bz = oldZ + (player.z - oldZ) * t;
      spawnParticles(bx, 0.85, bz, s % 2 === 0 ? 0x22d3ee : 0xe879f9, 4, 2.2);
    }

    // Arrival blink flash + brief invulnerability frames
    spawnExplosion(player.x, 0.75, player.z, 0x22d3ee, 0.86);
    spawnParticles(player.x, 1.0, player.z, 0xf0abfc, 14, 3.8);

    player.dashDirX = dirX;
    player.dashDirZ = dirZ;
    player.dashTime = 0.08; // brief blink shimmer window (i-frames)
    player.invuln = Math.max(player.invuln, 0.24);
    player.dashCooldown = 1.15; // snappy faster blink cooldown
    blinkCamSoftTimer = 0.42; // soften camera glide right after blink so it never whips
    rig.facingYaw = Math.atan2(dirX, dirZ);
    playerGroup.position.set(player.x, 0, player.z);
    playerLight.position.set(player.x, 2.3, player.z);
    playSfx("dash");
  }

  window.addEventListener("keydown", (e) => {
    keys.add(e.code);
    if ((e.code === "Space" || e.code === "ShiftLeft" || e.code === "ShiftRight") && state.phase === "playing") {
      e.preventDefault();
      triggerDash();
    } else if (e.code === "KeyE" && state.phase === "playing") {
      fireRocketSalvo();
    } else if (e.code === "KeyP" || e.code === "Escape") {
      if (state.phase === "playing") togglePause(true);
      else if (state.phase === "paused") togglePause(false);
    }
  });
  window.addEventListener("keyup", (e) => keys.delete(e.code));

  window.addEventListener("mousemove", (e) => {
    _mouseNdc.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
    raycaster.setFromCamera(_mouseNdc, camera);
    if (raycaster.ray.intersectPlane(aimPlane, _aimHit)) {
      const dx = _aimHit.x - player.x;
      const dz = _aimHit.z - player.z;
      const len = Math.hypot(dx, dz) || 1;
      player.aimX = dx / len;
      player.aimZ = dz / len;
    }
  });

  canvas.addEventListener("mousedown", (e) => {
    if (state.phase !== "playing") return;
    if (e.button === 0) player.mouseDown = true;
    else if (e.button === 2) fireRocketSalvo();
  });
  window.addEventListener("mouseup", (e) => {
    if (e.button === 0) player.mouseDown = false;
  });
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());

  touchStick?.addEventListener("touchstart", (e) => {
    touchInput.active = true;
    touchInput.id = e.changedTouches[0].identifier;
  });
  touchStick?.addEventListener("touchmove", (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier !== touchInput.id) continue;
      const rect = touchStick.getBoundingClientRect();
      let dx = (t.clientX - (rect.left + rect.width / 2)) / 36;
      let dz = (t.clientY - (rect.top + rect.height / 2)) / 36;
      const mag = Math.hypot(dx, dz);
      if (mag > 1) { dx /= mag; dz /= mag; }
      touchInput.dx = dx;
      touchInput.dz = dz;
      if (touchStickKnob) touchStickKnob.style.transform = `translate(${dx * 28}px, ${dz * 28}px)`;
    }
  });
  const resetTouch = () => {
    touchInput.active = false;
    touchInput.dx = 0;
    touchInput.dz = 0;
    if (touchStickKnob) touchStickKnob.style.transform = "";
  };
  touchStick?.addEventListener("touchend", resetTouch);
  touchStick?.addEventListener("touchcancel", resetTouch);
  touchDashBtn?.addEventListener("click", triggerDash);
  touchRocketBtn?.addEventListener("click", fireRocketSalvo);

  function togglePause(pause) {
    if (pause && state.phase === "playing") {
      state.phase = "paused";
      pauseModal.hidden = false;
    } else if (!pause && state.phase === "paused") {
      pauseModal.hidden = true;
      state.phase = "playing";
    }
  }

  btnStartNormal.addEventListener("click", () => startRun("normal"));
  btnStartBossRush.addEventListener("click", () => startRun("bossrush"));
  btnPause.addEventListener("click", () => togglePause(state.phase === "playing"));
  btnResume.addEventListener("click", () => togglePause(false));
  btnPauseRestart.addEventListener("click", () => startRun(state.mode));
  btnPlayAgain.addEventListener("click", () => startRun(state.mode));
  btnContinueEndless.addEventListener("click", () => {
    state.endless = true;
    endModal.hidden = true;
    state.phase = "playing";
    refreshHud();
  });

  const syncAimUi = () => {
    aimModeText.textContent = settings.autoAim ? "AUTO" : "CURSOR";
    if (optAutoAim) optAutoAim.checked = settings.autoAim;
  };
  btnAimToggle?.addEventListener("click", () => { settings.autoAim = !settings.autoAim; syncAimUi(); });
  optAutoAim?.addEventListener("change", () => { settings.autoAim = optAutoAim.checked; syncAimUi(); });

  const syncAutoFireUi = () => {
    if (autoFireText) autoFireText.textContent = settings.autoFire ? "AUTO" : "HOLD";
    if (optAutoFire) optAutoFire.checked = settings.autoFire;
  };
  btnAutoFireToggle?.addEventListener("click", () => { settings.autoFire = !settings.autoFire; syncAutoFireUi(); });
  optAutoFire?.addEventListener("change", () => { settings.autoFire = optAutoFire.checked; syncAutoFireUi(); });

  optBloom?.addEventListener("change", () => { settings.bloom = optBloom.checked; });

  const syncSfxUi = () => {
    muteText.textContent = settings.sfx ? "ON" : "OFF";
    if (optSfx) optSfx.checked = settings.sfx;
  };
  btnMute?.addEventListener("click", () => { settings.sfx = !settings.sfx; syncSfxUi(); });
  optSfx?.addEventListener("change", () => { settings.sfx = optSfx.checked; syncSfxUi(); });

  optShadows?.addEventListener("change", () => {
    settings.shadows = optShadows.checked;
    renderer.shadowMap.enabled = settings.shadows;
    dirLight.castShadow = settings.shadows;
  });
  optGlitchFx?.addEventListener("change", () => { settings.glitchFx = optGlitchFx.checked; });

  window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    if (bloomPipeline) bloomPipeline.resize();
  });

  function renderFrame() {
    if (settings.bloom && bloomPipeline) {
      bloomPipeline.render();
    } else {
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
    }
  }

  /* ============================================================
     MAIN SIMULATION LOOP
     ============================================================ */
  let lastNow = performance.now();
  function tick(now) {
    requestAnimationFrame(tick);
    const rawDt = Math.max(0, (now - lastNow) / 1000);
    lastNow = now;
    const dt = Math.min(rawDt, 0.05);

    state.fpsFrames += 1;
    state.fpsTimer += rawDt;
    if (state.fpsTimer >= 0.5) {
      state.currentFps = Math.round(state.fpsFrames / state.fpsTimer);
      hudFps.textContent = `${state.currentFps} FPS`;
      state.fpsFrames = 0;
      state.fpsTimer = 0;
    }

    waterMat.uniforms.uTime.value = now * 0.001;
    starMat.uniforms.uTime.value = now * 0.001;
    if (state.arenaMode === "sanctuary") {
      updateTreeAndSpider(dt);
    }

    if (state.phase === "title") {
      state.time += dt;
      updateHeroAnimation(dt, false, 0, -Math.PI / 2);
      camera.position.set(Math.sin(state.time * 0.18) * 5.0, 9.2, 18.2);
      camera.lookAt(0, 2.2, -3.5);
      renderFrame();
      return;
    }

    if (state.phase === "playing") {
      state.time += dt;

      // Boss Intro Transition: Glitch-Out teleport from Sanctuary -> Fade-in straight into zoomed-in MALFOID.EXE face close-up
      if (state.bossCutscene) {
        const cs = state.bossCutscene;
        cs.timer += dt;

        if (cs.phase === "glitchOut") {
          const jitter = 0.45 * (cs.timer / cs.glitchDur);
          camera.position.x += (Math.random() - 0.5) * jitter;
          camera.position.y += (Math.random() - 0.5) * jitter * 0.6;
          updateHeroAnimation(dt, false, 0, rig.facingYaw, 0, 0);
          touhouHitboxGroup.visible = false;
          touhouGroundDot.visible = false;
          if (cs.timer >= cs.glitchDur) {
            fxOverlay.classList.remove("is-glitch");
            if (bossGlitchOverlay) bossGlitchOverlay.classList.remove("is-active");
            finalizeMalfoyPotionsSpawn();
            cs.phase = "closeup";
            cs.timer = 0;
          }
          refreshHud();
          renderFrame();
          return;
        }

        if (activeBoss) {
          const p = Math.min(1, cs.timer / cs.closeupDur);
          activeBoss.mesh.rotation.y = Math.atan2(player.x - activeBoss.x, player.z - activeBoss.z);
          const fy = activeBoss.mesh.rotation.y;
          const ms = POTIONS_MINI_SCALE;
          const dist = (3.75 - p * 1.1) * ms;
          const targetPos = new THREE.Vector3(
            activeBoss.x + Math.sin(fy) * dist,
            (2.52 - p * 0.14) * ms,
            activeBoss.z + Math.cos(fy) * dist
          );
          camera.position.lerp(targetPos, Math.min(1, dt * 10));
          camera.lookAt(activeBoss.x, 2.38 * ms, activeBoss.z);
          animateMalfoidRig(activeBoss, dt * 0.45);
        }
        updateHeroAnimation(dt, false, 0, Math.atan2((activeBoss?.z || 0) - player.z, (activeBoss?.x || 0) - player.x), 0, 0);
        touhouHitboxGroup.visible = false;
        touhouGroundDot.visible = false;
        if (cs.timer >= cs.closeupDur) {
          state.bossCutscene = null;
          state.bossIntroTimer = 0;
          if (activeBoss) activeBoss.attackTimer = 0.55;
          bossIntroBanner.hidden = true;
          document.body.classList.remove("is-boss-intro");
        }
        refreshHud();
        renderFrame();
        return;
      }

      if (player.invuln > 0) player.invuln = Math.max(0, player.invuln - dt);
      if (player.dashCooldown > 0) player.dashCooldown = Math.max(0, player.dashCooldown - dt);
      if (player.rocketCooldown > 0) player.rocketCooldown = Math.max(0, player.rocketCooldown - dt);

      if (state.bossIntroTimer > 0) {
        state.bossIntroTimer -= dt;
        if (state.bossIntroTimer <= 0) {
          bossIntroBanner.hidden = true;
          document.body.classList.remove("is-boss-intro");
        }
      }

      // Canon Harry Potter Spell Debuffs on Kurizu (Stupefy Stun, Expelliarmus Disarm, Sectumsempra Bleed, Crucio Agony Slow)
      if (player.stunTimer > 0) {
        player.stunTimer = Math.max(0, player.stunTimer - dt);
        stunStarsGroup.visible = true;
        stunStarsGroup.rotation.y += dt * 5.8;
        if (player.stunTimer <= 0) {
          stunStarsGroup.visible = false;
          fxOverlay.classList.remove("is-stun");
        }
      } else {
        stunStarsGroup.visible = false;
      }

      if (player.disarmTimer > 0) {
        player.disarmTimer = Math.max(0, player.disarmTimer - dt);
        heldGunPivot.visible = false;
        if (player.disarmTimer <= 0) {
          heldGunPivot.visible = true;
          spawnParticles(player.x, 1.25, player.z, 0xc084fc, 8, 4.0);
        }
      } else {
        heldGunPivot.visible = true;
      }

      if (player.bleedTimer > 0) {
        player.bleedTimer = Math.max(0, player.bleedTimer - dt);
        player.bleedTick -= dt;
        bleedSlashRing.visible = true;
        bleedSlashRing.rotation.z -= dt * 3.2;
        if (player.bleedTick <= 0) {
          player.bleedTick = 0.65;
          spawnParticles(player.x, 1.15, player.z, 0xf43f5e, 5, 3.8);
          damagePlayer(3, { bypassInvuln: true, label: "-3 BLEED" });
        }
        if (player.bleedTimer <= 0) {
          bleedSlashRing.visible = false;
          fxOverlay.classList.remove("is-bleed");
        }
      } else {
        bleedSlashRing.visible = false;
      }

      if (player.crucioTimer > 0) {
        player.crucioTimer = Math.max(0, player.crucioTimer - dt);
        player.crucioTick -= dt;
        crucioAuraRing.visible = true;
        crucioAuraRing.rotation.z += dt * 6.5;
        crucioAuraRing.scale.setScalar(0.92 + Math.sin(state.time * 28) * 0.14);
        state.cameraShake = Math.max(state.cameraShake, 0.08);
        if (player.crucioTick <= 0) {
          player.crucioTick = 0.75;
          spawnParticles(player.x, 1.2, player.z, 0xa855f7, 5, 3.6);
          damagePlayer(2, { bypassInvuln: true, label: "-2 CRUCIO" });
        }
        if (player.crucioTimer <= 0) {
          crucioAuraRing.visible = false;
          fxOverlay.classList.remove("is-crucio");
        }
      } else {
        crucioAuraRing.visible = false;
      }

      // Movement (Blocked while Stunned by Stupefy; slowed by 55% under Crucio; physical knockback from Stupefy / Expelliarmus)
      const isStunned = player.stunTimer > 0;
      const arenaSpeedScale = state.arenaMode === "potions" ? 0.78 : 1.0;
      const moveSpeedMult = (player.crucioTimer > 0 ? 0.45 : 1.0) * arenaSpeedScale;
      let mx = 0;
      let mz = 0;
      if (!isStunned) {
        if (keys.has("KeyW") || keys.has("ArrowUp")) mz -= 1;
        if (keys.has("KeyS") || keys.has("ArrowDown")) mz += 1;
        if (keys.has("KeyA") || keys.has("ArrowLeft")) dxLoop: { mx -= 1; break dxLoop; }
        if (keys.has("KeyD") || keys.has("ArrowRight")) mx += 1;
        if (touchInput.active) {
          mx += touchInput.dx;
          mz += touchInput.dz;
        }
      }

      if (Math.hypot(player.knockVx, player.knockVz) > 0.05) {
        player.x += player.knockVx * dt;
        player.z += player.knockVz * dt;
        const damp = Math.exp(-dt * 9.5);
        player.knockVx *= damp;
        player.knockVz *= damp;
      } else {
        player.knockVx = 0;
        player.knockVz = 0;
      }

      const moving = !isStunned && Math.hypot(mx, mz) > 0.08;
      let moveDirX = 0;
      let moveDirZ = 0;
      if (player.dashTime > 0) {
        player.dashTime = Math.max(0, player.dashTime - dt);
      }
      if (moving) {
        const len = Math.hypot(mx, mz) || 1;
        moveDirX = mx / len;
        moveDirZ = mz / len;
        player.x += moveDirX * player.speed * moveSpeedMult * dt;
        player.z += moveDirZ * player.speed * moveSpeedMult * dt;
        rig.facingYaw = Math.atan2(moveDirX, moveDirZ);
      }

      clampWithObstacles(player, getPlayerMoveRadius());
      const tremorX = player.crucioTimer > 0 ? Math.sin(state.time * 54) * 0.07 : isStunned ? Math.sin(state.time * 22) * 0.04 : 0;
      const tremorZ = player.crucioTimer > 0 ? Math.cos(state.time * 48) * 0.07 : 0;
      playerGroup.position.set(player.x + tremorX, 0, player.z + tremorZ);
      playerLight.position.set(player.x, 2.3, player.z);
      dirLight.position.set(player.x + 14, 24, player.z + 14);
      dirLight.target.position.set(player.x, 0, player.z);

      const aimAngle = getAimAngle();
      updateHeroAnimation(dt, moving, moveSpeedMult, aimAngle, moveDirX, moveDirZ);

      // Rocket Blaster Shooting (Disabled while Stunned by Stupefy or Disarmed by Expelliarmus!)
      player.fireTimer -= dt;
      const canShoot = player.stunTimer <= 0 && player.disarmTimer <= 0;
      const manualTrigger = player.mouseDown || keys.has("KeyF") || keys.has("KeyJ");
      const shouldShoot = canShoot && (manualTrigger || (settings.autoFire && enemies.length > 0));
      if (shouldShoot && player.fireTimer <= 0) {
        player.fireTimer = 0.17;
        firePrimaryGun();
      }

      // Boss Milestones + Tree Victory Condition
      if (state.mode === "normal") {
        if (!state.malfoidSpawned && state.repairProgress >= 40) {
          state.malfoidSpawned = true;
          spawnBoss("malfoy");
        }
        if (!state.gremlinSpawned && state.repairProgress >= 80 && !activeBoss) {
          state.gremlinSpawned = true;
          spawnBoss("gremlin");
        }
        if (state.repairProgress >= 100 && !activeBoss && !state.endless) {
          endGame(true);
        }
      } else if (state.mode === "bossrush") {
        if (state.malfoidDefeated && !state.gremlinSpawned && !activeBoss) {
          state.nextBossTimer -= dt;
          if (state.nextBossTimer <= 0) {
            state.gremlinSpawned = true;
            spawnBoss("gremlin");
          }
        }
      }

      // Gun-Bot Wave Spawner (Paused whenever ANY Boss is active or inside the 1v1 Potions Table duel)
      const diff = getDifficultyProfile();
      state.waveLevel = diff.waveLevel;
      if (!activeBoss && state.arenaMode === "sanctuary") {
        state.spawnTimer -= dt;
        if (state.spawnTimer <= 0) {
          state.spawnTimer = diff.spawnInterval;
          const activeNonBoss = enemies.filter((e) => !e.isBoss && !e.isMalfoyClone).length + pendingRiftSpawns.length;
          const slotsLeft = Math.max(0, diff.maxBots - activeNonBoss);
          const countToSpawn = Math.min(slotsLeft, diff.batchCount);
          for (let sIdx = 0; sIdx < countToSpawn; sIdx++) {
            const r = Math.random();
            let kind = "small";
            if (r < diff.largeChance) {
              kind = "large";
            } else if (r < diff.largeChance + diff.mediumChance) {
              kind = "medium";
            }
            spawnEnemy(kind, false);
          }
        }
      }

      // Hero Projectiles (Light Beams & Explosive Rockets)
      for (let i = projectiles.length - 1; i >= 0; i--) {
        const p = projectiles[i];
        p.life -= dt;
        p.x += p.vx * dt;
        p.z += p.vz * dt;
        p.mesh.position.set(p.x, 1.15, p.z);
        p.trailTimer -= dt;
        if (p.trailTimer <= 0) {
          p.trailTimer = p.isRocket ? 0.025 : 0.04;
          spawnParticles(p.x, 1.15, p.z, p.isRocket ? 0xf97316 : 0xfef08a, 1, 2.2);
        }
        if (p.life <= 0 || Math.hypot(p.x, p.z) > getCurrentArenaRadius() + 4) {
          worldFxGroup.remove(p.mesh);
          projectiles.splice(i, 1);
          continue;
        }
        // Block hero bullets/rockets against solid Potions Table prop hitboxes
        if (hitsPotionsObstacle(p.x, p.z, p.isRocket ? 0.3 : 0.16)) {
          if (p.isRocket) {
            spawnExplosion(p.x, 1.1, p.z, 0xa855f7, 1.55);
            playSfx("explosion");
            state.cameraShake = Math.max(state.cameraShake, 0.22);
            for (let k = enemies.length - 1; k >= 0; k--) {
              const splashT = enemies[k];
              if (Math.hypot(splashT.x - p.x, splashT.z - p.z) <= p.splashR + splashT.radius) {
                damageEnemy(splashT, p.dmg, true, (splashT.x - p.x) * 0.25, (splashT.z - p.z) * 0.25);
              }
            }
          } else {
            spawnParticles(p.x, 1.12, p.z, 0xc084fc, 4, 3.6);
          }
          worldFxGroup.remove(p.mesh);
          projectiles.splice(i, 1);
          continue;
        }
        for (let j = enemies.length - 1; j >= 0; j--) {
          const e = enemies[j];
          if (p.hitIds.has(e.id)) continue;
          const dx = e.x - p.x;
          const dz = e.z - p.z;
          if (dx * dx + dz * dz <= (e.radius + 0.4) ** 2) {
            p.hitIds.add(e.id);
            p.pierce -= 1;
            if (p.isRocket) {
              spawnExplosion(p.x, 1.1, p.z, 0xf97316, 1.55);
              playSfx("explosion");
              state.cameraShake = Math.max(state.cameraShake, 0.25);
              for (let k = enemies.length - 1; k >= 0; k--) {
                const splashT = enemies[k];
                if (Math.hypot(splashT.x - p.x, splashT.z - p.z) <= p.splashR + splashT.radius) {
                  damageEnemy(splashT, p.dmg, true, (splashT.x - p.x) * 0.25, (splashT.z - p.z) * 0.25);
                }
              }
            } else {
              spawnParticles(p.x, 1.1, p.z, 0xff7be6, 5, 4.2);
              damageEnemy(e, p.dmg, false, p.vx * 0.012, p.vz * 0.012);
            }
            if (p.pierce <= 0) {
              worldFxGroup.remove(p.mesh);
              projectiles.splice(i, 1);
              break;
            }
          }
        }
      }

      // Enemy / Boss Glowing Orb Bullets
      for (let i = enemyProjectiles.length - 1; i >= 0; i--) {
        const ep = enemyProjectiles[i];
        ep.life -= dt;
        if (ep.turnRate && typeof ep.angle === "number") {
          ep.angle += ep.turnRate * dt;
          const spd = ep.speed || Math.hypot(ep.vx, ep.vz);
          ep.vx = Math.cos(ep.angle) * spd;
          ep.vz = Math.sin(ep.angle) * spd;
        }
        ep.x += ep.vx * dt;
        ep.z += ep.vz * dt;
        const targetBulletY = state.arenaMode === "potions" ? 0.68 : 1.05;
        ep.y = typeof ep.y === "number" ? ep.y + (targetBulletY - ep.y) * Math.min(1, dt * 11) : targetBulletY;
        if (ep.isGlowOrb) {
          const pulse = 1 + Math.sin(state.time * 24 + ep.x) * 0.14;
          const br = ep.mesh.userData?.baseRadius || 0.25;
          if (ep.mesh.userData?.corona) ep.mesh.userData.corona.scale.setScalar(br * 1.75 * pulse);
          ep.trailTimer -= dt;
          if (ep.trailTimer <= 0) {
            ep.trailTimer = 0.055;
            spawnParticles(ep.x, ep.y, ep.z, Math.random() < 0.35 ? 0xffffff : (ep.color || 0x22c55e), 1, 2.0);
          }
        }
        const distC = Math.hypot(ep.x, ep.z);
        const curR = getCurrentArenaRadius();
        const wallR = curR - 0.45;
        if (distC > wallR && ep.bounces > 0) {
          const nx = ep.x / (distC || 1);
          const nz = ep.z / (distC || 1);
          ep.x = nx * (wallR - 0.06);
          ep.z = nz * (wallR - 0.06);
          const dot = ep.vx * nx + ep.vz * nz;
          if (dot > 0) {
            ep.vx -= 2 * dot * nx;
            ep.vz -= 2 * dot * nz;
            ep.angle = Math.atan2(ep.vz, ep.vx);
            ep.turnRate = 0;
          }
          ep.bounces -= 1;
          spawnParticles(ep.x, ep.y, ep.z, 0xfef08a, 4, 4.2);
        }
        if (ep.life <= 0 || distC > curR + 4) {
          worldFxGroup.remove(ep.mesh);
          enemyProjectiles.splice(i, 1);
          continue;
        }
        // Ricochet boss bullets off solid Potions Table items (lamp, cauldron, books, bottles, rack) when bounces remain!
        const obsR = (ep.bulletRadius || 0.22) * 0.72;
        if (state.arenaMode === "potions") {
          if (ep.bounces > 0) {
            if (reflectOffPotionsObstacle(ep, obsR)) {
              spawnParticles(ep.x, ep.y, ep.z, 0xfef08a, 4, 4.2);
            }
          } else if (hitsPotionsObstacle(ep.x, ep.z, obsR)) {
            spawnParticles(ep.x, ep.y, ep.z, ep.color || 0xff4fa3, 3, 3.0);
            worldFxGroup.remove(ep.mesh);
            enemyProjectiles.splice(i, 1);
            continue;
          }
        }
        ep.mesh.position.set(ep.x, ep.y, ep.z);
        // Touhou-style tiny precision dot hitbox + Graze spark feedback
        const curHitR = getPlayerHitboxRadius();
        const distToHero = Math.hypot(ep.x - player.x, ep.z - player.z);
        const dotHitR = (ep.bulletRadius || 0.22) * 0.65 + curHitR;
        if (distToHero < dotHitR) {
          spawnExplosion(ep.x, ep.y || 0.85, ep.z, ep.color || 0xff4fa3, state.arenaMode === "potions" ? 0.45 : 0.65);
          damagePlayer(ep.dmg, { spellEffect: ep.spellEffect, dirX: ep.vx, dirZ: ep.vz });
          worldFxGroup.remove(ep.mesh);
          enemyProjectiles.splice(i, 1);
        } else if (state.arenaMode === "sanctuary" && Math.hypot(ep.x, ep.z) < 2.25) {
          spawnExplosion(ep.x, 1.1, ep.z, ep.color || 0xf97316, 0.55);
          damageTreeCore(ep.dmg * 0.65);
          worldFxGroup.remove(ep.mesh);
          enemyProjectiles.splice(i, 1);
        } else if (!ep.grazed && distToHero < 0.92) {
          ep.grazed = true;
          spawnParticles(player.x, 1.08, player.z, 0xf5d0fe, 2, 3.0);
        }
      }

      // Enemy Laser Beams (Gun-Bot Telegraphed Lasers & Malfoy's Object-Piercing AVADA KEDAVRA Death Beam)
      for (let i = enemyLasers.length - 1; i >= 0; i--) {
        const lz = enemyLasers[i];
        const checkSeg = (tx, tz, hitR) => {
          const px = tx - lz.sx;
          const pz = tz - lz.sz;
          const t = Math.max(0, Math.min(lz.length, px * lz.dx + pz * lz.dz));
          const cx = lz.sx + lz.dx * t;
          const cz = lz.sz + lz.dz * t;
          return Math.hypot(tx - cx, tz - cz) <= hitR + lz.width * (lz.isAvada ? 0.58 : 1.0);
        };

        if (!lz.fired) {
          lz.warnTime -= dt;
          if (lz.isAvada && lz.owner && lz.owner.hp > 0) {
            const wt = getMalfoidWandTipWorld(lz.owner);
            lz.sx = wt.x;
            lz.sz = wt.z;
            lz.startY = Math.max(1.1, wt.y * 0.72);
            // Smoothly track player during the first 65% of charge, then lock aim so the player can dash clear!
            if (lz.trackAim && lz.warnTime > lz.maxWarnTime * 0.35) {
              const targetA = Math.atan2(player.z - lz.sz, player.x - lz.sx);
              let diff = targetA - lz.angle;
              while (diff > Math.PI) diff -= Math.PI * 2;
              while (diff < -Math.PI) diff += Math.PI * 2;
              lz.angle += diff * Math.min(1, dt * 8.5);
              lz.dx = Math.cos(lz.angle);
              lz.dz = Math.sin(lz.angle);
            }
            lz.grp.position.set(lz.sx, lz.startY, lz.sz);
            lz.grp.rotation.y = -lz.angle;
          }
          if (lz.isAvada) {
            const chargeP = 1 - Math.max(0, lz.warnTime / lz.maxWarnTime);
            const pulse = 1 + Math.sin(state.time * 36) * 0.18;
            if (lz.chargeOrb) {
              lz.chargeOrb.scale.setScalar((0.35 + chargeP * 0.95) * pulse);
              lz.chargeOrb.material.opacity = 0.55 + chargeP * 0.45;
            }
            if (lz.chargeRing) {
              lz.chargeRing.rotation.z += dt * 7.5;
              lz.chargeRing.scale.setScalar(1.35 - chargeP * 0.55);
            }
            lz.beamMesh.material.opacity = 0.16 + chargeP * 0.24;
            lz.coreLine.material.opacity = 0.3 + chargeP * 0.45;
            lz.sparkTick -= dt;
            if (lz.sparkTick <= 0) {
              lz.sparkTick = 0.07;
              spawnParticles(lz.sx, lz.startY, lz.sz, 0x22c55e, 2, 3.6);
            }
          }
          if (lz.warnTime <= 0) {
            lz.fired = true;
            if (lz.isAvada) {
              lz.beamMesh.material.opacity = 0.95;
              lz.beamMesh.scale.set(1, 1.35, 1.35);
              if (lz.midMesh) {
                lz.midMesh.material.opacity = 0.92;
                lz.midMesh.scale.set(1, 1.25, 1.25);
              }
              lz.coreLine.material.opacity = 1.0;
              lz.coreLine.scale.set(1, 1.2, 1.2);
              if (lz.chargeOrb) lz.chargeOrb.scale.setScalar(1.85);
              state.cameraShake = Math.max(state.cameraShake, 0.52);
              spawnExplosion(lz.sx, lz.startY, lz.sz, 0x22c55e, 1.45);
              // Burst emerald pierce sparks along the entire beam path right through tabletop items!
              for (let s = 2; s < lz.length; s += 3.2) {
                spawnParticles(lz.sx + lz.dx * s, lz.startY, lz.sz + lz.dz * s, s % 2 === 0 ? 0x22c55e : 0x86efac, 3, 4.5);
              }
            } else {
              lz.beamMesh.material.opacity = 0.92;
              lz.coreLine.material.opacity = 0.98;
              lz.beamMesh.scale.y = 2.0;
              lz.beamMesh.scale.z = 2.0;
            }
            playSfx("laser");

            // Unblockable & object-piercing: checks full beam segment regardless of Potions Table props!
            if (!lz.hitDone && checkSeg(player.x, player.z, getPlayerHitboxRadius())) {
              lz.hitDone = true;
              damagePlayer(lz.dmg);
            }
            if (state.arenaMode === "sanctuary" && checkSeg(0, 0, 2.2)) damageTreeCore(lz.dmg * 0.75);
          }
        } else {
          lz.fireTime -= dt;
          const a = Math.max(0, lz.fireTime / (lz.maxFireTime || 0.24));
          if (lz.isAvada) {
            // Keep damaging if player steps into the sustained Avada Kedavra beam during its active blast!
            if (!lz.hitDone && a > 0.25 && checkSeg(player.x, player.z, getPlayerHitboxRadius())) {
              lz.hitDone = true;
              damagePlayer(lz.dmg);
            }
            const wobble = 1 + Math.sin(state.time * 48) * 0.14;
            const thickness = (0.35 + a * 1.05) * wobble;
            lz.beamMesh.scale.set(1, thickness, thickness);
            lz.beamMesh.material.opacity = 0.48 * a;
            if (lz.midMesh) {
              lz.midMesh.scale.set(1, thickness * 0.92, thickness * 0.92);
              lz.midMesh.material.opacity = 0.78 * a;
            }
            lz.coreLine.scale.set(1, (0.22 + a * 0.85) * wobble, (0.22 + a * 0.85) * wobble);
            lz.coreLine.material.opacity = Math.min(0.95, a * 1.05);
            if (lz.chargeOrb) {
              lz.chargeOrb.scale.setScalar(1.65 * a * wobble);
              lz.chargeOrb.material.opacity = 0.95 * a;
            }
            if (lz.chargeRing) {
              lz.chargeRing.rotation.z += dt * 14;
              lz.chargeRing.scale.setScalar(1.2 + (1 - a) * 1.4);
              lz.chargeRing.material.opacity = 0.8 * a;
            }
            if (lz.pulseRings) {
              for (const ring of lz.pulseRings) {
                ring.position.x = (ring.position.x + dt * 28) % lz.length;
                ring.rotation.z += dt * 10;
                ring.scale.setScalar(0.85 + Math.sin(state.time * 30 + ring.position.x) * 0.25);
                ring.material.opacity = 0.82 * a;
              }
            }
          } else {
            lz.beamMesh.material.opacity = 0.9 * a;
            lz.coreLine.material.opacity = 0.95 * a;
          }
          if (lz.fireTime <= 0) {
            worldFxGroup.remove(lz.grp);
            enemyLasers.splice(i, 1);
          }
        }
      }

      // Telegraphs
      for (let i = telegraphs.length - 1; i >= 0; i--) {
        const tg = telegraphs[i];
        tg.delay -= dt;
        tg.fill.scale.setScalar(0.15 + 0.85 * (1 - Math.max(0, tg.delay / tg.maxDelay)));
        if (tg.delay <= 0) {
          worldFxGroup.remove(tg.fill);
          worldFxGroup.remove(tg.ring);
          spawnExplosion(tg.x, 0.6, tg.z, tg.color, tg.radius * 0.6);
          if (Math.hypot(player.x - tg.x, player.z - tg.z) <= Math.max(0.25, tg.radius - 0.14) + PLAYER_HITBOX_RADIUS) {
            damagePlayer(tg.dmg, { spellEffect: tg.spellEffect, dirX: player.x - tg.x, dirZ: player.z - tg.z });
          }
          if (typeof tg.onExplode === "function") tg.onExplode();
          telegraphs.splice(i, 1);
        }
      }

      // Enemies (Gun-Bot Variants, Malfoy Clones, Bosses)
      for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        if (e.isBoss) {
          updateBossBehavior(e, dt);
        } else if (e.isMalfoyClone) {
          const { dx, dz } = kiteRangedEntity(e, dt, 11.5, 8.2, e.speed);
          e.mesh.rotation.y = Math.atan2(dx, dz);
          animateMalfoidRig(e, dt);
          e.shootTimer -= dt;
          if (e.shootTimer <= 0) {
            e.shootTimer = 2.25;
            e.castAnim = 0.45;
            const a = Math.atan2(dz, dx);
            for (let f = -1; f <= 1; f++) {
              spawnMagicBullet(e.x, e.z, a + f * 0.22, 8.8, { color: f === 0 ? 0xa855f7 : 0x22c55e, radius: 0.21, dmg: 10 });
            }
          }
        } else if (e.isGunBot) {
          const aimAtTree = e.targetType === "tree";
          const tx = aimAtTree ? 0 : player.x;
          const tz = aimAtTree ? 0 : player.z;
          const dx = tx - e.x;
          const dz = tz - e.z;
          const d = Math.hypot(dx, dz) || 1;
          const stopRange = aimAtTree ? 3.5 : e.kind === "small" ? 4.5 : 8.5;

          let isMovingBot = d > stopRange && e.laserStopTimer <= 0;
          if (e.laserStopTimer > 0) e.laserStopTimer = Math.max(0, e.laserStopTimer - dt);

          if (isMovingBot) {
            e.x += (dx / d) * e.speed * dt;
            e.z += (dz / d) * e.speed * dt;
          }
          e.mesh.rotation.y = Math.atan2(dx, dz);

          if (e.botMixer) {
            if (e.walkAct) e.walkAct.setEffectiveWeight(isMovingBot ? 1 : 0);
            if (e.idleAct) e.idleAct.setEffectiveWeight(isMovingBot ? 0 : 1);
            e.botMixer.update(dt * (e.kind === "small" ? 1.35 : e.kind === "large" ? 0.78 : 1.0));
          }

          e.shootTimer -= dt;
          if (e.shootTimer <= 0 && d < 20) {
            e.shootTimer = e.shootCd;
            const fireAng = Math.atan2(dz, dx);
            if (e.hasLaser && Math.random() < 0.55) {
              e.laserStopTimer = 0.75;
              spawnEnemyLaser(e.x, e.z, fireAng, 16, e.kind === "large" ? 0.34 : 0.2, 0.65, e.kind === "large" ? 0xa855f7 : 0x7e22ce, e.dmg);
            } else {
              for (let bIdx = 0; bIdx < e.burstCount; bIdx++) {
                const spread = (bIdx - (e.burstCount - 1) / 2) * 0.18;
                spawnMagicBullet(e.x, e.z, fireAng + spread, 8.6, {
                  color: e.kind === "large" ? 0xa855f7 : e.kind === "medium" ? 0x9333ea : 0x6b21a8,
                  radius: e.kind === "large" ? 0.28 : 0.2,
                  dmg: Math.round(e.dmg * 0.7),
                });
              }
            }
          }

          // Continuous Spider Glitch Effect (scale warp, horizontal slice snap, purple/black emissive flicker)
          if (settings.glitchFx && e.modelRef && e.baseScale) {
            const gPulse = Math.sin(state.time * 28 + e.glitchSeed * 7.1);
            if (gPulse > 0.72) {
              const s = e.baseScale;
              e.modelRef.scale.set(s * (0.8 + Math.random() * 0.45), s * (0.85 + Math.random() * 0.3), s * (0.8 + Math.random() * 0.45));
              if (e.botMats) {
                for (const bm of e.botMats) bm.emissiveIntensity = e.baseEmissive * (Math.random() > 0.5 ? 2.4 : 0.08);
              }
            } else {
              e.modelRef.scale.setScalar(e.baseScale);
              if (e.botMats) {
                for (const bm of e.botMats) bm.emissiveIntensity = e.baseEmissive;
              }
            }
          }
        }

        clampWithObstacles(e, e.radius);
        animateGlitchChildren(e.mesh, state.time + e.glitchSeed, e.isBoss ? 1.5 : 1.15);
        const isGlitchMalfoy = e.bossType === "malfoy" || e.isMalfoyClone;
        const jitter = settings.glitchFx && Math.sin(state.time * 32 + e.glitchSeed) > (e.isGunBot ? 0.65 : 0.88)
          ? (isGlitchMalfoy ? 0.34 : 0.22)
          : 0;
        e.mesh.position.set(e.x + (Math.random() - 0.5) * jitter, 0, e.z + (Math.random() - 0.5) * jitter);
        if (e.flash > 0) e.flash -= dt;

        if (Math.hypot(e.x - player.x, e.z - player.z) < e.radius * 0.68 + PLAYER_HITBOX_RADIUS) damagePlayer(e.dmg);
        if (state.arenaMode === "sanctuary" && Math.hypot(e.x, e.z) < e.radius + 2.48) {
          // Bots attacking the Magic Tree trunk damage it periodically
          if (!e.treeHitCd || e.treeHitCd <= 0) {
            e.treeHitCd = 1.0;
            damageTreeCore(e.dmg * 0.8);
          } else {
            e.treeHitCd -= dt;
          }
        }
      }

      // Particles & Transient FX
      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.life -= dt;
        pt.vy -= 9.5 * dt;
        pt.mesh.position.x += pt.vx * dt;
        pt.mesh.position.y = Math.max(0.05, pt.mesh.position.y + pt.vy * dt);
        pt.mesh.position.z += pt.vz * dt;
        pt.mesh.rotation.x += dt * 6;
        if (pt.mesh.material) pt.mesh.material.opacity = Math.max(0, pt.life / pt.maxLife);
        if (pt.life <= 0) {
          worldFxGroup.remove(pt.mesh);
          particles.splice(i, 1);
        }
      }

      updateVirusRifts(dt);
      for (let i = fxEffects.length - 1; i >= 0; i--) {
        const fx = fxEffects[i];
        fx.life -= dt;
        const p = 1 - Math.max(0, fx.life / fx.maxLife);
        if (fx.type === "ring" || fx.type === "pop") {
          fx.mesh.scale.setScalar(1 + p * fx.maxScale);
          if (fx.mesh.material) fx.mesh.material.opacity = Math.max(0, 1 - p);
        } else if (fx.type === "plume") {
          fx.mesh.scale.setScalar(0.45 + p * fx.maxScale);
          fx.mesh.position.y += (fx.rise || 1.5) * dt;
          fx.mesh.rotation.y += dt * 4.5;
          if (fx.mesh.material) fx.mesh.material.opacity = Math.max(0, (1 - p) * 0.85);
        } else if (fx.type === "fade") {
          fx.mesh.traverse((o) => {
            if (o.material) o.material.opacity = Math.max(0, 1 - p);
          });
        }
        if (fx.life <= 0) {
          worldFxGroup.remove(fx.mesh);
          fxEffects.splice(i, 1);
        }
      }

      // Camera Follow + Moonlit Horizon Pitch / Potions Table Overhead Duel Framing
      let camX = player.x * 0.68;
      let camY = 11.4;
      let camZ = player.z * 0.68 + 18.2;
      let lookX = player.x * 0.65;
      let lookY = 1.85;
      let lookZ = player.z * 0.65 - 2.2;

      if (state.arenaMode === "potions") {
        // Closer zoomed-in framing on the Potions Table so miniature Kurizu, Malfoy & bullets are crisp while the table still feels huge!
        const fx = activeBoss ? player.x * 0.62 + activeBoss.x * 0.38 : player.x * 0.72;
        const fz = activeBoss ? player.z * 0.62 + activeBoss.z * 0.38 : player.z * 0.72;
        camX = fx * 0.72;
        camY = 9.8;
        camZ = fz * 0.65 + 11.8;
        lookX = fx * 0.7;
        lookY = 0.65;
        lookZ = fz * 0.65 - 0.6;
      } else if (state.bossIntroTimer > 0 && activeBoss) {
        const bx = activeBoss.x;
        const bz = activeBoss.z;
        const sideSign = bx >= 0 ? 1 : -1;
        // Keep the intro camera offset to the boss's side so the central Magic Tree canopy never occludes the view
        camX = bx * 0.78 + sideSign * 7.2;
        camY = 9.6;
        camZ = bz + 10.2;
        lookX = bx;
        lookY = 2.0;
        lookZ = bz;
      } else if (activeBoss && activeBoss.bossType === "malfoy") {
        const focusX = player.x * 0.55 + activeBoss.x * 0.25;
        const focusZ = player.z * 0.55 + activeBoss.z * 0.25;
        camX = focusX;
        camY = 12.6;
        camZ = focusZ + 19.8;
        lookX = focusX;
        lookY = 1.9;
        lookZ = focusZ - 2.5;
      }

      if (state.cameraShake > 0) {
        state.cameraShake = Math.max(0, state.cameraShake - dt * 1.8);
        camX += (Math.random() - 0.5) * state.cameraShake;
        camY += (Math.random() - 0.5) * state.cameraShake;
      }

      if (blinkCamSoftTimer > 0) blinkCamSoftTimer = Math.max(0, blinkCamSoftTimer - dt);
      const camFollowRate = blinkCamSoftTimer > 0 ? 4.0 : 6.2;
      const camAlpha = 1 - Math.exp(-camFollowRate * dt);

      _camTargetPos.set(camX, camY, camZ);
      _camLookTarget.set(lookX, lookY, lookZ);
      if (!camLookInitialized) {
        _camLookCurrent.copy(_camLookTarget);
        camLookInitialized = true;
      } else {
        _camLookCurrent.lerp(_camLookTarget, camAlpha);
      }

      camera.position.lerp(_camTargetPos, camAlpha);
      camera.lookAt(_camLookCurrent);

      // Billboard & pulse Touhou precision hitbox dot toward the camera
      touhouHitboxGroup.lookAt(camera.position);
      touhouFocusHalo.rotation.z = state.time * 2.2;
      const dotPulse = 1.0 + Math.sin(state.time * 12) * 0.08;
      touhouRimRing.scale.setScalar(dotPulse);
      touhouHitboxGroup.visible = state.phase === "playing";
      touhouGroundDot.visible = state.phase === "playing";

      updateDamagePops(dt);
      refreshHud();
    }

    renderFrame();
    if (meltState.active && state.phase !== "paused" && state.phase !== "bsod") {
      updateScreenMelt(dt);
    }
  }

  btnRebootPc?.addEventListener("click", () => window.location.reload());

  window.__lastStandDebug = {
    getState: () => ({
      phase: state.phase,
      mode: state.mode,
      time: Number(state.time.toFixed(2)),
      kills: state.kills,
      coreHp: Math.round(state.coreHp),
      repairProgress: Number(state.repairProgress.toFixed(1)),
      bloomActive: Boolean(settings.bloom && bloomPipeline),
      gunLoaded: gunAsset.loaded,
      treeLoaded: treeAsset.loaded,
      spiderLoaded: spiderBot.loaded,
      gunBotLoaded: gunBotAsset.loaded,
      malfoidAssetLoaded: malfoidAsset.loaded,
      magicCircleLoaded: magicCircleAsset.loaded,
      riftLoaded: riftAsset.loaded,
      activeRifts: virusRifts.length,
      pendingRifts: pendingRiftSpawns.length,
      malfoidClones: enemies.filter((e) => e.isMalfoyClone).length,
      gunBotsByKind: {
        small: enemies.filter((e) => e.isGunBot && e.kind === "small").length,
        medium: enemies.filter((e) => e.isGunBot && e.kind === "medium").length,
        large: enemies.filter((e) => e.isGunBot && e.kind === "large").length,
      },
      playerBullets: projectiles.length,
      enemyBullets: enemyProjectiles.length,
      enemyLasers: enemyLasers.length,
      bossCast: activeBoss?.activeCast
        ? {
            kind: activeBoss.activeCast.kind,
            timer: Number(activeBoss.activeCast.timer.toFixed(2)),
            duration: activeBoss.activeCast.duration,
            breakHp: Math.round(activeBoss.activeCast.breakHp),
          }
        : null,
      meltActive: meltState.active,
      cmdCount: cmdLayer ? cmdLayer.children.length : 0,
      bsodActive: Boolean(bsodOverlay && !bsodOverlay.hidden),
      player: {
        x: Number(player.x.toFixed(2)),
        z: Number(player.z.toFixed(2)),
        hp: player.hp,
        scale: Number(playerGroup.scale.x.toFixed(2)),
        hitboxRadius: Number(getPlayerHitboxRadius().toFixed(3)),
        rocketCooldown: Number(player.rocketCooldown.toFixed(2)),
        dashTime: player.dashTime,
        heldGunVisible: heldGunPivot.visible,
        debuffs: {
          stun: Number(player.stunTimer.toFixed(2)),
          disarm: Number(player.disarmTimer.toFixed(2)),
          bleed: Number(player.bleedTimer.toFixed(2)),
          crucio: Number(player.crucioTimer.toFixed(2)),
        },
      },
      rig: {
        loaded: rig.loaded,
        usingFallback: rig.usingFallback,
        hasSprint: Boolean(rig.sprintAction),
        hasFlip: Boolean(rig.flipAction),
        animCount: (rig.animNames || []).length,
        animNames: rig.animNames || [],
        runBlend: Number(rig.runBlend.toFixed(2)),
      },
      enemiesCount: enemies.length,
      arenaMode: state.arenaMode,
      potionsObstaclesCount: potionsObstacles.length,
      shieldLoaded: shieldAsset.loaded,
      potionsLoaded: potionsAsset.loaded,
      bossCutscene: state.bossCutscene ? { phase: state.bossCutscene.phase, timer: Number(state.bossCutscene.timer.toFixed(2)) } : null,
      bossShieldActive: Boolean(activeBoss?.ultimateShield),
      waveLevel: state.waveLevel,
      difficulty: getDifficultyProfile(),
      activeBoss: activeBoss
        ? {
            name: activeBoss.name,
            hp: activeBoss.hp,
            maxHp: activeBoss.maxHp,
            x: Number(activeBoss.x.toFixed(2)),
            z: Number(activeBoss.z.toFixed(2)),
            distToPlayer: Number(Math.hypot(activeBoss.x - player.x, activeBoss.z - player.z).toFixed(2)),
          }
        : null,
    }),
    spawnBossForTest: (type) => spawnBoss(type),
    defeatActiveBossForTest: () => {
      if (activeBoss) damageEnemy(activeBoss, activeBoss.hp + 999, true);
    },
    triggerMalfoidCastForTest: (kind) => {
      if (!activeBoss || activeBoss.bossType !== "malfoy") return false;
      if (kind === "clones") {
        spawnMalfoidClones(activeBoss, 2);
        return true;
      }
      if (activeBoss.activeCast) interruptBossCast(activeBoss);
      startBossCast(activeBoss, kind === "system32" ? "system32" : "melt");
      return true;
    },
    completeActiveCastForTest: () => {
      if (!activeBoss || !activeBoss.activeCast) return false;
      activeBoss.activeCast.timer = activeBoss.activeCast.duration;
      updateBossBehavior(activeBoss, 0.02);
      return true;
    },
    getMalfoidModelMetrics: () => {
      if (!activeBoss || activeBoss.bossType !== "malfoy") return null;
      const box = new THREE.Box3().setFromObject(activeBoss.mesh);
      const mr = activeBoss.mesh.userData?.malfoidRig;
      const wt = getMalfoidWandTipWorld(activeBoss);
      return {
        hasGlb: Boolean(mr?.hasGlb),
        hasMagicCircleGlb: Boolean(mr?.magicCircle?.hasGlb),
        hasSplitLegs: Boolean(mr?.limbs?.legs),
        hasSplitArms: Boolean(mr?.limbs?.arms),
        wandAttached: Boolean(mr?.wandAttached),
        wandArmRotX: Number((mr?.limbs?.arms?.left?.rotation.x || 0).toFixed(3)),
        wandTipWorld: { x: Number(wt.x.toFixed(2)), y: Number(wt.y.toFixed(2)), z: Number(wt.z.toFixed(2)) },
        walkBlend: Number((activeBoss.walkBlend || 0).toFixed(3)),
        walkPhase: Number((activeBoss.walkPhase || 0).toFixed(3)),
        leftLegRotX: Number((mr?.limbs?.legs?.left?.rotation.x || 0).toFixed(3)),
        rightLegRotX: Number((mr?.limbs?.legs?.right?.rotation.x || 0).toFixed(3)),
        scale: Number(activeBoss.mesh.scale.x.toFixed(2)),
        height: Number((box.max.y - box.min.y).toFixed(2)),
      };
    },
    applySpellEffectForTest: (effect) => {
      player.invuln = 0;
      player.dashTime = 0;
      damagePlayer(5, { spellEffect: effect, dirX: 1, dirZ: 0 });
      refreshHud();
      return {
        hp: player.hp,
        heldGunVisible: heldGunPivot.visible,
        stunStarsVisible: stunStarsGroup.visible || player.stunTimer > 0,
        debuffs: {
          stun: Number(player.stunTimer.toFixed(2)),
          disarm: Number(player.disarmTimer.toFixed(2)),
          bleed: Number(player.bleedTimer.toFixed(2)),
          crucio: Number(player.crucioTimer.toFixed(2)),
        },
      };
    },
    clearDebuffsForTest: () => clearPlayerDebuffs(),
    triggerAvadaLaserForTest: (instantFire = false) => {
      if (!activeBoss || activeBoss.bossType !== "malfoy") return null;
      activeBoss.spellTint = 0x22c55e;
      activeBoss.castAnim = 0.85;
      activeBoss.avadaTimer = 1.25;
      const wt = getMalfoidWandTipWorld(activeBoss);
      // Aim straight through the central brass lamp (0.2, -0.02) toward the far side of the table
      const aim = Math.atan2(-0.02 - wt.z, 0.2 - wt.x);
      const isPot = state.arenaMode === "potions";
      const lz = spawnEnemyLaser(wt.x, wt.z, aim, 28, isPot ? 0.72 : 1.05, instantFire ? 0.02 : 0.72, 0x22c55e, 22, {
        isAvada: true,
        piercesObjects: true,
        owner: activeBoss,
        trackAim: false,
        startY: isPot ? Math.max(0.68, wt.y * 0.72) : Math.max(1.1, wt.y * 0.65),
        fireDuration: 0.75,
      });
      if (!lz) return null;
      return {
        isAvada: lz.isAvada,
        piercesObjects: lz.piercesObjects,
        width: lz.width,
        length: lz.length,
        sx: Number(lz.sx.toFixed(2)),
        sz: Number(lz.sz.toFixed(2)),
      };
    },
    getActiveAvadaLasersForTest: () =>
      enemyLasers
        .filter((l) => l.isAvada)
        .map((l) => ({
          isAvada: l.isAvada,
          piercesObjects: l.piercesObjects,
          fired: l.fired,
          width: l.width,
          length: l.length,
          fireTime: Number(l.fireTime.toFixed(2)),
        })),
    triggerMalfoidWandCastForTest: () => {
      if (!activeBoss || activeBoss.bossType !== "malfoy") return null;
      activeBoss.castAnim = 0.55;
      activeBoss.spellTint = 0x22c55e;
      animateMalfoidRig(activeBoss, 0.24);
      const mr = activeBoss.mesh.userData?.malfoidRig;
      return {
        wandArmRotX: Number((mr?.limbs?.arms?.left?.rotation.x || 0).toFixed(3)),
        wandTipWorld: getMalfoidWandTipWorld(activeBoss),
      };
    },
    testBulletRicochetForTest: () => {
      if (state.arenaMode !== "potions") return null;
      // 1. Test ricochet off the central lamp obstacle (circle at x:0.2, z:-0.02, r:1.48)
      const lampProbe = { x: 0.2, z: 1.55, vx: 0, vz: -10, angle: -Math.PI / 2, turnRate: 0, bounces: 2 };
      const lampHit = reflectOffPotionsObstacle(lampProbe, 0.2);
      // 2. Test ricochet off the testTubes box obstacle (minX:-0.25, maxX:4.12, minZ:4.65, maxZ:5.52)
      const boxProbe = { x: 1.8, z: 4.55, vx: 0, vz: 10, angle: Math.PI / 2, turnRate: 0, bounces: 2 };
      const boxHit = reflectOffPotionsObstacle(boxProbe, 0.2);
      // 3. Test ricochet off the outer circular Potions Table wall (r = POTIONS_ARENA_RADIUS - 0.45)
      const curR = getCurrentArenaRadius();
      const wallR = curR - 0.45;
      const wallProbe = { x: wallR + 0.15, z: 0, vx: 10, vz: 2, angle: Math.atan2(2, 10), turnRate: 0, bounces: 2 };
      const distC = Math.hypot(wallProbe.x, wallProbe.z);
      let wallHit = false;
      if (distC > wallR && wallProbe.bounces > 0) {
        const nx = wallProbe.x / distC;
        const nz = wallProbe.z / distC;
        const dot = wallProbe.vx * nx + wallProbe.vz * nz;
        if (dot > 0) {
          wallProbe.vx -= 2 * dot * nx;
          wallProbe.vz -= 2 * dot * nz;
        }
        wallProbe.bounces -= 1;
        wallHit = true;
      }
      return {
        lampHit,
        lampVzAfter: Number(lampProbe.vz.toFixed(2)),
        lampBouncesLeft: lampProbe.bounces,
        boxHit,
        boxVzAfter: Number(boxProbe.vz.toFixed(2)),
        boxBouncesLeft: boxProbe.bounces,
        wallHit,
        wallVxAfter: Number(wallProbe.vx.toFixed(2)),
        wallBouncesLeft: wallProbe.bounces,
      };
    },
    spawnRiftForTest: (x, z) => spawnVirusRiftPortal(x, z, 5.0),
    triggerStagedEnemyForTest: (kind = "small") => spawnEnemy(kind, false),
    spawnBotVariantForTest: (kind = "medium", x = 5.5, z = 4.5) => materializeEnemyAt(kind, x, z),
    fireRocketForTest: () => {
      player.rocketCooldown = 0;
      fireRocketSalvo();
    },
    setRepairForTest: (pct) => { state.repairProgress = Math.max(0, Math.min(100, pct)); },
    testPotionsCollisionAt: (x, z) => {
      const probe = { x, z };
      clampWithObstacles(probe, getPlayerMoveRadius());
      return { x: Number(probe.x.toFixed(2)), z: Number(probe.z.toFixed(2)) };
    },
    testBulletBlockedAt: (x, z) => hitsPotionsObstacle(x, z, 0.16),
    advanceCutsceneForTest: () => {
      if (!state.bossCutscene) return null;
      state.bossCutscene.timer = state.bossCutscene.closeupDur;
      return state.bossCutscene.phase;
    },
    snapHeroGunPreviewForTest: () => {
      camera.position.set(player.x + 1.85, 1.45, player.z + 1.95);
      camera.lookAt(player.x, 1.05, player.z + 0.15);
      renderFrame();
    },
  };

  loadHeroModel();
  loadRocketsGunModel();
  loadMagicTreeModel();
  loadSpiderBotModel();
  loadGunBotModel();
  loadMalfoidModel();
  loadMagicCircleModel();
  loadRiftModel();
  loadShieldModel();
  loadPotionsClassroomModel();
  requestAnimationFrame(tick);
})();
