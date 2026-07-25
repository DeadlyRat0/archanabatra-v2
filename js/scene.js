/* =========================================================================
   scene.js — Three.js "scroll-as-video" nutrition/healthcare experience
   Exposes: window.HealthScene = { init, update(progress), resize, tick }
   ========================================================================= */
(function(){
  const HealthScene = {};
  let renderer, scene, camera, clock;
  let container, canvas;
  let groups = {};       // named groups so we can show/hide/scrub each
  let particles;
  let ecgLine, ecgGeom;
  let heartMesh, heartInner;
  let dnaGroup;
  let plateGroup, orbitFoods = [];
  let bodyGroup;
  let composerSize = { w: 0, h: 0 };
  let currentProgress = 0;

  const PALETTE = {
    mint:   0x7be495,
    teal:   0x2a9d8f,
    peach:  0xffb37a,
    gold:   0xffe27a,
    red:    0xff5a6b,
    berry:  0xd7476b,
    leaf:   0x69c37a,
    cream:  0xf5efe0,
    ink:    0x07120e
  };

  HealthScene.init = function(canvasEl){
    canvas = canvasEl;
    renderer = new THREE.WebGLRenderer({ canvas, antialias:true, alpha:true, powerPreference:'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x000000, 0);
    scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x07120e, 0.02);

    camera = new THREE.PerspectiveCamera(38, 1, 0.1, 200);
    camera.position.set(0, 0, 18);

    clock = new THREE.Clock();

    // Lights
    const key = new THREE.DirectionalLight(0xffffff, 1.1);
    key.position.set(4, 6, 6);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x7be495, 0.6);
    rim.position.set(-6, -2, -3);
    scene.add(rim);
    const amb = new THREE.AmbientLight(0x99b3aa, 0.35);
    scene.add(amb);
    const fill = new THREE.PointLight(0xffb37a, 0.7, 40);
    fill.position.set(0, 4, 8);
    scene.add(fill);

    buildParticles();
    buildDNA();
    buildPlate();
    buildBody();
    buildHeart();
    buildECG();

    HealthScene.resize();
    window.addEventListener('resize', HealthScene.resize);
  };

  /* --------------------------- PARTICLE FIELD --------------------------- */
  function buildParticles(){
    const N = 900;
    const geom = new THREE.BufferGeometry();
    const pos = new Float32Array(N*3);
    const col = new Float32Array(N*3);
    const size = new Float32Array(N);
    const c1 = new THREE.Color(PALETTE.mint);
    const c2 = new THREE.Color(PALETTE.peach);
    for(let i=0;i<N;i++){
      pos[i*3]   = (Math.random()-.5)*40;
      pos[i*3+1] = (Math.random()-.5)*30;
      pos[i*3+2] = (Math.random()-.5)*30 - 5;
      const m = Math.random();
      const c = c1.clone().lerp(c2, m*0.6);
      col[i*3]=c.r; col[i*3+1]=c.g; col[i*3+2]=c.b;
      size[i] = Math.random()*0.06+0.02;
    }
    geom.setAttribute('position', new THREE.BufferAttribute(pos,3));
    geom.setAttribute('color',    new THREE.BufferAttribute(col,3));
    geom.setAttribute('aSize',    new THREE.BufferAttribute(size,1));

    const mat = new THREE.PointsMaterial({
      size: 0.08, vertexColors:true, transparent:true, opacity:.75,
      depthWrite:false, blending: THREE.AdditiveBlending
    });
    particles = new THREE.Points(geom, mat);
    scene.add(particles);
  }

  /* --------------------------- SCENE 0 — DNA HELIX --------------------------- */
  function buildDNA(){
    dnaGroup = new THREE.Group();
    scene.add(dnaGroup);

    const turns = 5;
    const points = 200;
    const radius = 1.6;
    const height = 12;

    // Two backbones (tubes)
    const path1 = new THREE.CatmullRomCurve3(
      Array.from({length:points}, (_,i)=>{
        const t = i/(points-1);
        const y = (t-.5)*height;
        const a = t*Math.PI*2*turns;
        return new THREE.Vector3(Math.cos(a)*radius, y, Math.sin(a)*radius);
      })
    );
    const path2 = new THREE.CatmullRomCurve3(
      Array.from({length:points}, (_,i)=>{
        const t = i/(points-1);
        const y = (t-.5)*height;
        const a = t*Math.PI*2*turns + Math.PI;
        return new THREE.Vector3(Math.cos(a)*radius, y, Math.sin(a)*radius);
      })
    );
    const tubeMat1 = new THREE.MeshStandardMaterial({ color:PALETTE.mint, roughness:.3, metalness:.4, emissive:PALETTE.teal, emissiveIntensity:.2 });
    const tubeMat2 = new THREE.MeshStandardMaterial({ color:PALETTE.peach, roughness:.3, metalness:.4, emissive:0x552211, emissiveIntensity:.15 });
    dnaGroup.add(new THREE.Mesh(new THREE.TubeGeometry(path1, 400, 0.08, 8, false), tubeMat1));
    dnaGroup.add(new THREE.Mesh(new THREE.TubeGeometry(path2, 400, 0.08, 8, false), tubeMat2));

    // Rungs
    const rungCount = 34;
    const rungGeom = new THREE.CylinderGeometry(0.04, 0.04, 1, 6);
    for(let i=0;i<rungCount;i++){
      const t = i/(rungCount-1);
      const y = (t-.5)*height;
      const a = t*Math.PI*2*turns;
      const p1 = new THREE.Vector3(Math.cos(a)*radius, y, Math.sin(a)*radius);
      const p2 = new THREE.Vector3(Math.cos(a+Math.PI)*radius, y, Math.sin(a+Math.PI)*radius);
      const mid = p1.clone().add(p2).multiplyScalar(.5);
      const dir = p2.clone().sub(p1);
      const len = dir.length();
      const rung = new THREE.Mesh(rungGeom, new THREE.MeshStandardMaterial({
        color: i%2? PALETTE.gold : PALETTE.mint, emissive: i%2? 0x554400 : 0x114422,
        emissiveIntensity:.4, roughness:.4, metalness:.3
      }));
      rung.position.copy(mid);
      rung.scale.y = len;
      rung.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0), dir.clone().normalize());
      dnaGroup.add(rung);
    }
    dnaGroup.position.set(4.5, 0, 0);
  }

  /* --------------------------- SCENE 1 — PLATE + ORBITING FOODS --------------------------- */
  function buildPlate(){
    plateGroup = new THREE.Group();
    scene.add(plateGroup);

    // Plate — ring + inner disc
    const plate = new THREE.Mesh(
      new THREE.CylinderGeometry(2.6, 2.6, 0.08, 64),
      new THREE.MeshStandardMaterial({ color: PALETTE.cream, roughness:.5, metalness:.2 })
    );
    plateGroup.add(plate);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(2.6, 0.12, 20, 80),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness:.4, metalness:.3 })
    );
    ring.rotation.x = Math.PI/2;
    plateGroup.add(ring);

    // Segments of "food" on the plate: veg (green), grain (peach), protein (berry), fruit (gold)
    const segments = [
      { color: PALETTE.leaf,  a0:0,        a1:Math.PI/2 },
      { color: PALETTE.peach, a0:Math.PI/2, a1:Math.PI },
      { color: PALETTE.berry, a0:Math.PI,   a1:3*Math.PI/2 },
      { color: PALETTE.gold,  a0:3*Math.PI/2, a1:Math.PI*2 }
    ];
    segments.forEach(s=>{
      const shape = new THREE.Shape();
      shape.moveTo(0,0);
      shape.absarc(0,0,2.35,s.a0,s.a1,false);
      shape.lineTo(0,0);
      const g = new THREE.ExtrudeGeometry(shape, { depth:0.25, bevelEnabled:true, bevelSize:0.05, bevelThickness:0.05, bevelSegments:2 });
      g.rotateX(-Math.PI/2);
      const m = new THREE.MeshStandardMaterial({ color:s.color, roughness:.5, metalness:.15 });
      const mesh = new THREE.Mesh(g, m);
      mesh.position.y = 0.05;
      plateGroup.add(mesh);
    });

    // Orbiting "foods" (little spheres of different colors)
    const foodPalette = [PALETTE.leaf, PALETTE.gold, PALETTE.peach, PALETTE.berry, PALETTE.mint, PALETTE.red];
    for(let i=0;i<18;i++){
      const r = 3.4 + Math.random()*1.4;
      const color = foodPalette[i%foodPalette.length];
      const isBerry = Math.random() > 0.6;
      let geom;
      if(isBerry){
        geom = new THREE.IcosahedronGeometry(0.22 + Math.random()*0.12, 0);
      } else {
        geom = new THREE.SphereGeometry(0.28 + Math.random()*0.12, 16, 12);
      }
      const mesh = new THREE.Mesh(geom, new THREE.MeshStandardMaterial({
        color, roughness:.4, metalness:.2, emissive:color, emissiveIntensity:.06
      }));
      const a = (i/18)*Math.PI*2;
      mesh.userData = { a, r, yOff: (Math.random()-.5)*0.6, speed: 0.3 + Math.random()*0.5 };
      mesh.position.set(Math.cos(a)*r, mesh.userData.yOff, Math.sin(a)*r);
      plateGroup.add(mesh);
      orbitFoods.push(mesh);
    }

    plateGroup.rotation.x = -0.35;
    plateGroup.position.set(0, 0, 0);
    plateGroup.visible = false;
  }

  /* --------------------------- SCENE 2 — HUMAN + RINGS --------------------------- */
  function buildBody(){
    bodyGroup = new THREE.Group();
    scene.add(bodyGroup);

    const mat = new THREE.MeshStandardMaterial({
      color: PALETTE.mint, roughness:.35, metalness:.4,
      emissive: PALETTE.teal, emissiveIntensity:.15, transparent:true, opacity:.9
    });
    // Head
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.55, 32, 24), mat);
    head.position.y = 3.1; bodyGroup.add(head);
    // Neck
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.18,0.22,0.35,16), mat);
    neck.position.y = 2.65; bodyGroup.add(neck);
    // Torso — capsule-ish (two spheres + cylinder)
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.6, 1.9, 24), mat);
    torso.position.y = 1.55; bodyGroup.add(torso);
    const shoulders = new THREE.Mesh(new THREE.SphereGeometry(0.82,24,18), mat);
    shoulders.position.y = 2.35; shoulders.scale.set(1,.55,1); bodyGroup.add(shoulders);
    const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.65,24,18), mat);
    pelvis.position.y = 0.65; pelvis.scale.set(1,.6,1); bodyGroup.add(pelvis);
    // Arms
    [-1,1].forEach(s=>{
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.16,0.14,1.9,14), mat);
      arm.position.set(s*0.95, 1.55, 0); arm.rotation.z = s*0.12;
      bodyGroup.add(arm);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.18,16,12), mat);
      hand.position.set(s*1.15, 0.55, 0); bodyGroup.add(hand);
    });
    // Legs
    [-1,1].forEach(s=>{
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.22,0.18,2.2,14), mat);
      leg.position.set(s*0.28, -0.6, 0);
      bodyGroup.add(leg);
      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.22,14,10), mat);
      foot.position.set(s*0.28, -1.75, 0.12); foot.scale.set(1,.5,1.4);
      bodyGroup.add(foot);
    });

    // Concentric rings (energy / wellness aura)
    for(let i=0;i<5;i++){
      const r = 2.2 + i*0.55;
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(r, 0.02, 8, 100),
        new THREE.MeshBasicMaterial({ color: i%2? PALETTE.peach : PALETTE.mint, transparent:true, opacity:.5 - i*0.06 })
      );
      ring.rotation.x = Math.PI/2 + (i*0.08);
      ring.userData = { baseR: r, i };
      bodyGroup.add(ring);
    }

    bodyGroup.scale.setScalar(1.15);
    bodyGroup.position.set(-4.5, -0.4, 0);
    bodyGroup.visible = false;
  }

  /* --------------------------- SCENE 3 — HEART --------------------------- */
  function buildHeart(){
    const heartGroup = new THREE.Group();
    scene.add(heartGroup);

    // Build a heart shape and extrude it
    const x = 0, y = 0;
    const heartShape = new THREE.Shape();
    heartShape.moveTo(x + 0, y + 0.5);
    heartShape.bezierCurveTo(x + 0,     y + 0.5,  x - 0.5, y + 1.2,  x - 1.2, y + 1.2);
    heartShape.bezierCurveTo(x - 2.3,   y + 1.2,  x - 2.3, y - 0.2,  x - 2.3, y - 0.2);
    heartShape.bezierCurveTo(x - 2.3,   y - 1.1,  x - 1.2, y - 1.85, x + 0,   y - 2.65);
    heartShape.bezierCurveTo(x + 1.2,   y - 1.85, x + 2.3, y - 1.1,  x + 2.3, y - 0.2);
    heartShape.bezierCurveTo(x + 2.3,   y - 0.2,  x + 2.3, y + 1.2,  x + 1.2, y + 1.2);
    heartShape.bezierCurveTo(x + 0.55,  y + 1.2,  x + 0,   y + 0.5,  x + 0,   y + 0.5);

    const extrudeSettings = { depth: 0.8, bevelEnabled:true, bevelSegments:4, steps:2, bevelSize:0.18, bevelThickness:0.18 };
    const heartGeom = new THREE.ExtrudeGeometry(heartShape, extrudeSettings);
    heartGeom.rotateZ(Math.PI);
    heartGeom.center();
    heartMesh = new THREE.Mesh(heartGeom, new THREE.MeshStandardMaterial({
      color: PALETTE.red, roughness:.35, metalness:.25,
      emissive: 0x330008, emissiveIntensity:.25
    }));
    heartGroup.add(heartMesh);

    // Inner glow wireframe copy
    heartInner = new THREE.Mesh(heartGeom, new THREE.MeshBasicMaterial({
      color: PALETTE.mint, wireframe:true, transparent:true, opacity:.35
    }));
    heartInner.scale.multiplyScalar(1.02);
    heartGroup.add(heartInner);

    heartGroup.scale.setScalar(1.1);
    heartGroup.position.set(0, 0, 0);
    heartGroup.visible = false;
    groups.heart = heartGroup;
  }

  /* --------------------------- SCENE 4 — ECG LINE --------------------------- */
  function buildECG(){
    const N = 300;
    const positions = new Float32Array(N*3);
    // A repeating ECG waveform
    for(let i=0;i<N;i++){
      const t = i/(N-1);
      const x = (t-.5)*14;
      const cycles = 4;
      const p = (t*cycles) % 1;   // 0..1 per cycle
      let y = 0;
      if(p < 0.15)      y = 0;
      else if(p < 0.20) y = 0.15;              // P
      else if(p < 0.25) y = 0;
      else if(p < 0.28) y = -0.25;             // Q
      else if(p < 0.32) y = 2.0;               // R spike
      else if(p < 0.36) y = -0.9;              // S
      else if(p < 0.55) y = 0;
      else if(p < 0.65) y = 0.35;              // T
      else              y = 0;
      positions[i*3]   = x;
      positions[i*3+1] = y*0.7;
      positions[i*3+2] = 0;
    }
    ecgGeom = new THREE.BufferGeometry();
    ecgGeom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    ecgGeom.setDrawRange(0, 0); // start hidden — reveal on scroll
    const mat = new THREE.LineBasicMaterial({ color: PALETTE.mint, linewidth:2, transparent:true, opacity:.95 });
    ecgLine = new THREE.Line(ecgGeom, mat);
    ecgLine.position.set(0, 0, 0);
    ecgLine.visible = false;
    scene.add(ecgLine);
  }

  /* --------------------------- RESIZE --------------------------- */
  HealthScene.resize = function(){
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    if(composerSize.w === w && composerSize.h === h) return;
    composerSize.w = w; composerSize.h = h;
    renderer.setSize(w, h, false);
    camera.aspect = w/h;
    camera.updateProjectionMatrix();
  };

  /* --------------------------- SCROLL DRIVER ---------------------------
     Progress: 0..1 across the whole page. We divide into 5 chapters. */
  HealthScene.update = function(p){
    currentProgress = p;
  };

  /* --------------------------- PER-FRAME TICK --------------------------- */
  HealthScene.tick = function(){
    const dt = clock.getDelta();
    const t = clock.elapsedTime;
    const p = currentProgress;

    // Chapters
    const chapters = 5;
    const local = i => THREE.MathUtils.clamp((p - i/chapters) / (1/chapters), 0, 1);
    const active = i => (p >= (i-0.05)/chapters) && (p <= (i+1.05)/chapters);
    const c0 = local(0), c1 = local(1), c2 = local(2), c3 = local(3), c4 = local(4);

    // Global particle drift + camera parallax
    if(particles){
      particles.rotation.y = t * 0.02 + p * 0.6;
      particles.rotation.x = Math.sin(t*0.05)*0.05;
      particles.position.z = -3 + Math.sin(t*0.2)*0.5;
    }
    camera.position.x = Math.sin(t*0.15)*0.3;
    camera.position.y = -p*1.2 + Math.sin(t*0.2)*0.15;
    camera.lookAt(0, camera.position.y*0.5, 0);

    /* ----- Scene 0 DNA ----- */
    if(dnaGroup){
      const visible = p < 0.28;
      dnaGroup.visible = visible;
      if(visible){
        dnaGroup.rotation.y = t*0.5 + c0*Math.PI*0.5;
        dnaGroup.rotation.x = -0.15 + c0*0.1;
        // slide out to left as we leave
        dnaGroup.position.x = 4.5 - c0*0.5 - Math.max(0,(p-0.15)/0.13)*6;
        dnaGroup.position.z = -c0*1.5;
      }
    }

    /* ----- Scene 1 Plate + orbits ----- */
    if(plateGroup){
      const show = p > 0.16 && p < 0.48;
      plateGroup.visible = show;
      if(show){
        // enter from below, settle center, exit up
        const enter = THREE.MathUtils.smoothstep(p, 0.16, 0.24);
        const exit  = THREE.MathUtils.smoothstep(p, 0.40, 0.48);
        plateGroup.position.y = -6*(1-enter) + exit*6;
        plateGroup.rotation.y = t*0.4 + c1*Math.PI;
        plateGroup.rotation.x = -0.35 + Math.sin(t*0.4)*0.05;
        plateGroup.position.z = -c1*0.5;
        // foods orbit
        orbitFoods.forEach((m,idx)=>{
          m.userData.a += dt * m.userData.speed;
          const a = m.userData.a;
          m.position.x = Math.cos(a)*m.userData.r;
          m.position.z = Math.sin(a)*m.userData.r;
          m.position.y = m.userData.yOff + Math.sin(t*1.4 + idx)*0.15;
          m.rotation.x += dt*0.5; m.rotation.y += dt*0.7;
        });
      }
    }

    /* ----- Scene 2 Body ----- */
    if(bodyGroup){
      const show = p > 0.36 && p < 0.66;
      bodyGroup.visible = show;
      if(show){
        const enter = THREE.MathUtils.smoothstep(p, 0.36, 0.46);
        const exit  = THREE.MathUtils.smoothstep(p, 0.58, 0.66);
        bodyGroup.position.x = -4.5 + (1-enter)*(-4) + exit*4;
        bodyGroup.position.y = -0.4 + Math.sin(t*0.9)*0.08;
        bodyGroup.rotation.y = t*0.3 + c2*Math.PI*0.6;
        // pulse the rings
        bodyGroup.children.forEach(ch=>{
          if(ch.userData && typeof ch.userData.baseR === 'number'){
            const i = ch.userData.i;
            const pulse = 1 + Math.sin(t*2 + i*0.7)*0.05;
            ch.scale.setScalar(pulse);
            ch.material.opacity = (0.55 - i*0.06) * (0.6 + Math.sin(t*1.2 + i)*0.4);
          }
        });
      }
    }

    /* ----- Scene 3 Heart ----- */
    if(groups.heart){
      const show = p > 0.56 && p < 0.86;
      groups.heart.visible = show;
      if(show){
        const enter = THREE.MathUtils.smoothstep(p, 0.56, 0.66);
        const exit  = THREE.MathUtils.smoothstep(p, 0.78, 0.86);
        groups.heart.position.y = 8*(1-enter) - exit*8;
        groups.heart.rotation.y = t*0.6 + c3*Math.PI*0.5;
        groups.heart.rotation.z = Math.sin(t*0.5)*0.08;
        // heart beat: two quick pumps then rest, ~1s cycle
        const beatT = (t*1.4) % 1;
        let beat = 1;
        if(beatT < 0.08) beat = 1 + beatT*2.4;
        else if(beatT < 0.16) beat = 1.19 - (beatT-0.08)*2.4;
        else if(beatT < 0.24) beat = 1 + (beatT-0.16)*1.8;
        else if(beatT < 0.32) beat = 1.14 - (beatT-0.24)*1.8;
        else beat = 1;
        groups.heart.scale.setScalar(1.1 * beat);
        // Sync emissive
        if(heartMesh) heartMesh.material.emissiveIntensity = 0.25 + (beat-1)*3;
      }
    }

    /* ----- Scene 4 ECG ----- */
    if(ecgLine){
      const show = p > 0.78;
      ecgLine.visible = show;
      if(show){
        const local4 = THREE.MathUtils.clamp((p - 0.78)/0.22, 0, 1);
        const total = ecgGeom.attributes.position.count;
        // Draw progressively, then loop the tail
        const drawCount = Math.max(2, Math.floor(local4 * total));
        ecgGeom.setDrawRange(0, drawCount);
        // Drift horizontally when fully drawn
        ecgLine.position.x = -local4*0.5;
        ecgLine.position.y = 0;
        // Subtle vertical pulse
        ecgLine.material.opacity = 0.4 + local4*0.6;
      }
    }

    renderer.render(scene, camera);
  };

  window.HealthScene = HealthScene;
})();
