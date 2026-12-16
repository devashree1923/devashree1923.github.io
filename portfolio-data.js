/* Portfolio content lives here so the world and the writing can evolve independently. */
window.PORTFOLIO_DATA = {
  profile: {
    name: "Devashree Pravakar",
    role: "Software Engineer",
    statement: "Building scalable systems, solving complex problems, and creating meaningful technology.",
    email: "devashree.pravakar05@gmail.com",
    linkedin: "https://www.linkedin.com/in/devashree-pravakar/",
    github: "https://github.com/devashree1923",
    resume: "./Devashree_Pravakar_Resume.pdf"
  },
  locations: [
    { id: "home", number: "01", title: "The High Garden", label: "Home", glyph: "✳", position: [0, 0], radius: 8.2, color: "#718d70" },
    { id: "origin", number: "02", title: "The Archive of Origins", label: "About", glyph: "⌂", position: [0, -23], radius: 7.8, color: "#718b83" },
    { id: "career", number: "03", title: "The Meridian District", label: "Experience", glyph: "⌑", position: [22, -14], radius: 8.1, color: "#829081" },
    { id: "projects", number: "04", title: "The Quest Archipelago", label: "Projects", glyph: "✧", position: [22, 12], radius: 7.7, color: "#78958e" },
    { id: "skills", number: "05", title: "The Quieting Temple", label: "Skills & achievements", glyph: "◇", position: [0, 24], radius: 8.1, color: "#78876d" },
    { id: "contact", number: "06", title: "The Farwater Gate", label: "Contact", glyph: "◎", position: [-22, 12], radius: 7.8, color: "#718d8a" }
  ],
  education: {
    degree: "B.Tech Computer Science and Engineering",
    focus: "Artificial Intelligence & Machine Learning",
    institution: "VIT Chennai",
    cgpa: "9.41 CGPA",
    interests: ["Algorithms", "Backend engineering", "Distributed systems", "AI & machine learning"]
  },
  experience: [
    {
      company: "BNY",
      role: "Software Developer",
      timeline: "Jul 2024 – Present",
      summary: "Building backend systems and dependable workflows for financial technology.",
      contributions: [
        "Build high-throughput APIs for financial transaction workflows.",
        "Develop asynchronous message queue workflows and large-file ingestion and batch processing.",
        "Optimize SQL and support AWS S3 workflows, with Splunk dashboards and alerts for observability.",
        "Improve CI/CD quality gates, reducing deployment failures by 60% and release cycles by 30%."
      ],
      technologies: ["Message queues", "SQL", "AWS S3", "Splunk", "GitLab CI/CD"]
    },
    {
      company: "BrowserStack",
      role: "Software Engineering Intern",
      timeline: "Jan 2024 – Jun 2024",
      summary: "Contributed to services supporting more than 1.5 million daily Selenium and Appium executions.",
      contributions: [
        "Developed backend services using Node.js and Ruby on Rails.",
        "Worked with BigQuery and Elasticsearch analytics.",
        "Wrote end-to-end tests with Cypress, Playwright, and Puppeteer."
      ],
      technologies: ["Node.js", "Ruby on Rails", "BigQuery", "Elasticsearch", "Cypress", "Playwright", "Puppeteer"]
    },
    {
      company: "Boeing India",
      role: "Software Engineering Intern",
      timeline: "Jun 2023 – Aug 2023",
      summary: "Developed a React Native iOS application backed by PostgreSQL for synthetic maintenance training workflows.",
      contributions: ["Built an iOS application for synthetic maintenance training workflows."],
      technologies: ["React Native", "PostgreSQL"]
    },
    {
      company: "Samsung R&D Institute",
      role: "Software Engineering Intern",
      timeline: "Dec 2022 – Jul 2023",
      summary: "Created a synchronized streaming browser extension and its real-time messaging service.",
      contributions: ["Created a React browser extension for synchronized streaming experiences.", "Built a Node.js and Socket.io backend for real-time messaging."],
      technologies: ["React", "Node.js", "Socket.io"]
    }
  ],
  projects: [
    {
      title: "Automatic Summarization of Surgical Videos",
      category: "Research project",
      description: "",
      technologies: [],
      problem: "",
      contributions: [],
      github: "",
      demo: ""
    },
    {
      title: "Endometrial Cancer Detection Using Pipelle Biopsies",
      category: "Computer vision",
      description: "Built a histopathological image-classification pipeline, including biopsy-patch preprocessing, class-imbalance handling, and model evaluation.",
      technologies: ["Python", "OpenCV"],
      problem: "",
      contributions: [],
      github: "",
      demo: ""
    },
    {
      title: "Fuzzy Logic E-Commerce Price Comparison",
      category: "Data & product discovery",
      description: "Developed a Streamlit app that uses fuzzy matching and rate-aware scraping to normalize product listings across stores and surface price drops.",
      technologies: ["Streamlit", "Fuzzy matching", "Rate-aware scraping"],
      problem: "",
      contributions: [],
      github: "",
      demo: ""
    },
    {
      title: "Nutrition Management & Diet Monitoring System",
      category: "Full-stack application",
      description: "Created a full-stack web application for calorie tracking, personalized meal planning, and doctor and health-record workflows.",
      technologies: ["Full-stack web development"],
      problem: "",
      contributions: [],
      github: "",
      demo: ""
    }
  ],
  skills: [
    { category: "Programming", items: ["Java", "Python", "JavaScript"] },
    { category: "Backend", items: ["Node.js", "Ruby on Rails", "REST APIs", "Message queues"] },
    { category: "Infrastructure", items: ["AWS", "S3", "GitLab CI/CD", "Jenkins", "Splunk"] },
    { category: "Databases & analytics", items: ["SQL", "BigQuery", "Elasticsearch"] },
    { category: "AI & machine learning", items: ["Computer vision", "Machine learning", "Deep learning"] }
  ],
  achievements: ["800+ coding problems solved", "9.41 CGPA", "Professional experience & internships", "Research experience"]
};
