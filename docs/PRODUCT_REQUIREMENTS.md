# Product Requirements

## Purpose and decision status

Coffee Brewers helps a home or hobby brewer record their coffees, roasters, and equipment, and write a report for each brew, so they can repeat good brews and adjust bad ones. Subscribers can also share recipes and brews with other brewers in a community.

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
| Users and data | The user's own coffees, catalog items, and brew reports are stored only on the device. An account exists only for the [community](#community); free use needs no account. | Confirmed |
| Connectivity | Everything except the subscriber features (community, app catalog, map) works fully offline. Those need a connection. | Confirmed |
| Sync and backup | Cloud sync and backup of the user's own data are out of scope. Export is [PD-05](#open-product-decisions). | Confirmed |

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

## Plans and accounts

Status: Confirmed unless a line states otherwise.

| Plan | Who | Access |
| --- | --- | --- |
| Free | Anyone; no account needed. Also a signed-in user without an active subscription (never subscribed, or lapsed). | All own-data features: catalog items and brew reports, entered by hand. No access to the community, the [app catalog](#app-catalog), or the [map](#map-of-roasters-and-shops). |
| Subscribed | A signed-in user with an active subscription. | Everything in Free, plus the community, the [app catalog](#app-catalog), and the [map](#map-of-roasters-and-shops). |

- The Community tab is always visible. For a free user it describes what the community offers and how to subscribe (and sign in, without an account), and shows no shared content.
- A subscription is bought as an in-app purchase through the App Store or Google Play. Price and trial are [PD-07](#open-product-decisions).
- Sign-in methods are [PD-08](#open-product-decisions).
- An account has a display name, shown on the user's posts.
- The user can sign out, and can delete their account after confirmation. Deleting an account deletes its posts, comments, reactions, and follows. Neither affects the user's own data on the device.
- Losing the subscription removes community access; own data is unaffected. What happens to the lapsed subscriber's posts is [PD-09](#open-product-decisions).

## Community

Subscribers share two kinds of post: a *brew* (a brew report with its result) and a *recipe* (a reusable plan, with no result). Scope is Confirmed; field lists are Provisional.

- The community feed lists posts newest first and can be filtered to all posts, recipes, brews, or posts by people the user follows. Opening a post shows its details.
- **Share a brew:** the user picks one of their brew reports. A preview shows what will be published: coffee name, roaster, origin, process, roast level, brew method, brewer, basket, grinder, grind setting, dose, yield or water, ratio, water temperature, brew time, overall rating, and taste attributes. Notes are published only if the user chooses to include them. The post is a copy: later changes to the brew report or catalog items do not change it.
- **Share a recipe:** fields are title\*, brew method\*, coffee (free text), dose, yield or water, water temperature, brew time, grind (free text), and steps (free text). The form can be pre-filled from one of the user's brew reports. Validation follows [Validation](#validation).
- The author can delete their own post after confirmation. Editing a post is not in this version (Provisional).
- **Reactions:** a subscriber can give each post one reaction, thumbs up or thumbs down. Choosing the same reaction again removes it; choosing the other one switches it. A post shows the count of each. Authors cannot react to their own posts (Provisional).
- **Comments:** a subscriber can comment on any shared brew or recipe, including their own. Scope is Confirmed; the details below are Provisional.
  - A comment is plain text, required, up to 500 characters. Comments show under the post, oldest first, with the author's display name and time. The feed shows each post's comment count.
  - The commenter can delete their own comment, and the post's author can delete any comment on their post, each after confirmation. Editing comments, replies to comments, and reactions on comments are not in this version.
  - Deleting a post deletes its comments. Deleting an account deletes the account's comments.
- **Following:** a subscriber can follow other users and unfollow them. Scope is Confirmed; the details below are Provisional.
  - Following is one-way and needs no approval. Users cannot follow themselves.
  - Follow and unfollow from the author strip on a post or from the user's profile. Author names on posts and comments open the profile.
  - A profile shows the display name, follower and following counts, and the user's posts, newest first.
  - The feed's Following filter shows posts by followed users. The account screen lists the users you follow.
  - Blocking a user also unfollows them. Deleting an account deletes its follows. Notifications are [PD-13](#open-product-decisions).
- **Safety:** a subscriber can report a post or a comment with a reason and an optional note, and block a user, which hides that user's posts and comments from them. How reports are handled is [PD-10](#open-product-decisions).

## App catalog

Status: Confirmed; catalog contents are Provisional.

The app catalog is a list of coffees and gear maintained by the app team: roasters, coffees (with their roaster), brew methods, brewers, baskets, and grinders, with their [catalog fields](#catalog-fields) filled in. Users do not add to it.

- When a subscriber adds a coffee or a gear item (roaster, brew method, brewer, basket, or grinder), the app first shows the app catalog search for that item type. Picking an entry opens the form filled in from it; the user can change any field before saving. Entering the item by hand is a button on the search screen, and when nothing matches the search, it starts the form with the searched text as the name.
- The saved item is the user's own copy, stored on the device like any other item: it can be edited, archived, and deleted, works offline, and does not change when the app catalog changes.
- Picking a coffee also fills in its roaster: an existing roaster of the same name is used; otherwise the roaster is added when the coffee is saved.
- Picking a brewer fills in its default brew method when the user has a brew method of that name.
- A picked basket still needs the user's espresso machine.
- [Validation](#validation) applies as usual, so picking an item the user already has is refused as a duplicate name.
- A free user goes straight to the form and enters everything by hand; the form tells them the app catalog comes with a subscription.
- The app catalog needs a connection.

## Map of roasters and shops

Status: Confirmed; place fields and coverage are Provisional.

A map of places that offer coffees: roasters and shops (for example specialty coffee shops and cafés that sell beans). It covers Bulgaria first. The app team maintains the places and the coffees each one offers, using coffees from the [app catalog](#app-catalog); users do not add places.

- Subscribers have the map; free users see what it offers and how to subscribe. It needs a connection.
- The map shows each place as a pin, with roasters and shops told apart, and also lists the places. Opening a place shows its kind, name, city, address, and the coffees it offers.
- The user can zoom in and out (pinch, double-tap, or zoom buttons) and move the map by dragging. Pins too close together to tell apart at the current zoom are grouped with a count; choosing a group zooms in on it.
- **Search:** one search field finds places by the place's name (roaster or shop) or city, or by the name or roaster of a coffee the place offers. The map and the list show only matching places, and a place found through a coffee says which coffee matched.
- The user can also filter the map to the places that offer a chosen app-catalog coffee, for example from a coffee's *Where to buy*. The filter shows as a removable chip and combines with the search.
- **Where to buy:** a coffee's detail view lists the places that offer it and can show them on the map. A user's coffee matches an app-catalog coffee with the same name and roaster name, ignoring letter case (Provisional). A coffee with no match shows that no places are listed for it.
- **Add from a place:** the user can add a coffee a place offers to their own coffees. This opens the new-coffee form filled in from the app catalog, as described there; duplicates are refused as usual.
- **Near me:** the app asks for location permission only when the user chooses Near me. With permission, the map centres on the user and the list is sorted by distance. Without it, the map shows the whole country and stays usable.
- Which coffees a place offers is as reported by the app team and can change; the place view says so.

## Open product decisions

- **PD-01 Field details:** confirm the provisional field lists, units, and validation above.
- **PD-05 Data export and backup:** data is lost with the device unless an export or backup option is added.
- **PD-06 Further features:** for example statistics, "brew again" from an existing report or a community recipe, photos, TDS and extraction yield.
- **PD-07 Subscription price and trial:** price per period, billing periods offered, and whether there is a free trial.
- **PD-08 Sign-in methods:** for example Sign in with Apple, Google, email.
- **PD-09 Lapsed subscriber's posts:** whether they stay visible to the community or are hidden until the user subscribes again.
- **PD-10 Moderation:** who reviews reported posts, and what happens to a reported post and its author.
- **PD-11 App catalog contents:** which coffees and gear the app catalog starts with, and how users can request missing items.
- **PD-12 Map coverage and place details:** which countries follow Bulgaria, and whether places get opening hours, contact details, or directions.
- **PD-13 Follow notifications:** whether users are notified of new posts from people they follow, and whether a user is told when someone follows them.
