/* Portfolio content lives here so the world and the writing can evolve independently. */
window.PORTFOLIO_DATA = {
  profile: {
    name: "Devashree Pravakar",
    role: "Software Engineer",
    statement: "Building scalable systems, solving complex problems, and creating meaningful technology.",
    email: "devashree.pravakar05@gmail.com",
    linkedin: "https://www.linkedin.com/in/devashree-pravakar/",
    github: "https://github.com/devashree1923",
    scholar: "https://scholar.google.com/scholar?q=%22Devashree+Pravakar%22"
  },
  locations: [
    { id: "home", number: "01", title: "Home", label: "Home", glyph: "✳", position: [0, 0], radius: 8.2, color: "#718d70" },
    { id: "origin", number: "02", title: "About & Education", label: "About", glyph: "⌂", position: [0, -23], radius: 7.8, color: "#718b83" },
    { id: "career", number: "03", title: "Experience", label: "Experience", glyph: "⌑", position: [22, -14], radius: 8.1, color: "#829081" },
    { id: "projects", number: "04", title: "Projects", label: "Projects", glyph: "✧", position: [22, 12], radius: 7.7, color: "#78958e" },
    { id: "skills", number: "05", title: "Skills & Achievements", label: "Skills & achievements", glyph: "◇", position: [0, 24], radius: 8.1, color: "#78876d" },
    { id: "contact", number: "06", title: "Contact", label: "Contact", glyph: "◎", position: [-22, 12], radius: 7.8, color: "#718d8a" },
    { id: "research", number: "07", title: "Research", label: "Research", glyph: "R", position: [-22, -14], radius: 7.8, color: "#91a482" }
  ],
  education: {
    degree: "B.Tech Computer Science and Engineering with Specialization in AI & ML",
    focus: "Artificial Intelligence & Machine Learning",
    institution: "Vellore Institute of Technology (VIT), Chennai",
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
        "Built automated workflows and anomaly detection pipelines on Eliza (internal multi-modal agentic AI platform) to streamline incident triage and operational response, reducing manual effort in identifying and routing production issues.",
        "Designed and developed high-throughput APIs for financial transactions with asynchronous message queue processing, ensuring reliability, idempotency, and data integrity under heavy load.",
        "Engineered large-file ingestion and data-loading pipelines using streaming/chunked processing and batch writes, preventing memory spikes and speeding up high-volume data loads.",
        "Hardened GitLab CI/CD pipelines and App Engine deployments with automated quality gates, cutting deployment failures by 60% and accelerating release cycles by 30%.",
        "Tuned complex SQL queries and database schemas (indexing, query rewrites, batching) for low-latency reads and writes under heavy concurrent load.",
        "Built Splunk dashboards and real-time alerts (SPL) to monitor API health, queue depth, latency, and error rates while analyzing transaction volumes, failure rates, and rejection patterns, enabling faster fault detection, incident response, and reconciliation issue spotting."
      ],
      technologies: ["Eliza", "Agentic AI", "High-throughput APIs", "Message queues", "Streaming", "SQL", "App Engine", "Splunk", "GitLab CI/CD"]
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
      description: "Developed MSCleanSumm to turn long surgical recordings into concise key-frame summaries, helping clinicians review procedure footage more efficiently.",
      technologies: ["YOLOv9", "Canny edge detection", "Gaussian Mixture Models", "Davies-Bouldin Index"],
      problem: "Surgical recordings are lengthy and time-consuming for medical professionals to review and analyze.",
      contributions: [
        "Used YOLOv9 to detect surgical instruments (0.985 accuracy), Canny edge detection to flag noisy or blurry frames, blood-percentage analysis to estimate surgical activity, and a model to filter out-of-body frames.",
        "Selected up to N key frames with Gaussian Mixture Model clustering, using the Davies-Bouldin Index to identify a suitable cluster count.",
        "In summarization experiments without the cleaning stages, achieved F1-measures of 54.9% on SumMe and 52.7% on TVSum."
      ],
      github: "https://devashree1923.github.io/Surgical-Video-Editing/",
      demo: ""
    },
    {
      title: "Endometrial Cancer Detection Using Pipelle Biopsies",
      category: "Computer vision",
      description: "Built a Python and OpenCV image-classification pipeline to detect uterine cancer in histopathological images from uterine Pipelle biopsy samples.",
      technologies: ["Python", "OpenCV"],
      problem: "Identify uterine cancer from histopathological Pipelle biopsy images.",
      contributions: ["Preprocessed biopsy image patches and handled class imbalance.", "Evaluated the image-classification pipeline."],
      github: "",
      demo: ""
    },
    {
      title: "Fuzzy Logic E-Commerce Price Comparison",
      category: "Data & product discovery",
      description: "Created a Streamlit price-comparison app that matches products across e-commerce stores and surfaces price drops despite inconsistent listings.",
      technologies: ["Streamlit", "Fuzzy matching", "Rate-aware scraping"],
      problem: "Compare product prices across stores when product listings use inconsistent names and descriptions.",
      contributions: ["Used fuzzy matching to normalize comparable listings.", "Applied rate-aware scraping to collect prices and surface price drops."],
      github: "",
      demo: ""
    },
    {
      title: "Nutrition Management & Diet Monitoring System",
      category: "Full-stack application",
      description: "Built a full-stack nutrition application for calorie tracking and personalized meal planning, with workflows for doctors and health records.",
      technologies: ["Full-stack web development"],
      problem: "Support nutrition tracking and meal planning alongside doctor and health-record workflows.",
      contributions: ["Implemented calorie tracking and personalized meal-planning workflows.", "Included doctor and health-record workflows."],
      github: "",
      demo: ""
    }
  ],
  research: [
    {
      type: "Conference paper",
      title: "Fuzzy Logic Based Product Comparison for Different E-Commerce Websites",
      authors: ["Devashree Pravakar", "Vrinda Anil Thaker", "Rewa Abhyankar", "Praveen Joe I R"],
      publication: "E-Business Technologies Conference Proceedings, Vol. 3, No. 1",
      details: "2023 · pp. 106–111",
      summary: "A cross-store comparison website that brings product listings together and helps shoppers compare offers and reviews, with email alerts for deals.",
      url: "https://www.ebt.rs/journals/index.php/conf-proc/article/view/146",
      linkLabel: "View paper"
    },
    {
      type: "Book chapter",
      title: "Harnessing the Power of Artificial Intelligence and Data Science",
      authors: ["V. Sakthivel", "Devashree Pravakar", "P. Prakash"],
      publication: "Advancement of Data Processing Methods for Artificial and Computing Intelligence · River Publishers",
      details: "2024 · pp. 305–327 · DOI: 10.1201/9781032630212-15",
      summary: "An overview of artificial intelligence and data science applications across healthcare, finance, e-commerce, education, transportation and agriculture.",
      url: "https://doi.org/10.1201/9781032630212-15",
      linkLabel: "View chapter"
    },
    {
      type: "Conference paper · ICOEI 2022",
      title: "Exploration on Task Scheduling using Optimization Algorithm in Cloud Computing",
      authors: ["K. Pradeep", "Devashree Pravakar"],
      publication: "2022 6th International Conference on Trends in Electronics and Informatics (ICOEI)",
      details: "2022 · pp. 874–877 · DOI: 10.1109/ICOEI53556.2022.9777120",
      summary: "Compares task-scheduling algorithms for cloud resource use and performance.",
      url: "https://ieeexplore.ieee.org/abstract/document/9777120",
      linkLabel: "View IEEE paper",
      showIn3D: true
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
