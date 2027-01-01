import { projectIndex } from "./project-index";
import type { Project, Slug } from "@/types/content";

const gh = "https://github.com/rachiittt";
const shot = (src: string, alt: string, caption: string) => ({ src: `/media/${src}.webp`, alt, caption, width: 1920, height: 1200 });

const card = (slug: Slug) => projectIndex.find((p) => p.slug === slug)!;

export const projects: Project[] = [
  /* ------------------------------------------------------------ PharmaTrack */
  {
    ...card("pharmatrack"),
    summary:
      "Billing, batch-level inventory, purchases and GST invoices for independent medical shops. The rules that matter live in the database, so they do not depend on which screen a cashier uses.",
    ownership: "Personal project",
    role: "Only developer",
    contribution: "I am the only developer: schema, database functions, row-level security, the React app, the small Express service, tests and the audit of my own first version. I worked with Claude as a coding assistant, and the commits credit it.",
    period: "Apr 2026 to Dec 2026",
    repo: `${gh}/PharmaTrack-Pro`,
    demo: "Sell 15 units",
    problem: [
      "A medical shop holds the same medicine in several batches with different expiry dates. Sell from the wrong one and the older batch expires on the shelf. Sell an expired one and somebody could get hurt.",
      "Counters are also busy. Two people bill at once, connections drop, and a button gets pressed twice. Software that reads the stock, then writes it back, will eventually be wrong.",
    ],
    users: "Owners, managers, pharmacists and cashiers of small shops and short chains. Each role can do less than the one above it, and the database enforces that too.",
    architecture: {
      intro: "The browser talks straight to Supabase with the signed-in user's own token. Express exists only for the two jobs that need a secret key.",
      nodes: [
        { id: "react", label: "React app", note: "Point of sale, inventory, purchases, reports. Holds no authority: anything it sends is checked again. New notifications, sales and stock changes arrive through Supabase Realtime.", x: 4, y: 40 },
        { id: "auth", label: "Supabase Auth", note: "Issues the JWT that every later check reads the user from.", x: 34, y: 6 },
        { id: "rls", label: "Row Level Security", note: "Policies on every table. A pharmacy's rows are invisible to anyone who is not a member.", x: 34, y: 40 },
        { id: "rpc", label: "Transactional functions", note: "create_sale, returns, purchases and adjustments. Each re-checks the role, locks rows, and commits everything or nothing.", x: 64, y: 40 },
        { id: "db", label: "PostgreSQL", note: "Stock is counted per batch. An append-only ledger must always add up to the batch quantity.", x: 82, y: 72 },
        { id: "express", label: "Express service", note: "Staff invitations and AI calls. The only place the service key and the Anthropic key exist.", x: 34, y: 74 },
        { id: "claude", label: "Claude API", note: "Answers stock and expiry questions through read-only tools that run with the user's own permissions.", x: 62, y: 90 },
      ],
      flows: [
        { id: "sale", label: "A cashier completes a sale", steps: [
          { node: "react", text: "Sends product ids, quantities and an idempotency key. No prices." },
          { node: "auth", text: "The token identifies the cashier. The request only names the pharmacy, so membership still has to be proved." },
          { node: "rpc", text: "create_sale runs with elevated rights, so it checks role and branch itself, then locks batches in expiry order." },
          { node: "db", text: "Batches, ledger, sale lines and invoice number commit together." },
        ] },
        { id: "invite", label: "An owner invites staff", steps: [
          { node: "react", text: "The owner enters an email address and a role." },
          { node: "express", text: "Confirms the caller is an owner before using the admin key." },
          { node: "auth", text: "Creates the invited user." },
          { node: "db", text: "Stores the membership that every policy will read." },
        ] },
        { id: "ask", label: "Someone asks the assistant", steps: [
          { node: "react", text: "“What expires this month?”" },
          { node: "express", text: "Checks the quota and forwards the question with the user's token." },
          { node: "claude", text: "Chooses a read-only tool. It has no tool that can change stock." },
          { node: "rls", text: "The tool's query sees exactly what the user is allowed to see." },
          { node: "db", text: "Returns rows for this pharmacy only." },
        ] },
      ],
    },
    choices: [
      { title: "Business rules in PostgreSQL", body: "Row locks, transactions and policies already exist there. Moving billing into a database function removed a whole class of race conditions, at the cost of writing and testing PL/pgSQL." },
      { title: "Stock belongs to a batch", body: "Expiry belongs to a batch. Once quantity lives on the batch, first-expiry-first-out is an ORDER BY." },
      { title: "Invoice numbers without gaps", body: "Each pharmacy has one counter row per financial year, updated inside the sale. If the sale fails, the number rolls back with it. The cost is that bills in one pharmacy wait for each other for a moment." },
      { title: "A ledger that has to agree", body: "Every stock change writes a movement with the balance after it, and clients cannot write to the ledger. A test adds up the movements for every batch and compares the total with its quantity." },
      { title: "PGlite for database tests", body: "A real Postgres in process. The tests run the actual migrations, so they cover the policies and functions that ship." },
    ],
    why: [
      { question: "Why let the browser talk to the database at all?", answer: "Because the alternative was worse. In my first version every query went through Express with a service key, which switches row-level security off. One forgotten filter would leak another shop's data. With the user's own token, forgetting a filter returns nothing extra." },
      { question: "How is one pharmacy kept apart from another?", answer: "Every table has row-level security, and the policies look up the signed-in user's membership and role. Functions that write run with elevated rights, so they repeat those checks themselves. A test signs in as a second pharmacy, looks for the first one's data in twelve places and must find nothing." },
      { question: "Why an idempotency key instead of disabling the button?", answer: "A disabled button does not survive a lost response. The client cannot know whether the sale went through, so it has to be safe to ask again. The key is unique per pharmacy, and a repeat returns the original invoice." },
      { question: "Why not let the assistant make changes?", answer: "Stock mistakes are expensive and hard to notice. The assistant can read, and invoice scanning only drafts a purchase for a person to review." },
    ],
    broke: [
      { problem: "Two simultaneous bills could oversell. I found this by reading the code, not from an incident: the first version inserted the sale, then read each quantity and wrote back max(0, qty − sold).", fix: "One database function that locks the batches it touches. The second cashier waits, sees the new quantity, and is refused if it is not enough.", source: { label: "Audit, item C1", url: `${gh}/PharmaTrack-Pro/blob/main/docs/TECHNICAL_AUDIT.md` } },
      { problem: "Any request whose token started with demo_token was treated as an administrator.", fix: "Removed with the whole custom auth layer. Supabase Auth issues the tokens and policies read them.", source: { label: "Audit, item S1", url: `${gh}/PharmaTrack-Pro/blob/main/docs/TECHNICAL_AUDIT.md` } },
      { problem: "The inventory “scanner” waited two seconds and typed in Aspirin. It never asked for the camera.", fix: "A real decoder with permission handling, checksum validation and a cooldown, plus support for USB scanners.", source: { label: "Audit, medicine scanning", url: `${gh}/PharmaTrack-Pro/blob/main/docs/TECHNICAL_AUDIT.md` } },
    ],
    code: [
      { excerpt: "pharmatrack-fefo", title: "First expiry, first out", body: "The loop at the centre of billing. Expired batches are never candidates, and FOR UPDATE holds each row until the sale commits." },
      { excerpt: "pharmatrack-idempotency", title: "When two copies arrive together", body: "If two copies of a request arrive together, the unique index stops one of them, and that one returns the sale the other just made." },
    ],
    verification: [
      { claim: "44 database tests: allocation, idempotency, roles, tenant isolation, ledger balance", status: "Re-run for this site", source: "npm run test:db at 128ed92, 30 Dec 2026" },
      { claim: "20 backend and 5 frontend tests", status: "Re-run for this site", source: "npm test at 128ed92, 30 Dec 2026" },
      { claim: "Lint, tests and build on every push", status: "Run by author", source: "GitHub Actions workflow (does not include the database tests)" },
      { claim: "Two database connections competing for the last unit", status: "Not verified", source: "The tests use one connection; the row locks are in create_sale" },
      { claim: "Hosted Supabase project, realtime updates, live Claude calls, a physical camera", status: "Not verified", source: "Stated in the project's own notes" },
    ],
    results: [
      { value: "44", label: "database tests passing" },
      { value: "17", label: "problems found in my own first version" },
      { value: "4", label: "staff roles enforced in the database" },
    ],
    limitations: ["Not deployed publicly yet.", "The expiry check uses the database's own date. On a server set to UTC that is five and a half hours behind India.", "Billing also accepts a specific batch, chosen by the cashier, which skips the expiry order but not the expiry check.", "A repeated idempotency key returns the first invoice without comparing the items.", "Expiry alerts are calculated when someone opens the app. There is no scheduled job.", "Stock cannot be transferred between branches.", "No payment provider: the app records how a bill was paid but does not take the money."],
    next: ["Deploy it with a public demo pharmacy.", "A nightly job for expiry alerts.", "Transfers between branches through the same ledger."],
    shots: [
      shot("pharmatrack-dashboard", "PharmaTrack Pro dashboard with sales, stock value and items needing attention for a demo pharmacy", "Dashboard, running on the project's own demo data"),
      shot("pharmatrack-inventory", "Inventory table showing stock level and next expiry date for each medicine", "Inventory: every product shows its next expiry"),
      shot("pharmatrack-pos", "Point of sale with two medicines on the bill, asking for a patient and doctor because one of them is a scheduled drug", "Point of sale. Scheduled medicines cannot be billed without a patient and a doctor"),
      shot("pharmatrack-reports", "Reports screen with daily sales, GST summary and supplier purchases", "Reports and GST summary"),
    ],
  },
  /* ------------------------------------------------------------------ Pulse */
  {
    ...card("pulse"),
    summary: "An uptime monitor that checks sites around the clock, opens an incident only when failures repeat, alerts a team and keeps a public status page current.",
    ownership: "Personal project",
    role: "Only developer",
    contribution: "I am the only developer: the scheduler, the incident state machine, storage, alerting, live updates, the dashboard and both deployments. I worked with Claude as a coding assistant, and the commits credit it.",
    period: "Dec 2026",
    repo: `${gh}/pulse-uptime-monitor`,
    live: { label: "Status page", url: "https://pulse.rachiittt.workers.dev/status" },
    demo: "Break the service",
    problem: [
      "A monitor that pages you for every dropped packet gets muted, and a muted monitor is worse than none.",
      "The other half of the problem is trust: an incident must open once, close once, and record when the trouble really started.",
    ],
    users: "Small teams who want a status page and an alert, without running a monitoring stack.",
    architecture: {
      intro: "One codebase, two places to run. The store is written against a small SQL interface, so the same code uses SQLite in a container or inside a Cloudflare Durable Object.",
      nodes: [
        { id: "sched", label: "Scheduler", note: "Wakes on each monitor's interval. A Durable Object alarm at the edge, a timer in Node.", x: 4, y: 12 },
        { id: "probe", label: "Probe", note: "Makes the request with a timeout, and refuses private addresses so it cannot be used to scan a network.", x: 34, y: 12 },
        { id: "health", label: "nextHealth", note: "A pure function. State and result in, new state and transition out. No clock, no database.", x: 64, y: 12 },
        { id: "store", label: "SQLite", note: "The check, the rollups, the health and the incident are written in one transaction.", x: 64, y: 52 },
        { id: "alert", label: "Alerts", note: "Discord, Slack or any webhook, tried up to three times. If the receiver's reply gets lost, a retry can repeat a message.", x: 88, y: 32 },
        { id: "sse", label: "Live updates", note: "Server-Sent Events push changes to open pages.", x: 34, y: 74 },
        { id: "status", label: "Status page", note: "Reads daily rollups, so ninety days is ninety rows per monitor.", x: 4, y: 74 },
      ],
      flows: [
        { id: "fail", label: "A check fails", steps: [
          { node: "sched", text: "The interval is up for this monitor." },
          { node: "probe", text: "The request times out." },
          { node: "health", text: "Failures go from 1 to 2 and reach the threshold: “opened”." },
          { node: "store", text: "The check and the new incident commit together. A unique index allows one open incident." },
          { node: "alert", text: "The alert is sent, with up to three attempts." },
        ] },
        { id: "view", label: "A customer opens the status page", steps: [
          { node: "status", text: "Requests ninety days of history." },
          { node: "store", text: "Reads up to ninety daily totals per monitor instead of up to 130,000 raw checks." },
          { node: "sse", text: "Keeps the page current without polling." },
        ] },
      ],
    },
    choices: [
      { title: "A pure state machine", body: "Every awkward sequence of successes and failures can be tested in a line. The database code only has to store what it decides." },
      { title: "SQLite in both places", body: "A monitor needs one consistent writer, not a cluster. Durable Objects give exactly one, with SQLite built in." },
      { title: "Server-Sent Events", body: "Updates only travel one way. SSE reconnects by itself and needs no extra protocol." },
    ],
    why: [
      { question: "Why require several failures in a row?", answer: "One failed request says little. Two in a row, at a fixed interval, usually says something. The number is adjustable from 1 to 10 per monitor, because a payments API and a blog deserve different patience." },
      { question: "Why does the incident start at the first failure?", answer: "Confirmation takes time, but the site was already down. Dating the incident from the confirmation would make every outage look shorter than it was." },
      { question: "Why pre-compute daily totals?", answer: "Counting raw checks on every page view works on day one and fails in month three. The totals update in the same transaction as the check, so they cannot drift apart." },
    ],
    broke: [
      { problem: "One address rule, meant for IPv4 addresses written in IPv6 form, turned out to match every IPv4 address. The guard would have blocked the whole internet.", fix: "Mapped addresses are unwrapped first and checked as IPv4. A regression test keeps ordinary public addresses allowed.", source: { label: "server/netguard.ts", url: `${gh}/pulse-uptime-monitor/blob/main/server/netguard.ts` } },
      { problem: "Editing one field of a monitor could reset the others, because the update schema carried the create schema's defaults with it.", fix: "Updates change only the fields that were sent, and a regression test checks the rest stay put.", source: { label: "test/api.test.ts", url: `${gh}/pulse-uptime-monitor/blob/main/test/api.test.ts` } },
      { problem: "The login rate limit could be dodged with a forged X-Forwarded-For header.", fix: "The header counts only behind a trusted proxy, and only the entry that proxy added is used.", source: { label: "server/app.ts", url: `${gh}/pulse-uptime-monitor/blob/main/server/app.ts` } },
    ],
    code: [{ excerpt: "pulse-health", title: "The whole incident policy", body: "Twelve lines decide when anyone gets woken up. The demo on this page runs a port of the same function." }],
    verification: [
      { claim: "104 tests passing, 1 skipped, across 6 files", status: "Re-run for this site", source: "npx vitest run at be7321d, 30 Dec 2026" },
      { claim: "Live deployment responding", status: "Re-run for this site", source: "Loaded on 30 Dec 2026" },
    ],
    results: [
      { value: "104", label: "tests passing" },
      { value: "90", label: "rows per monitor for a 90-day history" },
      { value: "2", label: "platforms from one codebase" },
    ],
    limitations: ["The public deployment started on 24 December 2026, so most of its ninety days are still empty.", "The free edge deployment is budgeted at 8,640 checks a day.", "Checks come from one region, so a regional network problem can look like an outage.", "One administrator account per deployment."],
    next: ["Confirm failures from a second region before opening an incident.", "Scheduled maintenance windows."],
    shots: [
      shot("pulse-status", "Pulse public status page listing monitors, each with a ninety-day bar history", "The live status page"),
      shot("pulse-home", "Pulse home page with a live panel of monitored services", "Home page with live data from the deployment"),
    ],
  },
  /* --------------------------------------------------------------- EduTrack */
  {
    ...card("edutrack"),
    summary: "A learning platform where teachers publish courses, material and quizzes, students enrol and take them, and an administrator can step in. Built in five weeks by five people.",
    ownership: "Team project",
    role: "Team of five",
    contribution: "I wrote the way teachers share a course: one teacher invites another, who accepts or declines, across the API and the interface. The rest of my 30 commits (of 111 in total, besides four merges) fixed screen-reader labels, the dark theme, quiz results with missing data and the connection between client and server. Teammates wrote sign-in, the role guard, courses, enrolment and quiz scoring.",
    period: "Mar 2026 to May 2026",
    repo: `${gh}/edutrack-lms`,
    live: { label: "Live app", url: "https://edutrack-lms.netlify.app" },
    demo: "Try each role",
    problem: [
      "A course has one owner but often several people teaching it. Handing over a password is the usual workaround, and nobody can then say who changed what.",
      "The rest is permission: a student must not see another student's answers, a guest teacher must not delete the course, and hiding a button is not the same as refusing a request.",
    ],
    users: "Small teaching teams and their students.",
    architecture: {
      intro: "A React client and an Express API over MongoDB. Every request passes the same checks in the same order, and each one can say no.",
      nodes: [
        { id: "ui", label: "React client", note: "Hides what a role cannot do. That is a courtesy, not the protection.", x: 3, y: 46 },
        { id: "auth", label: "authenticate", note: "Verifies the JWT, then loads the user, so a deleted account stops working at once.", x: 26, y: 46 },
        { id: "guard", label: "roleGuard", note: "Compares the user's role with the list on the route. A wrong role gets 403.", x: 48, y: 46 },
        { id: "service", label: "Services", note: "The rules a role alone cannot answer: is this your course, are you enrolled, have you taken this quiz already.", x: 68, y: 46 },
        { id: "db", label: "MongoDB", note: "Users, courses, enrolments, quizzes and results. A unique index allows one result per student and quiz.", x: 88, y: 16 },
        { id: "bus", label: "Event bus", note: "Publishes what happened, such as a new quiz, so notifications stay out of the services.", x: 88, y: 78 },
      ],
      flows: [
        { id: "share", label: "A teacher shares a course", steps: [
          { node: "ui", text: "The owner types a colleague's email or username." },
          { node: "guard", text: "Teachers and administrators may use this route." },
          { node: "service", text: "Only the owner may invite. The colleague must be a teacher, and not already asked." },
          { node: "db", text: "The colleague is added to the pending list. They have no access yet." },
          { node: "service", text: "They accept. One update moves them from pending to collaborator." },
        ] },
        { id: "quiz", label: "A student submits a quiz", steps: [
          { node: "ui", text: "Sends the chosen answers. No score." },
          { node: "auth", text: "The token says who is asking." },
          { node: "service", text: "Checks enrolment and any earlier attempt, then counts the correct answers." },
          { node: "db", text: "Stores the result. The unique index refuses a second one." },
          { node: "bus", text: "Announces that the quiz was attempted." },
        ] },
      ],
    },
    choices: [
      { title: "Ask before sharing", body: "The first version added a colleague straight away. An invitation takes one more step, but nobody finds themselves responsible for a course they never agreed to teach." },
      { title: "Two kinds of check", body: "A role answers “may teachers do this?”. Only the service can answer “may this teacher do this to this course?”. Keeping them apart keeps both short." },
      { title: "Score on the server", body: "The client sends answers and the server counts. A student cannot simply send in a score. The questions do still arrive with their answers, so it suits practice, not examinations." },
    ],
    why: [
      { question: "Why a pending list instead of an invitations collection?", answer: "An invitation here has no life of its own: it is either waiting or gone. Keeping it on the course makes accepting a single atomic update that removes from one list and adds to the other. It would need its own collection once invitations expire or keep a history." },
      { question: "Why look the user up on every request when the token already has the id?", answer: "A token stays valid until it expires. Loading the user means a deleted account or a changed role takes effect on the next request, for the price of one query by primary key." },
    ],
    broke: [
      { problem: "Inviting a co-teacher with an empty field could match the wrong person, because the search accepted anything.", fix: "The identifier must be text, is trimmed and lower-cased, and has to match an email or username exactly.", source: { label: "Commit 48efe62", url: `${gh}/edutrack-lms/commit/48efe628` } },
      { problem: "The client sent the invitation under a different field name from the one the API read, so invitations failed.", fix: "Both sides now use the same name.", source: { label: "Commit 67820e3", url: `${gh}/edutrack-lms/commit/67820e3` } },
    ],
    code: [
      { excerpt: "edutrack-accept", title: "Accepting an invitation", body: "My part. The request has to be waiting for this teacher, and one update moves them from pending to collaborator, so there is no moment in between." },
      { excerpt: "edutrack-guard", title: "The role guard", body: "Written by a teammate. Each route lists the roles it accepts, which makes the permissions readable from the route file." },
    ],
    verification: [
      { claim: "Role and ownership rules shown in the demo", status: "Re-run for this site", source: "Ported from the services and routes at 3398105 and unit tested here, 31 Dec 2026" },
      { claim: "The interface in these screenshots", status: "Re-run for this site", source: "The project's own client, run locally with its sample data, 31 Dec 2026" },
      { claim: "Automated tests", status: "Not verified", source: "The repository has none" },
    ],
    results: [
      { value: "3", label: "roles, checked on the server" },
      { value: "5", label: "people, five weeks" },
      { value: "1", label: "attempt per quiz, held by a unique index" },
    ],
    limitations: ["There are no automated tests in the repository.", "The quiz timer runs in the browser. The server does not check how long an attempt took.", "The quiz is sent to the browser together with its answers, so it suits practice, not examinations.", "Only the owner can invite a co-teacher. An administrator cannot."],
    next: ["Tests for the permission rules, starting with the ones in the demo.", "Send questions without their answers, and time attempts on the server."],
    shots: [
      shot("edutrack-courses", "EduTrack course catalogue in a dark interface with six courses, two marked as enrolled", "The catalogue as a student sees it, with the project's sample data"),
      shot("edutrack-teacher", "EduTrack teacher dashboard with a collaboration invite waiting to be accepted or declined, and enrolment figures", "A teacher's dashboard. The invitation at the top is the part I built"),
      shot("edutrack-course", "EduTrack course page with a syllabus, materials, a quiz and a list of co-teachers", "One course, with its material, quiz and co-teachers"),
      shot("edutrack-quiz", "EduTrack quiz screen asking what HTML stands for, with four options and a timer", "A timed quiz"),
    ],
  },
  /* ------------------------------------------------------------- ChurnSense */
  {
    ...card("churnsense"),
    summary: "Predicts which players will drift away from a game, retrieves what tends to help, and drafts a retention plan. If the language model is slow or missing, it still answers.",
    ownership: "Team project",
    role: "Team lead, four people",
    contribution: "I led the team and made 58 of the 63 commits: the Random Forest model, the pipeline, retrieval, the fallback path, the Streamlit app and its deployment.",
    period: "Feb 2026 to Dec 2026",
    repo: `${gh}/player-churn-AI`,
    live: { label: "Live app", url: "https://churn-predictor-ai.streamlit.app/" },
    demo: "Follow a player",
    problem: [
      "A churn score on its own does nothing. Someone still has to decide what to do about the player behind it.",
      "Language models are good at that second part and unreliable about when they answer. The product needed to be useful either way.",
    ],
    users: "A community or live-operations team deciding who to contact this week.",
    architecture: {
      intro: "Four steps in a fixed graph. Each reads the shared state, adds one thing and passes it on.",
      nodes: [
        { id: "ui", label: "Streamlit form", note: "Player details in, report out.", x: 3, y: 46 },
        { id: "model", label: "Random Forest", note: "100 trees, trained on 80% of 40,034 player records. Returns a probability.", x: 25, y: 16 },
        { id: "profile", label: "Profile", note: "Turns the probability into a tier: low below 40%, medium below 70%, high above.", x: 47, y: 46 },
        { id: "rag", label: "Retrieve", note: "TF-IDF vectors in a FAISS index. Matches words, not meaning, and returns four strategies.", x: 66, y: 16 },
        { id: "analysis", label: "Analyse", note: "Gemini explains the risk. After five seconds, written rules take over.", x: 66, y: 78 },
        { id: "plan", label: "Plan", note: "Combines the tier, the analysis and the strategies into actions with a deadline.", x: 88, y: 46 },
      ],
      flows: [
        { id: "normal", label: "The model answers", steps: [
          { node: "ui", text: "A player's profile is submitted." },
          { node: "model", text: "The forest returns a probability." },
          { node: "profile", text: "It becomes a tier and a readable summary." },
          { node: "rag", text: "Four strategies come back." },
          { node: "analysis", text: "Gemini explains the risk factors." },
          { node: "plan", text: "Gemini writes the plan from the retrieved strategies." },
        ] },
        { id: "fallback", label: "The model does not", steps: [
          { node: "profile", text: "Same tier, same summary." },
          { node: "rag", text: "Same four strategies. Retrieval is local." },
          { node: "analysis", text: "Five seconds pass. Rules flag low sessions, playtime or achievements." },
          { node: "plan", text: "The strategies become a numbered plan with a response time." },
        ] },
      ],
    },
    choices: [
      { title: "TF-IDF instead of neural embeddings", body: "Nineteen short strategies do not need a 90 MB model. Dropping sentence-transformers made the free deployment possible." },
      { title: "Why a graph", body: "LangGraph makes the shared state explicit, so each step can be read, replaced and reasoned about alone." },
      { title: "A timeout around the model", body: "Five seconds for each of the two calls, then the rules answer. At worst the page waits about ten." },
    ],
    why: [
      { question: "Why a Random Forest?", answer: "Eleven tabular features and 40,000 rows. A forest handles the interactions without tuning and trains in seconds, which mattered more than the last fraction of a percent." },
      { question: "Why is there no accuracy figure here?", answer: "Because it would sound better than it is. The label is derived from engagement level, and the session features are close to that definition, so a high score mostly shows that the model has learned the definition. I want real cancellation data before quoting a number for churn." },
    ],
    broke: [
      { problem: "The deployed app could hang on a slow language-model call.", fix: "The call runs with a five-second limit, and a rule-based analysis and plan take over.", source: { label: "app.py", url: `${gh}/player-churn-AI/blob/main/app.py` } },
      { problem: "The embedding library was too heavy for the free hosting tier.", fix: "Replaced with a small TF-IDF embedding class that plugs into the same FAISS store.", source: { label: "app.py", url: `${gh}/player-churn-AI/blob/main/app.py` } },
    ],
    code: [{ excerpt: "churn-rag", title: "The retrieval step", body: "One node of the graph. The query is the player described in words, and there is a default if the index is unavailable." }],
    verification: [
      { claim: "Accuracy of the Random Forest", status: "Not verified", source: "Saved in the training notebook. Not re-run for this site, so not quoted here" },
      { claim: "The live app starts and accepts a profile", status: "Re-run for this site", source: "Loaded on 30 Dec 2026" },
      { claim: "Quality of the generated plans", status: "Not verified", source: "No evaluation of the written output is recorded" },
    ],
    results: [
      { value: "4 steps", label: "from a player's profile to a plan" },
      { value: "5 s", label: "limit per model call before the rules answer" },
      { value: "40,034", label: "player records in the training data" },
    ],
    limitations: ["“Churn” here means low engagement, not a cancelled account.", "Nineteen hand-written strategies are a small knowledge base.", "The hosted app sleeps when nobody uses it and takes a moment to wake."],
    next: ["Train on real departures.", "Score the generated plans, so a prompt change can be judged."],
    shots: [shot("churnsense-app", "ChurnSense AI app: title and the three stages of the pipeline, orchestration, retrieval and reasoning", "The live app, waiting for a profile")],
  },
  /* ------------------------------------------------------------------ Fraud */
  {
    ...card("fraud-triage"),
    summary: "Anomaly detection on 284,807 card transactions. The model is trained on legitimate payments only; it learns ordinary behaviour and ranks everything by how surprising it is.",
    ownership: "Team project",
    role: "Baseline model lead",
    contribution: "The project README lists me as baseline lead: the Gaussian mixture model, the search from 1 to 40 components with AIC and BIC, and covariance stability. A teammate led the time-based split and scaling, and committed the modelling code. My seven of the eleven commits hold the data exploration, the documentation, the paper and the code of the second phase, which adds an autoencoder and compares the two.",
    period: "Nov 2026",
    repo: `${gh}/card-fraud-triage`,
    demo: "Move the threshold",
    problem: [
      "Only 492 of 284,807 transactions are fraudulent. A model that says “never fraud” is 99.8% accurate and completely useless.",
      "Labels also arrive late and describe yesterday's fraud. So the question became: how far can you get by modelling only what is normal?",
    ],
    users: "A review team with limited time. The output is a ranked list, not a verdict.",
    architecture: {
      intro: "The order matters more than the model. Each step only sees what it would have known at the time.",
      nodes: [
        { id: "raw", label: "Transactions", note: "284,807 rows, 283,726 after removing duplicates.", x: 3, y: 46 },
        { id: "split", label: "Split by time", note: "First 70% to train, next 15% to validate, last 15% to test. The future never leaks backwards.", x: 24, y: 46 },
        { id: "scale", label: "Scale", note: "Fitted on legitimate training rows only.", x: 44, y: 46 },
        { id: "gmm", label: "Gaussian mixture", note: "38 components with diagonal covariance. Score is negative log-likelihood.", x: 64, y: 16 },
        { id: "ae", label: "Autoencoder", note: "The team's second approach: squeeze 30 features through 6 and measure what was lost.", x: 64, y: 78 },
        { id: "thr", label: "Threshold", note: "Chosen on validation data, then applied to the test period.", x: 84, y: 46 },
      ],
      flows: [
        { id: "train", label: "Training the baseline", steps: [
          { node: "raw", text: "Remove exact duplicates." },
          { node: "split", text: "Cut by time, not at random." },
          { node: "scale", text: "Fit on legitimate rows from the training period." },
          { node: "gmm", text: "Try 1 to 40 components. Keep 38." },
          { node: "thr", text: "Pick the cut-off on validation data." },
        ] },
      ],
    },
    choices: [
      { title: "Measured by average precision", body: "With 0.17% fraud, accuracy and even ROC curves flatter a bad model. Precision and recall on the fraud class do not." },
      { title: "Diagonal covariance", body: "A full covariance matrix over 30 features adds hundreds of parameters per component. Diagonal ones stay cheap and stable enough to use many of them, with a small regularisation term." },
      { title: "A review budget", body: "“If we can review 50 cases, how many frauds are among them?” is a question a team can act on, so the evaluation asks it directly." },
    ],
    why: [
      { question: "Why train only on legitimate payments?", answer: "To find out what the structure of normal data is worth on its own, without learning only the frauds somebody already caught. It is not label-free: the labels are used to leave known frauds out of training, and to choose the threshold on validation data." },
      { question: "Why 38 components?", answer: "BIC kept improving well past the 11 used in the first baseline and reached its lowest value at 38. AIC agreed." },
    ],
    broke: [
      { problem: "The first mixture, with 11 components, was too coarse. Unusual but honest customers looked like fraud.", fix: "A systematic search from 1 to 40 components with AIC and BIC, with a small regularisation term to keep the covariances stable.", source: { label: "Project notebooks", url: `${gh}/card-fraud-triage/tree/main/notebooks` } },
    ],
    code: [{ excerpt: "fraud-score", title: "Surprise, as a number", body: "Fit on legitimate rows only, then score by negative log-likelihood. The minus sign turns “unlikely” into a high score." }],
    verification: [
      { claim: "Component search from 1 to 40, lowest BIC at 38", status: "Run by author", source: "Saved output in notebook 02, which the chart on this page is drawn from" },
      { claim: "Detection scores of the mixture model", status: "Not verified", source: "Saved in the project notebooks. Not re-run for this site, so not quoted here" },
      { claim: "Detection scores of the autoencoder and the hybrid", status: "Not verified", source: "Listed in the repository without an executed run behind them" },
    ],
    results: [
      { value: "1 in 579", label: "transactions is fraudulent, so accuracy alone says nothing here" },
      { value: "70/15/15", label: "split by time, so the model never sees the future" },
      { value: "38", label: "mixture components, chosen from 40 by BIC" },
    ],
    limitations: ["A fraud that looks like an ordinary payment passes straight through. This is triage, not a gate.", "No detection score is quoted here until the training has been repeated.", "The same test period was looked at during the earlier 11-component model, so it is not a fully untouched final test.", "Two days of data from 2013. Nothing here shows it would survive drift.", "The features are anonymised, so a flagged case cannot be explained in plain terms."],
    next: ["Re-run both models end to end and publish the scores with their logs.", "Compare against a supervised model to see what the labels add."],
    shots: [{ src: "/media/fraud-bic.webp", alt: "Line chart of BIC falling from 16.9 million with one Gaussian component to 11.6 million with 11 and a low of 9.9 million with 38", caption: "The component search, redrawn from the notebook’s saved output. AIC follows the same curve.", width: 1920, height: 1200 }],
  },
  /* ---------------------------------------------------------- ProposalPilot */
  {
    ...card("proposalpilot"),
    summary: "Paste a job post, set a tone and a rate, and get a first draft to edit. Gemma 3 writes it when a server and key are set up. Otherwise a template engine in the browser does.",
    ownership: "Personal project",
    role: "Only developer",
    contribution: "I built it alone for an open-source AI challenge in October 2026: the interface, the Express endpoint, the prompt and the template engine.",
    period: "Oct 2026",
    repo: `${gh}/ProposalPilot`,
    demo: "Draft a proposal",
    problem: [
      "Freelancers write the same letter many times a week, and by the tenth it reads like the ninth.",
      "The post already holds most of what a first draft needs: what is wanted, by when, for how much and by whom. The job is to pull that out and leave the person to add what only they know.",
    ],
    users: "Freelancers who answer job posts.",
    architecture: {
      intro: "One form, two writers. The page always tries the server first, and any failure at all falls through to the local one.",
      nodes: [
        { id: "form", label: "Form", note: "The job post, platform, tone, rate and a few words about the freelancer.", x: 3, y: 46 },
        { id: "api", label: "Express endpoint", note: "Builds the prompt and holds the API key, which never reaches the browser.", x: 34, y: 14 },
        { id: "gemma", label: "Gemma 3 27B", note: "An open-weight model, reached through Google's hosted API. The text leaves the machine in this mode.", x: 66, y: 14 },
        { id: "local", label: "Template engine", note: "Finds technologies, project type, budget, deadline and client name with word lists and patterns. Nothing is sent anywhere.", x: 46, y: 80 },
        { id: "draft", label: "Draft", note: "Typed into the page, ready to copy or run again.", x: 88, y: 46 },
      ],
      flows: [
        { id: "local", label: "No server is running", steps: [
          { node: "form", text: "The job post is submitted." },
          { node: "api", text: "The request fails, or answers with an error." },
          { node: "local", text: "The page reads the post itself and fills a template for the chosen platform and tone." },
          { node: "draft", text: "The draft appears. The post never left the browser." },
        ] },
        { id: "gemma", label: "Gemma writes", steps: [
          { node: "form", text: "The job post is submitted." },
          { node: "api", text: "Adds instructions for the platform and tone, and ten writing rules." },
          { node: "gemma", text: "Returns up to 1,024 tokens." },
          { node: "draft", text: "The draft appears." },
        ] },
      ],
    },
    choices: [
      { title: "A fallback that is a product", body: "Without a key most AI demos show an error. This one still reads the post and produces something to edit, so anybody can clone it and try it in a minute." },
      { title: "No framework", body: "One page, one form and one result. Plain JavaScript and Vite were enough, and the whole client is a single file." },
      { title: "An open-weight model", body: "Gemma can be hosted by whoever needs it to be. Today the code calls Google's API, so moving it onto one's own machine is still to be done." },
    ],
    why: [
      { question: "Is it private?", answer: "Only in template mode. Then nothing leaves the browser. With the server running, the post goes to Google's API, whatever the README's enthusiasm suggests. Running Gemma locally would fix that, and the endpoint is the only thing that would change." },
      { question: "Why keep the prompt on the server?", answer: "The key has to be there, and the prompt belongs with it. The browser sends fields rather than the whole prompt, which limits misuse of the key without ruling it out: a job post is still free text." },
    ],
    broke: [],
    code: [
      { excerpt: "proposal-fallback", title: "One attempt, then the local writer", body: "A missing server, a missing key and a failed call all end in the same place. The person waiting does not need to know which it was." },
      { excerpt: "proposal-extract", title: "Reading the post", body: "Budget, deadline and client name are three patterns. Each returns nothing rather than a guess, and the template leaves that sentence out." },
    ],
    verification: [
      { claim: "Template mode writes a draft without a server", status: "Re-run for this site", source: "Run locally at 70c076f, 31 Dec 2026. The screenshot shows that run" },
      { claim: "Drafts written by Gemma", status: "Not verified", source: "Needs an API key; not run for this site" },
      { claim: "Automated tests", status: "Not verified", source: "The repository has none" },
    ],
    results: [
      { value: "2", label: "writers behind one form" },
      { value: "4", label: "platforms, each with its own shape" },
      { value: "0", label: "accounts or keys needed to try it" },
    ],
    limitations: ["Not deployed. It runs on your own machine.", "The Gemma mode sends the job post to Google's API.", "Template drafts claim experience the writer may not have. They have to be edited before anyone sends one.", "Words are matched inside other words: “email” contains “ai”, so a post can be read as something it is not. The demo below does the same.", "The endpoint has no rate limit, so it should not be put online as it is."],
    next: ["Match whole words, then test the reader against real posts.", "Run Gemma on the same machine, so the private mode and the better mode are the same one."],
    shots: [shot("proposalpilot-generator", "ProposalPilot with a job post on the left and the finished draft on the right", "A fictional job post and the draft the template engine wrote for it")],
  },
];

export const projectBySlug = (slug: string) => projects.find((p) => p.slug === slug);
