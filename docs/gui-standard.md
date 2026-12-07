# GUI standard for App contributors

This guide applies when a GUI is part of an App's approved scope. It adds design, data, layout and interaction guidance to the GUI evidence in [Submission evidence](submission-evidence.md), section 1. For already approved proposals, agree and record any added delivery work against the approval baseline.

## 1. Design the GUI like the original platform

Reference: [PR #328](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/328), which added the [Lyra Cinemas reference App](../examples/apps/lyra/README.md) in `examples/apps/lyra/`.

Use Lyra as your example. Read the PR, open the App, run it, and build your GUI to the same level. Lyra sets the level, not the stack: you do not have to use React or a build step.

Your GUI should look and read like the original platform you named in your proposal:

- **Same layout.** Put the same information in the same places as the original page: navigation, lists, detail panels, forms, totals, status and confirmation. You do not need to copy branding or match pixels.
- **Same pages.** Give each workflow its own page or route where the original does, and make it reachable from visible navigation. Do not ship one generic shell, a table of raw records, or rows of `label: value`.
- **Pictures.** Add pictures wherever the original has them: covers, posters, product photos, maps, avatars, icons. Do not repeat one placeholder picture across records.
- **Data.** Fill the pages from your delivered dataset, and make the data read as real: varied names, titles, descriptions, prices and dates. Do not show `Item 12`, lorem text or values that follow an obvious pattern. Show dates, amounts and names the way the original shows them, not as raw timestamps, enum names or internal IDs.
- **One state.** The page and your MCP tools must read and write the same data.

## 2. Keep collected data and pictures local

To make the GUI read like the original platform, you will usually collect information and pictures from it.

- **Keep the raw material locally.** Crawled pages, raw data files and downloaded source pictures can stay on your own machine. You do not need to push them to GitHub.
- **Deliver the finished GUI.** What you submit is the completed, interactive HTML GUI, already filled with the data and pictures it shows. A reader should be able to open it and use it without your raw material.

## 3. Evaluate the GUI against the original platform

Reference: [PR #319](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/319), which added the [`gui-layout-compare` skill](../skills/env/skills/gui-layout-compare/SKILL.md) in `skills/env/skills/gui-layout-compare/`.

Run the skill on your pages as the PR and its `SKILL.md` describe, and commit its output in `apps/<app>/evidence/layout/`.

What to provide:

- **An HTML comparison page.** The skill writes `report/index.html`. It shows each of your pages beside the matching page of the original platform, with a similarity score.
- **Screenshots in pairs.** For the main page of each GUI workflow, provide a screenshot of your implementation and a screenshot of the original platform, in the same state and at the same viewport. Record justified exceptions as N/A below.
- **The similarity score.** Report the skill's result: a layout run passes when every expected pair is scored and the average reaches the pass mark (0.5 by default). Missing, failed or unscored pairs make the run incomplete. Improve low-scoring pages where practical and explain remaining differences. These scores support layout review; App acceptance follows the [implementation checklist](review/app-implementation-checklist.md).
- **Screenshots without an original.** If the original page is inaccessible, for example because it needs a real purchase, a paid account or a private record, record N/A and the reason in the GUI evidence index and agree an alternative with the reviewer. Omit justified N/A pairs from both measurement lists; retain failed captures of expected pages. Official documentation may support manual review, but a help page must not replace the original business page in layout scoring.

## 4. Check that every control works

Before you submit, click through every page of your GUI yourself:

- Every navigation item, link, tab, button, filter, sort, pagination control, dialog and form must respond and give the expected result.
- No dead controls. A button that does nothing, opens an empty view, or reports success without changing anything is a defect. If a control is out of scope, remove it or show it disabled with the reason.
- The browser console shows no unhandled script errors or unexpected failed requests. For expected failures such as denied operations or interrupted requests, verify and record the correct error handling and recovery.
- Reload, back/forward and a direct visit to each route return the same page and state.
