# Expo Web QA — Bug Fix Instructions

Platform: Expo Web (React Native for Web). All fixes must work on web. Do NOT introduce native-only APIs.

---

## BUG 1 — CRITICAL: AI Chat Send button hidden behind tab bar

**File**: `app/(tabs)/ai.tsx`

**Problem**: The chat input + Send button render underneath the bottom tab bar. Clicking Send actually clicks the "Logs" tab behind it, navigating away from the chat screen.

**Fix**: Add bottom padding/margin to the outermost chat container so the input sits above the tab bar. The tab bar is approximately 80px tall. Ensure the fix works without KeyboardAvoidingView interfering on web. Do NOT use `position: absolute` on the input — keep it in normal flow with enough bottom spacing.

**Verify**: After fix, navigate to AI Chat tab, type a message, click Send. The message should send. You should NOT be navigated to the Logs tab.

---

## BUG 2 — CRITICAL: Toast blocks tab bar navigation after checkout

**File**: `app/(tabs)/pos.tsx`

**Problem**: After successful checkout, a "Transaction saved successfully!" toast appears at the bottom. It does not auto-dismiss and it intercepts all touch events, preventing the user from tapping Home, POS, or any other tab.

**Fix**:
1. Add an auto-dismiss timer: `setTimeout(() => setShowToast(false), 3000)`
2. Set `pointerEvents="none"` on the toast container so it never blocks touches underneath.
3. Make sure the toast has a lower `z-index` than the tab bar, OR use `pointerEvents="none"`.

**Verify**: Complete a checkout, observe toast appears, confirm it disappears within ~3 seconds, and confirm you can tap other tabs immediately even while the toast is visible.

---

## BUG 3 — MEDIUM: Enter key does not send chat message

**File**: `app/(tabs)/ai.tsx`

**Problem**: Pressing Enter in the chat TextInput does nothing. Users must click the Send button.

**Fix**: Add `onSubmitEditing={handleSend}` (or whatever the send handler is named) to the TextInput. Set `blurOnSubmit={false}` so the input stays focused after sending.

**Verify**: Type a message, press Enter. Message should send and input should clear but remain focused.

---

## BUG 4 — LOW: No error message when cash amount is insufficient

**File**: `app/(tabs)/pos.tsx`

**Problem**: The Confirm button is disabled when cash received < total, but there is no visible explanation to the user.

**Fix**: Show inline error text like "Cash received must be ≥ total amount" below the cash input field when the entered amount is less than the total.

---

## BUG 5 — LOW: Reanimated "Reading from value during render" warnings

**Files**: `components/*`

**Problem**: Console warns `Reading from 'value' during component render` from Reanimated shared values.

**Fix**: Find all places where `.value` is read directly inside a component render body. Wrap those reads in `useDerivedValue()` or move them into animated style hooks.

---

## BUG 6 — LOW: Deprecated TouchableWithoutFeedback usage

**Files**: `components/*`

**Problem**: Console warns `TouchableWithoutFeedback is deprecated. Please use Pressable.`

**Fix**: Replace all `TouchableWithoutFeedback` imports and usages with `Pressable` from `react-native`.

---

## FEATURE 1: Analytics PDF Export not implemented

**File**: `app/(tabs)/analytics.tsx`

**Problem**: The "Report" button has no onPress handler. Nothing happens when clicked.

**Fix**: Implement PDF export using `expo-print` (HTML to PDF) and `expo-sharing`. Generate an HTML string from the current analytics data, call `Print.printToFileAsync({ html })`, then call `Sharing.shareAsync(uri)`. Wire this to the Report button's `onPress`. See Phase 2 in `Project_Details.md` for spec details.

---

## FEATURE 2: Form inputs missing accessibility IDs

**Scope**: App-wide, all `<TextInput>` components

**Problem**: Console warns `A form field element should have an id or name attribute`.

**Fix**: Add `nativeID="descriptive-unique-id"` to every `<TextInput>` in the app. Use descriptive names like `"cash-received-input"`, `"ai-chat-input"`, `"search-product-input"`, etc.

---

## Execution Order

Fix in this order: BUG 1 → BUG 2 → BUG 3 → FEATURE 1 → BUG 4 → BUG 5 → BUG 6 → FEATURE 2

Do NOT read large files unless necessary. Prefer targeted edits. After each fix, verify the fix works before moving to the next.
