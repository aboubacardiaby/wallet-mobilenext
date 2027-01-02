---
name: kalipeh-design
description: The design pattern of Kalipeh Wallet: its purple colours, page types, shared components, text sizes, spacing and wording. Use when creating, changing, restyling or reviewing any screen, component, sheet, form or message in this app, or when another Kalipeh page (web, admin, marketing) must match the app.
---

# Kalipeh Wallet design

Deep purple on top, a light purple page below, rows without boxes, one clear button.
Every screen must look like it belongs with the others, so build from the shared parts before making anything new.

## Before you start

1. Read `src/theme/colors.js` and `src/components/ui.jsx`. If they differ from this file, the code is right.
2. Open one existing screen of the same page type (table below) and follow it.
3. Show only features and facts the app really has. No made-up data, devices, rates or "coming soon" rows.

## Colours

Use only these, by name: `import { colors } from '../theme/colors'`. Never write a hex or rgba value in a screen.
If nothing fits, pick the closest name. Add a new colour only when the user asks for one.

| Where | Name | Value |
|---|---|---|
| Dark background, start and end | `deep`, `deepEnd` | `#1B0B52`, `#4C1FB0` |
| Lights in the dark background | `glow`, `glowLeft`, `glowRight` | `#7C3FFF`, `#2F6F8F`, `#8A4A5E` |
| Accent: main button, links, active tab, icons | `primary` | `#6D2FE0` |
| Behind accent icons, chosen chip, locked field | `primarySoft` | `#E9E1FF` |
| Button that cannot be tapped yet | `primaryOff` | `#E4DCF7` |
| Page, white card and alert, lines between rows, light fill | `page`, `card`, `line`, `tint` | `#F7F4FD`, `#FFFFFF`, `#E4DDF2`, `#ECE6FA` |
| Text, quieter text | `text`, `textSoft` | `#111827`, `#5B6472` |
| Text on dark, quieter text on dark | `onDark`, `onDarkSoft` | `#FFFFFF`, `#D9DCF2` |
| Cents of the balance on dark | `cents` | `#BFA8F5` |
| Filled shapes and landing button on dark | `violet`, `cta` | `#7F45F2` |
| Main button on number pad pages, its text | `padCta`, `onPadCta` | `#FFFFFF`, `#111827` |
| Buttons and boxes on dark, their border | `glass`, `glassLine` | white 16%, white 30% |
| Switch and keyboard ring on dark | `lit` | `#A987FF` |
| Done or money in, waiting, error or delete | `good`, `warn`, `bad` | `#15803D`, `#A16207`, `#DC2626` |
| Behind a red icon, error on dark | `badSoft`, `badOnDark` | `#FEF2F2`, `#FECACA` |
| Behind a sheet | `overlay` | `#110A2D` at 50% |

- One accent. Green, amber and red only carry meaning, always together with a word or icon.
- The gradient with lights is only for dark backgrounds, drawn by `PurpleGlow`. No gradients on buttons, cards or text.
- Card and wallet logos (Visa, PayPal) keep their own brand colours. Nothing else does.

## Page types

| Page | Build with | Example |
|---|---|---|
| Ordinary page, form or details | `Page` (header, scrolling, keyboard) | `KYCScreen` |
| List | `Header` + `FlatList` | `TransactionsScreen` |
| Amount, or amount and person | `AmountPage` with its `who` prop | `SendMoneyScreen`, `RequestMoneyScreen` |
| Phone, code, other number entry | `PadPage` + `PadButton` | `LoginScreen`, `VerifyOTPScreen` |
| 4-digit PIN to sign in | `PinPad` | `EnterPINScreen` |
| PIN before money moves | `PinDialog`, a small window over the page | `SendMoneyScreen`, `CashScreen` |
| Short edit or choice | bottom sheet: `Modal` + `ui.overlay` + `ui.sheet` + `SheetHeader` | edit form in `ProfileScreen` |
| A date | `DateField` (calendar: year, month, day) | `KYCScreen` |
| Photo of a document | `PhotoUploader` | `KYCScreen` |
| Long list to choose from | `PickerModal` with search | country and currency pickers |

- Title centred in the top line, round back button left, at most one action right.
- Under the big balance stands the "Hide balance" button. When Home scrolls, a small purple bar with the balance, scan and bell stays at the top; there a small eye hides it and the button is gone.
- The four round buttons on Home are 60 wide; the first and last stand on the page's left and right lines, with equal gaps.
- Tab pages have no back button. The tab bar is Home, History, QR (raised, no ring around it; the bar's top line stays straight), Exchange, Profile.
- Keep one task on one page. Do not add a page for something that fits on the current one.
- On number pad pages the button and the pad stay fixed at the bottom; the rest scrolls.
- Fields filled by the number pad use `PadInput`: its cursor fades softly, stands after the last digit, and moves where the person taps or slides.
- `AppFrame` keeps phone width (480) on wide windows. Use `ui.column` for page content.

## Shared parts

From `src/components/ui.jsx`: `Header`, `Page`, `Card`, `SectionTitle`, `Row` (label and value), `MenuRow` (icon, title, second line, arrow), `Field`, `SwitchRow`, `Button` (`primary`, `secondary`, `danger`, `text`), `Segmented` (2 or 3 choices), `Chip`, `Steps`, `SheetHeader`, and the `ui` styles.

Others in `src/components`: `Avatar`, `TransactionItem`, `EmptyState`, `ErrorState`, `Skeleton`, `Spinner`, `PhoneBox`, `CountrySelect`, `Enter`. Messages: `Toast.show()`. Questions: `Alert.alert()`, which `AppAlert` shows in the app's style. Help: `openHelp()` from `src/utils/help.js`.

If a part is almost right, add a small prop to it. Do not copy it into a screen.

## Text

- The phone's own font. Weights: 400 normal, 600 labels and buttons, 700 titles and amounts.
- Sizes: 12 tab labels only, 13 second lines and hints, 14 rows and labels, 15 body and menu titles, 16 inputs and buttons, 18 page and section titles, 20 to 26 big titles, 32 and up amounts.
- Amounts use `fontVariant: ['tabular-nums']` and show the currency code.
- Long names, emails and amounts must shrink, wrap or end in "…", never overlap.

## Spacing and shape

- Steps of 4: 4, 8, 12, 16, 20, 24, 28. Page and sheet sides 16 (`SIDE`), between sections 24, title to its rows 4.
- A page starts 24 under the purple (`Page`, or `ui.tabPage` on pages with the bottom bar). Between cards 12, sheets end 20 above the phone's buttons, a few short choices use `ChipRow`, which fills the line so none is cut off; only long lists of people or providers scroll sideways.
- Pages with the bottom bar do not add `insets.bottom`: the bar already has it.
- Corners: cards 18, fields 16, sheets and the light page 24, buttons fully round (52 high, 26).
- No borders. The Top up card on Home stands half on the purple and half on the page: white on top, fading into the page below. Rows stand right on the light purple page without a white box, and what a card holds stands on the same left line as the titles. Thin `line` only between rows. Search boxes, fields, filters and second buttons have the light `tint` fill; a field gets a purple border while it is used.
- Everything tappable is at least 44 high.
- Icons come from `lucide-react-native`, 18 to 22. No emoji as icons.

## Behaviour

- One main button per page. It names its action: "Send 1,000 GMD", not "OK".
- Show every state: loading, empty, error with a way to try again, and a button that is off until the page is ready.
- Put an error next to its field and say how to fix it.
- Closing a form throws away unsaved typing. Ask before deleting or signing out.
- Country, currency and rates come from the account and the server (`useHomeCurrency`, `useRates`, `useCountries`), never fixed in a screen.
- Motion is one soft fade (`Enter`). It stays off for people who turned animations off.
- Buttons need `accessibilityRole="button"`, and icon-only buttons an `accessibilityLabel`.
- Never write phone numbers, PINs or payment details to the log.

## Words

Short, plain English. Capital only on the first word ("Payment methods"), except names such as Cash In, Cash Out and My QR. Say what happens and what to do next. No blame, no technical codes.

## When you finish

1. Run `node .claude/skills/kalipeh-design/scripts/check.mjs` and fix what it lists.
2. Look at the screen at 390 and 340 wide, with a long name and a large amount, scrolled to the end, and in its empty and error states.
3. Compare it with a neighbouring screen: same header, sides, card style and button place.

## Outside this app

For a web or admin page that must match, use the colour table, text, spacing and word rules above and rebuild the parts in that project's own tools. On wide screens keep the dark purple for the top or side bar and the light `page` colour for the work area.
