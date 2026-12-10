# Numera

A modern, local-first smart calculator. Numera combines a warm editorial interface with an expression engine that understands natural percentages, implicit multiplication, scientific functions, and keyboard input — no frameworks, no build step, no tracking.

## Highlights

- **Live results** — see the answer before you press equals.
- **Smart input** — `200 + 10%` evaluates to `220`, and `20% of 80` evaluates to `16`.
- **Implicit multiplication** — `2(3+4)`, `2π`, and `3sin(30)` all work.
- **Scientific functions** — trigonometry, logarithms, roots, powers, factorials, constants, and more.
- **Degree / radian modes** — switch with the angle chip in the display.
- **History tape** — every solved calculation is saved locally; click an entry to reuse it, or copy its result.
- **Memory** — MC, MR, M+, and M− with a persistent memory indicator.
- **Thoughtful details** — auto-closing parentheses, contextual errors, copy-to-clipboard, an undoable history clear, and `ans` for the previous answer.
- **Light and dark themes** — follows your system preference until you choose one.
- **Fully offline** — fonts are bundled locally; nothing is requested from a third party.

## Run it

Open `index.html` directly, or serve the folder with Laragon at something like `http://calculator.test`.

There is nothing to install and nothing to compile. The app is plain HTML, CSS, and JavaScript.

## Keyboard

| Key | Action |
| --- | --- |
| `0–9` | Enter digits |
| `.` or `,` | Decimal point |
| `+` `-` `*` `/` `^` `%` `!` | Operators, powers, percentages, and factorials |
| `(` `)` | Parentheses |
| `a–z` | Type function names and constants directly (`sin`, `sqrt`, `ln`, `pi`, `ans`, …) |
| `Enter` or `=` | Solve |
| `Backspace` | Delete the last token or character |
| `Esc` or `Delete` | Clear the current calculation |
| `Space` | Swallowed while typing so the page doesn’t scroll |

## Expression examples

| Input | Result |
| --- | --- |
| `200 + 10%` | `220` |
| `200 − 10%` | `180` |
| `20% of 80` | `16` |
| `2(3 + 4)` | `14` |
| `sqrt 144` | `12` |
| `sin 30` (degrees) | `0.5` |
| `5! + 2^3` | `128` |
| `sqrt(81` | `9` (missing parenthesis closes automatically) |
| `ans × 2` | Twice the previous answer |
| `10 mod 3` | `1` |

Functions: `sin`, `cos`, `tan`, `asin`, `acos`, `atan`, `sinh`, `cosh`, `tanh`, `sqrt`, `cbrt`, `abs`, `exp`, `ln`, `log`, `floor`, `ceil`, `round`, `fact`.
Constants: `pi`, `e`, `tau`, `ans`.

## Project structure

```text
Calculator/
├── index.html    App shell and accessibility structure
├── styles.css    Design system, layout, themes, and motion
├── app.js        Input state, history, memory, keyboard controls
├── engine.js     Safe recursive-descent expression parser and evaluator
├── favicon.svg   Brand mark
└── fonts/        Self-hosted Manrope and Space Grotesk variable fonts
```

`engine.js` is dependency-free and evaluated without `eval()`. It is loaded as a plain script in the browser and can also be required directly in Node for testing.

## Privacy

All history, memory, angle mode, scientific-panel state, and theme preference are stored in this browser’s `localStorage`. Nothing is sent anywhere. Clearing the history removes only the calculation tape; use MC to clear stored memory.

## Typefaces

- [Manrope](https://fonts.google.com/specimen/Manrope) by Mikhail Sharanda
- [Space Grotesk](https://fonts.google.com/specimen/Space+Grotesk) by Florian Karsten

Both are licensed under the SIL Open Font License. Full license texts are in [`fonts/`](fonts/).
