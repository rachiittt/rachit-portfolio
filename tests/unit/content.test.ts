import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { commands, searchCommands } from "@/components/site/commands";
import { archive } from "@/content/archive";
import { projects } from "@/content/projects";
import excerpts from "@/content/generated/excerpts.json";
import { projectIndex } from "@/content/project-index";
import { skills } from "@/content/skills";
import { timeline } from "@/content/timeline";
import { site } from "@/content/site";
import { validateContent } from "@/content/validate";

describe("content", () => {
  it("passes its schema", () => expect(validateContent).not.toThrow());
  it("only points at images that exist", () => {
    const files = [...projects.flatMap((p) => p.shots.map((s) => s.src)), ...archive.flatMap((a) => (a.preview ? [a.preview.src] : [])), ...(site.resume ? [site.resume] : [])];
    for (const f of files) expect(existsSync(`public${f}`), f).toBe(true);
  });
  it("keeps private contact details out of everything that ships", () => {
    const text = [readFileSync("resume/resume.html", "utf8"), JSON.stringify([site, projects, archive])].join("\n");
    expect(text).not.toMatch(/\+91|\b\d{10}\b|rishihood\.edu/);
    expect(text).toContain("rachit.professional.20@gmail.com");
    expect(text).not.toMatch(/schoool/i);
  });
  it("shows the six projects in the agreed order", () => {
    expect(projectIndex.map((p) => p.slug)).toEqual(["pharmatrack", "pulse", "edutrack", "churnsense", "fraud-triage", "proposalpilot"]);
  });
  it("has nothing left of the retired processor project, in text or in the résumé", () => {
    const everything = [readFileSync("resume/resume.html", "utf8"), JSON.stringify([site, projects, archive, skills, timeline, excerpts, projectIndex, commands])].join("\n");
    expect(everything).not.toMatch(/rv32i|risc-?v|verilog|datapath|single-cycle/i);
  });
  it("keeps flagships out of the archive", () => {
    for (const a of archive) expect(projects.map((p) => p.name)).not.toContain(a.name);
  });
});

describe("command search", () => {
  it("finds a project by its technology", () => expect(searchCommands("durable objects")[0].id).toBe("pulse"));
  it("ranks label matches first", () => expect(searchCommands("pharma")[0].id).toBe("pharmatrack"));
  it("returns everything for an empty query and nothing for nonsense", () => {
    expect(searchCommands("  ").length).toBeGreaterThan(10);
    expect(searchCommands("zzzz")).toEqual([]);
  });
});
