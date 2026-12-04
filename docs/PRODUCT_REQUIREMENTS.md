# Product Requirements

## Purpose and decision status

Coffee Brewers helps a home or hobby brewer record their coffees, roasters, and equipment, and write a report for each brew, so they can repeat good brews and adjust bad ones.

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

Catalog items are roasters, coffees, brew methods, brewers, baskets, and grinders. A brewer is either an espresso machine or a manual brewer (for example V60, AeroPress, French press).

- Each catalog item type has a list where the user can add, edit, and delete items.
- An item is *in use* when a brew report references it, or when another catalog item references it: a coffee its roaster, a basket its espresso machine, a brewer its default brew method.
- Deleting an item that is not in use removes it after the user confirms.
- Deleting an item that is in use archives it instead, and the user is told so.
- An archived item is hidden from pickers when creating or editing a brew report, coffee, brewer, or basket, but records that already reference it still show it.
- The user can show archived items in a list and unarchive them. Unarchiving is refused while a non-archived item of the same type has the same name (Provisional).

## Catalog fields

Status: Provisional. `*` marks a required field. All other fields are optional.

| Item | Fields |
| --- | --- |
| Roaster | name\*, location, notes |
| Coffee | name\*, roaster (a Roaster), origin, process, roast level, roast date, notes |
| Brew method | name\* (for example espresso, pour-over, immersion), notes |
| Brewer | name\*, kind\* (espresso machine or manual brewer), default brew method (a Brew method), notes |
| Basket | name\*, espresso machine\* (a Brewer of kind espresso machine), nominal dose (g), notes |
| Grinder | name\*, notes |

- A brewer's kind cannot change from espresso machine to manual brewer while baskets belong to it.

## Brew reports

A brew report records one brew of a particular coffee. Scope is Confirmed; the field list is Provisional.

| Group | Fields |
| --- | --- |
| What was brewed | coffee\*, brew method\*, date and time\* (defaults to now) |
| Equipment | grinder, grind setting (free text), brewer, basket |
| Recipe | dose (g), yield or water (g), water temperature (°C), brew time |
| Result | overall rating (1–5), acidity, sweetness, bitterness, body (each 1–5), notes |

- Picking a brewer fills the brew method with the brewer's default when the method is empty or still holds the previously picked brewer's default. The user can change it.
- Once a brew method is chosen, the brewer field lists only brewers whose default brew method is that method, plus brewers with no default method. Changing the method clears a brewer that no longer fits, and its basket.
- The basket field appears only when the brewer is an espresso machine, and lists only that machine's baskets. Changing the brewer clears a basket that no longer fits.
- The second recipe weight is labelled *Yield* for an espresso machine and *Water* otherwise.
- Brew time is entered and shown as m:ss (for example 0:28, 3:30), or h:mm:ss for long brews (for example 16:00:00).
- The overall rating measures how good the brew was (1 = poor, 5 = excellent). Acidity, sweetness, bitterness, and body measure intensity (1 = low, 5 = high), not quality.
- The brew ratio is shown as yield or water ÷ dose (for example 1:2.0) when both are entered; it is calculated, not entered.
- The user can edit a report, and delete it after confirmation.
- A coffee's detail view lists its brew reports, newest first.

## Validation

Status: Provisional.

- Numeric fields (dose, yield or water, temperature, nominal dose) and brew time must be greater than zero when entered.
- An item's name must be unique among non-archived items of the same type, ignoring letter case. For coffees, the name must be unique per roaster: two roasters may each have a coffee with the same name.
- A form cannot be saved without its required fields; the form shows which field is missing and keeps the entered values.

## Open product decisions

- **PD-01 Field details:** confirm the provisional field lists, units, and validation above.
- **PD-05 Data export and backup:** data is lost with the device unless an export or backup option is added.
- **PD-06 Further features:** for example statistics, "brew again" from an existing report, photos, TDS and extraction yield.
