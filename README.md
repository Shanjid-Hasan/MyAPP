# MyApp

A personal mobile app for daily tasks, informal loans with friends/family, monthly expenses, and quick notes — all in one place, built with React Native and Expo.

## Features

- **To Do** — Write tasks and optionally set a reminder date and time. A notification fires at that moment, even if the app is closed.
- **লেনদেন (Lending & Borrowing)** — Track who owes you money and who you owe:
  - **দেনা** — money you owe others
  - **পাওনা** — money others owe you
  - Adding the same name again merges the amount instead of creating a duplicate, and a payment on the opposite side nets the balance down (it can even flip a person from one side to the other, or settle them to zero).
  - A **History** page logs every add, update and delete with the date and time.
- **Finance Tracker** — Log expenses by name and price. Each month starts fresh at ৳0, and past months move into their own monthly history (nothing is ever deleted).
- **Notes** — Short notes in a Google Keep–style grid, with colors, pinning and search.
- **Light / Dark mode** — Toggle from the header; your choice is remembered.

## Tech stack

- **React Native** + **Expo** (JavaScript)
- **AsyncStorage** — all data is saved locally on the device; there is no server or account, so data never leaves the phone
- **expo-notifications** — local scheduled reminders
- **@react-native-community/datetimepicker** — native date/time pickers
- **EAS Build** — cloud build service used to produce the installable Android APK

## Project structure

```
App.js                 Shell: header, theme toggle, bottom tab bar
theme.js                Light/dark color palettes, ThemeProvider, useTheme()
lenDenLogic.js          Shared logic: netting, validation, formatting, migrations
storageRepository.js    Shared storage adapter used by To Do, Finance and Notes
entryFactory.js         Creates new task/note/finance-item records consistently
LenDenScreen.js         লেনদেন screen (দেনা / পাওনা)
HistoryView.js          লেনদেন history
TodoScreen.js           To Do screen
FinanceScreen.js        Finance Tracker screen
NotesScreen.js          Notes screen
```

## Running it locally

```
npm install
npx expo start
```
Scan the QR code with the **Expo Go** app on your phone to try it instantly.

## Building the APK

See `BUILD_GUIDE.md` for the full walkthrough (uses `eas.json` and a free Expo account).

## Status

See `PROGRESS.md` for what's built and what's still in progress.
