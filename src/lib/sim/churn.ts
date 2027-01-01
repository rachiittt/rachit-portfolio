/**
 * The deterministic half of the ChurnSense pipeline, ported from app.py at
 * cd5d7b3: risk tiers, TF-IDF retrieval, rule-based analysis and plan (the path
 * the app takes when no language model answers). The probability itself comes
 * from a stand-in formula, because the trained forest does not run in a browser.
 */
export interface Player {
  name: string; age: number; gender: "Male" | "Female"; location: string; genre: string; difficulty: string;
  purchases: boolean; playtime: number; sessions: number; avgSession: number; level: number; achievements: number;
}

export const KNOWLEDGE_BASE = [
  "Daily login rewards and streak bonuses reduce churn for casual players.",
  "Personalized push notifications increase re-engagement by up to 30%.",
  "Seasonal events and limited-time content create urgency for lapsed players.",
  "Better onboarding flows reduce early churn in the first 7 days.",
  "Social features like guilds and leaderboards increase session frequency.",
  "For RPG players, new story content maintains long-term engagement.",
  "Overly grindy mechanics or pay-to-win systems cause rapid disengagement.",
  "Visible progression satisfies players seeking completion.",
  "Battle passes improve retention for purchasing players.",
  "Win-back email campaigns with a free item have high success rates.",
  "Faster load times and save-anywhere features improve session duration.",
  "Discord servers and community events build identity and reduce churn.",
  "Adaptive difficulty prevents players from quitting due to frustration.",
  "Ranked leaderboards and social comparisons drive competitive engagement.",
  "Cosmetic customization heavily engages players under 20.",
  "Mid-level players often need a nudge via booster items to continue.",
  "Action players churn if matchmaking is unfair.",
  "Strategy players value balance patches and new faction content.",
  "Sports game events tied to the real-world calendar drive returns.",
];

export type Risk = "LOW" | "MEDIUM" | "HIGH";
export const riskOf = (p: number): Risk => (p < 0.4 ? "LOW" : p < 0.7 ? "MEDIUM" : "HIGH");

/** Stand-in for the Random Forest: a hand-written logistic curve over the same behaviour. */
export function illustrativeProbability(p: Player): number {
  const z = 2.9 - 0.42 * p.sessions - 0.011 * p.avgSession - 0.012 * p.achievements - 0.006 * p.level;
  return 1 / (1 + Math.exp(-z));
}

const tokens = (s: string) => s.toLowerCase().match(/\b\w\w+\b/g) ?? [];

/** scikit-learn's TfidfVectorizer defaults: smoothed idf, L2 normalised. */
export function tfidf(docs: string[]) {
  const vocab = new Map<string, number>();
  const df = new Map<string, number>();
  for (const d of docs) for (const t of new Set(tokens(d))) df.set(t, (df.get(t) ?? 0) + 1);
  [...df.keys()].sort().forEach((t, i) => vocab.set(t, i));
  const embed = (text: string) => {
    const v = new Float64Array(vocab.size);
    for (const t of tokens(text)) { const i = vocab.get(t); if (i !== undefined) v[i]++; }
    let n = 0;
    vocab.forEach((i, t) => { v[i] *= Math.log((1 + docs.length) / (1 + df.get(t)!)) + 1; n += v[i] * v[i]; });
    n = Math.sqrt(n) || 1;
    return v.map((x) => x / n);
  };
  return { embed, vectors: docs.map(embed) };
}
const index = tfidf(KNOWLEDGE_BASE);

export function retrieve(query: string, k = 4): { text: string; score: number }[] {
  const q = index.embed(query);
  return index.vectors
    .map((v, i) => ({ text: KNOWLEDGE_BASE[i], score: v.reduce((a, x, j) => a + x * q[j], 0) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, k);
}

export function runPipeline(p: Player) {
  const probability = illustrativeProbability(p);
  const risk = riskOf(probability);
  const query = `${risk} churn risk, ${p.genre} game, ${p.difficulty} difficulty, age ${p.age}, ${p.location} region, ${p.sessions} sessions/week`;
  const strategies = retrieve(query);
  const flags: string[] = [], good: string[] = [];
  if (p.sessions < 3) flags.push("Very low weekly sessions");
  if (p.playtime < 10) flags.push("Low total playtime");
  if (p.achievements < 10) flags.push("Low engagement with progression");
  if (p.sessions >= 7) good.push("Strong weekly habit");
  if (p.level > 60) good.push("Highly invested level");
  const priority = risk === "HIGH" ? "24 hours" : risk === "MEDIUM" ? "3 days" : "Routine update";
  return { probability, risk, query, strategies, flags, good, priority };
}

export const PLAYERS: Player[] = [
  { name: "Asha", age: 19, gender: "Female", location: "Asia", genre: "RPG", difficulty: "Medium", purchases: false, playtime: 6, sessions: 2, avgSession: 45, level: 12, achievements: 7 },
  { name: "Leo", age: 27, gender: "Male", location: "Europe", genre: "Action", difficulty: "Hard", purchases: false, playtime: 14, sessions: 5, avgSession: 55, level: 41, achievements: 18 },
  { name: "Mina", age: 34, gender: "Female", location: "USA", genre: "Strategy", difficulty: "Easy", purchases: true, playtime: 21, sessions: 12, avgSession: 110, level: 78, achievements: 44 },
];
