# MyApp — Progress Tracker

App: MyApp (Expo / React Native). English UI, Taka (৳), light theme.
Sections: To Do, লেনদেন, Finance Tracker, Notes.

## Done
- [x] Step 1: App shell, header "MyApp", bottom tabs (To Do, লেনদেন, Finance, Notes), light theme
- [x] Step 2: লেনদেন screen (first version, split screen)
- [x] Step 2b: লেনদেন redesign (current version)
  - Two buttons at the top: দেনা and পাওনা (each shows its total). Tap one to see only that part
  - Name + amount form, tap an entry to edit it, trash icon or long-press to delete
  - Same name typed again = amount is ADDED to the existing entry (no duplicate rows, case-insensitive)
  - Netting: each person has one balance. Adding to the opposite side reduces it; if it crosses zero the
    person moves to the other side with the remainder; if exactly zero the entry disappears (settled)
  - Total shown at the bottom of the current part
  - History page (🕘 button at top right): Added / Updated / Deleted with name, amount and date+time.
    Updates show old amount -> new amount. "Clear" button wipes history only
  - After every add/update, the changed row gets a thick green (পাওনা) or red (দেনা) border for 2 seconds
    (the app switches to the part where the person landed). The old animated popup was removed
  - Saved on phone (AsyncStorage key: myapp_lenden_v2). Data from the old v1 version is migrated automatically

- [x] Rename: লেনা is now পাওনা everywhere (internal code key is still 'lena', unchanged on purpose)
- [x] Step 3: To Do list with reminder notifications
  - Write a task, optionally tap "Set reminder" (pick date, then time), tap + to add
  - Notification fires at that time (expo-notifications, local, works when app is closed)
  - Tap a task to mark done (reminder is cancelled; un-done re-schedules if time is still future)
  - Trash icon or long-press deletes the task and cancels its reminder
  - Overdue reminders show "passed" in red. Saved on phone (AsyncStorage key: myapp_todo_v1)
  - Reminder picker is Android-only in this version

- [x] To Do UI upgrade: progress card with %, rounded shadow cards, colored accent bar per task
  (blue pending / green done / red overdue), reminder shown as a colored pill
- [x] Step 4: Finance Tracker
  - Name + price, "+" to add, tap an item to edit (✓ saves, ✕ cancels), trash icon or long-press deletes
  - Each item shows the date and time it was added
  - Total and item count shown at the bottom. Saved on phone (AsyncStorage key: myapp_finance_v1)

- [x] Step 5: Notes (Google Keep style)
  - 2-column grid of colored note cards, search box on top, round "+" button to add
  - Tap a note to edit (title + body), 7 background colors, 📌 pin (pinned notes stay on top), 🗑 delete
  - "← Done" or the phone back button saves and closes; an empty note is discarded automatically
  - Long-press a card to delete. Each card shows last-edited time
  - Saved on phone (AsyncStorage key: myapp_notes_v1)

- [x] Dark / light mode
  - 🌙 / ☀️ button at the top right of the header. Choice is saved on the phone (key: myapp_theme_v1). Default: light
  - theme.js now holds lightColors, darkColors, ThemeProvider and the useTheme() hook. Every screen reads colors via
    `const { colors } = useTheme()` and builds styles with makeStyles(colors) (so new screens must do the same)
  - Notes cards have matching dark shades (notes store the light hex as their color id, so old notes still work)
- [x] Finance monthly reset + history
  - Each expense belongs to the month it was added in. Main page shows only the current month (title, total at bottom)
  - When a month ends, its items automatically move to the "History" page (button at top right, badge = number of past months)
  - History page: one card per past month with total and item count, tap to expand the items. Bottom bar = total of all previous months
  - No data is deleted at month end. Past items are read-only (to remove one, it can be done before the month ends)
  - Old items from before this update are grouped by the date they were added

## Remaining
- [ ] Step 6: Build APK (EAS Build) and test on phone

## Files (all in the project root, next to package.json)
- App.js — shell, tabs, theme toggle button
- theme.js — light/dark colors, ThemeProvider, useTheme(), currency
- LenDenScreen.js — লেনদেন main screen
- lenDenLogic.js — merge/netting logic, storage, time format
- (UpdateOverlay.js is no longer used — it can be deleted)
- HistoryView.js — history page
- TodoScreen.js — To Do list + reminders
- FinanceScreen.js — Finance Tracker
- NotesScreen.js — Notes

## Setup (run once)
1. Install Node.js (LTS) on your computer.
2. `npx create-expo-app@latest MyApp --template blank`
3. `cd MyApp`
4. `npx expo install @react-native-async-storage/async-storage expo-notifications @react-native-community/datetimepicker`
5. Replace App.js with ours and add all the other files above in the same folder.
6. In app.json set `"name": "MyApp"` and `"slug": "myapp"`.
7. Test: `npx expo start`, then scan the QR code with the Expo Go app on your phone.

## Notes for next session
Send me this PROGRESS.md and the project files (or a zip). I will continue from Step 6 (build the APK).