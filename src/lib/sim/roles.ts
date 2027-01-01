/**
 * EduTrack's permission rules, ported from its routes and services at 3398105.
 * Three gates in a row: a valid token, a role the route accepts, and a rule only
 * the service can check.
 */
export type Role = "student" | "teacher" | "admin";
/** How a teacher relates to the course in question. */
export type Relation = "owner" | "invited" | "coteacher" | "none";
export interface World { role: Role; relation: Relation; enrolled: boolean; attempted: boolean }
export type ActionId = "open" | "attempt" | "createQuiz" | "results" | "invite" | "accept" | "remove";

export interface Verdict {
  /** The last gate the request reached. */
  gate: "token" | "role" | "rule";
  allowed: boolean;
  status: 200 | 201 | 400 | 403 | 409;
  reason: string;
}

export const ACTIONS: { id: ActionId; label: string; route: string; roles: Role[] | null }[] = [
  { id: "open", label: "Open the course", route: "GET /courses/:id", roles: null },
  { id: "attempt", label: "Submit the quiz", route: "POST /quizzes/:id/attempt", roles: ["student"] },
  { id: "results", label: "See quiz results", route: "GET /quizzes/:id/results", roles: null },
  { id: "createQuiz", label: "Add a quiz", route: "POST /quizzes/courses/:id/quizzes", roles: ["teacher", "admin"] },
  { id: "invite", label: "Invite a co-teacher", route: "POST /courses/:id/collaborators", roles: ["teacher", "admin"] },
  { id: "accept", label: "Accept an invitation", route: "POST /courses/:id/collaborators/accept", roles: ["teacher", "admin"] },
  { id: "remove", label: "Delete the course", route: "DELETE /courses/:id", roles: ["teacher", "admin"] },
];

const yes = (gate: Verdict["gate"], reason: string, status: 200 | 201 = 200): Verdict => ({ gate, allowed: true, status, reason });
const no = (gate: Verdict["gate"], reason: string, status: 400 | 403 | 409 = 403): Verdict => ({ gate, allowed: false, status, reason });

export function check(id: ActionId, w: World): Verdict {
  const { roles } = ACTIONS.find((a) => a.id === id)!;
  if (roles && !roles.includes(w.role)) return no("role", `This route is for ${roles.join(" or ")} accounts.`);
  const owner = w.role === "teacher" && w.relation === "owner";
  const teaches = w.role === "admin" || owner || (w.role === "teacher" && w.relation === "coteacher");
  switch (id) {
    case "open": return yes("token", "Anyone who is signed in may read the course page.");
    case "attempt":
      if (!w.enrolled) return no("rule", "Not enrolled in this course.");
      if (w.attempted) return no("rule", "One attempt per student. The first result stands.", 409);
      return yes("rule", "Enrolled, first attempt. The server counts the score.", 201);
    case "results":
      if (w.role === "student") return yes("rule", "Only this student's own result is returned.");
      return teaches ? yes("rule", "Every student's result, because this account teaches the course.") : no("rule", "This account does not teach the course.");
    case "createQuiz": return teaches ? yes("rule", w.role === "admin" ? "Administrators may add to any course." : "This account teaches the course.", 201) : no("rule", w.relation === "invited" ? "Invited is not accepted. No access yet." : "This account does not teach the course.");
    case "invite": return owner ? yes("rule", "The owner decides who teaches with them.") : no("rule", w.role === "admin" ? "Only the owner may invite. Not even an administrator can." : "Only the owner may invite.");
    case "accept": return w.role === "teacher" && w.relation === "invited" ? yes("rule", "Moved from pending to co-teacher in one update.") : no("rule", "There is no invitation waiting for this account.", 400);
    case "remove": return w.role === "admin" || owner ? yes("rule", w.role === "admin" ? "Administrators may delete any course." : "The owner may delete their course.") : no("rule", w.relation === "coteacher" ? "Co-teachers can edit a course but not delete it." : "This account does not teach the course.");
  }
}

/** What the world looks like after an allowed action. */
export function after(id: ActionId, w: World): World {
  if (!check(id, w).allowed) return w;
  if (id === "attempt") return { ...w, attempted: true };
  if (id === "accept") return { ...w, relation: "coteacher" };
  return w;
}
