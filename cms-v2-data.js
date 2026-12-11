/* CyberAlfa CMS v2 default content.
   This file is an additive CMS data layer; it does not replace website markup. */
export const DEFAULT_DESIGN_PROFILES = Object.freeze({
  dark: {
    "bg": "#050607",
    "panel": "#0a0d0e",
    "line": "#1c2425",
    "text": "#e9eeee",
    "muted": "#849091",
    "green": "#b7ff43",
    "green2": "#72d51b",
    "heading": "#ffffff",
    "paragraph": "#aab5b5",
    "heroHeading": "#ffffff",
    "heroText": "#aab5b5",
    "navText": "#849091",
    "navHover": "#b7ff43",
    "aboutHeading": "#ffffff",
    "aboutText": "#aab5b5",
    "qualificationsHeading": "#ffffff",
    "qualificationTitle": "#f0f5f3",
    "qualificationInstitution": "#b7ff43",
    "qualificationText": "#9aa8a8",
    "skillsHeading": "#ffffff",
    "skillTitle": "#f0f5f3",
    "skillText": "#9aa8a8",
    "researchHeading": "#ffffff",
    "researchTitle": "#f0f5f3",
    "researchText": "#9aa8a8",
    "projectsHeading": "#ffffff",
    "projectTitle": "#f0f5f3",
    "projectText": "#9aa8a8",
    "toolkitHeading": "#ffffff",
    "toolkitText": "#aab5b5",
    "contactHeading": "#ffffff",
    "contactText": "#aab5b5",
    "cardBg": "#0a0d0e",
    "cardBorder": "#1c2425",
    "cardTitle": "#f0f5f3",
    "cardText": "#849091",
    "buttonBg": "#b7ff43",
    "buttonText": "#080a08",
    "footerText": "#849091"
},
  light: {
    "bg": "#f3f7f3",
    "panel": "#ffffff",
    "line": "#d7e2d9",
    "text": "#17251d",
    "muted": "#586a60",
    "green": "#397d13",
    "green2": "#316d10",
    "heading": "#17251d",
    "paragraph": "#586a60",
    "heroHeading": "#17251d",
    "heroText": "#52645a",
    "navText": "#586a60",
    "navHover": "#397d13",
    "aboutHeading": "#17251d",
    "aboutText": "#586a60",
    "qualificationsHeading": "#17251d",
    "qualificationTitle": "#1b2b21",
    "qualificationInstitution": "#08788a",
    "qualificationText": "#53645a",
    "skillsHeading": "#17251d",
    "skillTitle": "#1b2b21",
    "skillText": "#53645a",
    "researchHeading": "#17251d",
    "researchTitle": "#1b2b21",
    "researchText": "#53645a",
    "projectsHeading": "#17251d",
    "projectTitle": "#1b2b21",
    "projectText": "#53645a",
    "toolkitHeading": "#1b2b21",
    "toolkitText": "#586a60",
    "contactHeading": "#17251d",
    "contactText": "#586a60",
    "cardBg": "#ffffff",
    "cardBorder": "#d7e2d9",
    "cardTitle": "#1b2b21",
    "cardText": "#53645a",
    "buttonBg": "#397d13",
    "buttonText": "#ffffff",
    "footerText": "#586a60"
}
});


// Web Paths Directory defaults copied from the supplied, existing paths-main page.
// Published Firestore data takes precedence over these fallbacks.
const DEFAULT_WEB_PATHS = [
  {
    "title": "Home",
    "category": "section",
    "kind": "INTERNAL SECTION",
    "path": "/#home",
    "href": "https://cyberalfa.netlify.app/#home",
    "desc": "Return to the main CyberAlfa landing section.",
    "icon": "⌂",
    "enabled": true
  },
  {
    "title": "About",
    "category": "section",
    "kind": "INTERNAL SECTION",
    "path": "/#about",
    "href": "https://cyberalfa.netlify.app/#about",
    "desc": "Background, profile and introduction.",
    "icon": "◈",
    "enabled": true
  },
  {
    "title": "Skills",
    "category": "section",
    "kind": "INTERNAL SECTION",
    "path": "/#skills",
    "href": "https://cyberalfa.netlify.app/#skills",
    "desc": "Technical skills and core capabilities.",
    "icon": "⌘",
    "enabled": true
  },
  {
    "title": "Research",
    "category": "section",
    "kind": "INTERNAL SECTION",
    "path": "/#research",
    "href": "https://cyberalfa.netlify.app/#research",
    "desc": "Research interests and security work.",
    "icon": "⌕",
    "enabled": true
  },
  {
    "title": "Projects",
    "category": "section",
    "kind": "INTERNAL SECTION",
    "path": "/#project",
    "href": "https://cyberalfa.netlify.app/#project",
    "desc": "Featured projects and practical builds.",
    "icon": "▦",
    "enabled": true
  },
  {
    "title": "Web Hosting Platform",
    "category": "section",
    "kind": "INTERNAL SECTION",
    "path": "/#web-hosting",
    "href": "https://cyberalfa.netlify.app/#web-hosting",
    "desc": "The Web Hosting Platform section.",
    "icon": "⌁",
    "enabled": true
  },
  {
    "title": "BS CyberSecurity",
    "category": "section",
    "kind": "INTERNAL SECTION",
    "path": "/#uni_study",
    "href": "https://cyberalfa.netlify.app/#uni_study",
    "desc": "University and study-related section.",
    "icon": "▤",
    "enabled": true
  },
  {
    "title": "Bug Analyzer",
    "category": "section",
    "kind": "INTERNAL SECTION",
    "path": "/#work",
    "href": "https://cyberalfa.netlify.app/#work",
    "desc": "Bug analyzer project section.",
    "icon": "⌬",
    "enabled": true
  },
  {
    "title": "Cyber Tool Box",
    "category": "section",
    "kind": "INTERNAL SECTION",
    "path": "/#tool",
    "href": "https://cyberalfa.netlify.app/#tool",
    "desc": "Cybersecurity tools collection section.",
    "icon": "⚙",
    "enabled": true
  },
  {
    "title": "Community Review",
    "category": "section",
    "kind": "INTERNAL SECTION",
    "path": "/#community-review",
    "href": "https://cyberalfa.netlify.app/#community-review",
    "desc": "Community feedback and review section.",
    "icon": "◎",
    "enabled": true
  },
  {
    "title": "Contact",
    "category": "section",
    "kind": "INTERNAL SECTION",
    "path": "/#contact",
    "href": "https://cyberalfa.netlify.app/#contact",
    "desc": "Open the contact section on CyberAlfa.",
    "icon": "↗",
    "enabled": true
  },
  {
    "title": "Play Game",
    "category": "project",
    "kind": "PROJECT LINK",
    "path": "cyberplaygame.netlify.app",
    "href": "https://cyberplaygame.netlify.app",
    "desc": "Open the CyberAlfa game project.",
    "icon": "▶",
    "enabled": true
  },
  {
    "title": "Neon Galaxy",
    "category": "project",
    "kind": "PROJECT LINK",
    "path": "vofbts765-spec.github.io/sky_game/",
    "href": "https://vofbts765-spec.github.io/sky_game/",
    "desc": "Launch the Neon Galaxy experience.",
    "icon": "✦",
    "enabled": true
  },
  {
    "title": "CMS Admin",
    "category": "project",
    "kind": "PROJECT LINK",
    "path": "cmsdash.netlify.app",
    "href": "https://cmsdash.netlify.app",
    "desc": "Open the CMS administration dashboard.",
    "icon": "▣",
    "enabled": true
  },
  {
    "title": "Public Media Hub",
    "category": "project",
    "kind": "PROJECT LINK",
    "path": "vofbts765-spec.github.io/publicmedia/",
    "href": "https://vofbts765-spec.github.io/publicmedia/",
    "desc": "Visit the public Media Hub.",
    "icon": "▧",
    "enabled": true
  },
  {
    "title": "Media Hub Admin",
    "category": "project",
    "kind": "PROJECT LINK",
    "path": "vofbts765-spec.github.io/adminmedia/",
    "href": "https://vofbts765-spec.github.io/adminmedia/",
    "desc": "Open the Media Hub admin interface.",
    "icon": "▤",
    "enabled": true
  },
  {
    "title": "Cyber Toolkit",
    "category": "project",
    "kind": "PROJECT LINK",
    "path": "cytoolkit.netlify.app",
    "href": "https://cytoolkit.netlify.app",
    "desc": "Open the Cyber Toolkit project.",
    "icon": "⌘",
    "enabled": true
  },
  {
    "title": "VulBug Calculator",
    "category": "project",
    "kind": "PROJECT LINK",
    "path": "vulbug.netlify.app",
    "href": "https://vulbug.netlify.app",
    "desc": "Launch the VulBug calculator project.",
    "icon": "∑",
    "enabled": true
  },
  {
    "title": "Feedback App",
    "category": "project",
    "kind": "PROJECT LINK",
    "path": "vofbts765-spec.github.io/feedbackpro/",
    "href": "https://vofbts765-spec.github.io/feedbackpro/",
    "desc": "Open the feedback application.",
    "icon": "✉",
    "enabled": true
  },
  {
    "title": "ARNetChat APK",
    "category": "project",
    "kind": "PROJECT LINK",
    "path": "appsgeyser.com · ARNetChat",
    "href": "https://files.appsgeyser.com/AR%20NetChat_20202294.apk?dl=true",
    "desc": "Open the existing ARNetChat APK link.",
    "icon": "▣",
    "enabled": true
  },
  {
    "title": "Open My CV",
    "category": "learning",
    "kind": "PROFILE & STUDY",
    "path": "vofbts765-spec.github.io/cmstest11/",
    "href": "https://vofbts765-spec.github.io/cmstest11/",
    "desc": "View the CV page.",
    "icon": "▤",
    "enabled": true
  },
  {
    "title": "Download CV",
    "category": "learning",
    "kind": "PROFILE & STUDY",
    "path": "cmstest11/?download=1",
    "href": "https://vofbts765-spec.github.io/cmstest11/?download=1",
    "desc": "Open the existing CV download route.",
    "icon": "↓",
    "enabled": true
  },
  {
    "title": "Registration",
    "category": "learning",
    "kind": "PROFILE & STUDY",
    "path": "regme.netlify.app",
    "href": "https://regme.netlify.app/",
    "desc": "Open the registration page.",
    "icon": "＋",
    "enabled": true
  },
  {
    "title": "University Study Notes",
    "category": "learning",
    "kind": "PROFILE & STUDY",
    "path": "vofbts765-spec.github.io/Uni_study_notes/",
    "href": "https://vofbts765-spec.github.io/Uni_study_notes/",
    "desc": "Open the university study notes site.",
    "icon": "▥",
    "enabled": true
  },
  {
    "title": "Pentesting Case Study",
    "category": "learning",
    "kind": "PROFILE & STUDY",
    "path": "case_study_web_pentesting/",
    "href": "https://vofbts765-spec.github.io/case_study_web_pentesting/",
    "desc": "Read the web pentesting case study.",
    "icon": "⌕",
    "enabled": true
  },
  {
    "title": "Security Notice",
    "category": "learning",
    "kind": "PROFILE & STUDY",
    "path": "secutity-notice/",
    "href": "https://vofbts765-spec.github.io/secutity-notice/",
    "desc": "Open the security notice page.",
    "icon": "⚑",
    "enabled": true
  },
  {
    "title": "Profile",
    "category": "learning",
    "kind": "PROFILE & STUDY",
    "path": "finalnextofsec/",
    "href": "https://vofbts765-spec.github.io/finalnextofsec/",
    "desc": "View the profile page.",
    "icon": "◉",
    "enabled": true
  },
  {
    "title": "Research Work",
    "category": "learning",
    "kind": "PROFILE & STUDY",
    "path": "cyberresearch.netlify.app",
    "href": "https://cyberresearch.netlify.app",
    "desc": "Open the research work site.",
    "icon": "⌬",
    "enabled": true
  },
  {
    "title": "Email",
    "category": "connect",
    "kind": "CONTACT & SOCIAL",
    "path": "mailto:a39189682@gmail.com",
    "href": "mailto:a39189682@gmail.com",
    "desc": "Compose an email using the existing contact address.",
    "icon": "✉",
    "enabled": true
  },
  {
    "title": "GitHub",
    "category": "connect",
    "kind": "CONTACT & SOCIAL",
    "path": "github.com/vofbts765-spec/",
    "href": "https://github.com/vofbts765-spec/",
    "desc": "Open the existing GitHub profile link.",
    "icon": "⌘",
    "enabled": true
  },
  {
    "title": "LinkedIn",
    "category": "connect",
    "kind": "CONTACT & SOCIAL",
    "path": "linkedin.com/in/v-kpk-boy-200479420",
    "href": "https://www.linkedin.com/in/v-kpk-boy-200479420",
    "desc": "Open the existing LinkedIn profile link.",
    "icon": "in",
    "enabled": true
  }
];

const DEFAULT_CONTENT = {
  siteTitle: "Abdurrahman | CyberSecurity Researcher & Penetester",
  metaDescription: "Official portfolio of Abdurrahman, a Cybersecurity and offensive security researcher specializing in web security and Penetesting.",
  heroStatus: "AVAILABLE FOR RESEARCH & COLLABORATION",
  heroEyebrow: "CYBERSECURITY // OFFENSIVE SECURITY",
  heroTitle: "Breaking systems.\nUnderstanding them.\nSecuring them.",
  heroDescription: "I’m Abdurrahman, a cybersecurity student exploring different areas of security, including web penetration testing, reverse engineering, Android APK analysis, and Security Operations Center (SOC) analysis. I’ve covered cybersecurity fundamentals and continue to build practical skills through hands-on projects, security labs, and SOC challenges. I enjoy understanding how applications work, identifying security weaknesses, and learning how security teams detect and investigate threats.",
  aboutTitle: "Curious by nature.\nOffensive by mindset.",
  aboutText: "I’m building my cybersecurity knowledge across both offensive and defensive security. My current focus includes web application testing, reverse engineering, and Android APK analysis, while I also spend time learning SOC workflows and practising security investigation challenges. Rather than limiting myself to one area, I want to understand how vulnerabilities are discovered, how applications behave internally, and how security incidents can be detected and investigated. I use personal projects and practical exercises to turn what I learn into experience.",
  aboutExtra: "This portfolio is designed as a living research profile - projects, write-ups, CTF, and certifications can be added as the journey grows.",
  qualificationsTitle: "Academic &\nTechnical Background",
  qualifications: [
    { status: "IN PROGRESS — 1ST SEMESTER", title: "BS in Cyber Security", institution: "Abasyn University", description: "Currently pursuing a Bachelor's degree focused on offensive security, network defense, ethical hacking methodologies, and core computing fundamentals.", state: "ongoing" },
    { status: "IN PROGRESS", title: "Web Development", institution: "Bano Qabil Program", description: "Alongside my cybersecurity work, I’m currently strengthening my technical core by taking a Web Development course with Bano Qabil. I believe a strong understanding of web architecture, frontend mechanics, and backend structures makes for a much sharper security perspective.", state: "ongoing" },
    { status: "IN PROGRESS", title: "Python programming", institution: "Simplilearn", description: "To further strengthen my programming capabilities, I am currently pursuing the Python Beginner Course on Simplilearn. This hands-on learning journey is helping me master core syntax, fundamental scripting logic, and problem-solving techniques, laying down a strong groundwork for software development and automation tasks.", state: "ongoing" },
    { status: "COMPLETED", title: "AI Corse", institution: "Action Digital", description: "Continuously expanding my technical skill set beyond traditional boundaries, I successfully completed a comprehensive Artificial Intelligence course from Active Digital. This program provided me with a solid foundational understanding of modern AI concepts, prompt engineering, and intelligent tool integration, allowing me to apply automated workflows and smart solutions practically in my daily projects.", state: "completed" },
    { status: "COMPLETED", title: "Cyber Security Fundamentals", institution: "Bano Qabil Program", description: "Enrolled in practical training covering core cybersecurity concepts, web application security testing, network analysis, and hands-on lab exercises.", state: "completed" },
    { status: "COMPLETED", title: "Diploma in Information Technology (DIT)", institution: "Government Technical College", description: "Completed a comprehensive IT diploma focusing on computer networking, database management systems (DBMS), software basics, and IT administration.", state: "completed" },
    { status: "COMPLETED", title: "Intermediate in Computer Science (ICS / CS)", institution: "Government College", description: "Completed 1st and 2nd year higher secondary education with a concentration in Computer Science, building core logic and technical fundamentals.", state: "completed" }
  ],
  skillsTitle: "Security\ntoolkit",
  skills: [
    { number: "01", title: "Web Security", description: "I practise web application security testing, study common vulnerability classes, and work on understanding their impact and possible remediation. My focus is on structured testing, documenting findings, and learning through authorized labs and practical projects.", tags: "XSS . SQLi . IDOR . SSRF . API" },
    { number: "02", title: "Reverse Engineering & Android APK Analysis", description: "I’m exploring reverse engineering and Android application analysis to understand how APK files are structured and how applications behave internally. My interests include APK modding, examining application components, and studying application security in controlled environments.", tags: "MASVS . STORAGE . AUTH" },
    { number: "03", title: "SOC Analysis & Blue Team", description: "I’m studying SOC analyst workflows, including security log analysis, suspicious activity investigation, threat detection, and incident triage. I also practise SOC challenges to improve my understanding of how defensive security teams identify and investigate potential threats.", tags: "LOG . DETECTION . EDR" },
    { number: "04", title: "Cybersecurity Fundamentals", description: "I’ve covered cybersecurity fundamentals and use that knowledge as a foundation for learning more advanced topics. I continue to strengthen my understanding of security principles, common attack patterns, defensive practices, and the technical concepts behind modern applications and systems.", tags: "RECON . ENUM . PENTEST" },
    { number: "05", title: "Research & Reporting", description: "Reproducing issues, documenting evidence, impact analysis and practical remediation.", tags: "WRITEUPS . CVE . REPORTS" }
  ],
  researchTitle: "What I'm\nexploring",
  research: [
    { code: "R-001", title: "Web Application Attack Surfaces", description: "Studying how modern applications expose trust boundaries and security assumptions.", status: "ACTIVE" },
    { code: "R-002", title: "Offensive Security Methodology", description: "Building workflows for reconnaissance, testing, evidence and reporting.", status: "ACTIVE" },
    { code: "R-003", title: "Security Write-ups", description: "Turning hands-on labs and CTF lessons into concise technical notes.", status: "BUILDING" },
    { code: "R-004", title: "BS CyberSecurity & Self Learning", description: "BS Cyber Security notes and study PDFs covering my university semesters and self-learning in detail.", status: "EXPLORE", url: "https://vofbts765-spec.github.io/Uni_study_notes/", button: "EXPLORE" }
  ],
  projectsTitle: "Selected\nWork",
  projects: [
    { number: "P01", category: "WEB SECURITY LAB", title: "Web Penetesting Lab", description: "A practical environment for learning web application security testing. I use lab exercises to study common vulnerabilities, examine application behaviour, record reproducible findings, and understand possible remediation. The goal is to improve my testing process and technical documentation through hands-on practice.", url: "https://vofbts765-spec.github.io/case_study_web_pentesting/", button: "Case study →", featured: true },
    { number: "P02", category: "RESEARCH", title: "Security Notes", description: "Structured notes on vulnerabilities, tools, methodologies and lessons learned.", url: "https://vofbts765-spec.github.io/secutity-notice/", button: "Read more →" },
    { number: "P03", category: "CTF / LABS", title: "Practice Labs", description: "Hands-on practice environments focused on enumeration, web exploitation and Linux fundamentals.", url: "https://vofbts765-spec.github.io/finalnextofsec/", button: "View profile →" }
  ],
  toolkitTitle: "Cyber Toolkit",
  toolkitBadge: "NEW RELEASE // OFFENSIVE SECURITY SUITE",
  toolkitDescription: "Cyber Toolkit brings several learning utilities together in one browser interface. It includes password-strength estimation, hash generation, an educational RSA demonstration, an HTML/CSS/JavaScript editor, and a Python practice environment. Many operations run locally in the browser; users should review each tool's limitations before using it with sensitive data.",
  toolkitUrl: "https://cytoolkit.netlify.app",
  researchToolTitle: "Bug Bounty Calculator",
  researchToolDescription: "An interactive payout estimator developed by Abdurrahman to streamline security research valuation. It calculates potential vulnerability rewards based on CVSS severity scores, target scope, and impact metrics.",
  researchToolUrl: "https://vulbug.netlify.app",
  hostingTitle: "Web Hosting Platform",
  hostingDescription: "I’m working on a web hosting project designed to make website deployment easier. The project aims to provide a way to upload website files and publish them through a live URL. It is still under development, and its deployment process, file management, and security controls will need to be tested before public release.",
  feedbackTitle: "Community Review & Feedback",
  feedbackDescription: "I’m continuously improving my projects as I learn more about cybersecurity and software development. If you’ve explored one of my tools or technical write-ups, I’d appreciate feedback on what worked well, what could be clearer, and what should be improved. Constructive feedback helps me identify gaps and make my work more useful.",
  feedbackUrl: "https://vofbts765-spec.github.io/feedbackpro/",
  contactTitle: "Let's build something\nmore secure.",
  contactDescription: "For research collaboration, university projects, security discussions, or professional opportunities.",
  contactEmail: "a39189682@gmail.com",
  githubUrl: "https://github.com/vofbts765-spec/",
  linkedinUrl: "https://www.linkedin.com/in/v-kpk-boy-200479420",
  footerText: "ABDURRAHMAN // SEC © 2026 — OFFENSIVE SECURITY RESEARCH BY ABDURRAHMAN STATUS: ONLINE",
  alfa: {
    enabled: true,
    kicker: "CyberAlfa / Research Initiative",
    label: "The idea behind the name",
    titleLead: "A name for the work",
    titleAccent: "beneath the surface.",
    introduction: "CyberAlfa’s research identity is ALFA: Advanced Low-level Flaw Analysis. The name points to a way of working: understand how software behaves, look closely at the assumptions beneath it, and examine weaknesses with care.",
    researchFocus: "The research focus includes vulnerability discovery, reverse engineering, software analysis and controlled exploit research. The aim is to turn careful technical work into findings that can be explained, reviewed and used to improve security.",
    longView: "The longer direction is to grow this initiative into a dedicated security research organization and, when the work and capability support it, a security company. That future should be built on evidence and useful work—not on claims made ahead of time.",
    buttonLabel: "Explore Our Vision",
    buttonUrl: "https://vofbts765-spec.github.io/ALFA_project/",
    note: "RESEARCH-LED / EVIDENCE-BASED / RESPONSIBLE BY DESIGN",
    cardEyebrow: "ALFA / 01",
    cardHeading: "Research identity",
    cardFooterLeft: "CYBERALFA",
    cardFooterRight: "SECURITY RESEARCH",
    letters: [
      { letter: "A", title: "Advanced", description: "Looking beyond the obvious." },
      { letter: "L", title: "Low-level", description: "Understanding what sits beneath the interface." },
      { letter: "F", title: "Flaw", description: "Finding and understanding software weaknesses." },
      { letter: "A", title: "Analysis", description: "Following evidence, context and responsible reporting." }
    ]
  },
  webPaths: DEFAULT_WEB_PATHS.map(item => ({ ...item })),
  webPathsSettings: {
    pageTitle: "View All Web Paths — CyberAlfa",
    eyebrow: "CYBERALFA / PATH DIRECTORY",
    headingMain: "One interface.",
    headingAccent: "Every path.",
    heroDescription: "Here you'll find my websites, projects, tools, and useful resources, all in one place.",
    ctaLabel: "Explore web paths",
    directoryKicker: "THE DIRECTORY",
    directoryTitle: "Explore all web paths",
    directoryDescription: "Search by name, category or URL. Choose a category to narrow the list.",
    footerLabel: "CYBERALFA",
    footerDescription: "Existing destinations collected in one place"
  },
  navLinks: [
    { label: "About", url: "#about" },
    { label: "Skills", url: "#skills" },
    { label: "Research", url: "#research" },
    { label: "Projects", url: "#project" },
    { label: "Web Hosting Platform", url: "#web-hosting" },
    { label: "Play Game", url: "https://cyberplaygame.netlify.app" },
    { label: "My CV", url: "cv.html" }
  ],
  cvEducation: [],
  cvExperience: [],
  cvProjects: [],
  cvCertifications: [],
  cvSkills: [],
  cv: {
    public: false,
    name: "Abdurrahman",
    headline: "Cybersecurity Student | Security Researcher",
    summary: "Write a concise professional summary about your background, interests, and goals.",
    email: "",
    location: "",
    website: "https://cyberalfa.netlify.app",
    github: "https://github.com/vofbts765-spec",
    linkedin: "",
    education: [],
    experience: [],
    cvProjects: [],
    certifications: [],
    skills: []
  },
  media: {
    logoUrl: "https://i.postimg.cc/gJLZN8H0/Whats-App-Image-2026-09-18-at-4-31-02-PM.jpg",
    profileUrl: "https://i.postimg.cc/rshDqw4v/My-Photo-Dp.jpg",
    backgroundVideoUrl: "https://www.shutterstock.com/shutterstock/videos/3401562239/preview/stock-footage-blue-hacker-desktop-console-with-scrolling-programming-code-loop-background-wallpaper.webm"
  },
  design: {
    // Legacy aliases remain for older CMS snapshots and integrations.
    bg: "#050607", panel: "#0a0d0e", line: "#1c2425", text: "#e9eeee", muted: "#849091", green: "#b7ff43", green2: "#72d51b",
    dark: { ...DEFAULT_DESIGN_PROFILES.dark },
    light: { ...DEFAULT_DESIGN_PROFILES.light }
  }
};

export function cloneDefaultContent() {
  return JSON.parse(JSON.stringify(DEFAULT_CONTENT));
}
