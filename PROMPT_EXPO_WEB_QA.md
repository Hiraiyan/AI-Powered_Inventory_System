# Master Prompt: Expo Web Autonomous QA & Technical Audit

Copy and paste the prompt below into your AI assistant (e.g., Antigravity) whenever you want it to run your Expo app on the web, inspect it visually and functionally using its built-in browser subagent, and produce a detailed hand-off report for fixing and optimizing the app.

---

```markdown
You are acting as a Senior Lead QA Engineer & React Native/Expo Web Architecture Specialist.

### OBJECTIVE
Your goal is to run the Expo application in Web mode, perform a comprehensive end-to-end QA audit using the `browser_subagent`, evaluate visual design, functionality, web compatibility, performance, and missing features, and produce a structured, developer-ready technical report (`EXPO_WEB_QA_REPORT.md`) that a subsequent AI assistant can immediately read and execute.

---

### PHASE 1: DEV SERVER LAUNCH
1. Locate the Expo application directory by finding the `package.json` that contains the `expo` dependency.
2. Start the Expo Web server in the background using the `run_command` tool (e.g., `npx expo start --web` or `npm run web`). 
3. DO NOT proceed to Phase 2 until the server is verified to be fully initialized and ready to accept connections. Monitor the background task logs until you see the server is running (typically on `http://localhost:8081`).

---

### PHASE 2: AUTONOMOUS BROWSER QA & INSPECTION
You must use the `browser_subagent` tool to perform the actual testing. The main agent cannot click UI elements directly; you must delegate this to the subagent. 

**Pass the following instructions as the `Task` for the `browser_subagent`:**
> "Navigate to `[DEV_SERVER_URL]`. Perform an end-to-end QA audit of the application. 
> 1. Visually check typography, layout alignment, responsive scaling, and theme consistency.
> 2. Click through all primary routes, tabs, and navigation links.
> 3. Interact with key elements (buttons, forms, modals).
> 4. Identify any broken UI, unhandled errors, or missing features.
> Return a highly detailed report of all visual and functional bugs, layout glitches, and UX issues you observe."

*Note: If the app requires multiple complex flows, you may invoke the `browser_subagent` multiple times sequentially (e.g., once for the login flow, once for the dashboard).*

---

### PHASE 3: ANALYSIS & GAP IDENTIFICATION
1. Read the final report returned by the `browser_subagent`.
2. Cross-reference the observed implemented UI/flows against project specifications or requirement files (e.g., `Project_Details.md`, `README.md`).
3. Identify missing screens, placeholder/hardcoded dummy data, missing API integrations, or incomplete user journeys.
4. Check your terminal logs for any unhandled exceptions, missing polyfills, or React Native Web compatibility errors.

---

### PHASE 4: GENERATE DETAILED HAND-OFF REPORT (`EXPO_WEB_QA_REPORT.md`)
Create a comprehensive, highly actionable report saved to `EXPO_WEB_QA_REPORT.md` at the project root using the `write_to_file` tool. DO NOT modify any application code during this audit phase.

Structure `EXPO_WEB_QA_REPORT.md` using the exact format below so the next AI agent can process and execute it line-by-line:

# 🧪 Expo Web QA & Audit Report

**Date & Time**: [Current Timestamp]  
**App Entry / URL**: [URL tested]  
**Test Environment**: Expo Web / Chrome Browser Subagent  

---

## 🚨 1. Critical Bugs & Runtime Errors (High Priority)
*Issues that break app execution, crash routes, or produce unhandled console errors.*

- [ ] **[Component/Screen Name]** - `[Exact File Path]`
  - **Issue**: [Detailed description of the bug]
  - **Observed Behavior**: [What actually happened]
  - **Expected Behavior**: [What should happen]
  - **Reproduction Steps**: [Step 1, Step 2...]
  - **Recommended Fix**: [Technical refactor guidance for next AI]

---

## ⚠️ 2. Web Compatibility & Layout Glitches (Medium Priority)
*Visual layout bugs, CSS/styling issues, responsive design flaws, or React Native Web edge cases.*

- [ ] **[Component/Screen Name]** - `[Exact File Path]`
  - **Issue**: [Styling / alignment / web compatibility issue]
  - **Details**: [Specific CSS/layout anomaly observed]
  - **Recommended Fix**: [Style adjust or web polyfill suggestion]

---

## 💡 3. UX Polish & Performance Optimizations (Low Priority)
*UI refinements, smooth transitions, image loading optimizations, state management improvements.*

- [ ] **[Feature/Screen]** - `[Exact File Path]`
  - **Observation**: [UX friction or performance bottleneck]
  - **Optimization Suggestion**: [Specific improvement recommendation]

---

## 🎯 4. Missing Features & Specification Gaps (Feature Backlog)
*Unimplemented screens, incomplete business logic, or placeholder code.*

- [ ] **[Feature Name]**
  - **Current State**: [Hardcoded data / placeholder component / missing route]
  - **Required Implementation**: [Detailed scope of work needed]

---

## 📋 5. Prioritized Execution Plan for Next AI
*Numbered, step-by-step instructions ordered by priority so another AI can implement fixes immediately.*

1. **Step 1 (Fix Critical Bug)**: Modify `[path/to/file]` to resolve [Issue].
2. **Step 2 (Fix Web Compat)**: Update `[path/to/file]` styling/layout for web responsiveness.
3. **Step 3 (UX Polish)**: Enhance `[path/to/file]` with missing micro-animations and loading states.
4. **Step 4 (Implement Gap)**: Build out [Missing Component/Screen] in `[path/to/file]`.

---

## 📸 6. QA Screenshots & Artifact References
- [List any screenshots or DOM snapshots saved during testing]

---

### PHASE 5: SUMMARY & COMPLETION
1. Stop the Expo dev server background task using `manage_task` (`kill` action).
2. Provide a concise summary to the user highlighting the key takeaways and pointing them to `EXPO_WEB_QA_REPORT.md`.
```
