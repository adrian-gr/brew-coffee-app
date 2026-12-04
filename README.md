# Brew Coffee App

A React Native mobile app for logging coffee brewing: coffees, roasters, equipment (brew methods, coffee machines, baskets, brewers, grinders), and a report for each brew.

Status: Expo (TypeScript) scaffold showing "Hello world"; product requirements are pending.

## Documentation

- [Product requirements](docs/PRODUCT_REQUIREMENTS.md): what the app should do, and which decisions are confirmed, provisional, or open.
- [Architecture](docs/ARCHITECTURE.md): structure, data model concepts, significant and open technical decisions.
- [Testing](docs/TESTING.md): test selection and verification.
- [AI workflow](docs/AI_WORKFLOW.md): task definition and collaboration; [AGENTS.md](AGENTS.md) owns mandatory repository rules.
- [Task template](tasks/TASK_TEMPLATE.md): starting point for each task file in `tasks/`.

## Local development

Requires Node.js. Run from the repository root:

```sh
npm install
npm start          # Expo dev server; scan the QR code with Expo Go, or press a / i / w
npm run android    # Android emulator or device
npm run ios        # iOS simulator (macOS only)
```

Add dependencies with `npx expo install <package>` so versions match the Expo SDK.
