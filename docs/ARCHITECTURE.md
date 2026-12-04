# Architecture

## Purpose and scope

This document records the app's structure, stable boundaries, and significant technical decisions with their reasons. Product behavior lives in [Product Requirements](PRODUCT_REQUIREMENTS.md); contributor rules in [AGENTS.md](../AGENTS.md).

The app is an Expo scaffold with a single "Hello world" screen. Sections below describe the intended direction; update them as decisions are made and code lands.

## System overview

A single React Native mobile app built with Expo (managed workflow, TypeScript). Entry point: `index.ts` registers `App.tsx`; app config is in `app.json`. There is no backend: all data is stored on the device.

## Data model

Fields are defined in [Product Requirements](PRODUCT_REQUIREMENTS.md#catalog-fields). Relationships:

- A brew report references one Coffee and one Brew method, and optionally one Grinder, Brewer, and Basket (only with an espresso-machine Brewer).
- A Coffee optionally references one Roaster; a Brewer optionally references a default Brew method; a Basket references one Brewer of kind espresso machine.
- Catalog items carry an archived flag, so items in use (by brew reports or other catalog items) are archived instead of deleted ([delete rule](PRODUCT_REQUIREMENTS.md#managing-catalog-items)).

## Structure and dependency direction

To be defined as features land. Keep UI components free of persistence details so storage can be tested and changed in one place.

## Significant decisions

| Decision | Reason | Status |
| --- | --- | --- |
| React Native for the app | Developer's choice. | Confirmed |
| Expo managed workflow, TypeScript (`blank-typescript` template) | React Native's recommended default; runs on a device via Expo Go without native toolchains; types catch errors early. Native `ios/` and `android/` folders are generated, not committed. | Provisional |
| On-device storage only, no backend | Developer decision (2026-12-04): single user, works offline, no account. | Confirmed |

## Open technical decisions

- **TD-02 Storage engine:** how data is stored on the device (for example SQLite via `expo-sqlite`).
- **TD-03 State management and navigation libraries.**
- **TD-04 Test tooling:** unit/component test runner and any end-to-end tool (see [Testing](TESTING.md)).
