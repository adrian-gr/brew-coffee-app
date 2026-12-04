# Testing

## Purpose

How to choose tests and verify a change. Contributor reporting rules live in [AGENTS.md](../AGENTS.md#final-review-and-reporting). Test tooling is not chosen yet ([TD-04](ARCHITECTURE.md#open-technical-decisions)); add its commands here once chosen.

## Choosing a test level

- **Unit:** pure logic such as validation, calculations, and data mapping.
- **Component:** a screen or component's rendering and interaction, with persistence replaced by a fake.
- **End-to-end:** a full user flow on a device or simulator; use only for critical flows.

Use the lowest level that proves the behavior.

## Tests for changes

- New behavior gets a test that fails without the change.
- A bug fix gets a regression test that reproduces the bug.
- Test observable behavior, not implementation details.
- Keep tests deterministic: no real network, no real clock or random values without control.

## Verification

Before reporting completion:

1. Run the type check (`npx tsc --noEmit`) and the tests for the affected code. Lint and test commands: _to be added once tooling is chosen_.
2. Check the app bundles: `npx expo export --platform android --output-dir <temp dir>`. After dependency changes, also run `npx expo-doctor`.
3. For UI changes, run the app on the affected platform(s) and check the changed flow; record who ran it and the result.
4. For documentation-only changes, mark runtime checks N/A and check changed links, paths, and commands.
