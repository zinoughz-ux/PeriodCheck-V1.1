# Period Check 🌸

تطبيق سطح مكتب لتتبع الدورة الشهرية مبني بـ Electron — باللغة العربية مع دعم كامل للـ RTL.
Fonctionne aussi en ouvrant `index.html` directement depuis le navigateur (`file://`).

## Features ✨

- **Cycle Tracking** — Prédiction des règles, ovulation, fenêtre fertile
- **Calendar** — FullCalendar en arabe; événements colorés (règles 🔴, ovulation 🟣)
- **Onboarding** — Assistant de première utilisation
- **PIN Lock** — Verrouillage par code PIN 4 chiffres
- **Mood Tracker** — Humeur quotidienne (bonne/normale/mauvaise)
- **Symptom Logging** — 12 symptômes (douleur, maux de tête, fatigue, anxiété, etc.)
- **Notifications & Reminders** — Alerte règles, ovulation, eau, exercice
- **Statistics Dashboard** — Moyenne du cycle, durée, tendances
- **Charts** — Graphiques (cycle, fertilité, durée, intervalle)
- **Lab Analysis** — Analyse de résultats médicaux par texte ou image via API Groq (vision)
- **Chatbot** — Assistant santé intégré avec API Groq/OpenAI
- **Dark Mode** — Thème sombre/clair
- **Health Tips** — Contenu éducatif intégré
- **PDF Report** — Génération de rapport PDF
- **Correlations** — Analyse des corrélations symptômes/humeur/phase du cycle
- **Responsive** — Adapté aux écrans mobiles (viewport, media queries 400px / 600px / 768px)

## Tech Stack 🛠️

| Technology | Purpose |
|------------|---------|
| **Electron** | Desktop wrapper & window management |
| **FullCalendar** | Interactive monthly calendar |
| **Chart.js** | Cycle/fertility/statistics charts |
| **html2canvas + jsPDF** | PDF report generation |
| **PDF.js** | Extract text from PDF lab results |
| **Groq API** | Lab analysis (text + vision) & chatbot |
| **localStorage** | Data persistence (cycles, symptoms, mood, PIN, settings, API config) |

## Getting Started 🚀

```bash
npm install
npm start
```

Ou ouvre simplement `index.html` dans un navigateur.

## Build for Distribution 📦

```bash
npx electron-builder
```

Output goes to `dist/`.

## Project Structure 📁

| File | Description |
|------|-------------|
| `main.js` | Electron entry point, creates `BrowserWindow` (`webSecurity: false` for `file://` fonts) |
| `index.html` | App UI layout (RTL, Arabic) |
| `script.js` | All logic: cycle, calendar, PIN, onboarding, mood, symptoms, charts, statistics, notifications, lab analysis, chatbot, correlations |
| `style.css` | Full styling with dark mode support, responsive breakpoints |

## Notes 🔧

- Tous les scripts chargés avec `defer` pour garantir le DOM avant exécution
- Navigation par `onclick` + `smoothScroll()` (pas de `href="#id"` à cause des restrictions `file://`)
- API keys stockées dans `localStorage`, partagées entre chatbot et analyse labo
- Modèle vision par défaut : `meta-llama/llama-4-scout-17b-16e-instruct`

## Author ✍️

Islem
