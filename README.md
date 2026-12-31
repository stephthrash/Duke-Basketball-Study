# Duke tenting test

A study site for the January 6, 2027 tenting test: Flashcards, Learn, Test, Shootout and Match, filtered by topic and by person.
Plain HTML, CSS and JavaScript. Nothing to install and no build step.

## Put it online with GitHub Pages

Settings > Pages > Source: "Deploy from a branch" > Branch: `main`, folder `/ (root)` > Save.
The site appears at `https://stephthrash.github.io/Duke-Basketball-Study/` within a few minutes.
Free GitHub accounts need the repository to be public for Pages, which also makes everything in `data/` public.

## Run it on your computer

Browsers won't load the card files from a double-clicked page, so start a local server in this folder:

    python3 -m http.server

Then open http://localhost:8000.

## Add or correct cards

On the site, **Check facts** lists every topic and answer, for the whole tent or one person. Each section has its own address,
such as `#guide/joanie`. People tick what's correct, fix what isn't, and add new facts under **Add notes**. All of that stays in
their own browser until they choose **Send changes**, which copies a plain-text list (or opens the share sheet on a phone).

To update the site for everyone, put those corrections into `data/cards.json`. The id of each card is in the list.
Or make the edits on the site yourself, choose **Copy the updated file** under **Add notes**, and paste it over `data/cards.json`
on GitHub. If two people are editing, take turns: pasting replaces the whole file.

By hand: `data/cards.json` holds one card per line.

| Field | Meaning |
| --- | --- |
| `id` | Unique. Don't reuse or rename one, because progress is saved against it. |
| `set` | Topic id from `data/sets.json`. |
| `q`, `a` | Question and answer. Use a list, `["one", "two"]`, for several answers. |
| `alt` | Other answers to accept. |
| `pool` | Cards sharing a pool lend each other wrong options for multiple choice. |
| `wrong` | Wrong options written by hand, ideally five that could pass for the answer. Used instead of the pool. Answers that are numbers, dates or scores get extra near misses automatically. |
| `parts` | The separate things a question asks for, `["Kim Reed", "North Carolina"]`. Each is marked on its own. A part can be a list of wordings, `["mother", "mom"]`. |
| `itemAlt` | For a list card, other accepted answers for each item, in the same order as `a`. |
| `ordered` | `1` if a list has to be in order. |
| `spell` | `1` if spelling counts. |
| `exam` | `1` if the 2025 test asked something like it. |
| `live` | `1` if it changes after each game. |
| `src` | Key in `data/sources.json`. |
| `note` | Shown with the answer. |
| `asof` | On a `live` card, the date it was last checked, if older than the date in `js/ui.js`. |
| `confirm` | Why it needs a check. Shows as a warning while studying and on the To confirm page. Match skips these cards. |

## After each game

1. On the home page, pick "Changes after each game" and run Flashcards to see which cards to update: record, ranking, leaders.
2. Add the box score to `data/games.json`, copying an existing entry, and its cards to the matching game topic.
3. Update the "As of" date in `js/ui.js` and the date in the footer of `index.html`.

## Other files

- `game/`: the Shootout. It reads the same cards as the rest of the site, so card changes show up there on their own. `rules.js` decides which cards suit a ten-second question and which are worth two or three; `scene.js` draws the court, crowd (signs included) and player; `game.js` runs the game.
- `data/people.json`: the names in the menu. `owners` in `data/sets.json` decides who sees which topic.
- `data/gaps.json`: the "Couldn't find" list on the To confirm page. Delete a line once it's settled.
- `fonts/`: Besley, Schibsted Grotesk, VT323 and Press Start 2P, all under the SIL Open Font License (included).

Progress, stars and best times are saved in each person's own browser. There is no shared leaderboard.
