# Kraftkost

Ernährungs- und Trainings-App als PWA: offline, ohne Konto, ohne Tracking. Alle Daten liegen in IndexedDB auf dem Handy.

## Architektur

- **Vite + React + TypeScript**, eigenes CSS (`src/styles.css`), keine UI-Bibliothek.
- **vite-plugin-pwa**: Manifest und Service Worker; alle Dateien inklusive Datenbank werden vorab gespeichert.
- **Dexie (IndexedDB)**: Lebensmittel, Einträge, Wasser, Favoriten, Einstellungen, Trainings.
- **Lebensmitteldatenbank**: `public/data/foods.json`, erzeugt von `scripts/build-food-db.mjs`, wird beim ersten Start in IndexedDB geladen.

```
src/
  App.tsx, main.tsx, db.ts, types.ts, styles.css
  screens/    Nutrition, AddFood, Training, Workout, Goals
  components/ Icons, UI, Ring, AmountSheet, CustomFoodSheet, Scanner
  lib/        calc, date, foods (Suche), plan (Trainingsplan), backup, useSettings
  data/       exercises.json
scripts/      build-food-db.mjs, make-icons.mjs, food-sources/curated.mjs, output/
public/       data/foods.json, icons/
.github/workflows/deploy.yml
```

## Hosting auf GitHub Pages

1. Repo anlegen: <https://github.com/new> (Name `kraftkost`, **Public**, ohne README).
2. Code pushen:
   ```powershell
   git remote add origin https://github.com/HamidHtl/kraftkost.git
   ```
   ```powershell
   git push -u origin main
   ```
3. Im Repo **Settings → Pages → Build and deployment → Source: GitHub Actions** wählen.
4. Unter **Actions** den Lauf „Deploy auf GitHub Pages“ abwarten (beim ersten Mal ggf. **Run workflow**).
5. Die App läuft unter <https://hamidhtl.github.io/kraftkost/>.

Heißt das Repo anders, in `vite.config.ts` die Konstante `BASE` anpassen.

## Auf dem Samsung installieren

1. Adresse in **Chrome** öffnen und kurz warten, bis alles geladen ist.
2. Menü (drei Punkte) → **Zum Startbildschirm hinzufügen** → **Installieren**.
3. Die App einmal über das neue Symbol öffnen. Danach funktioniert sie auch im Flugmodus.

Backup: **Ziele → Backup → Export** (z. B. in Google Drive speichern).

## Entwickeln

```powershell
npm install
```
```powershell
npm run dev
```

## Datenbank aktualisieren

```powershell
npm run db:food -- --fresh
```
```powershell
git add -A; git commit -m "Datenbank aktualisiert"; git push
```

Ohne `--fresh` werden die zwischengespeicherten Abrufe aus `.cache/` verwendet. Portionsgrößen, Rezepte und Marken stehen in `scripts/food-sources/curated.mjs`.

Berichte: [`scripts/output/quellen.md`](scripts/output/quellen.md) und [`scripts/output/fehlliste.md`](scripts/output/fehlliste.md).

## Grenzen der Daten

- Lose Filialbackwaren von Billa, Spar und Hofer fehlen in den Quellen oft. Dafür gibt es allgemeine Einträge „(Durchschnitt)“ aus dem BLS, in der App mit „ca.“.
- Die Online-Shops der Händler lassen keine automatischen Abrufe zu und wurden nicht verwendet.
- Die Österreichische Nährwerttabelle wurde nicht verwendet; Grundlage für Gerichte ist der deutsche BLS 4.0.
- Gerichte und Portionsgrößen sind Durchschnittswerte („ca.“).
- Open Food Facts wird von Nutzern gepflegt; einzelne Werte können falsch sein.

## Lizenzen

- BLS 4.0: Max Rubner-Institut (2025), CC BY 4.0, DOI 10.25826/Data20251217-134202-0
- Open Food Facts: ODbL
- McDonald's: Angaben von mcdonalds.at
- Übungsbilder: Exercise data by [RepDB](https://repdb.co) (Free Tier, Namensnennung). Die Bilder liegen nicht im Repo, `npm run art` lädt sie (macht auch der Deploy-Workflow); Zuordnung in `src/data/exerciseArt.json`.
