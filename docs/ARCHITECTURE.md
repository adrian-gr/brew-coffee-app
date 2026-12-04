# Architecture

## Purpose and scope

This document records the app's structure, stable boundaries, and significant technical decisions with their reasons. Product behavior lives in [Product Requirements](PRODUCT_REQUIREMENTS.md); contributor rules in [AGENTS.md](../AGENTS.md).

The app is an Expo scaffold with a single "Hello world" screen. Sections below describe the intended direction; update them as decisions are made and code lands.

## System overview

A React Native mobile app built with Expo (managed workflow, TypeScript), plus a community backend (not yet chosen, [TD-05](#open-technical-decisions)). Entry point: `index.ts` registers `App.tsx`; app config is in `app.json`.

- **On the device:** the user's own catalog items and brew reports. They are never uploaded.
- **On the backend:** accounts, community posts, comments, reactions, follows, reports, and blocks. A post is a copy the user chose to publish, not a link to their local data.
- **App catalog:** a read-only list of coffees and gear maintained by the app team on the backend. Picking an entry copies it into the user's local catalog; the copy keeps no link to the entry.
- **Places:** roasters and shops for the [map](PRODUCT_REQUIREMENTS.md#map-of-roasters-and-shops), maintained by the app team on the backend: name, kind (roaster or shop), city, address, coordinates, and the app-catalog coffees offered. A user's coffee is matched to a catalog coffee by name and roaster name, since copies keep no link.

## Data model

Fields are defined in [Product Requirements](PRODUCT_REQUIREMENTS.md#catalog-fields). Relationships:

- A brew report references one Coffee and one Brew method, and optionally one Grinder, Brewer, and Basket (only with an espresso-machine Brewer).
- A Coffee optionally references one Roaster; a Brewer optionally references a default Brew method; a Basket references one Brewer of kind espresso machine.
- Catalog items carry an archived flag, so items in use (by brew reports or other catalog items) are archived instead of deleted ([delete rule](PRODUCT_REQUIREMENTS.md#managing-catalog-items)).
- Backend ([community](PRODUCT_REQUIREMENTS.md#community)): an Account (display name, subscription state) authors Posts. A Post has a kind (recipe or brew) and a snapshot of the published fields as text and numbers, with no references to local IDs. A Reaction (up or down) is unique per account and post. A Comment belongs to a post and an account. A Follow pairs a follower with a followed account, unique per pair. A Report references a post or a comment; a Block pairs two accounts.

## Structure and dependency direction

To be defined as features land. Keep UI components free of persistence details so storage can be tested and changed in one place.

## Significant decisions

| Decision | Reason | Status |
| --- | --- | --- |
| React Native for the app | Developer's choice. | Confirmed |
| Expo managed workflow, TypeScript (`blank-typescript` template) | React Native's recommended default; runs on a device via Expo Go without native toolchains; types catch errors early. Native `ios/` and `android/` folders are generated, not committed. | Provisional |
| Own data on the device; community on a backend | Developer decision (2026-12-04): own brewing works offline with no account; only the community needs a server. Replaces "on-device storage only, no backend". | Confirmed |
| Subscriptions as App Store / Google Play in-app purchases | The stores require their own billing for digital subscriptions. | Provisional |

## Open technical decisions

- **TD-02 Storage engine:** how data is stored on the device (for example SQLite via `expo-sqlite`).
- **TD-03 State management and navigation libraries.**
- **TD-04 Test tooling:** unit/component test runner and any end-to-end tool (see [Testing](TESTING.md)).
- **TD-05 Backend and sign-in provider:** for example Supabase or Firebase; a new dependency that needs approval.
- **TD-06 Subscription status:** how the app and backend learn the store subscription state (for example RevenueCat or the stores' server APIs).
- **TD-07 Map and location:** map library and tile provider (for example `react-native-maps` or MapLibre) and `expo-location` for Near me; new dependencies that need approval.
