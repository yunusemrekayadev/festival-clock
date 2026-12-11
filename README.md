# Festival Clock

Festival Clock is a web planner for a fictional three-day music festival. Browse sets by day or stage, save them to a personal plan, and see which saved sets overlap. The app runs in the browser.

[Live demo](https://yunusemrekayadev.github.io/festival-clock/) · [GitHub Actions](https://github.com/yunusemrekayadev/festival-clock/actions/workflows/ci.yml)

## Screenshots

![Festival Clock desktop schedule, with festival artwork and filters](docs/screenshots/schedule-desktop.png)

| Mobile schedule | Saved plan with overlapping sets |
| --- | --- |
| <img src="docs/screenshots/schedule-mobile.png" alt="Festival Clock schedule at a 390-pixel mobile viewport" width="300"> | ![Saved sets with named time conflicts](docs/screenshots/saved-plan.png) |

Dark theme:

![Festival Clock schedule in the dark theme with two overlapping saved sets](docs/screenshots/schedule-dark.png)

<img src="docs/screenshots/schedule-mobile-dark.png" alt="Festival Clock schedule in the dark theme at a 390-pixel mobile viewport" width="300">

## Features

- Explore 21 fictional sets across three festival days and three stages.
- Combine day, stage, and accent-insensitive text search.
- Display festival time, the browser's local time, or UTC. Dates are shown on sets that shift to a different calendar day.
- Save and remove sessions and see which other saved sets overlap.
- Keep the plan and time-zone preference after reload. Changes also sync between tabs on the same origin.
- Switch between light and dark themes. The app follows the system color scheme until you pick one with the header toggle, and it remembers that choice.
- Use controls by keyboard. The app provides a skip link, visible focus, explicit button state, and announcements for search results and saves.
- Retry schedule loading after a failed request. If browser storage is blocked, the current session can still be planned.

## Design and theming

The interface uses a sticky translucent header, a pill-shaped view switcher, a gradient hero, and card-based session rows with a colored stage stripe. Display type is Space Grotesk and body text is Inter.

All colors are CSS custom properties at the top of `src/styles.css`. The light palette is the default and `:root[data-theme="dark"]` overrides it, so every component switches together.

| Token | Light | Dark | Used for |
| --- | --- | --- | --- |
| `--primary` | `#2F43E6` | `#8E9CFF` | Buttons, saved state, focus rings |
| `--hero-from` → `--hero-to` | `#2F43E6` → `#5A36E0` | `#1F2CA8` → `#3F2499` | Hero and logo gradient |
| `--lime` | `#DFFC82` | `#DFFC82` | Hero accents |
| `--bg` / `--surface` | `#F6F6FB` / `#FFFFFF` | `#0B0C16` / `#141627` | Page and cards |
| `--danger` on `--warning-bg` | `#8B3617` on `#FFF0DD` | `#FDBA8C` on `#3A2414` | Overlap warnings |

A small inline script in `index.html` sets `data-theme` before the first paint, using the stored choice (`festival-clock.theme` in localStorage) or `prefers-color-scheme`. Without a stored choice, the page also follows later system changes. `src/theme.js` holds the pure theme rules and has unit tests. Animations are turned off when the system asks for reduced motion.

## Stack and architecture

| Technology | Reason |
| --- | --- |
| HTML and CSS | Use native controls, responsive layouts, and an interface that reads in a sensible order. |
| Vanilla JavaScript modules | Keep a small static app and test its date handling, filtering, and conflict detection independently of the DOM. |
| Vite | Bundle local assets, fonts, and the schedule for deployment to a repository subpath. |
| JSON and localStorage | Keep the public lineup versioned in source control and keep a visitor's plan on their device. |
| Node test runner, Playwright, and axe-core | Exercise the pure modules, the built application in Chromium, and automated accessibility checks. |

~~~mermaid
flowchart LR
  JSON["Festival schedule JSON"] --> Rules["Validation, filters, and time conversion"]
  Local["localStorage"] <--> Prefs["Versioned preferences"]
  Rules --> Coordinator["Browser controller"]
  Prefs <--> Coordinator
  Coordinator <--> UI["Schedule and saved-plan views"]
~~~

Dates are stored as UTC instants and formatted with an IANA time zone. Day tabs keep the festival's local calendar even when a visitor's display zone changes. Conflicts use half-open intervals, so one set ending exactly when another starts does not count as an overlap. [MDN Intl.DateTimeFormat](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat)

### Data schema

~~~mermaid
erDiagram
  FESTIVAL_DAY ||--o{ SESSION : lists
  STAGE ||--o{ SESSION : hosts
  FESTIVAL_DAY {
    string id PK
    string label
    string date
  }
  STAGE {
    string id PK
    string name
    string note
  }
  SESSION {
    string id PK
    string day FK
    string stage FK
    string title
    string genre
    string description
    string start
    string end
  }
~~~

The fixture also declares the festival title and IANA zone. The versioned browser record stores only the selected time mode and saved session IDs.

~~~text
festival-clock/
├── .github/workflows/ci.yml
├── docs/screenshots/
├── public/favicon.svg
├── src/
│   ├── assets/harbor-sound.webp
│   ├── data/harbor-sound.json
│   ├── icons.js
│   ├── main.js
│   ├── preferences.js
│   ├── schedule.js
│   ├── styles.css
│   ├── theme.js
│   └── view.js
├── tests/
│   ├── browser/festival.spec.js
│   ├── preferences.test.js
│   ├── schedule.test.js
│   └── theme.test.js
├── tools/screenshots.mjs
├── index.html
└── playwright.config.js
~~~

## Run locally

Use Node.js 24 or newer and npm.

~~~sh
npm ci
npm run dev
~~~

Vite prints the local URL. For the production bundle, run `npm run build` followed by `npm run preview`.

## Tests and deployment

~~~sh
npm run lint
npm test
npm run build
npx playwright install chromium
npm run test:e2e
~~~

The unit tests enforce at least 85% line coverage on `schedule.js`, `preferences.js`, and `theme.js`. Browser tests check filters, overlap persistence, time-zone changes, keyboard behavior, layout at several viewport widths, recovery after a failed data request, and the theme toggle. Playwright also runs axe-core checks against the schedule at mobile width and in the dark theme.

GitHub Actions tests `main`, `dev`, and `test`. Every branch produces a tested static build artifact. The `main` environment publishes to GitHub Pages. The `dev` and `test` environments record verified previews with downloadable builds. In a fork, select **GitHub Actions** as the Pages source to publish its `main` branch. Commits follow Conventional Commits.

To regenerate screenshots, run `npm run preview -- --host 127.0.0.1 --port 4179` after building. In another terminal, run `npm run screenshots`.

## Future work

- Export a plan to an ICS calendar.
- Add alerts when a saved set changes time.
- Support interchangeable festival fixtures in the same app.

## License

MIT. See [LICENSE](LICENSE). The festival and lineup are fictional. The hero artwork was generated for this project.
