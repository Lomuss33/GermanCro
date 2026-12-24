# User Guide

This guide explains the main clickable parts of the GermanCro interface.

## Main card

The main card is the central learning area.

- Croatian prompt: the large cue line
- English support line: the smaller helper gloss
- Topic badge: shows the active card's topic, subcategory, and mode
- Answer field: where you type the German answer
- Character grid: shows the target answer letter by letter while you type

## Keyboard or tiles

The row under the answer guide chooses how to answer. The choice is remembered.

- `Tastatur` / `Keyboard` / `Tipkovnica`: type the word. Beside it are the letters many keyboards lack (ä ö ü ß, č ć đ š ž).
- `Antippen` / `Tap letters` / `Slova`: build the word from tiles. German articles are a choice of der, die and das. A wrong tile only shakes; the third one counts as a mistake and lights up the right tile.

## Listening

The loudspeaker in the answer field reads the answer aloud with a voice of the device. `Vorlesen` in the settings reads every right answer. Both are hidden when the device has no voice for the language.

## Three exercises

The first row of the settings chooses how the words are practised. The choice is remembered.

- `Übersetzen` / `Translate` / `Prijevod`: write the word that both translations mean.
- `Hören` / `Listen` / `Slušanje`: the word is spoken, you write it. `Langsam` repeats it slowly. The meaning appears after the right answer. Hidden when the device has no voice for the language.
- `Blitz`: as many words as possible in 60 seconds. The clock starts with the first letter; the best result per language is kept.

## Words come back

The app remembers every answer per learning language. A word answered right rests for 1, 3, 7, 21 and then 60 days; a mistake brings it back at once. Up to 40 % of a round are words that are due, the rest are preferably new ones. With a hint the word comes back the next day.

## My words

The star next to a word saves it: on the card, in the list after a round, and in the word card of a text. `Meine` in the settings plays only saved words.

## Today

The line above the settings counts right answers today (typing and countries quiz), marks the days of this week and counts the days in a row. The daily goal is 20. Everything stays on the device.

A tap on this line opens the progress sheet: words that are due, right answers of the last 14 days, badges, practised words per topic (a tap starts a round), places recognised in the quiz, and your saved words.

## Texts and countries

- Reading lists the last three texts opened and opens any text with `Zufallstext` / `Surprise me` / `Iznenadi me`.
- The loudspeaker beside a state or country reads its name aloud. A green check marks places already recognised in the quiz.

## After a round

All words of the round are listed, missed ones first. `Fehler üben` starts a round with just the missed and skipped words.

## Difficulty buttons

The difficulty buttons change how much of the answer is visible.

- `Hard`: no starting letters
- `Medium`: first letter of each word
- `Easy`: first three letters of each word, and mostly short words

They do not change the card data itself.

## Tipp button

The `Tipp` button reveals more of the current German answer and writes the revealed part into the answer field.

## Skip button

The skip button moves the current card to later in the same round.

- skipping breaks the current streak
- skipped cards are counted and shown at the end of the session

## New game controls

The settings area below the main card controls session setup.

- Word packs: everyday words (the default), work and IT, or everything
- Topic buttons: filter the pool by top-level topic
- `All topics`: uses every available topic together
- Session-size slider: sets how many cards the next session uses
- `Neues Spiel`: starts a fresh session with the current filter

Important behavior:

- a round that has not been started yet follows every change at once
- a running round is left alone; the change counts from the next one
- difficulty, words and round size are remembered for the next visit

## Search links

This panel opens external reference links for the current German word.

The current app uses:

- `dict.cc`
- `Google`
- `Linguee`
- `Leo`

## Add a new card

The add-card panel lets you create cards without editing JSON manually.

### Fields

- `Topic`: top-level group such as `basics`, `developertech`, `itnetwork`, `work`, or `shopping`
- `Subcategory`: `Nomen`, `Verb`, `Adjektiv`, `Adverb`, `Präposition`, `Konjunktion`, `Ausdruck`, or `Satz`
- `Mode`: `all`, `de`, `hr`, or `gb`
- `Deutsch`: exact German answer
- `Kroatisch`: Croatian prompt
- `Englisch`: English helper gloss

### Scope meanings

- `all`: shared card for every learning mode
- `de`: DE-mode-specific card
- `hr`: HR-mode-specific card
- `gb`: GB-mode-specific card

### How to add a card

1. Choose the topic.
2. Choose the subcategory.
3. Choose the mode.
4. Enter the German answer.
5. Enter the Croatian prompt.
6. Enter the English support text.
7. Save the card.

### Validation rules

- all six fields are required
- duplicate cards are rejected
- topic, subcategory, and mode must be supported values

In practice, duplicate blocking is based on:

- German answer
- Croatian prompt
- topic
- subcategory
- mode

### Save behavior

- On static hosting, the card is stored only for the current browser session.
- With `npx serve .`, the card is also session-only at first, but you can export `cards.user.json`.
- With `npm start`, the card is written directly to `cards.user.json`.

## Session end screen

When a session finishes, the app shows:

- score percent
- correct answers
- best streak
- WPM
- total session time

Use `Neue Runde` to start again.
