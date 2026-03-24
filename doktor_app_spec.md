# Doktor App — Project Specification

## Tech Stack

| Layer    | Technology                          |
|----------|-------------------------------------|
| Backend  | Python 3, Flask, Flask-SQLAlchemy   |
| Database | SQLite                              |
| Frontend | Vanilla JS, HTML, CSS (no framework)|
| Server   | Gunicorn                            |
| Platform | Raspberry Pi (DietPi)               |

---

## General

- Single-user app, no login required
- Entire UI in **Serbian**
- Maximum **2 pages** in the app
- Large buttons, simple UI — designed for a non-technical user
- Specialty: **Physician (opšta medicina)**

---

## Pages

1. **Lista pacijenata** — search bar by name, patient cards with large readable names, "Novi pacijent" button
2. **Pacijent** — patient info at top, list of past reports, "Novi izveštaj" button that opens a form+live preview panel on the same page

---

## Patient Fields

- TBD (confirmed: name, date of birth, contact info, diagnosis & treatment)

---

## Report Template Sections

- TBD

---

## Features

### Patients
- Patient data stored as **folders on the Linux filesystem** (one folder per patient)
- SQLite database mirrors/indexes patient data
- **Search patients by name**

### Email
- **"Pošalji izveštaj"** button on each report
- Opens a small form with the PDF pre-attached, doctor types recipient email and clicks send
- Sent via **Gmail SMTP** (free, reliable)
- Configured once with doctor's Gmail address and a Google App Password (set up during installation)
- Uses Flask-Mail library
- "Novi izveštaj" opens a **form + live HTML preview** side by side on Page 2
- Preview is an HTML mirror (styled A4 div) that updates instantly as doctor types — no lag
- "Kopiraj iz starog izveštaja" dropdown pre-fills all fields from a previous report so doctor only edits what changed
- Reports generated from a **template** (sections TBD)
- Generated PDFs are **editable** — can be re-imported into the app for corrections
- An **old report can be used as a template** for a new one (since many reports are similar)
- PDFs saved to the patient's folder on disk
- PDFs viewable/openable directly from within the app

### Backups
- **Automatic backups** (scheduled daily via APScheduler)
- Backs up both:
  - The **SQLite database**
  - All **PDF files** from the filesystem
- Stored locally on the Pi — rolling **maximum 15 backups** (oldest deleted when limit reached)
- **"Preuzmi backup"** button turns bright/highlighted if more than **15 days** have passed since the last manual download — a visual nudge to remind the doctor to save a copy externally. Timestamp of last download stored in the database.

---

## Out of Scope
- No calendar / appointment scheduling
- No patient-facing portal or accounts
- No multi-user support
- No billing
