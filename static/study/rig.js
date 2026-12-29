window.ISN_RIG_ENGINE = (() => {
  let threeRig = null;

  function initThreeRig(container, state, onHoverChange, onRigClick) {
    if (!window.THREE) {
      container.innerHTML = `<div style="font-family:var(--font-mono);font-size:10.5px;color:var(--ink-mid);padding:12px">3D Rig Preview (THREE.js offline)</div>`;
      return;
    }
    container.innerHTML = `
      <div style="display:flex;justify-content:space-between;font-family:var(--font-mono);font-size:10px;color:var(--ink-mid);margin-bottom:4px">
        <span id="rig-phase-lbl">3D RIG &middot; active_hitbox</span>
        <span>hover limbs for .isn</span>
      </div>
      <div id="three-mount" style="width:100%;height:112px;border-radius:3px;overflow:hidden;position:relative;cursor:pointer"></div>`;

    const mount = document.getElementById("three-mount");
    const width = 292, height = 112;
    const scene = new THREE.Scene();
    const isDark = document.body.classList.contains("theme-dark-ink");
    scene.background = new THREE.Color(isDark ? 0x171715 : 0xf5f3ee);

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);
    camera.position.set(2.3, 1.85, 2.7);
    camera.lookAt(0, 0.85, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    mount.appendChild(renderer.domElement);

    scene.add(new THREE.GridHelper(3.6, 12, isDark ? 0x44423c : 0xbab7ae, isDark ? 0x2a2925 : 0xdad7ce));
    scene.add(new THREE.AmbientLight(0xffffff, 0.78));
    const dir = new THREE.DirectionalLight(0xffffff, 0.65);
    dir.position.set(3, 5, 4);
    scene.add(dir);

    const matInk = new THREE.MeshStandardMaterial({ color: isDark ? 0xdad6cc : 0x262522, roughness: 0.45 });
    const matPaper = new THREE.MeshStandardMaterial({ color: isDark ? 0x2e2d29 : 0xe6e2d8, roughness: 0.6 });
    const matCoral = new THREE.MeshStandardMaterial({ color: 0xc84b3c, roughness: 0.35 });

    const torsoGroup = new THREE.Group();
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.82, 0.3), matPaper);
    torso.position.y = 0.85;
    const torsoWire = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(0.56, 0.82, 0.3)),
      new THREE.LineBasicMaterial({ color: isDark ? 0xf0ede6 : 0x1a1917 })
    );
    torsoWire.position.y = 0.85;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.34), matPaper);
    head.position.y = 1.48;
    const headWire = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(0.34, 0.34, 0.34)),
      new THREE.LineBasicMaterial({ color: isDark ? 0xf0ede6 : 0x1a1917 })
    );
    headWire.position.y = 1.48;
    torsoGroup.add(torso, torsoWire, head, headWire);
    torsoGroup.userData.limb = "torso";
    scene.add(torsoGroup);

    const armPivot = new THREE.Group();
    armPivot.position.set(0.38, 1.15, 0);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.55, 0.18), matInk);
    arm.position.y = -0.22;
    const sword = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.15, 0.14), matCoral);
    sword.position.set(0, -0.45, 0.52);
    sword.rotation.x = Math.PI / 2;
    armPivot.add(arm, sword);
    armPivot.userData.limb = "sword";
    scene.add(armPivot);

    const reticle = new THREE.Mesh(
      new THREE.TorusGeometry(0.24, 0.015, 10, 32),
      new THREE.MeshBasicMaterial({ color: 0xc84b3c })
    );
    reticle.position.set(0.38, 0.9, 1.05);
    reticle.userData.limb = "reticle";
    scene.add(reticle);

    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();
    const interactables = [torso, head, sword, reticle];

    mount.addEventListener("pointermove", (e) => {
      const r = mount.getBoundingClientRect();
      mouse.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      mouse.y = -((e.clientY - r.top) / r.height) * 2 + 1;
      raycaster.setFromCamera(mouse, camera);
      const hits = raycaster.intersectObjects(interactables);
      const limb = hits.length ? (hits[0].object.parent?.userData.limb || hits[0].object.userData.limb) : null;
      if (limb !== state.hoveredLimb) {
        onHoverChange(limb);
      }
    });

    mount.addEventListener("pointerleave", () => {
      if (state.hoveredLimb) onHoverChange(null);
    });

    mount.addEventListener("click", onRigClick);

    threeRig = { renderer, scene, camera, torsoGroup, armPivot, reticle };
  }

  function updateThreeRig(t) {
    if (!threeRig) return;
    let pitch = -0.8;
    let phase = "windup";
    let active = false;
    if (t >= 0.13 && t <= 0.23) {
      const u = (t - 0.13) / 0.10;
      pitch = -0.8 + u * 2.1;
      phase = "active_hitbox";
      active = true;
    } else if (t > 0.23) {
      pitch = 0.2;
      phase = "recovery";
    }
    const lbl = document.getElementById("rig-phase-lbl");
    if (lbl) lbl.textContent = `3D RIG · ${phase}`;
    threeRig.armPivot.rotation.x = pitch;
    threeRig.torsoGroup.rotation.y = active ? -0.28 : 0.05;
    threeRig.reticle.visible = active;
    threeRig.reticle.rotation.z += 0.04;
    threeRig.renderer.render(threeRig.scene, threeRig.camera);
  }

  function reset() {
    threeRig = null;
  }

  return { initThreeRig, updateThreeRig, reset };
})();
