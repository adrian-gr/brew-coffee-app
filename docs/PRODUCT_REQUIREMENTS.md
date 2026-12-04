# Product Requirements

## Purpose and decision status

Brew Coffee App helps a home or hobby brewer record their coffees, roasters, and equipment, and write a report for each brew, so they can repeat good brews and adjust bad ones.

This document specifies the target product, not completed implementation.

| Status | Meaning |
| --- | --- |
| Confirmed | Agreed with the developer. |
| Provisional | Current planning direction, subject to a later decision. |
| Open | No assumed default; dependent work waits for a decision. |

A section's status applies to everything in it unless a line states otherwise. [Architecture](ARCHITECTURE.md) owns technical decisions. Contributor rules live in [AGENTS.md](../AGENTS.md).

## Platforms and scope

| Area | Scope | Status |
| --- | --- | --- |
| Technology | React Native mobile app. | Confirmed |
| Platforms | iOS and Android. | Provisional |
| Users and data | Single user. All data is stored on the device; no account or sign-in. | Confirmed |
| Connectivity | The app works fully offline. | Confirmed |
| Sync and backup | Cloud sync and backup are out of scope. Export is [PD-05](#open-product-decisions). | Confirmed |

## Managing catalog items

Status: Confirmed.

Catalog items are roasters, coffees, brew methods, coffee machines, baskets, brewers/drippers, and grinders.

- Each catalog item type has a list where the user can add, edit, and delete items.
- Deleting an item that no brew report uses removes it after the user confirms.
- Deleting an item that a brew report uses archives it instead, and the user is told so.
- An archived item is hidden from pickers when creating or editing a brew report, but existing reports still show it.
- The user can show archived items in a list and unarchive them.

## Catalog fields

Status: Provisional. `*` marks a required field. All other fields are optional.

| Item | Fields |
| --- | --- |
| Roaster | name\*, location, notes |
| Coffee | name\*, roaster (a Roaster), origin, process, roast level, roast date, notes |
| Brew method | name\* (for example espresso, pour-over, immersion), notes |
| Coffee machine | name\*, notes |
| Basket | name\*, coffee machine (a Coffee machine), nominal dose (g), notes |
| Brewer / dripper | name\* (for example V60, AeroPress), notes |
| Grinder | name\*, notes |

## Brew reports

A brew report records one brew of a particular coffee. Scope is Confirmed; the field list is Provisional.

| Group | Fields |
| --- | --- |
| What was brewed | coffee\*, brew method\*, date and time\* (defaults to now) |
| Equipment | grinder, grind setting (free text), coffee machine, basket, brewer / dripper |
| Recipe | dose (g), yield or water (g), water temperature (°C), brew time (s) |
| Result | overall rating (1–5), acidity, sweetness, bitterness, body (each 1–5), notes |

- The brew ratio is shown as yield ÷ dose (for example 1:2.0) when both are entered; it is calculated, not entered.
- The user can edit a report, and delete it after confirmation.
- A coffee's detail view lists its brew reports, newest first.

## Validation

Status: Provisional.

- Numeric fields (dose, yield, temperature, brew time, nominal dose) must be greater than zero when entered.
- An item's name must be unique among non-archived items of the same type, ignoring letter case.
- A report cannot be saved without its required fields; the form shows which field is missing and keeps the entered values.

## Open product decisions

- **PD-01 Field details:** confirm the provisional field lists, units, and validation above.
- **PD-05 Data export and backup:** data is lost with the device unless an export or backup option is added.
- **PD-06 Further features:** for example statistics, "brew again" from an existing report, photos, TDS and extraction yield.
