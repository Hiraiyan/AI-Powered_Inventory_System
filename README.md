# AIPOS: The Smart Sari-Sari Assistant

**A Local AI-Powered Inventory Management System for Sari-Sari Stores in Biñan.**

[Download for Android](link-to-your-apk-here)

---

## 🌟 Overview

**AIPOS** is a next-generation mobile application designed for the Philippines' "Sari-Sari" store ecosystem. It improves the speed, reliability and efficiency of traditional Point-of-Sale (POS) software with the intelligence of Artificial Intelligence.

Unlike cloud-based apps that require constant internet and monthly fees, **AIPOS runs entirely offline on your smartphone.** Utilizing Google's lightweight Gemma 4 E4B language model, it allows store owners to manage inventory, check sales, and get business insights through simple voice commands or text chat—even without Wi-Fi.

---

## ✨ Key Features

### 🧠 The 3-Mode System

AIPOS adapts to your needs with three distinct modes, ensuring reliability and battery efficiency.

| Feature | Manual Mode | Basic AI Mode | Advanced AI Chat Mode |
| :--- | :--- | :--- | :--- |
| **Interface** | 🛒 Touchscreen Grid | 🤖 Chatbot + Touch | 🧠 Deep Chat Interface |
| **Power Source** | ⚡ Traditional Logic | 🎯 Hardcoded Rules (NLU) | 🤖 Gemma On-Device LLM |
| **Connectivity** | 🚫 Not Required | 🚫 Not Required | 🚫 Not Required |
| **Best For** | Fast, standard checkouts | Quick commands, basic help | Complex questions, deep analysis |
| **Latency** | Milliseconds | Instant | 1-3 Seconds (depends on the device) |

### 🛒 Smart Inventory Management

- **Voice-Activated Stocking:** Add new items to your inventory using natural speech. "Dalawang Coke, tatlong canton, at five hotdog"
- **Visual Stock Levels:** See at a glance what's running low.
- **Quick Sell:** Tap items to add them to your cart instantly.

### 💰 Cash Register Automation

- **One-Tap Checkout:** Ring up sales with a single tap.
- **Multi-Item Cart:** Easily manage multiple customers at once. (Currently under development)
- **Smart Change Calculation:** Instant and accurate change calculation.

### 📚 AI Chat & Analytics

- **Tagalog & English Support:** The app understands and responds in both languages.
- **On-Device Intelligence:** Powered by Gemma 4 E2B—your data stays private and works offline.
- **Deep Insights:** Ask complex questions like:
  - *"Mas mabenta ba yung coke o yung pepsi?"
  - *"Magkano ang total sales ko kahapon?"
  - *"May malapit na bang maubos na stock?

---

## 🤖 The AI Engine (Gemma 4 E2B)

We use **Gemma 4 E2B**, a state-of-the-art lightweight language model developed by Google DeepMind. 

- **Why On-Device?** 
  - **Privacy:** No sales data leaves your phone.
  - **Cost:** No API fees or subscription costs.
  - **Reliability:** Works 24/7, even with zero signal.
  - **Speed:** Instant responses for daily operations.

---

## 🎯 Who is This For?

- **Sari-Sari Store Owners** in Biñan and nearby areas.
- **Small Retail Shop** owners looking to upgrade their bookkeeping.
- **Any entrepreneur** who wants to manage their business with the power of AI, without needing technical skills.

---

## 🛠️ How to Install

### Method 1: Download APK (Easiest)
1. Click the "Download for Android" button above.
2. Open the downloaded `.apk` file.
3. If prompted, allow "Installation from Unknown Sources."
4. Install and open the app.

### Method 2: Build from Source (For Developers)
1. **Clone the repository:**
   ```bash
   git clone [repository-url]
   cd AIPOS
   ```
2. **Install dependencies:**
   ```bash
   npm install
   ```
3. **Start development:**
   ```bash
   npm run dev
   ```
4. **Build for Android:**
   ```bash
   npm run build:android
   ```
5. The APK will be generated in the `dist/` folder.

---

## 💻 Tech Stack

- **Framework:** React Native (Expo)
- **Language:** TypeScript
- **Database:** SQLite (via ExpoSQLite)
- **AI Model:** Google Gemma 4 E4B (via Gemma SDK)
- **State Management:** Zustand
- **Styling:** Nativewind (Tailwind CSS)
- **Icons:** Lucide React

---

## 💬 Need Help? Or Want to Add More Features?

This is a community project! We are always looking for:
- Testers in Biñan to validate the AI in real sari-sari stores.
- Developers to help expand the AI capabilities.
- Suggestions for new features.

**Join the discussion** or **open an issue** on our GitHub repository!

---

## 📄 License

MIT License

---

**Made with ❤️ for the Sari-Sari Store Community in Biñan**
