# POS & Dashboard UI/UX Optimization Tasks

## 🛒 POS Screen & Cart
1. **Reactivity Bug on Item Selection**
   - **Issue:** Clicking an item in the POS list does not visually update the UI immediately; it only updates when the user explicitly clicks on the cart.
   - **Fix:** Ensure the item selection triggers an immediate UI re-render in the POS grid (check Zustand state binding or component memoization).

2. **Cart Item Layout Redesign**
   - **Issue:** The current cart item layout makes it hard to quickly see the total for each item.
   - **Fix:** Update the cart review layout to match the preferred design:
     - Item Name on the top-left.
     - Base Price & Quantity (`₱28.00 x 2 pcs`) on the bottom-left.
     - Total Item Price (`₱56.00`) prominently displayed in the center/right.
     - Quantity stepper (`-` `Qty` `+`) and a delete/trash icon on the far right.

3. **Cart Modal Backdrop Dismissal**
   - **Issue:** Closing the cart requires precisely clicking the 'X' button.
   - **Fix:** Add an `onPress` handler to the modal backdrop so clicking outside the cart automatically exits/closes it.

4. **Cart Popup Animation Speed**
   - **Issue:** The entry animation when the cart pops up (upon the first item click) is too slow and hinders fast transaction speeds.
   - **Fix:** Reduce the animation duration (e.g., to ~100-150ms) or remove it entirely in favor of a snappy, instant appearance to optimize for speed.

---

## 📊 Dashboard Screen
5. **Revenue Time Filters**
   - **Issue:** The total revenue display lacks temporal context.
   - **Fix:** Add segmented controls or a dropdown option to toggle the Total Revenue display between: **Day**, **Week**, **Month**, and **Year**.

6. **Stock Alerts Widget Layout**
   - **Issue:** The layout of stock metrics could be organized better for visual scanning.
   - **Fix:** Swap or adjust the grid placement so that **Low Stock items are listed on the left**, and **Critical Stock items are on the right**.

7. **Revenue Color Styling**
   - **Issue:** Revenue text does not visually pop or indicate positive financial status.
   - **Fix:** Update the typography/accent color of the Total Revenue display to a vibrant green (e.g., `#10b981` or your theme's healthy status color).
