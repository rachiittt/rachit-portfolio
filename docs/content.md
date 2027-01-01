# Editing the content

All text lives in `src/content/`. You should not need to open a component to change a word. Content is checked when the site builds: a missing field, a bad link or an unknown code excerpt stops the build and names the problem.

## Replace the résumé

Edit `resume/resume.html` and run `npm run resume`. It rebuilds `public/rachit-singh-resume.pdf` and complains if it no longer fits on one page. Or overwrite that PDF with your own. The links in the hero, menu, search, overview and contact section stay the same. To remove them all, set `resume: null` in `src/content/site.ts` and delete the file.

Anything in `public/` can be downloaded by anyone, and is also in the repository. The current PDF shows grades but no phone number; keep it that way.

## Common changes

| To change | Edit |
| --- | --- |
| Intro, availability, email, social links | `site.ts` |
| Jobs, education and activities | `timeline.ts` |
| Project names, categories, homepage blurbs (12 to 25 words), accents and stacks | `project-index.ts` |
| Case studies | `projects.ts` |
| Skills and the evidence for them | `skills.ts` (12 to 18) |
| Smaller projects | `archive.ts` |


## Verification labels

Each claim in a case study has a status. Keep them honest:

- `Re-run for this site`: someone ran it again and saw the result
- `Run by author`: you ran it
- `Reported in repository`: the repository says so; nobody repeated it
- `Not verified`: say this rather than leaving the claim out

## Images

Put WebP files in `public/media/` at about 1600 px wide and add them to `shots` with their real width and height, which stops the page jumping while they load. Write `alt` text that says what the picture shows.

## Code excerpts

Excerpts are copied from real repositories, with commit and line numbers. To refresh them, clone the projects into one folder and run `node scripts/extract-excerpts.mjs <folder>`. The list of files and ranges is at the top of that script.

## Add a seventh project

1. `src/types/content.ts`: add its slug to `Slug`
2. `src/content/project-index.ts`: name, category, blurb, accent and stack. The gallery, menu and search pick it up from here
3. `src/content/projects.ts`: the case study. Its first shot is the picture in the gallery
4. `src/content/validate.ts`: the slug and the count
5. `src/features/demos/`: a demo, registered in `demo.tsx`

For anything smaller, use `archive.ts`. Each one needs a light 16:9 picture, cropped to one readable part: the homepage shows it small, in a dark version that gives way to the real colours under the pointer.
