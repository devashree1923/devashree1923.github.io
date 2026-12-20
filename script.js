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
  let simpleMode = false;
  let gameInitializing = false;
  let gameInitialized = false;
  const originalPageTitle = document.title;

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
    byId("progressText").innerHTML = String(count).padStart(2, "0") + " <i>/ " + String(locations.length).padStart(2, "0") + "</i>";
    byId("progressFill").style.width = (count / locations.length * 100) + "%";
    const remaining = locations.find((location) => !discovered.has(location.id));
    byId("questStatus").textContent = remaining ? "Next: " + remaining.label : "All sections viewed";
    byId("mapNodes").innerHTML = locations.map((location) => {
      const left = Math.max(15, Math.min(85, 50 + location.position[0] / 44 * 70));
      const top = Math.max(13, Math.min(88, 50 + location.position[1] / 47 * 75));
      return '<button class="map-node ' + (discovered.has(location.id) ? "is-found" : "") + '" style="left:' + left + '%;top:' + top + '%" data-action="visit" data-id="' + escapeHtml(location.id) + '" aria-label="Travel to ' + escapeHtml(location.title) + '">' +
      '<span class="map-node-mark">' + escapeHtml(location.glyph) + '</span><span><strong>' + escapeHtml(location.label) + '</strong><small>' +
      (location.id === "projects" && !questUnlocked ? "Gate closed" : discovered.has(location.id) ? "Viewed" : "Available") + '</small></span></button>';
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

  function worldResearchMarkup() {
    const papers = DATA.research.filter((paper) => paper.showIn3D);
    if (!papers.length) return "";
    return papers.map((paper) =>
      '<article class="project-card research-world-card"><span class="record-meta">' + escapeHtml(paper.type) + '</span>' +
        '<h3>' + escapeHtml(paper.title) + '</h3><p>' + escapeHtml(paper.summary) + '</p>' +
        '<div class="contact-links"><a href="' + escapeHtml(paper.url) + '" target="_blank" rel="noopener">' + escapeHtml(paper.linkLabel) + ' &nearr;</a></div>' +
      '</article>'
    ).join("");
  }

  function simpleExperienceMarkup() {
    return DATA.experience.map((record, index) =>
      '<article class="timeline-entry' + (index === 0 ? ' timeline-entry-featured' : '') + '" data-reveal>' +
        '<div class="timeline-marker" aria-hidden="true"><span></span></div>' +
        '<div class="timeline-card"><div class="timeline-heading"><p class="timeline-role">' + escapeHtml(record.role) + '</p>' +
          '<p class="timeline-date">' + escapeHtml(record.timeline) + '</p></div>' +
          '<h3>' + escapeHtml(record.company) + '</h3><p class="timeline-summary">' + escapeHtml(record.summary) + '</p>' +
          '<ul class="detail-list">' + record.contributions.map((item) => '<li>' + escapeHtml(item) + '</li>').join("") + '</ul>' +
          '<div class="skill-tags" aria-label="Technologies used">' + record.technologies.map((item) => '<span>' + escapeHtml(item) + '</span>').join("") + '</div>' +
        '</div>' +
      '</article>'
    ).join("");
  }

  function simpleProjectCard(project) {
    const links = [
      project.github ? '<a href="' + escapeHtml(project.github) + '" target="_blank" rel="noopener">GitHub <span aria-hidden="true">&rarr;</span></a>' : "",
      project.demo ? '<a href="' + escapeHtml(project.demo) + '" target="_blank" rel="noopener">Live demo <span aria-hidden="true">&rarr;</span></a>' : ""
    ].filter(Boolean).join("");
    return '<article class="project-feature" data-reveal>' +
      '<p class="project-category">' + escapeHtml(project.category) + '</p>' +
      '<h3>' + escapeHtml(project.title) + '</h3>' +
      '<p class="project-summary">' + escapeHtml(project.description || "") + '</p>' +
      (project.problem ? '<div class="project-detail"><h4>Problem</h4><p>' + escapeHtml(project.problem) + '</p></div>' : "") +
      (project.contributions && project.contributions.length ? '<div class="project-detail"><h4>Engineering approach</h4><ul class="detail-list">' +
        project.contributions.map((item) => '<li>' + escapeHtml(item) + '</li>').join("") + '</ul></div>' : "") +
      '<div class="skill-tags" aria-label="Technologies used">' + (project.technologies || []).map((item) => '<span>' + escapeHtml(item) + '</span>').join("") + '</div>' +
      (links ? '<div class="project-links">' + links + '</div>' : "") +
    '</article>';
  }

  function simpleProjectsMarkup() {
    return '<div class="project-grid">' + DATA.projects.map(simpleProjectCard).join("") + '</div>';
  }

  function simpleResearchMarkup() {
    return '<div class="research-grid">' + DATA.research.map((paper) =>
      '<article class="research-card" data-reveal>' +
        '<p class="research-type">' + escapeHtml(paper.type) + '</p>' +
        '<h3>' + escapeHtml(paper.title) + '</h3>' +
        '<p class="research-summary">' + escapeHtml(paper.summary) + '</p>' +
        '<a class="research-link" href="' + escapeHtml(paper.url) + '" target="_blank" rel="noopener">' + escapeHtml(paper.linkLabel) + ' <span aria-hidden="true">&nearr;</span></a>' +
      '</article>'
    ).join("") + '</div>';
  }

  function renderSimplePortfolio() {
    const profile = DATA.profile;
    const education = DATA.education;
    byId("simplePortfolio").innerHTML =
      '<header class="simple-header"><div class="simple-header-inner">' +
        '<a class="simple-brand" href="#simple-home"><span>' + escapeHtml(profile.name) + '</span><small>Software Development Engineer</small></a>' +
        '<nav class="simple-nav" aria-label="Page sections">' +
          '<a href="#simple-home" aria-current="location">Home</a><a href="#simple-education">Education</a><a href="#simple-experience">Experience</a>' +
          '<a href="#simple-projects">Projects</a><a href="#simple-research">Research</a><a href="#simple-skills">Skills</a><a href="#simple-contact">Contact</a>' +
        '</nav>' +
        '<button class="simple-world-link" data-action="game-view">3D experience</button>' +
      '</div></header>' +
      '<div class="editorial-container">' +
        '<section class="editorial-hero" id="simple-home" aria-labelledby="simple-name">' +
          '<div class="hero-copy"><p class="editorial-kicker">Software Development Engineer</p>' +
            '<h1 id="simple-name">' + escapeHtml(profile.name) + '</h1>' +
            '<h2>Building systems that scale, perform and endure.</h2>' +
            '<div class="hero-actions"><a class="action-primary" href="#simple-experience">View experience <span aria-hidden="true">&darr;</span></a>' +
              '<a class="action-secondary" href="#simple-projects">Selected projects <span aria-hidden="true">&rarr;</span></a>' +
              '<div class="home-social-links" aria-label="Professional profiles">' +
                '<a href="' + escapeHtml(profile.linkedin) + '" target="_blank" rel="noopener" aria-label="LinkedIn" title="LinkedIn">' +
                  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 8.2V18H3.3V8.2h3.2ZM4.9 3.5A1.9 1.9 0 1 1 4.9 7a1.9 1.9 0 0 1 0-3.5ZM20.7 12.4V18h-3.2v-5.2c0-1.3-.5-2.2-1.7-2.2-.9 0-1.5.6-1.7 1.2-.1.2-.1.5-.1.8V18H10.8V8.2H14v1.3c.4-.7 1.2-1.6 2.9-1.6 2.1 0 3.8 1.4 3.8 4.5Z"/></svg>' +
                '</a>' +
                '<a href="' + escapeHtml(profile.github) + '" target="_blank" rel="noopener" aria-label="GitHub" title="GitHub">' +
                  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8a9.2 9.2 0 0 0-2.9 17.9c.5.1.7-.2.7-.5v-1.8c-2.8.6-3.4-1.2-3.4-1.2-.5-1.2-1.1-1.5-1.1-1.5-.9-.6.1-.6.1-.6 1 0 1.6 1 1.6 1 .9 1.6 2.4 1.1 3 .8.1-.7.4-1.1.7-1.4-2.3-.3-4.6-1.1-4.6-5a3.9 3.9 0 0 1 1-2.7c-.1-.3-.4-1.3.1-2.7 0 0 .9-.3 2.8 1a9.6 9.6 0 0 1 5.1 0c1.9-1.3 2.8-1 2.8-1 .5 1.4.2 2.4.1 2.7a3.9 3.9 0 0 1 1 2.7c0 3.9-2.4 4.7-4.6 5 .4.3.7 1 .7 1.9v2.8c0 .3.2.6.7.5A9.2 9.2 0 0 0 12 2.8Z"/></svg>' +
                '</a>' +
                '<a href="' + escapeHtml(profile.scholar) + '" target="_blank" rel="noopener" aria-label="Google Scholar" title="Google Scholar">' +
                  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 1.8 9.1 12 15.2l8.3-5v7.2h2V8.9L12 3Zm-5.2 9.2v4.1c2.9 2.4 7.5 2.4 10.4 0v-4.1L12 15.7l-5.2-3.5Z"/></svg>' +
                '</a>' +
              '</div>' +
            '</div>' +
            '<div class="home-about" aria-labelledby="home-about-title"><p class="editorial-kicker" id="home-about-title">About</p>' +
              '<p class="about-copy">Hi, I&rsquo;m Devashree, a Software Engineer who genuinely enjoys the messy, invisible parts of how software works.</p>' +
              '<p class="about-copy">I&rsquo;m drawn to problems that sit at the intersection of backend systems, real-time interactions, and practical AI. Whether I&rsquo;m keeping a high-traffic service from buckling under pressure, tinkering with how people connect live over the web, or pulling apart a tricky system design, I like building things that actually feel effortless to use.</p>' +
              '<p class="about-copy">When I&rsquo;m not coding, I&rsquo;m probably recharging with a good playlist, sneaking in a badminton game, or traveling absurdly far for a really good waffle.</p>' +
            '</div>' +
          '</div>' +
        '</section>' +
        '<section class="editorial-section education-section" id="simple-education" aria-labelledby="education-title" data-reveal>' +
          '<div class="section-heading"><p class="section-index">01 / EDUCATION</p><h2 id="education-title">Education</h2></div>' +
          '<div class="education-line"><span>Qualification</span><div class="education-detail"><strong>' + escapeHtml(education.degree) + '</strong>' +
            '<p>' + escapeHtml(education.institution) + ' <i aria-hidden="true">&middot;</i> ' + escapeHtml(education.cgpa) + '</p></div></div>' +
        '</section>' +
        '<section class="editorial-section experience-section" id="simple-experience" aria-labelledby="experience-title">' +
          '<div class="section-heading"><p class="section-index">02 / CAREER</p><h2 id="experience-title">Experience</h2></div>' +
          '<div class="timeline">' + simpleExperienceMarkup() + '</div>' +
        '</section>' +
        '<section class="editorial-section projects-section" id="simple-projects" aria-labelledby="projects-title">' +
          '<div class="section-heading"><p class="section-index">03 / SELECTED WORK</p><h2 id="projects-title">Projects</h2><p class="section-deck">Software projects grounded in specific problems, methods and reported results.</p></div>' +
          simpleProjectsMarkup() +
        '</section>' +
        '<section class="editorial-section research-section" id="simple-research" aria-labelledby="research-title">' +
          '<div class="section-heading"><p class="section-index">04 / PUBLICATIONS</p><h2 id="research-title">Research</h2></div>' +
          simpleResearchMarkup() +
          '<a class="scholar-search" href="https://scholar.google.com/scholar?q=%22Devashree+Pravakar%22" target="_blank" rel="noopener">Search Google Scholar for Devashree Pravakar <span aria-hidden="true">&nearr;</span></a>' +
        '</section>' +
        '<section class="editorial-section skills-section" id="simple-skills" aria-labelledby="skills-title">' +
          '<div class="section-heading"><p class="section-index">05 / ENGINEERING TOOLKIT</p><h2 id="skills-title">Technical skills</h2></div>' +
          '<div class="domain-grid">' + DATA.skills.map((group) => '<article class="domain-card" data-reveal><h3>' + escapeHtml(group.category) + '</h3>' +
            '<div class="domain-items">' + group.items.map((item) => '<span>' + escapeHtml(item) + '</span>').join("") + '</div></article>').join("") +
          '</div>' +
          '<div class="achievement-list" aria-label="Additional highlights">' + DATA.achievements.filter((item) => !item.startsWith("800+") && !item.includes("9.41")).map((item) => '<span>' + escapeHtml(item) + '</span>').join("") + '</div>' +
        '</section>' +
        '<section class="editorial-section contact-section" id="simple-contact" aria-labelledby="contact-title">' +
          '<div class="section-heading"><p class="section-index">06 / CONTACT</p><h2 id="contact-title">Let&rsquo;s talk.</h2></div>' +
          '<div class="contact-layout"><p>For engineering opportunities, collaboration or a conversation about backend systems, get in touch.</p>' +
            '<a class="contact-email" href="mailto:' + escapeHtml(profile.email) + '">' + escapeHtml(profile.email) + ' <span aria-hidden="true">&rarr;</span></a>' +
            '<div class="contact-socials"><a href="' + escapeHtml(profile.linkedin) + '" target="_blank" rel="noopener">LinkedIn <span aria-hidden="true">&nearr;</span></a>' +
              '<a href="' + escapeHtml(profile.github) + '" target="_blank" rel="noopener">GitHub <span aria-hidden="true">&nearr;</span></a>' +
              '<a href="' + escapeHtml(profile.scholar) + '" target="_blank" rel="noopener">Google Scholar <span aria-hidden="true">&nearr;</span></a></div>' +
          '</div>' +
        '</section>' +
        '<footer class="editorial-footer"><span>&copy; ' + escapeHtml(profile.name) + '</span><a href="#simple-home">Back to top &uarr;</a></footer>' +
      '</div>';
    byId("simplePortfolio").dataset.rendered = "true";
  }

  function wireSimplePortfolio() {
    const navLinks = Array.from(byId("simplePortfolio").querySelectorAll(".simple-nav a"));
    const sections = navLinks.map((link) => byId(link.hash.slice(1))).filter(Boolean);
    const revealItems = Array.from(byId("simplePortfolio").querySelectorAll("[data-reveal]"));
    const canObserve = typeof IntersectionObserver === "function";
    if (reducedMotion || !canObserve) {
      revealItems.forEach((item) => item.classList.add("is-visible"));
    } else {
      const revealObserver = new IntersectionObserver((entries, observer) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        });
      }, { threshold: .12, rootMargin: "0px 0px -36px 0px" });
      revealItems.forEach((item) => revealObserver.observe(item));
    }

    const markCurrentSection = (section) => {
      navLinks.forEach((link) => {
        const isCurrent = link.hash === "#" + section.id;
        if (isCurrent) link.setAttribute("aria-current", "location");
        else link.removeAttribute("aria-current");
      });
    };
    if (canObserve) {
      const sectionObserver = new IntersectionObserver((entries) => {
        const active = entries.filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (active) markCurrentSection(active.target);
      }, { threshold: 0, rootMargin: "-25% 0px -65% 0px" });
      sections.forEach((section) => sectionObserver.observe(section));
    } else {
      const updateCurrentSection = () => {
        const pivot = window.innerHeight * .34;
        const active = sections.reduce((current, section) => section.getBoundingClientRect().top <= pivot ? section : current, sections[0]);
        if (active) markCurrentSection(active);
      };
      window.addEventListener("scroll", updateCurrentSection, { passive: true });
      updateCurrentSection();
    }
  }

  function showSimplePortfolio() {
    simpleMode = true;
    if (byId("simplePortfolio").dataset.rendered !== "true") renderSimplePortfolio();
    byId("worldExperience").hidden = true;
    byId("simplePortfolio").hidden = false;
    if (byId("simplePortfolio").dataset.wired !== "true") {
      wireSimplePortfolio();
      byId("simplePortfolio").dataset.wired = "true";
    }
    document.documentElement.classList.add("simple-page");
    document.body.classList.add("simple-page");
    document.title = profileTitle();
    history.replaceState(null, "", window.location.pathname);
    if (renderer) renderer.setAnimationLoop(null);
    window.scrollTo(0, 0);
  }

  function profileTitle() {
    return DATA.profile.name;
  }

  function showGameWorld() {
    simpleMode = false;
    byId("simplePortfolio").hidden = true;
    byId("worldExperience").hidden = false;
    document.documentElement.classList.remove("simple-page");
    document.body.classList.remove("simple-page");
    document.title = originalPageTitle;
    history.replaceState(null, "", window.location.pathname + "?view=3d");
    window.scrollTo(0, 0);
    if (gameInitialized && renderer) {
      clock.getDelta();
      renderer.setAnimationLoop(render);
    } else initialize();
  }

  function contentFor(id) {
    if (id === "home") {
      return '<p class="content-kicker">WORLD 01 · HOME</p><h2 id="contentTitle">' + escapeHtml(DATA.profile.name) + '</h2>' +
        '<p class="content-lead">' + escapeHtml(DATA.profile.statement) + '</p><div class="fact-grid">' +
        '<article class="fact-card"><small>Current role</small><strong>Software Developer · BNY</strong></article>' +
        '<article class="fact-card"><small>Starting point</small><strong>VIT Chennai · Computer Science</strong></article></div>' +
        '<div class="contact-links"><button class="button button-primary" data-action="visit" data-id="origin">About & education ↗</button></div>';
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
      return '<p class="content-kicker">WORLD 04 &middot; PROJECTS</p><h2 id="contentTitle">Projects</h2>' +
        '<p class="content-lead">Selected software work across surgical video summarization, medical-image classification, e-commerce product comparison and nutrition management.</p><div class="project-list">' + projectMarkup() + '</div>';
    }
    if (id === "research") {
      return '<p class="content-kicker">WORLD 07 &middot; RESEARCH</p><h2 id="contentTitle">Research</h2>' +
        '<p class="content-lead">A published study comparing optimization algorithms for cloud task scheduling.</p><div class="project-list">' + worldResearchMarkup() + '</div>';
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
        '<a href="' + escapeHtml(DATA.profile.github) + '" target="_blank" rel="noopener">GitHub ↗</a></div>' +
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
      projects: "Selected project summaries",
      research: "Published research paper on cloud task scheduling",
      skills: "Technical skills and achievements",
      contact: "Email and professional profile links"
    };
    const questRows = locations.map((location) => {
      const found = discovered.has(location.id);
      const sealed = location.id === "projects" && !questUnlocked;
      const status = sealed ? "PROJECTS · GATE CLOSED" : found ? "SECTION VIEWED" : "SECTION AVAILABLE";
      const detail = sectionDetails[location.id] || "Portfolio details";
      const description = sealed ? "Approach the Projects gate and use the sword to open it." : found ? detail + "." : detail + ". Select to view this section.";
      const action = sealed ? "Go to Projects ↗" : found ? "Open section ↗" : "View section ↗";
      return '<article class="record-card"><span class="record-meta">' + status + '</span>' +
        '<h3>' + escapeHtml(location.title) + '</h3><p>' + description + '</p>' +
        '<div class="contact-links"><button data-action="visit" data-id="' + escapeHtml(location.id) + '">' + action + '</button></div></article>';
    }).join("");
    byId("contentBody").innerHTML = '<p class="content-kicker">PORTFOLIO SECTIONS &middot; ' + String(discovered.size).padStart(2, "0") + ' / ' + String(locations.length).padStart(2, "0") + ' VIEWED</p><h2 id="contentTitle">Portfolio sections</h2>' +
      '<p class="content-lead">Choose a section directly, or explore the world to reach it.</p><div class="record-list">' + questRows + '</div>' +
      '<div class="empty-note">Controls: WASD or arrow keys to walk · drag to look · press E near a section to open it · at Projects, use E to strike the gate.</div>';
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
    showToast("PROJECTS GATE CLOSED · STRIKE TO OPEN");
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
      showToast("PROJECTS GATE CLOSED · PRESS E TO OPEN");
      return;
    }
    travelTo(id);
    openContent(id);
  }

  function handleAction(event) {
    const button = event.target.closest("[data-action]");
    if (!button) return;
    const action = button.dataset.action;
    if (action === "simple-view") showSimplePortfolio();
    else if (action === "game-view") showGameWorld();
    else if (action === "map") openMap();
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
    canvas.width = canvas.height = 512;
    const context = canvas.getContext("2d");
    context.fillStyle = baseColor;
    context.fillRect(0, 0, 512, 512);
    let state = seed * 9301 + 49297;
    const random = () => { state = (state * 233280 + 12345) % 2147483647; return state / 2147483647; };
    for (let index = 0; index < 9000; index++) {
      const light = random() > .55;
      context.fillStyle = light ? "rgba(184,174,131,.075)" : "rgba(24,39,28,.13)";
      const size = .5 + random() * 2.4;
      context.beginPath();
      context.ellipse(random() * 512, random() * 512, size * 1.7, size, random() * 3, 0, Math.PI * 2);
      context.fill();
    }
    context.strokeStyle = "rgba(194,183,137,.13)";
    context.lineWidth = 1;
    for (let index = 0; index < 900; index++) {
      const x = random() * 512, y = random() * 512;
      context.beginPath();
      context.moveTo(x, y);
      context.lineTo(x + (random() - .5) * 5, y + 2 + random() * 5);
      context.stroke();
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(44, 44);
    texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return texture;
  }

  function terrainHeight(x, z) {
    return .12 + Math.sin(x * .055) * .16 + Math.cos(z * .043) * .13 + Math.sin((x + z) * .12) * .035 + Math.cos((x - z) * .18) * .018;
  }

  function makeWorldTerrain() {
    const size = 200;
    const resolution = compact ? 72 : 100;
    const positions = [], uvs = [], indices = [];
    for (let row = 0; row <= resolution; row++) {
      for (let column = 0; column <= resolution; column++) {
        const x = (column / resolution - .5) * size;
        const z = (row / resolution - .5) * size;
        positions.push(x, terrainHeight(x, z), z);
        uvs.push(column / resolution, row / resolution);
      }
    }
    for (let row = 0; row < resolution; row++) {
      for (let column = 0; column < resolution; column++) {
        const a = row * (resolution + 1) + column;
        const b = a + 1, c = a + resolution + 1, d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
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

  function addLocationClearing(location, index) {
    addForest(location, index);
    addPath(location);
    addMarker(location);
  }

  function addWorldGround() {
    const ground = material("#ffffff", .98, { map: makeGroundTexture("#52694d", 19), color: "#ffffff" });
    addMesh(makeWorldTerrain(), ground, 0, 0, 0);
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
    const count = location.id ? (compact ? 14 : 24) : (compact ? 28 : 52);
    const trunkMaterial = material("#514437", .97);
    const trunkGeometry = new THREE.CylinderGeometry(.075, .15, 2.15, 8);
    const leafGeometries = [
      new THREE.ConeGeometry(.92, 1.55, 10, 2),
      new THREE.ConeGeometry(.72, 1.5, 10, 2),
      new THREE.ConeGeometry(.52, 1.35, 10, 2)
    ];
    const trunks = new THREE.InstancedMesh(trunkGeometry, trunkMaterial, count);
    const foliage = leafGeometries.map((geometry, layer) => {
      const mesh = new THREE.InstancedMesh(geometry, material("#ffffff", .96), count);
      mesh.userData.layer = layer;
      return mesh;
    });
    const leafColors = ["#304b39", "#3d5940", "#496448", "#586a4b", "#3c5544"].map((color) => new THREE.Color(color));
    const dummy = new THREE.Object3D();
    let state = seed + 81;
    const random = () => { state = (state * 16807) % 2147483647; return state / 2147483647; };
    for (let i = 0; i < count; i++) {
      const angle = random() * Math.PI * 2;
      const radius = location.radius * (.83 + random() * .38);
      const x = location.position[0] + Math.cos(angle) * radius;
      const z = location.position[1] + Math.sin(angle) * radius;
      const groundY = terrainHeight(x, z);
      const scale = .78 + random() * .55;
      const treeObstacle = new THREE.Object3D();
      treeObstacle.position.set(x, groundY, z);
      treeObstacle.userData.radius = .42 * scale;
      scene.userData.obstacles.push(treeObstacle);
      dummy.position.set(x, groundY + 1.07 * scale, z);
      dummy.rotation.set(0, random() * Math.PI, 0);
      dummy.scale.set(scale, scale, scale);
      dummy.updateMatrix(); trunks.setMatrixAt(i, dummy.matrix);
      for (let layer = 0; layer < foliage.length; layer++) {
        dummy.position.set(x, groundY + (1.8 + layer * .68) * scale, z);
        dummy.rotation.set(0, random() * Math.PI * 2, 0);
        dummy.scale.set(scale, scale * (.86 + random() * .2), scale);
        dummy.updateMatrix();
        foliage[layer].setMatrixAt(i, dummy.matrix);
        foliage[layer].setColorAt(i, leafColors[Math.floor(random() * leafColors.length)]);
      }
    }
    trunks.instanceMatrix.needsUpdate = true;
    trunks.castShadow = !compact;
    trunks.receiveShadow = !compact;
    foliage.forEach((mesh) => {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.castShadow = !compact;
      mesh.receiveShadow = !compact;
      scene.add(mesh);
    });
    scene.add(trunks);
  }

  function addPath(location) {
    const [x, z] = location.position;
    const stoneMaterial = material("#777568", .95);
    for (let step = 0; step < 8; step++) {
      const radius = location.radius * .65 - step * .48;
      const px = x + Math.sin(step * .57) * .22;
      const pz = z + radius;
      const stone = addMesh(new THREE.CylinderGeometry(.28, .34, .1, 9), stoneMaterial, px, terrainHeight(px, pz) + .045, pz);
      stone.rotation.y = step * .27;
    }
  }

  function makeRoofTexture() {
    const canvas = document.createElement("canvas");
    canvas.width = 512; canvas.height = 256;
    const context = canvas.getContext("2d");
    context.fillStyle = "#343a39";
    context.fillRect(0, 0, 512, 256);
    for (let row = 0; row < 16; row++) {
      const offset = row % 2 ? 16 : 0;
      for (let column = -1; column < 17; column++) {
        const x = column * 32 + offset, y = row * 16;
        context.fillStyle = (row + column) % 4 === 0 ? "#4b504d" : "#3c4240";
        context.fillRect(x + 1, y + 1, 30, 15);
        context.strokeStyle = "rgba(18,23,23,.7)";
        context.lineWidth = 1;
        context.beginPath(); context.moveTo(x + 2, y + 14); context.lineTo(x + 30, y + 14); context.stroke();
      }
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(3, 2);
    return texture;
  }

  function makeWoodTexture() {
    const canvas = document.createElement("canvas");
    canvas.width = 256; canvas.height = 256;
    const context = canvas.getContext("2d");
    context.fillStyle = "#503e2d"; context.fillRect(0, 0, 256, 256);
    for (let index = 0; index < 85; index++) {
      const x = index * 3 + (index % 4) * 2;
      context.strokeStyle = index % 3 ? "rgba(24,18,14,.25)" : "rgba(185,142,91,.14)";
      context.lineWidth = 1 + (index % 3);
      context.beginPath(); context.moveTo(x, 0); context.bezierCurveTo(x - 4, 70, x + 5, 180, x - 1, 256); context.stroke();
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    return texture;
  }

  function addShojiPanel(parent, x, y, z, width, height, wood, paper) {
    addMesh(new THREE.BoxGeometry(width, height, .055), paper, x, y, z, parent);
    const verticalBars = Math.max(2, Math.round(width / .32));
    const horizontalBars = Math.max(3, Math.round(height / .38));
    for (let index = 0; index <= verticalBars; index++) {
      const px = x - width / 2 + width * index / verticalBars;
      addMesh(new THREE.BoxGeometry(.045, height + .08, .09), wood, px, y, z + .035, parent);
    }
    for (let index = 0; index <= horizontalBars; index++) {
      const py = y - height / 2 + height * index / horizontalBars;
      addMesh(new THREE.BoxGeometry(width + .08, .045, .09), wood, x, py, z + .035, parent);
    }
  }

  function addJapaneseHall(parent, options = {}) {
    const width = options.width || 4.1;
    const depth = options.depth || 3.4;
    const height = options.height || 2.6;
    const wood = options.wood;
    const timber = options.timber;
    const paper = options.paper;
    const roof = options.roof;
    const wall = material(options.wall || "#777565", .96);
    addMesh(new THREE.BoxGeometry(width + .48, .2, depth + .48), material("#666256", .95), 0, .16, 0, parent);
    addMesh(new THREE.BoxGeometry(width, .14, depth), wood, 0, .31, 0, parent);

    const postX = width / 2 - .16, postZ = depth / 2 - .14;
    for (const side of [-1, 1]) for (const front of [-1, 1]) {
      const post = addMesh(new THREE.BoxGeometry(.19, height, .2), timber, side * postX, .34 + height / 2, front * postZ, parent);
      post.rotation.z = side * .012;
    }
    addMesh(new THREE.BoxGeometry(width + .18, .18, .22), timber, 0, .48, -postZ, parent);
    addMesh(new THREE.BoxGeometry(width + .34, .22, .24), timber, 0, height + .28, 0, parent);
    addMesh(new THREE.BoxGeometry(.16, height - .2, depth - .28), wall, -postX, .34 + height / 2, 0, parent);
    addMesh(new THREE.BoxGeometry(.16, height - .2, depth - .28), wall, postX, .34 + height / 2, 0, parent);
    addMesh(new THREE.BoxGeometry(width - .2, height - .2, .14), wall, 0, .34 + height / 2, -postZ, parent);

    const gableShape = new THREE.Shape();
    gableShape.moveTo(-width * .38, 0);
    gableShape.lineTo(0, .55);
    gableShape.lineTo(width * .38, 0);
    gableShape.closePath();
    for (const side of [-1, 1]) {
      const gable = addMesh(new THREE.ShapeGeometry(gableShape), wall, 0, height + .42, side * (depth / 2 + .42), parent);
      if (side < 0) gable.rotation.y = Math.PI;
    }

    const doorWidth = (width - .68) / 2;
    if (!options.openFront) {
      for (const side of [-1, 1]) {
        addShojiPanel(parent, side * doorWidth / 2, 1.38, postZ, doorWidth, 2.05, wood, paper);
      }
    }
    for (const side of [-1, 1]) {
      addMesh(new THREE.BoxGeometry(.1, height, .12), timber, side * postX, .34 + height / 2, postZ, parent);
    }

    const roofShape = new THREE.Shape();
    roofShape.moveTo(-width / 2 - .48, -.16);
    roofShape.quadraticCurveTo(-width * .34, -.06, 0, .66);
    roofShape.quadraticCurveTo(width * .34, -.06, width / 2 + .48, -.16);
    roofShape.lineTo(width / 2 + .48, -.31);
    roofShape.lineTo(-width / 2 - .48, -.31);
    roofShape.closePath();
    const roofGeometry = new THREE.ExtrudeGeometry(roofShape, { depth: depth + .78, steps: 1, bevelEnabled: false, curveSegments: 8 });
    roofGeometry.translate(0, 0, -(depth + .78) / 2);
    addMesh(roofGeometry, roof, 0, height + .45, 0, parent);
    const ridge = addMesh(new THREE.CylinderGeometry(.105, .105, depth + .95, 10), timber, 0, height + 1.04, 0, parent);
    ridge.rotation.x = Math.PI / 2;
    for (const side of [-1, 1]) {
      const eave = addMesh(new THREE.BoxGeometry(.14, .18, depth + .88), timber, side * (width / 2 + .43), height + .28, 0, parent);
      eave.rotation.z = side * .06;
    }
  }

  function addStoneLantern(parent, x, z, stone) {
    addMesh(new THREE.CylinderGeometry(.16, .21, .75, 8), stone, x, .48, z, parent);
    addMesh(new THREE.BoxGeometry(.72, .14, .62), stone, x, .9, z, parent);
    addMesh(new THREE.BoxGeometry(.48, .4, .4), material("#45483e", .97), x, 1.17, z, parent);
    addMesh(new THREE.ConeGeometry(.43, .24, 8), stone, x, 1.49, z, parent);
    addMesh(new THREE.CylinderGeometry(.09, .09, .16, 7), stone, x, 1.68, z, parent);
  }

  function addLandmark(location) {
    const [x, z] = location.position;
    const stone = material("#706f63", .98);
    const woodMap = makeWoodTexture();
    const tileMap = makeRoofTexture();
    const timber = material("#4b3829", .92, { map: woodMap });
    const wood = material("#68513a", .93, { map: woodMap });
    const roof = material("#ffffff", .94, { map: tileMap, color: "#ffffff" });
    const paper = material("#b6b29f", .96);
    const group = new THREE.Group();
    group.position.set(x, terrainHeight(x, z), z);
    scene.add(group);

    const courtyard = addMesh(new THREE.CylinderGeometry(3.35, 3.55, .24, 28), stone, 0, .1, 0, group);
    courtyard.receiveShadow = true;
    const hallOptions = { wood, timber, paper, roof, width: location.id === "career" ? 4.7 : 4.1, depth: 3.4, height: 2.55, openFront: location.id === "projects" };
    addJapaneseHall(group, hallOptions);

    if (location.id === "home") {
      const gateWood = material("#713b2d", .92, { map: woodMap });
      for (const side of [-1, 1]) {
        addMesh(new THREE.CylinderGeometry(.18, .23, 3.25, 10), gateWood, side * 2.7, 1.72, 2.7, group);
        addMesh(new THREE.CylinderGeometry(.3, .3, .16, 10), gateWood, side * 2.7, 3.34, 2.7, group);
      }
      addMesh(new THREE.BoxGeometry(6.3, .28, .34), gateWood, 0, 3.34, 2.7, group).rotation.z = -.035;
      addMesh(new THREE.BoxGeometry(5.5, .18, .28), gateWood, 0, 3.02, 2.7, group);
    } else if (location.id === "origin") {
      addMesh(new THREE.BoxGeometry(1.15, .45, .18), material("#4f4637", .96), 0, 1.25, 1.79, group);
      for (let row = 0; row < 4; row++) {
        const stair = addMesh(new THREE.BoxGeometry(2.2 - row * .18, .13, .32), stone, 0, .14 + row * .13, 2.45 - row * .34, group);
        stair.rotation.x = -.025;
      }
    } else if (location.id === "career") {
      for (const side of [-1, 1]) {
        addStoneLantern(group, side * 2.5, 1.55, stone);
        addMesh(new THREE.BoxGeometry(.58, .95, .58), timber, side * 2.6, .66, -2.8, group);
      }
    } else if (location.id === "projects") {
      const doorCanvas = document.createElement("canvas");
      doorCanvas.width = 256; doorCanvas.height = 256;
      const context = doorCanvas.getContext("2d");
      context.fillStyle = "#49382a"; context.fillRect(0, 0, 256, 256);
      for (let row = 0; row < 8; row++) {
        context.fillStyle = row % 2 ? "#55412f" : "#49382a";
        context.fillRect(0, row * 33, 256, 31);
        context.strokeStyle = "rgba(26,20,16,.75)"; context.lineWidth = 3;
        context.beginPath(); context.moveTo(0, row * 33 + 31); context.lineTo(256, row * 33 + 31); context.stroke();
      }
      context.fillStyle = "#322c26";
      context.fillRect(23, 0, 13, 256); context.fillRect(220, 0, 13, 256);
      context.fillRect(0, 13, 256, 13); context.fillRect(0, 228, 256, 13);
      const doorTexture = new THREE.CanvasTexture(doorCanvas);
      doorTexture.colorSpace = THREE.SRGBColorSpace;
      const lockedDoor = new THREE.MeshStandardMaterial({ color: "#ffffff", map: doorTexture, roughness: .95, transparent: true, opacity: 1 });
      questBarrierMesh = addMesh(new THREE.BoxGeometry(2.55, 2.06, .13), lockedDoor, 0, 1.48, 1.83, group);
      for (const side of [-1, 1]) {
        addMesh(new THREE.CylinderGeometry(.065, .065, .62, 8), material("#292a25", .62, { metalness: .45 }), side * 1.08, 1.49, 1.93, group);
      }
    } else if (location.id === "skills") {
      for (const side of [-1, 1]) {
        addMesh(new THREE.CylinderGeometry(.07, .1, 1.7, 7), timber, side * 2.25, .96, 1.25, group);
        addMesh(new THREE.CylinderGeometry(.08, .08, .82, 7), wood, side * 2.25, 1.45, 1.25, group).rotation.z = Math.PI / 2;
        addMesh(new THREE.CapsuleGeometry(.08, .78, 3, 5), material("#827052", .99), side * 2.25, 1.1, 1.25, group);
      }
    } else {
      for (const side of [-1, 1]) addStoneLantern(group, side * 2.65, 1.7, stone);
    }

    const obstacle = new THREE.Mesh(new THREE.SphereGeometry(2.6, 12, 8), new THREE.MeshBasicMaterial({ visible: false }));
    obstacle.position.set(x, terrainHeight(x, z) + 1.1, z);
    obstacle.userData.radius = location.id === "career" ? 3.25 : 2.55;
    scene.add(obstacle);
    scene.userData.obstacles.push(obstacle);
  }

  function addMarker(location) {
    const [x, z] = location.position;
    const group = new THREE.Group();
    group.position.set(x + location.radius * .56, terrainHeight(x + location.radius * .56, z), z - .55);
    group.userData.locationId = location.id;
    const wood = material("#5b4934", .96);
    const board = material("#786548", .95);
    addMesh(new THREE.CylinderGeometry(.075, .11, 1.6, 8), wood, 0, .8, 0, group);
    addMesh(new THREE.BoxGeometry(.88, .86, .13), board, 0, 1.15, .02, group);
    addMesh(new THREE.BoxGeometry(.1, .96, .17), wood, -.4, 1.15, .03, group);
    addMesh(new THREE.BoxGeometry(.1, .96, .17), wood, .4, 1.15, .03, group);
    addMesh(new THREE.BoxGeometry(.94, .1, .17), wood, 0, .73, .03, group);
    addMesh(new THREE.BoxGeometry(.94, .1, .17), wood, 0, 1.57, .03, group);
    const badge = addMesh(new THREE.CircleGeometry(.17, 12), material("#ac9c76", .87), 0, 1.17, .105, group);
    badge.rotation.x = -.08;
    scene.add(group);
    markerObjects.push(group);
  }

  function addBridges() {
    const pathMaterials = ["#554e3d", "#625945", "#4e4a3c"].map((color) => material(color, 1));
    const edgeStone = material("#77776a", .96);
    for (let i = 0; i < locations.length; i++) {
      const start = locations[i];
      const end = locations[(i + 1) % locations.length];
      const sx = start.position[0], sz = start.position[1], ex = end.position[0], ez = end.position[1];
      const dx = ex - sx, dz = ez - sz;
      const length = Math.hypot(dx, dz);
      const ux = dx / length, uz = dz / length;
      const nx = -uz, nz = ux;
      const begin = start.radius * .82, finish = length - end.radius * .82;
      const span = finish - begin;
      const pieces = Math.max(2, Math.ceil(span / 1.15));
      for (let tile = 0; tile < pieces; tile++) {
        const distance = begin + (tile + .5) / pieces * span;
        const px = sx + ux * distance, pz = sz + uz * distance;
        const yaw = Math.atan2(ux, uz);
        const tileLength = span / pieces + .07;
        addMesh(new THREE.BoxGeometry(2.55, .035, tileLength), pathMaterials[i % pathMaterials.length], px, terrainHeight(px, pz) + .035, pz).rotation.y = yaw;
        if (tile % 2 === 0) for (const side of [-1, 1]) {
          const stoneX = px + nx * side * 1.42;
          const stoneZ = pz + nz * side * 1.42;
          const stone = addMesh(new THREE.DodecahedronGeometry(.19, 0), edgeStone, stoneX, terrainHeight(stoneX, stoneZ) + .08, stoneZ);
          stone.scale.set(1, .48 + (tile % 3) * .1, .78);
          stone.rotation.y = yaw + (side * .2);
        }
      }
    }
  }

  function addDistantMountains() {
    const palette = ["#718278", "#829086", "#66766c"];
    const count = compact ? 12 : 18;
    for (let i = 0; i < count; i++) {
      const angle = i / count * Math.PI * 2 + .13;
      const distance = 55 + (i % 4) * 4.2;
      const height = 17 + (i * 7 % 15);
      const radius = 9 + (i * 3 % 7);
      const geometry = new THREE.ConeGeometry(radius, height, 12, 4);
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
      peak.scale.set(1.15, 1, 1);
    }
  }

  function addAmbientParticles() {
    const count = reducedMotion ? 12 : compact ? 20 : 34;
    particlePositions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      particlePositions[i * 3] = (Math.random() - .5) * 46;
      particlePositions[i * 3 + 1] = Math.random() * 11 + .3;
      particlePositions[i * 3 + 2] = (Math.random() - .5) * 46;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(particlePositions, 3));
    particles = new THREE.Points(geometry, new THREE.PointsMaterial({ color: "#d4c9a8", size: compact ? .025 : .032, transparent: true, opacity: .22, sizeAttenuation: true, depthWrite: false }));
    scene.add(particles);
  }

  function addPlayer() {
    player = new THREE.Group();
    const armor = material("#303b3b", .48, { metalness: .48 });
    const ironEdge = material("#59605a", .39, { metalness: .58 });
    const lacquer = material("#252e30", .36, { metalness: .52 });
    const cord = material("#743b36", .86);
    const cloth = material("#414744", .97);
    const hakama = material("#343c37", .98);
    const skin = material("#c99e85", .91);
    const hair = material("#20211f", .48);
    const tie = material("#763f37", .86);
    const boots = material("#40382f", .94);
    const steel = material("#aeb6b2", .27, { metalness: .84 });
    const brass = material("#82704c", .46, { metalness: .55 });

    const addCord = (start, end, radius = .018, mat = cord) => {
      const from = new THREE.Vector3(...start), to = new THREE.Vector3(...end);
      const direction = new THREE.Vector3().subVectors(to, from);
      const cordMesh = addMesh(new THREE.CylinderGeometry(radius, radius, direction.length(), 6), mat, 0, 0, 0, player);
      cordMesh.position.copy(from).add(to).multiplyScalar(.5);
      cordMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
      return cordMesh;
    };

    addMesh(new THREE.CapsuleGeometry(.23, .42, 4, 10), cloth, 0, 1.27, 0, player);
    for (const side of [-1, 1]) {
      const leg = addMesh(new THREE.CylinderGeometry(.17, .23, .82, 10), hakama, side * .17, .57, 0, player);
      leg.rotation.z = side * -.035;
      addMesh(new THREE.CylinderGeometry(.12, .16, .39, 9), lacquer, side * .17, .235, .035, player);
      addMesh(new THREE.BoxGeometry(.25, .09, .34), boots, side * .17, .075, .13, player);
      addMesh(new THREE.BoxGeometry(.2, .035, .055), tie, side * .17, .13, .29, player);
    }
    for (let pleat = -2; pleat <= 2; pleat++) {
      addMesh(new THREE.BoxGeometry(.018, .57, .022), cloth, pleat * .12, .55, .205, player);
    }

    addMesh(new THREE.BoxGeometry(.64, .12, .46), tie, 0, 1.015, 0, player);
    addMesh(new THREE.BoxGeometry(.16, .14, .06), brass, 0, 1.015, .25, player);
    addMesh(new THREE.CapsuleGeometry(.28, .43, 4, 10), armor, 0, 1.31, .045, player);
    for (let row = 0; row < 4; row++) {
      const y = 1.15 + row * .13;
      for (let column = -1; column <= 1; column++) {
        const x = column * .125;
        const plate = addMesh(new THREE.CapsuleGeometry(.058, .075, 3, 6), row % 2 ? lacquer : ironEdge, x, y, .29 + (1 - Math.abs(column) * .35) * .045, player);
        plate.scale.set(1, .82, .48);
      }
      const direction = row % 2 ? -1 : 1;
      addCord([-0.21, y - .025, .335], [direction * .21, y + .035, .335], .012);
    }
    for (let panel = -2; panel <= 2; panel++) {
      const x = panel * .145;
      const skirtPlate = addMesh(new THREE.CapsuleGeometry(.07, .24, 3, 6), panel % 2 ? lacquer : armor, x, .79, .275, player);
      skirtPlate.scale.set(.84, 1, .55);
      addMesh(new THREE.BoxGeometry(.018, .28, .018), cord, x, .79, .31, player);
    }
    addMesh(new THREE.BoxGeometry(.15, .36, .045), cloth, -.09, 1.47, .25, player).rotation.z = -.26;
    addMesh(new THREE.BoxGeometry(.15, .36, .045), cloth, .09, 1.47, .25, player).rotation.z = .26;

    for (const side of [-1, 1]) {
      const upperArm = addMesh(new THREE.CapsuleGeometry(.12, .25, 4, 8), cloth, side * .34, 1.35, 0, player);
      upperArm.rotation.z = side * -.32;
      const sleeve = addMesh(new THREE.CylinderGeometry(.11, .15, .39, 10), cloth, side * .43, 1.11, .04, player);
      sleeve.rotation.z = side * -.27;
      const forearmGuard = addMesh(new THREE.CylinderGeometry(.12, .14, .3, 8), lacquer, side * .48, .99, .1, player);
      forearmGuard.rotation.z = side * -.3;
      addMesh(new THREE.SphereGeometry(.08, 12, 9), skin, side * .53, .83, .18, player);

      const shoulder = addMesh(new THREE.SphereGeometry(.205, 14, 10), armor, side * .32, 1.55, .005, player);
      shoulder.scale.set(1.22, 1.05, .57);
      for (let row = 0; row < 3; row++) {
        const plate = addMesh(new THREE.BoxGeometry(.33 - row * .025, .065, .17), row % 2 ? lacquer : ironEdge, side * .32, 1.64 - row * .095, .105, player);
        plate.rotation.z = side * -.08;
      }
      for (let row = 0; row < 3; row++) {
        addCord([side * .2, 1.61 - row * .095, .205], [side * .44, 1.56 - row * .095, .205], .012);
      }
    }

    addMesh(new THREE.CylinderGeometry(.075, .09, .18, 10), skin, 0, 1.61, 0, player);
    const face = addMesh(new THREE.SphereGeometry(.175, 18, 14), skin, 0, 1.86, .025, player);
    face.scale.set(.94, 1.08, .92);
    for (const side of [-1, 1]) {
      addMesh(new THREE.SphereGeometry(.014, 8, 6), hair, side * .058, 1.88, .184, player);
      const lock = addMesh(new THREE.CapsuleGeometry(.04, .22, 3, 7), hair, side * .16, 1.73, .025, player);
      lock.rotation.z = side * .14;
    }
    addMesh(new THREE.SphereGeometry(.018, 8, 6), skin, 0, 1.81, .195, player).scale.set(.8, 1.25, 1);
    addMesh(new THREE.BoxGeometry(.045, .01, .012), material("#795347", .94), 0, 1.75, .188, player);

    const braid = addMesh(new THREE.CapsuleGeometry(.065, .62, 5, 8), hair, 0, 1.4, -.23, player);
    braid.rotation.x = -.12;
    addMesh(new THREE.TorusGeometry(.077, .018, 5, 14), tie, 0, 1.85, -.22, player).rotation.x = Math.PI / 2;
    const helmet = addMesh(new THREE.SphereGeometry(.22, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), lacquer, 0, 2.005, -.01, player);
    helmet.scale.set(1.02, .9, 1.04);
    addMesh(new THREE.CylinderGeometry(.25, .265, .055, 16), ironEdge, 0, 1.99, 0, player);
    addMesh(new THREE.BoxGeometry(.52, .07, .18), lacquer, 0, 1.99, .14, player);
    for (let rib = -2; rib <= 2; rib++) {
      const strip = addMesh(new THREE.BoxGeometry(.022, .18, .027), ironEdge, rib * .075, 2.1, .17 - Math.abs(rib) * .022, player);
      strip.rotation.z = rib * -.12;
    }
    for (let layer = 0; layer < 3; layer++) {
      const neckGuard = addMesh(new THREE.BoxGeometry(.4 - layer * .035, .075, .11), lacquer, 0, 1.82 - layer * .075, -.16, player);
      neckGuard.rotation.x = -.12;
    }
    const crest = addMesh(new THREE.TorusGeometry(.13, .023, 7, 20, Math.PI * 1.3), brass, 0, 2.21, .15, player);
    crest.rotation.z = -.18;
    addMesh(new THREE.SphereGeometry(.038, 9, 7), brass, 0, 2.07, .2, player);

    const scabbard = new THREE.Group();
    scabbard.position.set(-.32, .74, -.08);
    scabbard.rotation.z = .31;
    player.add(scabbard);
    addMesh(new THREE.CapsuleGeometry(.043, .76, 5, 8), lacquer, 0, 0, 0, scabbard);
    addMesh(new THREE.ConeGeometry(.046, .13, 8), brass, 0, -.43, 0, scabbard);
    addMesh(new THREE.TorusGeometry(.05, .012, 5, 12), brass, 0, .35, 0, scabbard).rotation.x = Math.PI / 2;
    addMesh(new THREE.TorusGeometry(.05, .012, 5, 12), brass, 0, -.26, 0, scabbard).rotation.x = Math.PI / 2;

    samuraiSword = new THREE.Group();
    samuraiSword.position.set(.55, .84, .2);
    samuraiSword.rotation.z = -.62;
    player.add(samuraiSword);
    addMesh(new THREE.CylinderGeometry(.035, .039, .34, 9), lacquer, 0, .1, 0, samuraiSword);
    for (let wrap = 0; wrap < 6; wrap++) {
      const braidWrap = addMesh(new THREE.TorusGeometry(.041, .008, 5, 12), tie, 0, -.045 + wrap * .055, 0, samuraiSword);
      braidWrap.rotation.x = Math.PI / 2;
    }
    addMesh(new THREE.SphereGeometry(.04, 9, 7), brass, 0, -.085, 0, samuraiSword);
    const guard = addMesh(new THREE.TorusGeometry(.105, .015, 6, 20), ironEdge, 0, .29, 0, samuraiSword);
    guard.rotation.x = Math.PI / 2;
    addMesh(new THREE.CylinderGeometry(.105, .105, .025, 16), lacquer, 0, .29, 0, samuraiSword);
    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(-.035, .31);
    bladeShape.lineTo(-.045, .4);
    bladeShape.quadraticCurveTo(-.015, .78, .045, 1.13);
    bladeShape.quadraticCurveTo(.063, 1.23, .09, 1.3);
    bladeShape.quadraticCurveTo(.063, 1.17, .045, 1.09);
    bladeShape.lineTo(.012, .4);
    bladeShape.lineTo(.015, .31);
    bladeShape.closePath();
    const bladeGeometry = new THREE.ExtrudeGeometry(bladeShape, { depth: .022, bevelEnabled: true, bevelSegments: 2, steps: 1, bevelSize: .006, bevelThickness: .004 });
    addMesh(bladeGeometry, steel, 0, 0, -.011, samuraiSword);

    player.position.set(0, terrainHeight(0, 5.3), 5.3);
    scene.add(player);
  }

  function isWalkable(x, z) {
    return Math.hypot(x, z) < 38;
  }

  function groundHeight(x, z) {
    return terrainHeight(x, z);
  }

  function createSlashEffect() {
    if (!player) return;
    slashEffect = new THREE.Group();
    slashEffect.position.set(.04, 1.08, .72);
    const arcMaterial = new THREE.MeshBasicMaterial({ color: "#d6ddd8", transparent: true, opacity: .56, side: THREE.DoubleSide, depthWrite: false });
    const arc = new THREE.Mesh(new THREE.TorusGeometry(.82, .022, 5, 32, Math.PI * 1.15), arcMaterial);
    arc.rotation.z = -.45;
    slashEffect.add(arc);
    const glintMaterial = new THREE.MeshBasicMaterial({ color: "#ece9da", transparent: true, opacity: .64, depthWrite: false });
    for (let i = 0; i < 2; i++) {
      const glint = new THREE.Mesh(new THREE.SphereGeometry(.024 + i * .006, 6, 5), glintMaterial);
      glint.position.set((i ? 1 : -1) * .35, .12 + i * .16, .01);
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
        const opening = Math.min(1, (progress - .42) / .4);
        questBarrierMesh.rotation.y = -opening * Math.PI * .48;
        questBarrierMesh.position.x = -opening * .34;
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
      byId("promptVerb").textContent = sealedQuest ? "OPEN PROJECTS GATE" : "OPEN SECTION";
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
    showSimplePortfolio();
  }

  async function initialize() {
    if (gameInitialized || gameInitializing) return;
    gameInitializing = true;
    try {
      setLoading(8, "Preparing the mountain valley…");
      THREE = await import("https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js");
      if (simpleMode) return;
      if (!window.WebGLRenderingContext) throw new Error("WebGL is not available in this browser.");
      renderer = new THREE.WebGLRenderer({ canvas: byId("world"), antialias: !compact, alpha: false, powerPreference: "high-performance" });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      renderer.shadowMap.enabled = !compact;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      scene = new THREE.Scene();
      scene.background = new THREE.Color("#b8c3b7");
      scene.fog = new THREE.Fog("#b8c3b7", 44, 96);
      scene.userData.obstacles = [];
      camera = new THREE.PerspectiveCamera(43, window.innerWidth / window.innerHeight, .1, 180);
      clock = new THREE.Clock();
      scene.add(new THREE.HemisphereLight("#e8eee1", "#354239", 1.55));
      const sun = new THREE.DirectionalLight("#fff0d5", 3.05);
      sun.position.set(-24, 38, 22);
      sun.castShadow = !compact;
      sun.shadow.mapSize.set(compact ? 512 : 2048, compact ? 512 : 2048);
      sun.shadow.camera.left = -42; sun.shadow.camera.right = 42; sun.shadow.camera.top = 42; sun.shadow.camera.bottom = -42;
      scene.add(sun);

      setLoading(18, "Setting the mountain valley…");
      addWorldGround();
      addDistantMountains();
      addBridges();
      setLoading(32, "Winding paths through the forest…");
      locations.forEach(addLocationClearing);
      addForest({ position: [0, 0], radius: 50 }, 17);
      setLoading(67, "Building the landmarks…");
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
      gameInitialized = true;
      renderer.setAnimationLoop(simpleMode ? null : render);
      updateProgress();
      setLoading(100, "The world is ready.");
      setTimeout(() => byId("loading").classList.add("is-ready"), 360);
    } catch (error) {
      buildFallback(error);
    } finally {
      gameInitializing = false;
    }
  }

  function render() {
    if (document.hidden || !renderer || !scene) return;
    const delta = Math.min(clock.getDelta(), .05);
    const elapsed = clock.elapsedTime;
    if (!reducedMotion) {
      if (particles) {
        const positions = particles.geometry.attributes.position;
        for (let i = 0; i < positions.count; i++) {
          const y = positions.getY(i) - delta * (.035 + (i % 4) * .012);
          positions.setY(i, y < .12 ? 9 + (i % 5) * .55 : y);
        }
        positions.needsUpdate = true;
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
    if (document.hidden || simpleMode) renderer.setAnimationLoop(null);
    else { clock.getDelta(); renderer.setAnimationLoop(render); }
  });

  updateProgress();
  if (new URLSearchParams(window.location.search).get("view") === "3d") initialize();
  else showSimplePortfolio();
})();
