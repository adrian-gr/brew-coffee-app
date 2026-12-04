# AI Development Workflow

[AGENTS.md](../AGENTS.md) sets the mandatory rules. Use this workflow to define, deliver, and review a task.

## 1. Define a task

1. Copy [TASK_TEMPLATE.md](../tasks/TASK_TEMPLATE.md) to `tasks/<number>-<short-name>.md`.
2. Fill the definition sections. Leave AI Investigation and results for later phases; mark irrelevant sections N/A with a reason.
3. Check relevant decisions and open questions in [Product Requirements](PRODUCT_REQUIREMENTS.md).

### Define acceptance criteria

State an observable result and how to check it, including relevant failures.

| Vague | Observable | Verification |
| --- | --- | --- |
| Adding a brew works. | Saving a brew with a coffee, method, and grinder shows it at the top of the brew list. | Component test, plus a manual check on a device. |
| The form validates input. | Saving without a coffee shows an error and keeps the form open. | Component test. |

## 2. Investigate (medium/large or risky tasks)

Record understanding, existing patterns, plan, files, tests, and risks in the task's `AI Investigation` section before implementing. Split the plan into steps that each have one outcome and its verification.

## 3. Implement and verify

1. Implement the authorized scope (one cycle, one step, or the full plan, as the developer authorized).
2. Run the applicable checks from [Testing](TESTING.md#verification).
3. Record results in the task's Verification Results.

## 4. Review

Follow [AGENTS.md final review and reporting](../AGENTS.md#final-review-and-reporting). When guidance needs correcting, update the document that owns it.
