import type { Skill } from "@/types/content";

const gh = "https://github.com/rachiittt";
const pt = `${gh}/PharmaTrack-Pro`, pulse = `${gh}/pulse-uptime-monitor`, churn = `${gh}/player-churn-AI`, fraud = `${gh}/card-fraud-triage`, edu = `${gh}/edutrack-lms`;

/** Curated from code in the repositories, and from Rachit's own description of the work at WorldQuant. Nothing is listed because this website uses it. */
export const skills: Skill[] = [
  { name: "React", layer: "Frontend engineering", concepts: ["State and data flow", "Accessible forms", "Live data"], evidence: [
    { project: "PharmaTrack Pro", did: "Point of sale, inventory, purchasing and reports", url: `${pt}/tree/main/frontend` },
    { project: "Pulse", did: "Monitoring dashboard and public status page", url: pulse },
    { project: "EduTrack LMS", did: "Interface, accessibility and collaboration screens, with a team", url: edu } ] },
  { name: "TypeScript and JavaScript", layer: "Frontend engineering", concepts: ["Shared types across client and server", "Modelling states"], evidence: [
    { project: "Pulse", did: "One type for a monitor, from the database to the page", url: `${pulse}/tree/main/shared` },
    { project: "EduTrack LMS", did: "React client in TypeScript", url: edu },
    { project: "ProposalPilot", did: "The editor and the template engine in JavaScript", url: `${gh}/ProposalPilot` } ] },
  { name: "Tailwind CSS", layer: "Frontend engineering", concepts: ["Design tokens", "Responsive layout", "Dark mode"], evidence: [
    { project: "PharmaTrack Pro", did: "Light and dark themes from one set of tokens", url: `${pt}/tree/main/frontend` } ] },
  { name: "Node.js and Express", layer: "Backend engineering", concepts: ["REST APIs", "Validation at the edge", "Keeping secrets server-side"], evidence: [
    { project: "PharmaTrack Pro", did: "A small service for invitations and AI calls", url: `${pt}/tree/main/backend` },
    { project: "ProposalPilot", did: "Proposal generation with a local fallback", url: `${gh}/ProposalPilot` } ] },
  { name: "Durable Objects", layer: "Backend engineering", concepts: ["Single-writer consistency", "Alarms", "Portable storage layer"], evidence: [
    { project: "Pulse", did: "The scheduler and database at the edge", url: `${pulse}/tree/main/edge` } ] },
  { name: "Server-Sent Events", layer: "Backend engineering", concepts: ["One-way streaming", "Reconnection"], evidence: [
    { project: "Pulse", did: "Status changes pushed to open pages", url: `${pulse}/tree/main/server` } ] },
  { name: "Automated testing", layer: "Development and testing tools", concepts: ["Pure cores", "Testing against a real database", "Continuous integration"], evidence: [
    { project: "PharmaTrack Pro", did: "44 tests that run the real migrations in PGlite", url: pt },
    { project: "Pulse", did: "104 tests, from the state machine to the API", url: pulse } ] },
  { name: "PostgreSQL and SQL", layer: "Databases and infrastructure", concepts: ["Transactions", "Row locks", "PL/pgSQL", "Idempotency"], evidence: [
    { project: "PharmaTrack Pro", did: "Billing, returns and purchasing as database functions", url: `${pt}/tree/main/supabase/migrations` } ] },
  { name: "Supabase", layer: "Databases and infrastructure", concepts: ["Row Level Security", "Multi-tenancy", "Realtime"], evidence: [
    { project: "PharmaTrack Pro", did: "Policies that isolate each pharmacy and role", url: `${pt}/blob/main/supabase/migrations/20261114000005_rls.sql` } ] },
  { name: "SQLite", layer: "Databases and infrastructure", concepts: ["Partial unique indexes", "Rollup tables"], evidence: [
    { project: "Pulse", did: "Checks, incidents and daily totals in one transaction", url: `${pulse}/blob/main/server/store.ts` } ] },
  { name: "MongoDB", layer: "Databases and infrastructure", concepts: ["Document modelling", "Permission requests"], evidence: [
    { project: "EduTrack LMS", did: "Requests between teachers to share a course, with a team", url: edu } ] },
  { name: "Python and pandas", layer: "Machine learning and quantitative research", concepts: ["Cleaning", "Exploratory analysis", "Statistical tests"], evidence: [
    { project: "DiabeticCare", did: "Statistical analysis of 69,990 hospital encounters", url: `${gh}/DiabeticCare` },
    { project: "Card Fraud Triage", did: "Exploratory analysis of 284,807 transactions, with a team", url: fraud } ] },
  { name: "scikit-learn", layer: "Machine learning and quantitative research", concepts: ["Mixture models", "Model selection", "Evaluation under imbalance"], evidence: [
    { project: "Card Fraud Triage", did: "I led the baseline model, a Gaussian mixture; a teammate committed its code", url: `${fraud}/tree/main/src/fraud_detection` },
    { project: "ChurnSense AI", did: "Random Forest on 40,034 player records", url: churn } ] },
  { name: "LangGraph and retrieval", layer: "Machine learning and quantitative research", concepts: ["Explicit state", "Vector search", "Timeouts and fallbacks"], evidence: [
    { project: "ChurnSense AI", did: "A four-step graph that works with or without the model", url: `${churn}/blob/main/app.py` } ] },
  { name: "Alpha research and backtesting", layer: "Machine learning and quantitative research", concepts: ["Quantitative research", "Financial modelling", "Robustness"], evidence: [
    { project: "WorldQuant", did: "Turning hypotheses about markets into signals, and testing them on historical data on the BRAIN platform" } ] },
  { name: "Statistical analysis", layer: "Machine learning and quantitative research", concepts: ["Forming hypotheses", "Statistical tests", "Evaluating signals"], evidence: [
    { project: "WorldQuant", did: "Evaluating predictive signals in financial datasets" },
    { project: "DiabeticCare", did: "What predicts a hospital readmission, with a team", url: `${gh}/DiabeticCare` } ] },
  { name: "Docker", layer: "Development and testing tools", concepts: ["Repeatable builds", "Self-hosting"], evidence: [
    { project: "Pulse", did: "An image for running the monitor on any host", url: `${pulse}/blob/main/Dockerfile` } ] },
  { name: "GitHub Actions", layer: "Development and testing tools", concepts: ["Continuous integration", "Checks on every push"], evidence: [
    { project: "PharmaTrack Pro", did: "The checks that run on every push", url: `${pt}/blob/main/.github/workflows/ci.yml` },
    { project: "Pulse", did: "The checks that run on every push", url: `${pulse}/blob/main/.github/workflows/ci.yml` } ] },
];

export const layers = ["Frontend engineering", "Backend engineering", "Databases and infrastructure", "Machine learning and quantitative research", "Development and testing tools"] as const;
