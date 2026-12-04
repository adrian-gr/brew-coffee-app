# Coffee Brewers

A React Native mobile app for logging coffee brewing: coffees, roasters, equipment (brew methods, brewers such as espresso machines and drippers, baskets, grinders), and a report for each brew. Subscribers also get a community for sharing recipes and brews, an app catalog of coffees and gear, and a map of roasters and shops.

Status: Expo (TypeScript) scaffold showing "Hello world". Product requirements are defined; a clickable [requirements prototype](prototype/index.html) shows the intended screens.

## Documentation

- [Product requirements](docs/PRODUCT_REQUIREMENTS.md): what the app should do, and which decisions are confirmed, provisional, or open.
- [Architecture](docs/ARCHITECTURE.md): structure, data model concepts, significant and open technical decisions.
- [Testing](docs/TESTING.md): test selection and verification.
- [AI workflow](docs/AI_WORKFLOW.md): task definition and collaboration; [AGENTS.md](AGENTS.md) owns mandatory repository rules.
- [Task template](tasks/TASK_TEMPLATE.md): starting point for each task file in `tasks/`.
- [Prototype](prototype/index.html): static HTML/CSS/JS mock-up of the requirements, with sample data and a requirements-coverage rail. Not part of the app. To view it, run `python -m http.server 8840 --bind 127.0.0.1` in `prototype/` and open `http://127.0.0.1:8840/`.

## Local development

Requires Node.js. Run from the repository root:

```sh
npm install
npm start          # Expo dev server; scan the QR code with Expo Go, or press a (Android) / i (iOS)
npm run android    # Android emulator or device
npm run ios        # iOS simulator (macOS only)
```

Add dependencies with `npx expo install <package>` so versions match the Expo SDK.
