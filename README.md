# AwaazSaathi — India's Simplest Voice-First Business Assistant

AwaazSaathi is a warm, voice-first business assistant built for Indian kirana store owners, street vendors, and family-run shops. Instead of navigating accounting spreadsheets or English menus, shopkeepers tap one large microphone button and speak naturally in Hindi, Hinglish, English, Kannada, Bengali, Tamil, or Telugu.

## Quick Start (Docker Compose)

Start the complete stack (React + TypeScript frontend, Python + FastAPI backend, persistent SQLite database) with a single command — no API key required:

```bash
docker compose up --build
```

Then open **http://localhost:3000**.

## Local Development (Node + Express + Vite + SQLite)

```bash
npm install
npm run dev
```

Open **http://localhost:3000**. Append `?autostart=1` to jump straight into the seeded Demo Shop.

## 30-Second Judge Walkthrough

1. Click **Demo Dukaan Try Karein** (pre-loaded with Milk: 50 packets, Rice: 100 kg, Biscuits: 30 packets, Sugar: 40 kg, plus sample customers Ramesh, Sunita Devi, and Mahesh).
2. Tap the giant green microphone (or **Likhkar batayein**) and say:
   - `"Maine 5 kilo chawal becha."`
3. Review the confirmation card and tap **HAAN, SAVE KARO**.
4. Verify:
   - Spoken confirmation plays aloud (`"Bahut badhiya! Aapki bikri save ho gayi."`).
   - Rice stock drops from `100 kg` to `95 kg` in the **Shop** tab.
   - The new sale appears immediately in **Records** and **Aaj Ka Hisaab**.
5. Also try:
   - `"20 packet biscuit aaye hain"` (adds stock)
   - `"Ramesh ne 500 rupaye ka samaan udhaar liya"` (adds customer credit)
   - `"Aaj kitni bikri hui?"` (reads actual database total aloud)
   - `"Chai patti add karo, 20 packet, 50 rupaye per packet"` (adds a new product)
6. Use **Demo Reset Karein** inside the **Shop** tab at any time to restore the initial demo state.

## Key Safeguards

- **Confirmation Gate**: No financial or stock entry is ever saved silently without explicit shopkeeper confirmation (`HAAN, SAVE KARO` / `NAHI, BADLO`).
- **Transactional SQLite**: Sales and inventory updates run inside atomic SQLite transactions with negative-inventory checks and idempotency keys (`client_tx_id`) to prevent duplicates.
- **Works Offline & Without an API Key**: Built-in Hindi/Hinglish/English rule parser works without `GEMINI_API_KEY`. When offline, entries queue safely on the device and auto-sync when connectivity returns.
- **Optional Server-Side Gemini Enhancement**: Set `GEMINI_API_KEY` in your environment (never exposed to the browser) to enhance multi-language understanding.
