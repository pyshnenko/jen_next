import * as THREE from 'three';
import { GLTFLoader } from '/library/threejs/examples/jsm/loaders/GLTFLoader.js';

const modelUrl = '/library/threejs/examples/models/gltf/RobotExpressive/RobotExpressive.glb';

function disposeModel(model) {
  const resources = new Set();
  model.traverse((object) => {
    if (!object.isMesh) return;
    resources.add(object.geometry);
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      resources.add(material);
      for (const value of Object.values(material)) {
        if (value?.isTexture) resources.add(value);
      }
    }
  });
  resources.forEach((resource) => resource.dispose());
}

export function mountRobot(container, course = false) {
  const stage = container.parentElement;
  const portal = container.querySelector('.robot-portal');
  const hitArea = container.querySelector('.robot-hit-area');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  const canvas = renderer.domElement;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  container.appendChild(canvas);

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 1000);
  const pivot = new THREE.Group();
  scene.add(pivot, new THREE.HemisphereLight(0xffffff, 0x8d8d8d, 1));
  const light = new THREE.DirectionalLight(0xffffff, 2);
  light.position.set(1, 3, 2);
  scene.add(light);

  let model;
  let modelExtent;
  let mixer;
  let disposed = false;
  let size = 0;
  let stageWidth = 0;
  let stageHeight = 0;
  let activeSection;
  let panel;
  let anchor;
  let measureUntil = 0;
  let needsLayout = true;
  let lastFrame;
  let scrollY = window.scrollY;
  let lastScroll = -Infinity;
  let centerX = 0;
  let centerY = 0;
  let walkLeft = 0;
  let walkRight = 0;
  let walkDirection = 1;
  let phase;
  let phaseStarted;
  let greeted = false;
  let bodyOpacity = 0;
  let portalOpacity = 0;
  let exitBodyOpacity = 0;
  let exitPortalOpacity = 0;
  const actions = new Map();
  let currentAction;

  function resize() {
    const viewport = course ? document.documentElement : stage;
    stageWidth = viewport.clientWidth;
    stageHeight = viewport.clientHeight;
    size = container.clientWidth;
    renderer.setSize(size, size, false);
    needsLayout = true;
  }

  const observer = new ResizeObserver(resize);
  if (course) window.addEventListener('resize', resize);
  else observer.observe(stage);
  observer.observe(container);
  resize();

  function measureRoute() {
    if (course) {
      centerX = Math.max(size / 2, stageWidth - size / 2 - 20);
      return;
    }

    const stageRect = stage.getBoundingClientRect();
    const rect = (anchor || panel || stage).getBoundingClientRect();
    const half = size / 2;
    const stageRight = Math.max(half, stageWidth - half);
    walkLeft = THREE.MathUtils.clamp(rect.left - stageRect.left + half, half, stageRight);
    walkRight = THREE.MathUtils.clamp(rect.right - stageRect.left - half, walkLeft, stageRight);

    if (phase === 'entering') {
      const spawnX = anchor ? rect.left - stageRect.left + rect.width * 0.25 : walkDirection < 0 ? walkRight : walkLeft;
      centerX = THREE.MathUtils.clamp(spawnX, walkLeft, walkRight);
    } else {
      centerX = THREE.MathUtils.clamp(centerX, walkLeft, walkRight);
    }

    const y = anchor ? rect.top + rect.height / 2 : rect.bottom - half;
    // Keep the robot clear of the floating contact button on small screens.
    const bottomGap = stageWidth <= 900 ? 68 : 8;
    centerY = THREE.MathUtils.clamp(y - stageRect.top, half, Math.max(half, stageHeight - half - bottomGap));
  }

  function walk(delta, reduced) {
    if (!reduced && currentAction === actions.get('Wave')) return;
    if (reduced || walkRight - walkLeft < 1) {
      play('Idle');
      pivot.rotation.y = 0;
      return;
    }

    const destination = walkDirection > 0 ? walkRight : walkLeft;
    const step = size * 0.8 * delta;
    if (step >= Math.abs(destination - centerX)) {
      centerX = destination;
      walkDirection *= -1;
    } else {
      centerX += walkDirection * step;
    }
    pivot.rotation.y = THREE.MathUtils.damp(pivot.rotation.y, walkDirection * Math.PI / 2, 12, delta);
    play('Walking');
  }

  function courseAnchorY() {
    return scrollY + Math.max(size / 2, stageHeight - size / 2 - 82);
  }

  function returnToCourseAnchor(now, delta, reduced) {
    if (!reduced && currentAction === actions.get('Wave')) return;
    if (now - lastScroll < 160) {
      play('Idle');
      return;
    }

    if (reduced) {
      centerY = courseAnchorY();
      pivot.rotation.y = 0;
      play('Idle');
      return;
    }

    // Start the visible walk at the edge if a long scroll moved the robot offscreen.
    centerY = THREE.MathUtils.clamp(centerY, scrollY - size / 2, scrollY + stageHeight + size / 2);
    const distance = courseAnchorY() - centerY;
    const step = size * 0.8 * delta;
    if (Math.abs(distance) <= Math.max(step, 1)) {
      centerY = courseAnchorY();
      pivot.rotation.y = THREE.MathUtils.damp(pivot.rotation.y, 0, 12, delta);
      play('Idle');
      return;
    }

    centerY += Math.sign(distance) * step;
    const facing = distance > 0 ? 0.3 : Math.PI - 0.3;
    pivot.rotation.y = THREE.MathUtils.damp(pivot.rotation.y, facing, 12, delta);
    play('Walking');
  }

  function play(name) {
    const action = actions.get(name);
    if (!action || action === currentAction) return;
    action.reset().setEffectiveTimeScale(1).setEffectiveWeight(1);
    if (reducedMotion.matches) {
      currentAction?.stop();
    } else {
      currentAction?.fadeOut(0.18);
      action.fadeIn(0.18);
    }
    action.play();
    currentAction = action;
  }

  function setPhase(value, now) {
    phase = value;
    phaseStarted = now;
    container.dataset.robotState = value;
    hitArea.disabled = value !== 'idle';
  }

  function enterSection(section, now) {
    activeSection = section;
    if (course) centerY = courseAnchorY();
    panel = stage.querySelector(`[data-home-section="${section}"]`)?.firstElementChild;
    anchor = panel?.querySelector('.course-robot-space');
    walkDirection = anchor || Number(section) % 2 !== 0 ? 1 : -1;
    pivot.rotation.y = 0;
    measureUntil = now + 350;
    needsLayout = true;
    mixer.stopAllAction();
    currentAction = undefined;
    play(reducedMotion.matches ? 'Idle' : 'Walking');
    setPhase('entering', now);
  }

  function fall() {
    if (phase !== 'idle' || !actions.has('Death')) return;
    play('Death');
    if (reducedMotion.matches) {
      holdFallen(lastFrame);
    } else {
      setPhase('falling', lastFrame);
    }
  }

  function holdFallen(now) {
    currentAction.setEffectiveWeight(1).stopFading();
    currentAction.time = currentAction.getClip().duration - 0.001;
    currentAction.paused = true;
    setPhase('fallen', now);
  }

  hitArea.addEventListener('click', fall);

  function animate(now) {
    const delta = lastFrame === undefined ? 0 : Math.min((now - lastFrame) / 1000, 0.05);
    lastFrame = now;
    const reduced = reducedMotion.matches;
    const nextSection = course ? 'course' : stage.dataset.activeSection;
    if (course && scrollY !== window.scrollY) {
      scrollY = window.scrollY;
      lastScroll = now;
    }

    if (activeSection === undefined) {
      enterSection(nextSection, now);
    } else if (activeSection !== nextSection && phase !== 'leaving') {
      exitBodyOpacity = bodyOpacity;
      exitPortalOpacity = portalOpacity;
      setPhase('leaving', now);
    }
    if (phase === 'leaving' && now - phaseStarted >= (reduced ? 80 : 160)) enterSection(nextSection, now);

    if (needsLayout || now <= measureUntil) {
      measureRoute();
      needsLayout = false;
    }

    if (reduced && phase === 'falling') holdFallen(now);
    if (reduced && phase === 'recovering') {
      play('Idle');
      setPhase('idle', now);
    }

    const elapsed = now - phaseStarted;
    if (phase === 'fallen' && elapsed >= 850) {
      if (reduced) {
        play('Idle');
        setPhase('idle', now);
      } else {
        currentAction.paused = false;
        currentAction.setEffectiveTimeScale(-1);
        setPhase('recovering', now);
      }
    }

    if (phase === 'entering') {
      const progress = elapsed / (reduced ? 260 : 930);
      const emerge = THREE.MathUtils.smoothstep(progress, 0.22, 0.83);
      const open = THREE.MathUtils.smoothstep(progress, 0, 0.24);
      bodyOpacity = THREE.MathUtils.smoothstep(progress, 0.28, 0.67);
      portalOpacity = open * (1 - THREE.MathUtils.smoothstep(progress, 0.72, 1));
      portal.style.transform = reduced ? '' : `scale(${0.25 + 0.75 * open})`;
      pivot.scale.setScalar(reduced ? 1 : 0.55 + 0.45 * emerge);
      pivot.position.z = reduced ? 0 : (emerge - 1) * modelExtent * 0.6;
      if (progress >= 1) {
        play(!greeted && !reduced && actions.has('Wave') ? 'Wave' : 'Idle');
        greeted = true;
        setPhase('idle', now);
      }
    } else if (phase === 'leaving') {
      const remaining = 1 - THREE.MathUtils.smoothstep(elapsed, 0, reduced ? 80 : 160);
      bodyOpacity = exitBodyOpacity * remaining;
      portalOpacity = exitPortalOpacity * remaining;
    } else if (phase === 'idle') {
      if (course) returnToCourseAnchor(now, delta, reduced);
      else walk(delta, reduced);
    }

    container.style.transform = `translate3d(${centerX - size / 2}px, ${centerY - size / 2}px, 0)`;
    canvas.style.opacity = bodyOpacity;
    portal.style.opacity = portalOpacity;
    mixer.update(reduced ? 0 : delta);
    container.style.visibility = 'visible';
    renderer.render(scene, camera);
  }

  new GLTFLoader().loadAsync(modelUrl).then((gltf) => {
    if (disposed) {
      disposeModel(gltf.scene);
      return;
    }
    model = gltf.scene;
    const bounds = new THREE.Box3().setFromObject(model);
    modelExtent = Math.max(...bounds.getSize(new THREE.Vector3()).toArray());
    model.position.sub(bounds.getCenter(new THREE.Vector3()));
    pivot.add(model);

    const frame = modelExtent * 0.8;
    Object.assign(camera, { left: -frame, right: frame, top: frame, bottom: -frame });
    camera.position.set(0, modelExtent * 0.33, modelExtent * 2);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();

    mixer = new THREE.AnimationMixer(model);
    for (const clip of gltf.animations) {
      if (['Idle', 'Walking', 'Wave', 'Death'].includes(clip.name)) actions.set(clip.name, mixer.clipAction(clip));
    }
    actions.get('Wave')?.setLoop(THREE.LoopOnce, 1);
    const death = actions.get('Death');
    if (death) {
      death.setLoop(THREE.LoopOnce, 1);
      death.clampWhenFinished = true;
    }
    mixer.addEventListener('finished', ({ action }) => {
      if (action !== currentAction) return;
      if (action === death && phase === 'falling') {
        setPhase('fallen', lastFrame);
      } else if (action === death && phase === 'recovering') {
        play('Idle');
        setPhase('idle', lastFrame);
      } else if (action === actions.get('Wave')) {
        play('Idle');
      }
    });
    renderer.setAnimationLoop(animate);
  }).catch((error) => {
    if (!disposed) console.warn('Не удалось загрузить модель робота.', error);
  });

  return () => {
    disposed = true;
    observer.disconnect();
    if (course) window.removeEventListener('resize', resize);
    hitArea.removeEventListener('click', fall);
    renderer.setAnimationLoop(null);
    mixer?.stopAllAction();
    if (model) disposeModel(model);
    renderer.dispose();
    canvas.remove();
  };
}
