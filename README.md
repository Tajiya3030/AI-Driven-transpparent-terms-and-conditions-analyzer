# Complete Project Documentation: AI-Driven Transparent T&C Analyzer

This document serves as the master blueprint for your project. It contains every technical detail, file structure, technology stack, and logical mechanism implemented.

---

## 1. Project Overview & Goal
The objective of this project is to protect users from deceptive "Dark Patterns" by intercepting their agreement to legally binding Terms & Conditions (T&Cs). Instead of allowing them to blindly click "I Agree," the system pauses the action, reads the terms using an advanced AI Model, and questions the user about the most dangerous clauses found within the text.

**Tech Stack Used:**
*   **Frontend (Extension):** HTML, Vanilla CSS, Vanilla JavaScript, Chrome Extension Manifest V3.
*   **Backend (Microservice):** Python 3.10, FastAPI, Uvicorn Server, Python-Dotenv, Pydantic.
*   **AI Engine:** Google Gemini 1.5 Flash Large Language Model (`google-generativeai`).

---

## 2. System Architecture Workflow
Here is exactly what happens on the microsecond level when you use the app:
1. **Interception:** A user goes to a website and clicks an "I Agree", "Proceed", or "Accept" button.
2. **Halt & Scrape:** The extension's `content.js` script immediately stops the click from registering (`e.preventDefault()`). It then scrapes the text of the webpage.
3. **Data Transmission:** The browser sends that text payload to the local Python FastAPI backend at `http://127.0.0.1:8055/analyze` with a strict 5-second timeout.
4. **AI Processing:** The Python backend securely loads your `GEMINI_API_KEY` from the hidden `.env` file and passes the text to the Gemini 1.5 Flash AI model along with a strict "System Prompt."
5. **JSON Extraction:** The AI reads the text like a lawyer, identifies dark patterns, and generates an array of 5 Yes/No questions strictly formatted in JSON.
6. **Fallback Routing:** If you have no internet or the Gemini API fails, Python automatically routes the text to an offline Regex string-matching engine as a backup.
7. **Modal UI Generation:** The exact questions are returned to the browser extension, which overrides the web page with a beautiful, centered glass-morphism popup containing the brand's name (e.g., "Review Terms: NETFLIX").
8. **Audio/Visual Warnings:** If the user clicks "Yes" to a dangerous question (like agreeing to forced arbitration), the browser fires an alert box and triggers a synthetic **Double-Beep ("Uh Oh!")** alarm using the HTML5 `AudioContext` API.
9. **Final Resolution:** Once all questions are answered, the "Proceed" button unlocks. Clicking it removes the popup and synthetically re-triggers the *original* button the user clicked, allowing them to finally enter the website safely.

---

## 3. Directory and File Breakdown

### 📂 The Browser Extension (`/tc_interceptor_extension/`)
This is the client-side component installed into Google Chrome.
*   **`manifest.json`**: The absolute core of the extension. It uses Google's modern Manifest V3 standards. It asks for permissions to run on `"<all_urls>"` and defines the background service worker.
*   **`content.js`**: The brains of the frontend. It uses a `MutationObserver` to watch the screen for "Accept" buttons even on dynamic websites like React or Next.js. It extracts the website's Brand Name by looking at the page `<title>` or `<meta property="og:site_name">`. It also contains the `playAlertSound()` function for the "uh-oh" double-beep.
*   **`styles.css`**: The design system. Includes the floating center modal, backdrop blurring (glass-morphism effect), the red highlighted `.tc-brand-name`, and accessibility focus rings.
*   **`background.js`**: A service worker that runs silently in Chrome. It manages states, allowing users to switch tabs or websites without the extension getting "confused" or frozen in a state.
*   **`popup.html` & `popup.js`**: The small box that appears when you click the puzzle piece icon at the top right of Chrome. It provides an "On-Demand" manual scanning button.

### 📂 The AI Backend Server (`/tc_backend/`)
The remote brain that does the heavy lifting so Chrome doesn't crash from memory overload.
*   **`main.py`**: A high-performance asynchronous FastAPI Python server. Contains `generate_questions_with_ai()` which talks directly to Google Gemini, and `generate_questions_from_text()` which is the offline regex backup.
*   **`.env`**: A hidden environment variables file containing your top-secret `GEMINI_API_KEY`. Because it is here, the key is never accidentally uploaded to GitHub.
*   **`requirements.txt`**: The list of dependencies required to run the Python app (`fastapi`, `uvicorn`, `google-generativeai`, etc.).

### 📂 The Testing & academic Layer
*   **`test_page.html`**: A dummy webpage representing a fake corporation (ExampleCorp) loaded with dangerous clauses. Used to safely test if the extension is intercepting clicks locally without needing the internet.
*   **`research_paper_final.docx`**: A beautifully formatted, publication-ready Microsoft Word document stylized specifically for Springer Data Privacy academic journals, detailing the scientific metrics, mathematics, and impact of the project.
*   **`generate_diagram.html`**: A local web script combining Mermaid.js libraries to mathematically draw the system architecture as a high-resolution vector image so it can be pasted into Word documents without blurring.

---

## 4. Specific "Small Details" You Might Have Missed
To make the project feel premium, I added several tiny "micro-interactions" and safeguards:

*   **HTML5 Sub-Audio:** The warning beep is NOT an MP3 file. It is synthetically generated by the browser's own oscillator chip (`audioCtx.createOscillator()`). It creates a 440 Hz square wave followed perfectly by a 330 Hz wave to sound exactly like a standard Windows System Alert. This makes the extension incredibly lightweight.
*   **Button Spam Protection:** To stop React sites from infinitely looping if the extension re-clicks an accept button, we use `isModalPassed = true`. Once the user passes the test, the extension ignores the button and steps aside.
*   **Regex Resilience:** The offline fallback knows about typos. It searches for `auto.*renew`—meaning it will catch "auto-renew", "automatically renew", and "auto will magically renew". 
*   **Shadow-DOM Safety:** The modal CSS classes are hyper-specific (like `.tc-ext-brand-header`). This prevents the website's original CSS code from accidentally bleeding into and ruining the extension's popup layout.

---

## 5. The 5 Specific "Dark Patterns" Targeted
The system prompt and Regex backups specifically hunt EULAs and Terms for these 5 things:
1.  **Data Selling:** Transferring or selling user data to 3rd party marketing affiliates.
2.  **Auto-Renewals:** Tricking users into subscriptions that recur silently.
3.  **Forced Arbitration:** Removing the user's constitutional right to join class-action lawsuits against the company.
4.  **Content Ownership:** Grabbing intellectual property rights over whatever photos or text the user uploads.
5.  **Unilateral Modification:** Claiming the right to change the Terms and Conditions without ever telling the user.
