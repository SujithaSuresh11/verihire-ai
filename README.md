# VeriHire AI 🚀
### *Evidence-Based Explainable AI Hiring Platform*

VeriHire AI is a state-of-the-art, evidence-based, bias-mitigated, and highly explainable AI hiring and candidate auditing application. Built with **React 19**, **Vite**, **TypeScript**, and **Tailwind CSS**, it replaces traditional self-reported list matching with an automated "Resume X-Ray" pipeline and an "Explainable AI Hiring Score" engine. It extracts, cross-references, and analyzes verified codebase and professional timeline evidence to deliver auditable, transparent recruitment decisions.

---

## 🎨 Design Concept & Visual Language
VeriHire AI uses a **Premium Glassmorphism Dark/Light Theme** built with tailwind configurations:
- **Swiss/Modern Typography**: Using structured "Inter" sans-serif pairings with "JetBrains Mono" accents for auditable scores and integrity metrics.
- **Micro-interactions**: Seamless route-level transitions powered by **Motion** animations.
- **Architectural Honesty**: Zero "AI slop" or simulated infrastructure data; all metrics are grounded in actual, dynamic resume cross-references.

---

## ⚡ Key Features

### 1. 🔍 Resume X-Ray Engine
- Automatically parses text-based or uploaded PDF/Word resumes.
- Maps individual professional claims (skills, experience, degree, projects) into specific verifiable nodes.
- Classifies each claim into status categories: `VERIFIED`, `REJECTED`, `NEEDS VERIFICATION`, or `INCONSISTENCY DETECTED`.

### 2. 🧠 Explainable AI Hiring Score (0–100)
- Dynamically computes an overall hiring rating using standard industry weights:
  - **Technical Skills**: 30%
  - **Experience Relevance**: 25%
  - **Projects Portfolio**: 15%
  - **Academic Credentials**: 10%
  - **Supplementary Certifications**: 10%
  - **Resume Authenticity/Cohesion**: 10%
- Maps score outputs to six distinct recommendation levels (Outstanding, Highly Recommended, Recommended, Interview, Needs Verification, High Risk).
- Emits structured prose explanations, major strengths, weaknesses, key risk factor arrays, and top verified skills.

### 3. 📊 Role-Based Dashboards
- **Recruiter Portal**: Visualize applicant credibility scores, completion checklists, and category-level radar analytics.
- **Candidate Portal**: Upload resumes, track application progress, audit custom tech-stack credentials, and connect GitHub portfolios.
- **Operational Admin Console**: Analyze system-level parsing latencies, file success rates, security exceptions, and API health telemetry.

---

## 🛠️ Technology Stack
- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS (v4)
- **Routing**: React Router DOM (v7)
- **Icons**: Lucide React
- **Animations**: Motion (v12)
- **PDF Generation**: jsPDF
- **Persistence**: Safe, unified LocalStorage adapter simulating Cloud Firestore and Firebase Auth states.

---

## 🚀 Getting Started

### Prerequisites
Ensure you have **Node.js** (v18+) and **npm** (v9+) installed.

### Installation
1. Clone or download the repository contents into your environment.
2. In your terminal, run the following to install all dependencies:
   ```bash
   npm install
   ```

### Running Locally
To launch the Vite development server locally on port `3000`:
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser to interact with the application.

### Build & Compilation
To compile the React SPA for production deployment:
```bash
npm run build
```
This optimizes and outputs the static assets inside the `/dist` directory.

### Production Preview
To preview your compiled static assets locally:
```bash
npm run preview
```

---

## 📸 Interface Placeholders
- **Landing Hero**: High-contrast modern glass banner with dynamic typing effects.
- **Explainable Score Panel**: Circular interactive dial, slider matrices, strengths/weaknesses bento widgets.
- **Resume X-Ray Inspector**: Interactive timeline claims drawer, categorized status tabs, code block corroboration widgets.

---

## 🛡️ License
Distributed under the **MIT License**. Created with passion for high-integrity talent selection.
# VeriHire AI

## About the Project
VeriHire AI is an AI-based resume analysis and recruitment platform designed to simplify the hiring process and help evaluate candidate profiles.

## Key Features
- AI-based resume analysis
- Candidate profile evaluation
- Recruiter dashboard
- Resume scoring

## Technologies Used
- React
- JavaScript

## My Contribution
I independently worked on developing the project, including its core features and implementation, as part of a hackathon.

## Project Background
Developed as a hackathon project to explore how AI can make recruitment more efficient.
