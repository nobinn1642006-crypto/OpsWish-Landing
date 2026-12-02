# OopsWish — Personalized Digital Surprise Platform

Welcome to the **OopsWish** official website codebase. Designed for high conversion, emotional resonance, and zero hassle for non-technical site managers.

---

## 🚀 Quick Start Guide (Using VS Code)

1. **Extract ZIP File**: Extract `oopswish-landing.zip` on your computer.
2. **Open in VS Code**:
   - Open **Visual Studio Code**.
   - Click `File` -> `Open Folder...` and select the extracted `oopswish-landing` folder.
3. **Launch with Live Server**:
   - Install the **Live Server** extension from VS Code extensions marketplace if not already installed.
   - Right-click on `index.html` and select **"Open with Live Server"**.
   - The website will automatically open at `http://127.0.0.1:5500/index.html`.

---

## 🛠️ How to Edit Content & Settings Easily

You do not need programming experience to update this website. Every piece of data is placed in dedicated configuration files:

### 1. Change Template Prices & Demo URLs
- Open **`data/templates.js`**.
- Here you will find all 9 templates (Proposal, Birthday, Anniversary).
- To change a price, edit `price: 999` to any number.
- To update a demo URL, simply replace `demoUrl: "https://baria.vercel.app"` with your deployed URL.
- To change descriptions or names, modify `nameBn` or `name` directly.

### 2. Replace Template Images & Frame Designs
- **Template Screenshots**: Replace the `.jpg` files inside `assets/templates/proposal/`, `assets/templates/birthday/`, and `assets/templates/anniversary/`.
- **Frame Artwork**: Replace `frame-01.jpg` to `frame-06.jpg` inside `assets/frames/`.
- *Tip: Keep the same filenames so you don't even need to edit the code!*

### 3. Change Contact Numbers & Apps Script Backend
- Open **`data/config.js`**.
- Update `whatsappNumber` and `facebookPage`.
- Update `appsScriptUrl` with your deployed Google Web App URL.

### 4. Edit Text & Bilingual Translations
- Open **`data/translations.js`**.
- All Bangla text is under `bn: { ... }` and English text under `en: { ... }`.

---

## 📊 Google Sheets & Google Apps Script Setup

1. Open [Google Sheets](https://sheets.new) and create a new blank spreadsheet titled `OopsWish Orders`.
2. In the top menu, go to **Extensions** > **Apps Script**.
3. Delete the default empty code in the editor.
4. Copy and paste the entire code from **`google-apps-script/Code.gs`** into the editor.
5. In line 7, make sure `OWNER_EMAIL = "nobinn1642006@gmail.com";` is set to your preferred email.
6. Click **Save** (💾 icon).
7. Click the blue **Deploy** button (top right) -> **New deployment**.
8. Select type: **Web app**.
   - Description: `OopsWish Order Webhook`
   - Execute as: **Me**
   - Who has access: **Anyone** *(Crucial so customers can submit)*
9. Click **Deploy**, approve the permissions when prompted.
10. Copy the generated **Web App URL** and paste it into `appsScriptUrl` inside `data/config.js`.

---

## 🌐 Deploy to Vercel (Production)

1. Create a free account at [Vercel](https://vercel.com).
2. Install [GitHub Desktop](https://desktop.github.com) or use Git CLI to push `oopswish-landing` to your GitHub account.
3. In Vercel, click **Add New** > **Project** and import your repository.
4. Framework Preset: **Other / Static**.
5. Click **Deploy**. Your site is now live with an SSL certificate!
