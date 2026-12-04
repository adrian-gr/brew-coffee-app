# AGENTS.md

## Purpose

Coffee Brewers is a React Native mobile app for logging coffees, brewing methods, grinders, and brew results, with subscriber features: a community for sharing recipes and brews, an app catalog of coffees and gear, and a map of roasters and shops. Produce small, maintainable, testable, and reviewable changes. The repository is the source of truth; the developer remains responsible for final code and merge.

## Documentation responsibilities

This file owns mandatory scope, approval, Git safety, and reporting rules. Other guidance links here instead of repeating these rules.

- Use [PRODUCT_REQUIREMENTS.md](docs/PRODUCT_REQUIREMENTS.md) when defining, implementing, or reviewing product behavior; follow confirmed and provisional decisions and identify open decisions that affect the task.
- Use [ARCHITECTURE.md](docs/ARCHITECTURE.md) when changing structure, data model, persistence, or dependencies.
- Use [TESTING.md](docs/TESTING.md) to select tests and verification checks; record the checks run and their results.
- Use [AI_WORKFLOW.md](docs/AI_WORKFLOW.md) and [TASK_TEMPLATE.md](tasks/TASK_TEMPLATE.md) when defining or delivering a task.
- Record approved product decisions in `PRODUCT_REQUIREMENTS.md` and technical decisions in `ARCHITECTURE.md` when those updates are in scope.
- Before reporting completion, update affected documentation to describe the final behavior; remove descriptions of removed or replaced functionality.

## Scope and approval

- Scope work to the developer's request. A task file alone grants no authorization.
- Honor investigation-only, single-step, and stop-before limits. During investigation-only work, edit only the task's `AI Investigation` section.
- Choose the smallest change that meets the acceptance criteria and existing architecture; exclude speculative abstractions and unrequested features.
- Reuse existing code, patterns, and dependencies before adding new ones.
- Obtain developer approval before adding a dependency, changing the data model or persistence approach, making a significant architectural decision, or substantially expanding scope. Record the approval in the task.
- Resolve open product or technical decisions that the task depends on with the developer before dependent implementation.
- Preserve pre-existing developer changes; exclude unrelated refactors and formatting changes from the diff.

## Investigation and implementation

1. Read the current task; identify its acceptance criteria, constraints, and scope.
2. For medium/large or risky tasks, investigate relevant code, tests, and docs, and record affected files, edge cases, risks, open decisions, and the plan in the task's `AI Investigation` section before implementing.
3. Implement the authorized scope; keep code, documentation, and task status consistent as work progresses.
4. Complete [Final review and reporting](#final-review-and-reporting).

- Never commit secrets or log personal data.

## Git safety

- Use read-only Git commands (`git status`, `git diff`, `git log`, `git show`) for inspection.
- Run `git commit`, `git push`, `git merge`, `git rebase`, `git reset`, `git checkout`, `git switch`, `git restore`, or `git clean` only when the developer explicitly requests that operation.
- Discard or overwrite developer changes only on explicit instruction; ask when ownership of a change is unclear.

## Final review and reporting

1. Run the applicable checks from [TESTING.md](docs/TESTING.md#verification); record the commands executed and their results.
2. After the last edit, inspect `git status` and the final diff, including new untracked files.
3. Compare the changes with the acceptance criteria and authorized scope; remove temporary debugging code.
4. Report the resulting behavior, changed files, verification outcomes, scope deviations, and unresolved concerns.

- Claim a result only for a check that was performed. Mark inapplicable checks N/A with a reason and required-but-unperformed checks as unverified.
