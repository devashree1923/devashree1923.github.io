(() => {
  "use strict";

  const DATA = window.PORTFOLIO_DATA;
  const $ = (selector) => document.querySelector(selector);
  const byId = (id) => document.getElementById(id);
  const locations = DATA.locations;
  const locationById = Object.fromEntries(locations.map((location) => [location.id, location]));
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const compact = window.matchMedia("(max-width: 700px)").matches || reducedMotion;
  const keys = Object.create(null);
  const discovered = new Set(["home"]);
  let THREE;
  let renderer;
  let scene;
  let camera;
  let player;
  let samuraiSword;
  let slashSequence = null;
  let slashEffect = null;
  let slashEffectStarted = 0;
  let questBarrierMesh = null;
  let questUnlocked = false;
  let clock;
  let markerObjects = [];
  let clouds = [];
  const landmarksLoaded = new Set();
  let particles;
  let particlePositions;
  let currentNearby = null;
  let started = false;
  let orbitYaw = 0;
  let cameraDistance = compact ? 13 : 15;
  let toastTimer;
  let introTime = 0;
  let travel = null;
  let pointerStart = null;
  let focusReturn = null;

  try {
    const stored = JSON.parse(localStorage.getItem("devashree-world-discoveries") || "[]");
    if (Array.isArray(stored)) stored.forEach((id) => locationById[id] && discovered.add(id));
    questUnlocked = localStorage.getItem("devashree-quest-seal-open") === "true";
  } catch (_) { /* Private browsing can disable local storage. */ }

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (character) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;"
    })[character]);
  }

  function setLoading(progress, message) {
    byId("loadingText").textContent = message;
    byId("loadingFill").style.width = Math.max(0, Math.min(100, progress)) + "%";
  }

  function updateProgress() {
    const count = discovered.size;
    byId("progressText").innerHTML = String(count).padStart(2, "0") + " <i>/ 06</i>";
    byId("progressFill").style.width = (count / locations.length * 100) + "%";
    const remaining = locations.find((location) => !discovered.has(location.id));
    byId("questStatus").textContent = remaining ? "Next: " + remaining.label : "All sections viewed";
    byId("mapNodes").innerHTML = locations.map((location) => {
      const left = Math.max(15, Math.min(85, 50 + location.position[0] / 44 * 70));
      const top = Math.max(13, Math.min(88, 50 + location.position[1] / 47 * 75));
      return '<button class="map-node ' + (discovered.has(location.id) ? "is-found" : "") + '" style="left:' + left + '%;top:' + top + '%" data-action="visit" data-id="' + escapeHtml(location.id) + '" aria-label="Travel to ' + escapeHtml(location.title) + '">' +
      '<span class="map-node-mark">' + escapeHtml(location.glyph) + '</span><span><strong>' + escapeHtml(location.label) + '</strong><small>' +
      (location.id === "projects" && !questUnlocked ? "Access sealed" : discovered.has(location.id) ? "Viewed" : "Available") + '</small></span></button>';
    }).join("");
  }

  function showToast(message) {
    const toast = byId("toast");
    toast.textContent = message;
    toast.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("is-visible"), 2300);
  }

  function markDiscovered(id) {
    const location = locationById[id];
    if (!location) return;
    const fresh = !discovered.has(id);
    discovered.add(id);
    try { localStorage.setItem("devashree-world-discoveries", JSON.stringify([...discovered])); } catch (_) { /* Keep the session usable without storage. */ }
    updateProgress();
    if (fresh) showToast("SECTION VIEWED · " + location.title.toUpperCase());
  }

  function sectionHeading(label) {
    return '<h3 class="section-heading">' + escapeHtml(label) + '</h3>';
  }

  function tagRow(items) {
    if (!items || !items.length) return "";
    return '<div class="tag-row">' + items.map((item) => '<span class="tag">' + escapeHtml(item) + '</span>').join("") + '</div>';
  }

  function experienceMarkup() {
    return DATA.experience.map((record) =>
      '<article class="record-card"><span class="record-meta">' + escapeHtml(record.role) + ' · ' + escapeHtml(record.timeline) + '</span>' +
      '<h3>' + escapeHtml(record.company) + '</h3><p>' + escapeHtml(record.summary) + '</p>' +
      '<ul>' + record.contributions.map((item) => '<li>' + escapeHtml(item) + '</li>').join("") + '</ul>' + tagRow(record.technologies) + '</article>'
    ).join("");
  }

  function projectMarkup() {
    return DATA.projects.map((project) => {
      const hasDetails = Boolean(project.description || project.problem || (project.contributions && project.contributions.length));
      const links = [
        project.github ? '<a href="' + escapeHtml(project.github) + '" target="_blank" rel="noopener">GitHub ↗</a>' : "",
        project.demo ? '<a href="' + escapeHtml(project.demo) + '" target="_blank" rel="noopener">Live demo ↗</a>' : ""
      ].filter(Boolean).join("");
      return '<article class="project-card"><span class="record-meta">' + escapeHtml(project.category) + '</span><h3>' + escapeHtml(project.title) + '</h3>' +
        (project.description ? '<p>' + escapeHtml(project.description) + '</p>' : '<p class="empty-note">Project summary has not been added yet.</p>') +
        (project.problem ? '<p><strong>Problem:</strong> ' + escapeHtml(project.problem) + '</p>' : "") +
        (project.contributions && project.contributions.length ? '<ul>' + project.contributions.map((item) => '<li>' + escapeHtml(item) + '</li>').join("") + '</ul>' : "") +
        tagRow(project.technologies) + (links ? '<div class="contact-links">' + links + '</div>' : "") + '</article>';
    }).join("");
  }

  function contentFor(id) {
    if (id === "home") {
      return '<p class="content-kicker">WORLD 01 · HOME</p><h2 id="contentTitle">' + escapeHtml(DATA.profile.name) + '</h2>' +
        '<p class="content-lead">' + escapeHtml(DATA.profile.statement) + '</p><div class="fact-grid">' +
        '<article class="fact-card"><small>Current role</small><strong>Software Developer · BNY</strong></article>' +
        '<article class="fact-card"><small>Starting point</small><strong>VIT Chennai · Computer Science</strong></article></div>' +
        '<div class="contact-links"><button class="button button-primary" data-action="visit" data-id="origin">About & education ↗</button>' +
        '<a href="' + escapeHtml(DATA.profile.resume) + '" target="_blank" rel="noopener">Open resume ↗</a></div>';
    }
    if (id === "origin") {
      const education = DATA.education;
      return '<p class="content-kicker">WORLD 02 · ABOUT & EDUCATION</p><h2 id="contentTitle">About & Education</h2>' +
        '<p class="content-lead">A foundation in computer science, with a focus on intelligent systems and the engineering beneath them.</p>' +
        '<div class="fact-grid"><article class="fact-card"><small>Education</small><strong>' + escapeHtml(education.degree) + '</strong><p>' + escapeHtml(education.focus) + '</p></article>' +
        '<article class="fact-card"><small>Institution</small><strong>' + escapeHtml(education.institution) + '</strong><p>' + escapeHtml(education.cgpa) + '</p></article></div>' +
        sectionHeading("Areas of curiosity") + tagRow(education.interests);
    }
    if (id === "career") {
      return '<p class="content-kicker">WORLD 03 · EXPERIENCE</p><h2 id="contentTitle">Experience</h2>' +
        '<p class="content-lead">Teams, systems, and services built across financial technology, developer tools, aviation, and research.</p>' +
        '<div class="record-list">' + experienceMarkup() + '</div>';
    }
    if (id === "projects") {
      return '<p class="content-kicker">WORLD 04 · PROJECTS</p><h2 id="contentTitle">Projects</h2>' +
        '<p class="content-lead">Selected research and software work across surgical video summarization, medical-image classification, e-commerce price comparison, and nutrition management. Links are shown when available.</p><div class="project-list">' + projectMarkup() + '</div>';
    }
    if (id === "skills") {
      return '<p class="content-kicker">WORLD 05 · SKILLS & ACHIEVEMENTS</p><h2 id="contentTitle">Skills & Achievements</h2>' +
        '<p class="content-lead">A growing toolkit across programming, backend systems, infrastructure, analytics, and intelligent applications.</p>' +
        '<div class="skill-grid">' + DATA.skills.map((group) => '<article class="skill-card"><h3>' + escapeHtml(group.category) + '</h3><p>' + group.items.map(escapeHtml).join(" · ") + '</p></article>').join("") + '</div>' +
        sectionHeading("Milestones") + '<div class="achievement-row">' + DATA.achievements.map((item) => '<span class="achievement">' + escapeHtml(item) + '</span>').join("") + '</div>';
    }
    if (id === "contact") {
      return '<p class="content-kicker">WORLD 06 · CONTACT</p><h2 id="contentTitle">Let’s build something meaningful.</h2>' +
        '<p class="content-lead">Have an opportunity, a project idea, or just want to say hello? I’d be happy to hear from you.</p>' +
        '<div class="contact-links"><a href="mailto:' + escapeHtml(DATA.profile.email) + '">Email Devashree ↗</a>' +
        '<a href="' + escapeHtml(DATA.profile.linkedin) + '" target="_blank" rel="noopener">LinkedIn ↗</a>' +
        '<a href="' + escapeHtml(DATA.profile.github) + '" target="_blank" rel="noopener">GitHub ↗</a>' +
        '<a href="' + escapeHtml(DATA.profile.resume) + '" target="_blank" rel="noopener">Resume ↗</a></div>' +
        '<p class="content-lead">' + escapeHtml(DATA.profile.email) + '</p>';
    }
    return "";
  }

  function openContent(id) {
    if (!locationById[id]) return;
    closeDialog("mapDialog");
    markDiscovered(id);
    byId("contentBody").innerHTML = contentFor(id);
    byId("contentDialog").hidden = false;
    focusReturn = document.activeElement;
    byId("contentDialog").querySelector(".close-button").focus();
  }

  function closeDialog(id) {
    const dialog = byId(id);
    if (dialog) dialog.hidden = true;
    if (focusReturn && !byId("contentDialog").hidden && !byId("mapDialog").hidden) return;
    if (focusReturn && (id === "contentDialog" || id === "mapDialog")) {
      focusReturn.focus?.();
      focusReturn = null;
    }
  }

  function openMap() {
    updateProgress();
    byId("mapDialog").hidden = false;
    focusReturn = document.activeElement;
    byId("mapDialog").querySelector(".close-button").focus();
  }

  function openQuests() {
    const sectionDetails = {
      home: "Introduction, current role, and professional focus",
      origin: "Education, CGPA, and areas of interest",
      career: "Experience, technical contributions, and impact",
      projects: "Research and selected project summaries",
      skills: "Technical skills and achievements",
      contact: "Email and professional profile links"
    };
    const questRows = locations.map((location) => {
      const found = discovered.has(location.id);
      const sealed = location.id === "projects" && !questUnlocked;
      const status = sealed ? "PROJECTS · ACCESS SEALED" : found ? "SECTION VIEWED" : "SECTION AVAILABLE";
      const detail = sectionDetails[location.id] || "Portfolio details";
      const description = sealed ? "Approach the Projects marker and use the sword to open this section." : found ? detail + "." : detail + ". Select to view this section.";
      const action = sealed ? "Go to Projects ↗" : found ? "Open section ↗" : "View section ↗";
      return '<article class="record-card"><span class="record-meta">' + status + '</span>' +
        '<h3>' + escapeHtml(location.title) + '</h3><p>' + description + '</p>' +
        '<div class="contact-links"><button data-action="visit" data-id="' + escapeHtml(location.id) + '">' + action + '</button></div></article>';
    }).join("");
    byId("contentBody").innerHTML = '<p class="content-kicker">PORTFOLIO SECTIONS · ' + String(discovered.size).padStart(2, "0") + ' / 06 VIEWED</p><h2 id="contentTitle">Portfolio sections</h2>' +
      '<p class="content-lead">Choose a section directly, or explore the world to reach it.</p><div class="record-list">' + questRows + '</div>' +
      '<div class="empty-note">Controls: WASD or arrow keys to walk · drag to look · press E near a section to open it · at Projects, use E to strike the seal.</div>';
    byId("contentDialog").hidden = false;
    focusReturn = document.activeElement;
    byId("contentDialog").querySelector(".close-button").focus();
  }

  function openSkills() { openContent("skills"); }

  function dismissWelcome() {
    started = true;
    byId("welcome").classList.add("is-dismissed");
    byId("lookHint").classList.remove("is-hidden");
  }

  function nearestLocation() {
    if (!player) return null;
    let nearest = null;
    let minDistance = Infinity;
    for (const location of locations) {
      const dx = player.position.x - location.position[0];
      const dz = player.position.z - location.position[1];
      const distance = Math.hypot(dx, dz);
      if (distance < minDistance) { minDistance = distance; nearest = { location, distance }; }
    }
    return nearest && nearest.distance <= 6.5 ? nearest : null;
  }

  function interact() {
    const near = nearestLocation();
    if (!near) return;
    if (slashSequence) return;
    dismissWelcome();
    if (near.location.id === "projects" && !questUnlocked) {
      unlockQuest();
      return;
    }
    openContent(near.location.id);
  }

  function unlockQuest() {
    if (!player || slashSequence) return;
    if (questUnlocked) { openContent("projects"); return; }
    const target = locationById.projects;
    const dx = target.position[0] - player.position.x;
    const dz = target.position[1] - player.position.z;
    player.rotation.y = Math.atan2(dx, dz);
    slashSequence = { startedAt: performance.now(), duration: reducedMotion ? 420 : 920, barrierHit: false, opened: false };
    showToast("PROJECTS ACCESS SEALED · STRIKE TO UNLOCK");
  }

  function travelTo(id) {
    const location = locationById[id];
    if (!location || !player) return;
    dismissWelcome();
    const [x, z] = location.position;
    const dx = player.position.x - x;
    const dz = player.position.z - z;
    const angle = Math.atan2(dx, dz);
    const offset = location.radius * .61;
    travel = {
      fromX: player.position.x,
      fromZ: player.position.z,
      toX: x + Math.sin(angle || .8) * offset,
      toZ: z + Math.cos(angle || .8) * offset,
      faceYaw: Math.atan2(x - (x + Math.sin(angle || .8) * offset), z - (z + Math.cos(angle || .8) * offset)),
      startedAt: performance.now(),
      duration: reducedMotion ? 180 : 880 + Math.min(950, Math.hypot(player.position.x - x, player.position.z - z) * 12)
    };
    orbitYaw = angle + Math.PI;
    markerObjects.forEach((marker) => { if (marker.userData.locationId === id) marker.userData.visited = true; });
  }

  function visit(id) {
    closeDialog("mapDialog");
    closeDialog("contentDialog");
    if (id === "projects" && !questUnlocked && player) {
      travelTo(id);
      showToast("PROJECTS SEALED · PRESS E TO OPEN");
      return;
    }
    travelTo(id);
    openContent(id);
  }

  function handleAction(event) {
    const button = event.target.closest("[data-action]");
    if (!button) return;
    const action = button.dataset.action;
    if (action === "map") openMap();
    else if (action === "quests") openQuests();
    else if (action === "inventory") openSkills();
    else if (action === "projects-direct") openContent("projects");
    else if (action === "close") {
      const overlay = button.closest(".overlay");
      if (overlay) closeDialog(overlay.id);
    } else if (action === "interact") interact();
    else if (action === "visit") visit(button.dataset.id);
  }

  document.addEventListener("click", handleAction);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeDialog("contentDialog");
      closeDialog("mapDialog");
      return;
    }
    if (event.target.matches("input, textarea, select")) return;
    const key = event.key.toLowerCase();
    if (key === "e") interact();
    else if (key === "m") openMap();
    else if (key === "q") openQuests();
    else if (key === "i") openSkills();
    else if (key === "w" || key === "arrowup") { keys.forward = true; event.preventDefault(); }
    else if (key === "s" || key === "arrowdown") { keys.back = true; event.preventDefault(); }
    else if (key === "a" || key === "arrowleft") { keys.left = true; event.preventDefault(); }
    else if (key === "d" || key === "arrowright") { keys.right = true; event.preventDefault(); }
  });
  document.addEventListener("keyup", (event) => {
    const key = event.key.toLowerCase();
    if (key === "w" || key === "arrowup") keys.forward = false;
    else if (key === "s" || key === "arrowdown") keys.back = false;
    else if (key === "a" || key === "arrowleft") keys.left = false;
    else if (key === "d" || key === "arrowright") keys.right = false;
  });
  window.addEventListener("blur", () => Object.keys(keys).forEach((key) => { keys[key] = false; }));

  byId("startButton").addEventListener("click", dismissWelcome);
  document.querySelectorAll("[data-move]").forEach((button) => {
    const key = button.dataset.move;
    const release = (event) => { event.preventDefault(); keys[key] = false; };
    button.addEventListener("pointerdown", (event) => { event.preventDefault(); keys[key] = true; button.setPointerCapture(event.pointerId); });
    button.addEventListener("pointerup", release);
    button.addEventListener("pointercancel", release);
    button.addEventListener("lostpointercapture", release);
  });

  function makeGroundTexture(baseColor, seed) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 256;
    const context = canvas.getContext("2d");
    context.fillStyle = baseColor;
    context.fillRect(0, 0, 256, 256);
    let state = seed * 9301 + 49297;
    const random = () => { state = (state * 233280 + 12345) % 2147483647; return state / 2147483647; };
    for (let index = 0; index < 1150; index++) {
      const light = random() > .53;
      context.fillStyle = light ? "rgba(230,238,212,.10)" : "rgba(24,47,39,.12)";
      const size = 1 + random() * 3.5;
      context.beginPath();
      context.ellipse(random() * 256, random() * 256, size * 1.7, size, random() * 3, 0, Math.PI * 2);
      context.fill();
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(2.4, 2.4);
    texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    return texture;
  }

  function heightOnIsland(location, x, z) {
    const localX = x - location.position[0];
    const localZ = z - location.position[1];
    const edge = Math.min(1, Math.hypot(localX, localZ) / location.radius);
    const seed = location.number.charCodeAt(1) * .13;
    return .62 + Math.sin(localX * .53 + seed) * .13 + Math.cos(localZ * .39 - seed) * .12 - Math.pow(edge, 5) * .48;
  }

  function makeTerrain(location) {
    const radius = location.radius;
    const resolution = compact ? 32 : 46;
    const positions = [];
    const uvs = [];
    const addTriangle = (a, b, c) => {
      const cx = (a[0] + b[0] + c[0]) / 3;
      const cz = (a[2] + b[2] + c[2]) / 3;
      if (Math.hypot(cx, cz) > radius) return;
      for (const point of [a, b, c]) {
        positions.push(point[0] + location.position[0], point[1], point[2] + location.position[1]);
        uvs.push(point[0] / (radius * 2) + .5, point[2] / (radius * 2) + .5);
      }
    };
    for (let row = 0; row < resolution; row++) {
      for (let col = 0; col < resolution; col++) {
        const x0 = (col / resolution * 2 - 1) * radius;
        const x1 = ((col + 1) / resolution * 2 - 1) * radius;
        const z0 = (row / resolution * 2 - 1) * radius;
        const z1 = ((row + 1) / resolution * 2 - 1) * radius;
        const vertex = (x, z) => {
          const edge = Math.min(1, Math.hypot(x, z) / radius);
          const seed = location.number.charCodeAt(1) * .13;
          return [x, .62 + Math.sin(x * .53 + seed) * .13 + Math.cos(z * .39 - seed) * .12 - Math.pow(edge, 5) * .48, z];
        };
        const a = vertex(x0, z0), b = vertex(x1, z0), c = vertex(x0, z1), d = vertex(x1, z1);
        addTriangle(a, c, b); addTriangle(b, c, d);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geometry.computeVertexNormals();
    return geometry;
  }

  function material(color, roughness = .86, extra = {}) {
    return new THREE.MeshStandardMaterial({ color, roughness, ...extra });
  }

  function addMesh(geometry, mat, x, y, z, parent = scene) {
    const mesh = new THREE.Mesh(geometry, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  function addIsland(location, index) {
    const [x, z] = location.position;
    const rockMaterial = material("#514f47", .98);
    const strata = new THREE.CylinderGeometry(location.radius * .72, location.radius * .57, 3.5, compact ? 28 : 40, 5, false);
    const rockPositions = strata.attributes.position;
    for (let i = 0; i < rockPositions.count; i++) {
      const px = rockPositions.getX(i), pz = rockPositions.getZ(i);
      const jitter = 1 + Math.sin(px * 2.1 + index) * .045 + Math.cos(pz * 1.7 - index) * .035;
      rockPositions.setX(i, px * jitter);
      rockPositions.setZ(i, pz * jitter);
    }
    strata.computeVertexNormals();
    const rock = addMesh(strata, rockMaterial, x, -1.15, z);
    rock.material.flatShading = true;

    const ground = material("#ffffff", .96, { map: makeGroundTexture(location.color, index + 2), color: "#ffffff" });
    const top = addMesh(makeTerrain(location), ground, 0, 0, 0);
    top.receiveShadow = true;
    addMesh(new THREE.CylinderGeometry(location.radius * .9, location.radius * .58, .22, 12), material("#988c70", .95), x, -.5, z);
    addForest(location, index);
    addPath(location);
    addMarker(location);
  }

  function loadNearbyLandmarks() {
    if (!player) return;
    for (const location of locations) {
      if (landmarksLoaded.has(location.id)) continue;
      const distance = Math.hypot(player.position.x - location.position[0], player.position.z - location.position[1]);
      if (distance <= 20) {
        addLandmark(location);
        landmarksLoaded.add(location.id);
      }
    }
  }

  function addForest(location, seed) {
    const count = compact ? 13 : 23;
    const trunkMaterial = material("#564b3c", .9);
    const trunkGeometry = new THREE.CylinderGeometry(.10, .19, 1.25, 5);
    const leafGeometry = new THREE.ConeGeometry(.67, 1.55, 6, 1);
    const trunks = new THREE.InstancedMesh(trunkGeometry, trunkMaterial, count);
    const leaves = new THREE.InstancedMesh(leafGeometry, material("#ffffff", .91), count);
    const foliage = {
      home: ["#4c7157", "#618067", "#6c7460"], origin: ["#536e5a", "#78906b", "#8b9477"],
      career: ["#506b62", "#678375", "#81876b"], projects: ["#477469", "#648778", "#87936d"],
      skills: ["#566d51", "#7d9063", "#8a936c"], contact: ["#507571", "#70907c", "#8a9c82"]
    }[location.id];
    const leafColors = foliage.map((color) => new THREE.Color(color));
    const dummy = new THREE.Object3D();
    let state = seed + 81;
    const random = () => { state = (state * 16807) % 2147483647; return state / 2147483647; };
    for (let i = 0; i < count; i++) {
      const angle = random() * Math.PI * 2;
      const radius = location.radius * (.61 + random() * .24);
      const x = location.position[0] + Math.cos(angle) * radius;
      const z = location.position[1] + Math.sin(angle) * radius;
      const groundY = heightOnIsland(location, x, z);
      const scale = .68 + random() * .62;
      dummy.position.set(x, groundY + .58 * scale, z);
      dummy.rotation.set(0, random() * Math.PI, 0);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix(); trunks.setMatrixAt(i, dummy.matrix);
      dummy.position.y = groundY + 1.42 * scale;
      dummy.scale.set(scale, scale * (.82 + random() * .5), scale);
      dummy.updateMatrix();
      leaves.setMatrixAt(i, dummy.matrix);
      leaves.setColorAt(i, leafColors[Math.floor(random() * leafColors.length)]);
    }
    trunks.instanceMatrix.needsUpdate = true;
    leaves.instanceMatrix.needsUpdate = true;
    if (leaves.instanceColor) leaves.instanceColor.needsUpdate = true;
    scene.add(leaves);
    scene.add(trunks);
  }

  function addPath(location) {
    const [x, z] = location.position;
    const stoneMaterial = material("#b5a98b", .9);
    for (let step = 0; step < 5; step++) {
      const radius = 4.7 - step * .75;
      const px = x + radius;
      const pz = z + Math.sin(step * .7) * .25;
      const stone = addMesh(new THREE.CylinderGeometry(.31, .38, .12, 7), stoneMaterial, px, heightOnIsland(location, px, pz) + .08, pz);
      stone.rotation.y = step * .37;
    }
  }

  function addPillar(parent, x, y, z, height, color = "#a9a17e", radius = .16) {
    const column = addMesh(new THREE.CylinderGeometry(radius * .76, radius, height, 8), material(color, .63), x, y + height / 2, z, parent);
    addMesh(new THREE.CylinderGeometry(radius * 1.35, radius * 1.35, .13, 8), material("#c4b68d", .64), x, y + height, z, parent);
    return column;
  }

  function addLandmark(location) {
    const [x, z] = location.position;
    const stone = material("#777564", .73);
    const trim = material("#c1b18b", .58, { metalness: .12 });
    const glow = new THREE.MeshStandardMaterial({ color: "#b3dee2", emissive: "#58aeb6", emissiveIntensity: 1.2, roughness: .32, metalness: .2 });
    const pinkGlow = new THREE.MeshStandardMaterial({ color: "#e27396", emissive: "#ad466c", emissiveIntensity: .9, roughness: .36 });
    const lavenderGlow = new THREE.MeshStandardMaterial({ color: "#efcfe3", emissive: "#866282", emissiveIntensity: .72, roughness: .4 });
    const group = new THREE.Group();
    group.position.set(x, .55, z);
    scene.add(group);

    addMesh(new THREE.CylinderGeometry(3.15, 3.45, .45, 12), stone, 0, 0, 0, group);
    addMesh(new THREE.CylinderGeometry(2.75, 3.1, .18, 16), trim, 0, .29, 0, group);

    if (location.id === "home") {
      for (let i = 0; i < 6; i++) {
        const angle = i / 6 * Math.PI * 2;
        addPillar(group, Math.cos(angle) * 1.95, .39, Math.sin(angle) * 1.95, 2.25, "#a89e80", .16);
      }
      addMesh(new THREE.CylinderGeometry(2.3, 2.55, .24, 12), trim, 0, 2.9, 0, group);
      const canopy = addMesh(new THREE.SphereGeometry(1.28, 12, 8, 0, Math.PI * 2, 0, Math.PI * .52), material("#435c54", .58), 0, 3.02, 0, group);
      canopy.scale.y = 1.25;
      addMesh(new THREE.OctahedronGeometry(.32, 1), glow, 0, 4.2, 0, group);
      const waterfall = addMesh(new THREE.PlaneGeometry(1.1, 4), new THREE.MeshBasicMaterial({ color: "#86c7cb", transparent: true, opacity: .48, side: THREE.DoubleSide }), -6.25, -1.15, 1.4, scene);
      waterfall.rotation.y = .28;
    } else if (location.id === "origin") {
      for (let i = 0; i < 8; i++) {
        const angle = i / 8 * Math.PI * 2;
        addPillar(group, Math.cos(angle) * 2.13, .38, Math.sin(angle) * 2.13, 3.25, i % 2 ? "#a79c7f" : "#8c927e", .14);
      }
      addMesh(new THREE.CylinderGeometry(2.45, 2.15, .32, 10), stone, 0, 3.62, 0, group);
      addMesh(new THREE.CylinderGeometry(.95, 1.32, 3.3, 10), material("#687a6d", .73), 0, 2.3, 0, group);
      addMesh(new THREE.ConeGeometry(1.3, 1.35, 8), trim, 0, 4.72, 0, group);
      for (let row = 0; row < 3; row++) {
        addMesh(new THREE.TorusGeometry(1.25 - row * .1, .055, 6, 16), glow, 0, 1.25 + row * .75, 0, group).rotation.x = Math.PI / 2;
      }
    } else if (location.id === "career") {
      for (let tower = 0; tower < 3; tower++) {
        const tx = (tower - 1) * 1.65;
        const height = [4.6, 6.2, 5.2][tower];
        addMesh(new THREE.BoxGeometry(1.1, height, 1.05), material(tower === 1 ? "#657a70" : "#777966", .62, { metalness: .12 }), tx, .48 + height / 2, 0, group);
        for (let band = 0; band < 4; band++) {
          const y = .85 + band * 1.13;
          addMesh(new THREE.BoxGeometry(1.14, .12, 1.09), trim, tx, y, 0, group);
          addMesh(new THREE.BoxGeometry(.45, .44, .035), glow, tx, y + .35, .54, group);
        }
      }
      addMesh(new THREE.TorusGeometry(2.5, .09, 7, 32), pinkGlow, 0, 2.2, 0, group).rotation.x = Math.PI / 2;
    } else if (location.id === "projects") {
      addMesh(new THREE.CylinderGeometry(2.15, 2.55, .24, 8), material("#55685f", .45, { metalness: .35 }), 0, .48, 0, group);
      addMesh(new THREE.TorusGeometry(1.82, .12, 8, 40), glow, 0, .82, 0, group).rotation.x = Math.PI / 2;
      for (let i = 0; i < 5; i++) {
        const angle = i / 5 * Math.PI * 2;
        const shardMaterial = i % 3 === 0 ? lavenderGlow : i % 2 ? pinkGlow : glow;
        const shard = addMesh(new THREE.OctahedronGeometry(.65 + (i % 2) * .26, 1), shardMaterial, Math.cos(angle) * 2.0, 1.55 + (i % 3) * .3, Math.sin(angle) * 2.0, group);
        shard.scale.y = 1.8;
        shard.rotation.set(.25 * i, angle, .18 * i);
      }
      if (!questUnlocked) {
        const sealMaterial = new THREE.MeshBasicMaterial({ color: "#efcfe3", transparent: true, opacity: .2, wireframe: true, side: THREE.DoubleSide, depthWrite: false });
        questBarrierMesh = addMesh(new THREE.IcosahedronGeometry(1.8, 1), sealMaterial, 0, 2.15, 0, group);
        questBarrierMesh.scale.y = 1.22;
        const sealOrbit = addMesh(new THREE.TorusGeometry(2.0, .045, 6, 36), glow, 0, 2.15, 0, group);
        sealOrbit.rotation.x = Math.PI / 2;
      }
      addMesh(new THREE.SphereGeometry(.38, 16, 12), material("#dfc999", .23, { metalness: .42 }), 0, 2.1, 0, group);
    } else if (location.id === "skills") {
      addMesh(new THREE.CylinderGeometry(2.4, 2.8, .28, 10), material("#606957", .83), 0, .48, 0, group);
      for (let i = 0; i < 5; i++) {
        const angle = i / 5 * Math.PI * 2;
        const px = Math.cos(angle) * 1.9, pz = Math.sin(angle) * 1.9;
        addMesh(new THREE.BoxGeometry(.65, 2.3 + (i % 2) * .8, .65), material(i % 2 ? "#787d67" : "#647c70", .69), px, 1.75 + (i % 2) * .4, pz, group);
        addMesh(new THREE.OctahedronGeometry(.32, 0), i % 2 ? pinkGlow : glow, px, 3.15 + (i % 2) * .8, pz, group);
      }
      addMesh(new THREE.TorusGeometry(1.13, .06, 8, 28), trim, 0, 2.55, 0, group).rotation.x = Math.PI / 2;
    } else {
      for (const side of [-1, 1]) {
        addPillar(group, side * 2.3, .38, 0, 4.4, "#8d927b", .22);
        addMesh(new THREE.SphereGeometry(.26, 12, 8), trim, side * 2.3, 5.0, 0, group);
      }
      const portal = addMesh(new THREE.TorusGeometry(1.8, .22, 12, 48), glow, 0, 3.05, 0, group);
      portal.scale.set(1, 1.38, 1);
      addMesh(new THREE.CircleGeometry(1.57, 40), new THREE.MeshBasicMaterial({ color: "#5eb2b2", transparent: true, opacity: .16, side: THREE.DoubleSide }), 0, 3.05, -.02, group);
      addMesh(new THREE.BoxGeometry(5.7, .28, .7), trim, 0, .62, 0, group);
    }
    const obstacle = new THREE.Mesh(new THREE.SphereGeometry(2.6, 8, 6), new THREE.MeshBasicMaterial({ visible: false }));
    obstacle.position.set(x, 1, z);
    obstacle.userData.radius = location.id === "career" ? 3.2 : 2.5;
    scene.add(obstacle);
    scene.userData.obstacles.push(obstacle);
  }

  function addMarker(location) {
    const [x, z] = location.position;
    const group = new THREE.Group();
    group.position.set(x + location.radius * .57, 1.05, z);
    group.userData.locationId = location.id;
    const ring = addMesh(new THREE.TorusGeometry(.68, .055, 7, 32), material("#eaf2d7", .3, { emissive: "#8a9e7d", emissiveIntensity: .5 }), 0, 0, 0, group);
    ring.rotation.x = Math.PI / 2;
    const inner = addMesh(new THREE.OctahedronGeometry(.27, 0), material("#e27396", .34, { emissive: "#b94a70", emissiveIntensity: .65 }), 0, .1, 0, group);
    inner.rotation.set(.3, .4, .2);
    const beam = addMesh(new THREE.CylinderGeometry(.012, .09, 1.35, 7), new THREE.MeshBasicMaterial({ color: "#b3dee2", transparent: true, opacity: .28 }), 0, -.05, 0, group);
    beam.position.y = .76;
    scene.add(group);
    markerObjects.push(group);
  }

  function addBridges() {
    const deckMaterial = material("#9d987e", .88);
    const railMaterial = material("#716f5d", .83);
    for (let i = 0; i < locations.length; i++) {
      const start = locations[i];
      const end = locations[(i + 1) % locations.length];
      const sx = start.position[0], sz = start.position[1], ex = end.position[0], ez = end.position[1];
      const dx = ex - sx, dz = ez - sz;
      const length = Math.hypot(dx, dz);
      const ux = dx / length, uz = dz / length;
      const nx = -uz, nz = ux;
      const begin = start.radius * .77, finish = length - end.radius * .77;
      const span = finish - begin;
      const pieces = Math.max(2, Math.ceil(span / 1.25));
      for (let tile = 0; tile < pieces; tile++) {
        const distance = begin + (tile + .5) / pieces * span;
        const px = sx + ux * distance, pz = sz + uz * distance;
        const y = .25 + Math.sin(distance / length * Math.PI) * .4;
        const plank = addMesh(new THREE.BoxGeometry(span / pieces + .08, .18, 2.15), deckMaterial, px, y, pz);
        plank.rotation.y = Math.atan2(ux, uz);
        if (tile % 2 === 0) {
          for (const side of [-1, 1]) {
            const rail = addMesh(new THREE.BoxGeometry(span / pieces * 1.04, .12, .12), railMaterial, px + nx * side * 1.05, y + .42, pz + nz * side * 1.05);
            rail.rotation.y = plank.rotation.y;
          }
        }
      }
      for (let support = 0; support < 3; support++) {
        const distance = begin + span * (support + 1) / 4;
        const px = sx + ux * distance, pz = sz + uz * distance;
        addMesh(new THREE.CylinderGeometry(.11, .18, 3 + Math.sin(distance) * .3, 6), material("#535c50", .96), px, -1.45, pz);
      }
    }
  }

  function addDistantMountains() {
    const palette = ["#80958c", "#8fa69b", "#71877f"];
    const count = compact ? 12 : 18;
    for (let i = 0; i < count; i++) {
      const angle = i / count * Math.PI * 2 + .13;
      const distance = 54 + (i % 4) * 4.2;
      const height = 13 + (i * 7 % 13);
      const radius = 5.5 + (i * 3 % 5);
      const geometry = new THREE.ConeGeometry(radius, height, 7, 3);
      const vertices = geometry.attributes.position;
      for (let vertex = 0; vertex < vertices.count; vertex++) {
        const y = vertices.getY(vertex);
        const wave = 1 + Math.sin(vertex * 1.71 + i) * .07 + Math.cos(vertex * .47 + i * 2) * .045;
        vertices.setX(vertex, vertices.getX(vertex) * wave);
        vertices.setZ(vertex, vertices.getZ(vertex) * wave);
        if (y > 0) vertices.setY(vertex, y * (1 + Math.sin(vertex * 2.3 + i) * .035));
      }
      geometry.computeVertexNormals();
      const peak = addMesh(geometry, material(palette[i % palette.length], 1), Math.cos(angle) * distance, -3 + height / 2, Math.sin(angle) * distance);
      peak.material.flatShading = true;
    }
  }

  function addCloudBelt() {
    const cloudMaterial = new THREE.MeshStandardMaterial({ color: "#edf0e4", transparent: true, opacity: .36, roughness: 1, depthWrite: false });
    const count = compact ? 5 : 9;
    for (let i = 0; i < count; i++) {
      const cloud = new THREE.Group();
      const angle = i / count * Math.PI * 2;
      const radius = 35 + (i % 3) * 5;
      cloud.position.set(Math.cos(angle) * radius, -2 + (i % 4) * 2.3, Math.sin(angle) * radius);
      const puffCount = 3 + (i % 3);
      for (let puff = 0; puff < puffCount; puff++) {
        const puffMesh = addMesh(new THREE.SphereGeometry(1, 10, 7), cloudMaterial, (puff - puffCount / 2) * 1.1, Math.sin(puff * 3) * .2, Math.cos(puff * 2) * .65, cloud);
        puffMesh.scale.set(1.8 + (puff % 2) * .6, .48 + (puff % 2) * .18, .75);
      }
      cloud.userData.phase = angle;
      clouds.push(cloud);
      scene.add(cloud);
    }
  }

  function addAmbientParticles() {
    const count = reducedMotion ? 30 : compact ? 70 : 150;
    particlePositions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      particlePositions[i * 3] = (Math.random() - .5) * 70;
      particlePositions[i * 3 + 1] = Math.random() * 17 - 1;
      particlePositions[i * 3 + 2] = (Math.random() - .5) * 70;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(particlePositions, 3));
    particles = new THREE.Points(geometry, new THREE.PointsMaterial({ color: "#f2d6df", size: compact ? .065 : .075, transparent: true, opacity: .62, sizeAttenuation: true, depthWrite: false }));
    scene.add(particles);
  }

  function addPlayer() {
    player = new THREE.Group();
    const armor = material("#783b55", .58, { metalness: .14, emissive: "#26121d", emissiveIntensity: .12 });
    const lacquer = material("#402b38", .45, { metalness: .26 });
    const silk = material("#ad6377", .82);
    const gold = material("#d8bc83", .42, { metalness: .38 });
    const skin = material("#d8b79f", .83);
    const hair = material("#29222c", .48);
    const boots = material("#383841", .68);
    const steel = material("#d8e2e1", .22, { metalness: .86 });

    const hakama = addMesh(new THREE.ConeGeometry(.5, .82, 8, 1), armor, 0, .66, -.015, player);
    hakama.scale.set(1, 1, .88);
    addMesh(new THREE.CapsuleGeometry(.26, .48, 4, 8), silk, 0, 1.19, 0, player);
    addMesh(new THREE.TorusGeometry(.32, .07, 7, 24), gold, 0, 1.02, 0, player).rotation.x = Math.PI / 2;
    addMesh(new THREE.TorusGeometry(.34, .035, 6, 24), armor, 0, 1.12, 0, player).rotation.x = Math.PI / 2;
    addMesh(new THREE.DodecahedronGeometry(.28, 0), lacquer, 0, 1.32, .19, player).scale.set(1.14, 1.05, .38);
    addMesh(new THREE.BoxGeometry(.075, .32, .035), gold, 0, 1.31, .3, player);
    addMesh(new THREE.CylinderGeometry(.09, .1, .16, 8), skin, 0, 1.55, 0, player);
    addMesh(new THREE.SphereGeometry(.235, 14, 10), skin, 0, 1.82, .015, player);

    const hairCap = addMesh(new THREE.SphereGeometry(.255, 14, 10), hair, 0, 1.96, -.035, player);
    hairCap.scale.set(1.05, .64, 1.08);
    addMesh(new THREE.SphereGeometry(.145, 10, 8), hair, 0, 2.12, -.17, player);
    const ponytail = addMesh(new THREE.CapsuleGeometry(.095, .38, 4, 7), hair, 0, 1.76, -.25, player);
    ponytail.rotation.x = -.24;
    for (const side of [-1, 1]) {
      const lock = addMesh(new THREE.CapsuleGeometry(.06, .24, 3, 6), hair, side * .19, 1.79, .015, player);
      lock.rotation.z = side * .2;
      const shoulder = addMesh(new THREE.SphereGeometry(.2, 10, 8), lacquer, side * .34, 1.48, .015, player);
      shoulder.scale.set(1.35, .64, 1.12);
      const sleeve = addMesh(new THREE.CapsuleGeometry(.105, .35, 4, 6), silk, side * .43, 1.17, .035, player);
      sleeve.rotation.z = side * -.37;
      addMesh(new THREE.SphereGeometry(.095, 8, 6), skin, side * .55, .87, .15, player);
      const guard = addMesh(new THREE.BoxGeometry(.24, .1, .27), armor, side * .34, 1.61, .02, player);
      guard.rotation.z = side * -.14;
      addMesh(new THREE.BoxGeometry(.2, .045, .27), gold, side * .34, 1.57, .03, player);
    }
    addMesh(new THREE.TorusGeometry(.235, .028, 6, 24), silk, 0, 1.9, .015, player).rotation.x = Math.PI / 2;

    for (const side of [-1, 1]) {
      const leg = addMesh(new THREE.CapsuleGeometry(.105, .42, 3, 6), boots, side * .16, .3, .015, player);
      leg.rotation.z = side * -.045;
      addMesh(new THREE.BoxGeometry(.24, .15, .35), lacquer, side * .16, .1, .11, player);
      addMesh(new THREE.BoxGeometry(.13, .23, .045), gold, side * .16, .34, .13, player);
    }

    const scabbard = new THREE.Group();
    scabbard.position.set(-.31, .72, -.07);
    scabbard.rotation.z = .31;
    player.add(scabbard);
    addMesh(new THREE.CapsuleGeometry(.052, .68, 4, 7), lacquer, 0, 0, 0, scabbard);
    addMesh(new THREE.ConeGeometry(.055, .15, 7), gold, 0, -.4, 0, scabbard);
    addMesh(new THREE.TorusGeometry(.059, .018, 5, 12), gold, 0, .28, 0, scabbard).rotation.x = Math.PI / 2;

    samuraiSword = new THREE.Group();
    samuraiSword.position.set(.55, .83, .2);
    samuraiSword.rotation.z = -.62;
    player.add(samuraiSword);
    addMesh(new THREE.CylinderGeometry(.043, .05, .3, 7), lacquer, 0, .1, 0, samuraiSword);
    for (let wrap = 0; wrap < 3; wrap++) {
      addMesh(new THREE.TorusGeometry(.047, .012, 5, 12), gold, 0, .04 + wrap * .07, 0, samuraiSword).rotation.x = Math.PI / 2;
    }
    addMesh(new THREE.SphereGeometry(.055, 8, 6), gold, 0, -.07, 0, samuraiSword);
    addMesh(new THREE.BoxGeometry(.25, .055, .1), gold, 0, .27, 0, samuraiSword);
    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(-.065, .3);
    bladeShape.lineTo(-.12, .42);
    bladeShape.lineTo(-.055, 1.08);
    bladeShape.quadraticCurveTo(-.025, 1.2, .07, 1.31);
    bladeShape.quadraticCurveTo(.045, 1.17, .045, 1.05);
    bladeShape.lineTo(.075, .42);
    bladeShape.lineTo(.055, .3);
    bladeShape.closePath();
    const bladeGeometry = new THREE.ExtrudeGeometry(bladeShape, { depth: .035, bevelEnabled: true, bevelSegments: 1, steps: 1, bevelSize: .009, bevelThickness: .008 });
    addMesh(bladeGeometry, steel, 0, 0, -.018, samuraiSword);
    const bladeLight = new THREE.PointLight("#cae7e5", .35, 2, 2);
    bladeLight.position.set(0, .95, .08);
    samuraiSword.add(bladeLight);

    player.position.set(0, heightOnIsland(locationById.home, 0, 5.3), 5.3);
    scene.add(player);
  }

  function pointSegmentDistance(px, pz, ax, az, bx, bz) {
    const dx = bx - ax, dz = bz - az;
    const lengthSquared = dx * dx + dz * dz;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lengthSquared));
    return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
  }

  function isWalkable(x, z) {
    if (locations.some((location) => Math.hypot(x - location.position[0], z - location.position[1]) < location.radius - .18)) return true;
    for (let index = 0; index < locations.length; index++) {
      const a = locations[index], b = locations[(index + 1) % locations.length];
      if (pointSegmentDistance(x, z, a.position[0], a.position[1], b.position[0], b.position[1]) < 1.15) return true;
    }
    return false;
  }

  function groundHeight(x, z) {
    for (const location of locations) {
      if (Math.hypot(x - location.position[0], z - location.position[1]) <= location.radius) return heightOnIsland(location, x, z);
    }
    return .65;
  }

  function createSlashEffect() {
    if (!player) return;
    slashEffect = new THREE.Group();
    slashEffect.position.set(.04, 1.08, .72);
    const arcMaterial = new THREE.MeshBasicMaterial({ color: "#f6d4e5", transparent: true, opacity: .92, side: THREE.DoubleSide, depthWrite: false });
    const arc = new THREE.Mesh(new THREE.TorusGeometry(.82, .045, 7, 36, Math.PI * 1.25), arcMaterial);
    arc.rotation.z = -.45;
    slashEffect.add(arc);
    const glintMaterial = new THREE.MeshBasicMaterial({ color: "#d8fbf4", transparent: true, opacity: .86, depthWrite: false });
    for (let i = 0; i < 3; i++) {
      const glint = new THREE.Mesh(new THREE.OctahedronGeometry(.075 + i * .018, 0), glintMaterial);
      glint.position.set((i - 1) * .47, .12 + (i % 2) * .22, .01);
      slashEffect.add(glint);
    }
    player.add(slashEffect);
    slashEffectStarted = performance.now();
  }

  function updatePlayer(delta, elapsed) {
    if (!player) return;
    if (travel) {
      const amount = Math.min(1, (performance.now() - travel.startedAt) / travel.duration);
      const eased = amount * amount * (3 - 2 * amount);
      player.position.x = travel.fromX + (travel.toX - travel.fromX) * eased;
      player.position.z = travel.fromZ + (travel.toZ - travel.fromZ) * eased;
      player.position.y = groundHeight(player.position.x, player.position.z) + Math.sin(amount * Math.PI) * .85;
      if (amount >= 1) {
        player.rotation.y = travel.faceYaw;
        travel = null;
      }
      return;
    }
    if (slashEffect) {
      const effectProgress = Math.min(1, (performance.now() - slashEffectStarted) / 480);
      const scale = 1 + effectProgress * .7;
      slashEffect.scale.set(scale, scale, scale);
      slashEffect.children.forEach((child) => { child.material.opacity = .92 * (1 - effectProgress); });
      if (effectProgress >= 1) {
        player.remove(slashEffect);
        slashEffect = null;
      }
    }
    if (slashSequence) {
      const progress = Math.min(1, (performance.now() - slashSequence.startedAt) / slashSequence.duration);
      if (samuraiSword) {
        if (progress < .28) samuraiSword.rotation.z = -.62 + progress / .28 * 1.82;
        else if (progress < .72) samuraiSword.rotation.z = 1.2 - (progress - .28) / .44 * 2.85;
        else samuraiSword.rotation.z = -1.65 + (progress - .72) / .28;
        samuraiSword.rotation.x = Math.sin(progress * Math.PI) * .14;
      }
      player.rotation.x = -Math.sin(progress * Math.PI) * .075;
      if (progress >= .3 && !slashSequence.barrierHit) {
        createSlashEffect();
        slashSequence.barrierHit = true;
      }
      if (questBarrierMesh && progress >= .42) {
        const fracture = Math.min(1, (progress - .42) / .34);
        questBarrierMesh.scale.setScalar(1 + fracture * .75);
        questBarrierMesh.material.opacity = .3 * (1 - fracture);
        questBarrierMesh.rotation.y += delta * 7;
      }
      if (progress >= 1) {
        if (questBarrierMesh) {
          questBarrierMesh.parent.remove(questBarrierMesh);
          questBarrierMesh = null;
        }
        questUnlocked = true;
        try { localStorage.setItem("devashree-quest-seal-open", "true"); } catch (_) { /* Keep this session playable without storage. */ }
        player.rotation.x = 0;
        slashSequence = null;
        markDiscovered("projects");
        showToast("PROJECTS UNLOCKED · ACCESS GRANTED");
        setTimeout(() => openContent("projects"), 320);
      }
      return;
    }
    if (!started || !byId("contentDialog").hidden || !byId("mapDialog").hidden) return;
    let inputX = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    let inputZ = (keys.back ? 1 : 0) - (keys.forward ? 1 : 0);
    const magnitude = Math.hypot(inputX, inputZ);
    if (magnitude > 0) { inputX /= magnitude; inputZ /= magnitude; }
    const forwardX = -Math.sin(orbitYaw), forwardZ = -Math.cos(orbitYaw);
    const rightX = Math.cos(orbitYaw), rightZ = -Math.sin(orbitYaw);
    const dx = (rightX * inputX + forwardX * inputZ) * 5.1 * delta;
    const dz = (rightZ * inputX + forwardZ * inputZ) * 5.1 * delta;
    const nextX = player.position.x + dx, nextZ = player.position.z + dz;
    let canMove = isWalkable(nextX, nextZ);
    if (canMove) {
      for (const obstacle of scene.userData.obstacles) {
        const radius = obstacle.userData.radius;
        if (Math.hypot(nextX - obstacle.position.x, nextZ - obstacle.position.z) < radius) { canMove = false; break; }
      }
    }
    if (canMove) {
      player.position.x = nextX;
      player.position.z = nextZ;
      player.position.y = groundHeight(nextX, nextZ);
    }
    if (magnitude > 0) {
      player.rotation.y = Math.atan2(dx, dz);
      player.position.y += reducedMotion ? 0 : Math.sin(elapsed * 11) * .025;
    }
  }

  function updateCamera(delta, elapsed) {
    if (!camera || !player) return;
    introTime += delta;
    const reveal = Math.min(1, introTime / (reducedMotion ? .1 : 3.4));
    const smoothReveal = reveal * reveal * (3 - 2 * reveal);
    const distance = cameraDistance + (1 - smoothReveal) * 8;
    const targetX = player.position.x;
    const targetZ = player.position.z;
    let lookX = targetX, lookZ = targetZ;
    const near = nearestLocation();
    if (near) {
      lookX += (near.location.position[0] - targetX) * .18;
      lookZ += (near.location.position[1] - targetZ) * .18;
    }
    const desired = new THREE.Vector3(targetX + Math.sin(orbitYaw) * distance, player.position.y + 7.4 + (1 - smoothReveal) * 8, targetZ + Math.cos(orbitYaw) * distance);
    const ease = 1 - Math.exp(-Math.max(.1, delta) * 3.5);
    camera.position.lerp(desired, ease);
    camera.lookAt(lookX, player.position.y + 1.1, lookZ);
  }

  function updateInterface() {
    const near = started ? nearestLocation() : { location: locationById.home, distance: 0 };
    currentNearby = near ? near.location : null;
    const label = near ? near.location.title.toUpperCase() : "SELECT A SECTION";
    byId("locationName").textContent = label;
    const prompt = byId("interactionPrompt");
    if (started && near && !slashSequence && byId("contentDialog").hidden && byId("mapDialog").hidden) {
      const sealedQuest = near.location.id === "projects" && !questUnlocked;
      prompt.hidden = false;
      byId("promptName").textContent = near.location.label.toUpperCase();
      byId("promptVerb").textContent = sealedQuest ? "UNLOCK PROJECTS" : "OPEN SECTION";
      byId("interactionButton").textContent = sealedQuest ? "Strike" : "Open";
    } else prompt.hidden = true;
  }

  function onCanvasPointerDown(event) {
    if (event.button !== 0) return;
    pointerStart = { x: event.clientX, y: event.clientY, lastX: event.clientX, dragged: false, id: event.pointerId };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onCanvasPointerMove(event) {
    if (!pointerStart || pointerStart.id !== event.pointerId) return;
    const dx = event.clientX - pointerStart.lastX;
    const total = Math.hypot(event.clientX - pointerStart.x, event.clientY - pointerStart.y);
    if (total > 4) pointerStart.dragged = true;
    if (pointerStart.dragged && started) orbitYaw -= dx * .006;
    pointerStart.lastX = event.clientX;
  }

  function onCanvasPointerUp(event) {
    if (!pointerStart || pointerStart.id !== event.pointerId) return;
    const wasDrag = pointerStart.dragged;
    pointerStart = null;
    if (!wasDrag) {
      const bounds = renderer.domElement.getBoundingClientRect();
      const pointer = new THREE.Vector2((event.clientX - bounds.left) / bounds.width * 2 - 1, -((event.clientY - bounds.top) / bounds.height) * 2 + 1);
      const raycaster = new THREE.Raycaster();
      raycaster.setFromCamera(pointer, camera);
      const hit = raycaster.intersectObjects(markerObjects, true)[0];
      if (hit) {
        let object = hit.object;
        while (object && !object.userData.locationId) object = object.parent;
        if (object && object.userData.locationId) visit(object.userData.locationId);
      }
    }
  }

  function resize() {
    if (!renderer || !camera) return;
    const width = window.innerWidth, height = window.innerHeight;
    camera.aspect = width / height;
    camera.fov = width < 620 ? 49 : 43;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, compact ? 1.2 : 1.65));
    renderer.setSize(width, height, false);
  }

  function buildFallback(error) {
    console.warn("The 3D world could not start; showing the accessible portfolio index.", error);
    byId("loading").classList.add("is-ready");
    byId("worldFallback").hidden = false;
    byId("welcome").classList.add("is-dismissed");
    byId("fallbackCards").innerHTML = locations.map((location) => '<button data-action="visit" data-id="' + escapeHtml(location.id) + '"><span>WORLD ' + escapeHtml(location.number) + '</span><strong>' + escapeHtml(location.label) + '</strong></button>').join("");
  }

  async function initialize() {
    try {
      setLoading(8, "Preparing the islands…");
      THREE = await import("https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js");
      if (!window.WebGLRenderingContext) throw new Error("WebGL is not available in this browser.");
      renderer = new THREE.WebGLRenderer({ canvas: byId("world"), antialias: !compact, alpha: false, powerPreference: "high-performance" });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      renderer.shadowMap.enabled = !compact;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      scene = new THREE.Scene();
      scene.background = new THREE.Color("#afc1b7");
      scene.fog = new THREE.Fog("#afc1b7", 47, 98);
      scene.userData.obstacles = [];
      camera = new THREE.PerspectiveCamera(43, window.innerWidth / window.innerHeight, .1, 180);
      clock = new THREE.Clock();
      scene.add(new THREE.HemisphereLight("#f1e8d4", "#43564b", 2.05));
      const sun = new THREE.DirectionalLight("#f5d6bf", 2.7);
      sun.position.set(-18, 31, 16);
      sun.castShadow = !compact;
      sun.shadow.mapSize.set(1024, 1024);
      sun.shadow.camera.left = -35; sun.shadow.camera.right = 35; sun.shadow.camera.top = 35; sun.shadow.camera.bottom = -35;
      scene.add(sun);
      const roseLight = new THREE.PointLight("#e27396", compact ? 1.7 : 2.6, 26, 2);
      roseLight.position.set(0, 7, 0); scene.add(roseLight);
      const waterLight = new THREE.PointLight("#80cbd0", 2, 30, 2);
      waterLight.position.set(-21, 7, 11); scene.add(waterLight);
      const lavenderLight = new THREE.PointLight("#d5a9ca", 1.35, 24, 2);
      lavenderLight.position.set(21, 5, 10); scene.add(lavenderLight);

      setLoading(18, "Laying the sky paths…");
      addDistantMountains();
      addBridges();
      setLoading(32, "Shaping the floating gardens…");
      locations.forEach(addIsland);
      setLoading(67, "Building the landmarks…");
      addCloudBelt();
      addAmbientParticles();
      addPlayer();
      loadNearbyLandmarks();
      setLoading(92, "Lighting the way…");
      resize();
      byId("world").addEventListener("pointerdown", onCanvasPointerDown);
      byId("world").addEventListener("pointermove", onCanvasPointerMove);
      byId("world").addEventListener("pointerup", onCanvasPointerUp);
      byId("world").addEventListener("pointercancel", () => { pointerStart = null; });
      byId("world").addEventListener("wheel", (event) => {
        cameraDistance = Math.max(10, Math.min(20, cameraDistance + Math.sign(event.deltaY) * .9));
        event.preventDefault();
      }, { passive: false });
      byId("world").addEventListener("contextmenu", (event) => event.preventDefault());
      window.addEventListener("resize", resize);
      renderer.setAnimationLoop(render);
      updateProgress();
      setLoading(100, "The world is ready.");
      setTimeout(() => byId("loading").classList.add("is-ready"), 360);
    } catch (error) {
      buildFallback(error);
    }
  }

  function render() {
    if (document.hidden || !renderer || !scene) return;
    const delta = Math.min(clock.getDelta(), .05);
    const elapsed = clock.elapsedTime;
    if (!reducedMotion) {
      clouds.forEach((cloud, index) => {
        cloud.position.x += Math.sin(elapsed * .045 + cloud.userData.phase) * delta * .22;
        cloud.position.z += Math.cos(elapsed * .035 + cloud.userData.phase) * delta * .15;
      });
      if (particles) {
        const positions = particles.geometry.attributes.position;
        for (let i = 0; i < positions.count; i++) {
          const y = positions.getY(i) + delta * (.12 + (i % 4) * .025);
          positions.setY(i, y > 17 ? -1 : y);
        }
        positions.needsUpdate = true;
      }
      markerObjects.forEach((marker, index) => {
        marker.children[0].rotation.z = Math.sin(elapsed * 1.3 + index) * .1;
        marker.children[1].rotation.y += delta * .45;
      });
      if (questBarrierMesh && !slashSequence) {
        questBarrierMesh.rotation.y += delta * .18;
        questBarrierMesh.material.opacity = .17 + Math.sin(elapsed * 1.8) * .035;
      }
    }
    updatePlayer(delta, elapsed);
    loadNearbyLandmarks();
    updateCamera(delta, elapsed);
    updateInterface();
    renderer.render(scene, camera);
  }

  document.addEventListener("visibilitychange", () => {
    if (!renderer) return;
    if (document.hidden) renderer.setAnimationLoop(null);
    else { clock.getDelta(); renderer.setAnimationLoop(render); }
  });

  updateProgress();
  initialize();
})();
