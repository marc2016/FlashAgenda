<p align="center">
  <img src="website/public/images/logo.png" alt="FlashAgenda" width="200">
</p>

<p align="center">
  FlashAgenda ist eine moderne Web-Anwendung zur einfachen Erstellung, Verwaltung und interaktiven Anzeige von Agenden, Zeitplänen und Event-Programmen.
</p>

---

## 🚀 Features

- **Agenden in Sekunden**: Agenda anlegen, Link oder QR-Code teilen, alle tragen ihre Punkte selbst ein. Kein Konto nötig, Wiedererkennung per Code.
- **Startseite mit Überblick**: Deine Agenden als Kacheln mit Mini-Karte, Datum, Status (live, anstehend, abgeschlossen) und Fortschritt der abgehakten Punkte, filterbar per Tabs.
- **Details auf einen Blick**: Datum, Ort mit Karte (Leaflet / OpenStreetMap), Speisekarte und Annahmeschluss für neue Punkte. Abschnitte lassen sich einklappen und zeigen dann eine kurze Zusammenfassung.
- **Agendapunkte**: Beschreibungen mit Markdown, Bilder, Abstimmungen, Daumen hoch, Kommentare mit Reaktionen und PDF-Anhängen, Anpinnen, Sortieren, Übertragen an andere Personen.
- **Standardpunkte**: Auf Wunsch stehen „Begrüßung“, „Neuer Termin“ und „Location“ automatisch oben.
- **Live-Sitzung**: Präsentationsmodus mit Begrüßung (Beginn, Ort mit Karte, Wetter vor Ort über [Open-Meteo](https://open-meteo.com/); es werden nur gerundete Koordinaten übertragen), Anwesenheitsabfrage, Timern je Punkt, Beschlüssen, Protokoll-Export (Markdown) und Folge-Agenda mit den gepinnten Punkten. Alle Geräte bleiben synchron.
- **Echtzeit**: Änderungen erscheinen sofort bei allen (Socket.io), inklusive Anzeige, wer online ist.
- **Erfolge**: Persönliche Erfolge und Wanderpokale je Agenda.
- **PWA & Offline**: Installierbar auf dem Handy; Änderungen werden offline zwischengespeichert und später synchronisiert.
- **Kalender & Benachrichtigungen**: Export als `.ics`, Browser-Benachrichtigungen.
- **Admin-Bereich** (`/admin`): Übersicht aller Agenden, geschützt per Passwort.
- **Comic-Look, responsive**: Läuft auf Desktop und Handy.

---

## 📸 Screenshots

### Startseite mit deinen Agenden

![Startseite mit Kacheln, Mini-Karten, Status und Fortschritt](website/public/images/home.png)

### Agenda mit Details, Karte und Personen

![Agenda-Ansicht mit Details, Karte und Personen](website/public/images/agenda.png)

### Eingeklappte Abschnitte mit Zusammenfassung und Agendapunkte

![Eingeklappte Abschnitte und Liste der Agendapunkte](website/public/images/agenda-items.png)

### Live-Sitzung (Präsentation)

![Präsentationsansicht einer laufenden Sitzung](website/public/images/presentation.png)

### Auf dem Handy

<p>
  <img src="website/public/images/mobile.png" alt="Agenda-Ansicht auf dem Handy" width="300">
</p>

Die Screenshots zeigen die Beispieldaten aus `npm run reset` (siehe „Beispieldaten für die Entwicklung“).

---

## 🛠 Tech Stack

### Frontend
- **Framework**: React 19, TypeScript, Vite
- **UI & Styling**: PrimeReact, PrimeFlex, PrimeIcons, Material Design Icons, Vanilla CSS (Schriften Inter und Bangers)
- **Echtzeit**: Socket.io Client
- **Karten**: Leaflet & React-Leaflet
- **Editor**: MDXEditor
- **PWA**: vite-plugin-pwa
- **Routing & Utilities**: React Router 7, qrcode.react, date-fns, uuid

### Backend
- **Runtime & Framework**: Node.js, Express 5, TypeScript (`tsx`)
- **Datenbank & ODM**: MongoDB, Mongoose
- **Echtzeit**: Socket.io
- **Sicherheit**: Helmet, Rate-Limiting

### Tests
- **Backend**: Vitest & Supertest (`npm run test:coverage` zeigt die Abdeckung)
- **Frontend**: Vitest für Logik in Utils, Services und Hooks (`tests/unit/`), Playwright für E2E auf Desktop und mobilen Viewports
- **Website**: Vitest für die Theme-Komponenten
- **Video**: `node:test` für Zeitplan und Drehbücher

### Containerisierung & Scripts
- Docker & Docker Compose
- `start.sh` Bash-Skript für die lokale Entwicklung

---

## 📦 Vorbereitung / Voraussetzungen

- **Node.js** 20.19+ oder 22.12+ (Voraussetzung von Vite)
- **npm** (v10+)
- **Docker** (Docker Desktop oder Colima) für die lokale MongoDB-Instanz oder den Docker-Compose-Build

---

## 🏁 Schnellstart (Lokale Entwicklung)

### Option 1: Per `start.sh` (Empfohlen für Dev)

Das Startskript startet automatisch die MongoDB in Docker sowie Frontend und Backend im Hintergrund:

```bash
chmod +x start.sh
./start.sh
```

- **Frontend**: [http://localhost:5188](http://localhost:5188)
- **Backend API**: [http://localhost:3188](http://localhost:3188)
- **MongoDB**: Ports `27017:27017`

*Beenden aller Dienste mit `Ctrl+C`.*

---

### Option 2: Manuell starten

#### 1. MongoDB starten
```bash
docker run -d -p 27017:27017 --name flashagenda-mongo mongo:latest
```

#### 2. Backend starten
```bash
cd backend
npm install
npm run dev
```

#### 3. Frontend starten (in einem zweiten Terminal)
```bash
cd frontend
npm install
npm run dev
```

---

### Option 3: Mit Docker Compose

Das gesamte Setup (MongoDB, Backend, Frontend) kann in isolierten Containern gestartet werden:

```bash
docker-compose up --build
```

- **Frontend**: [http://localhost:30301](http://localhost:30301)
- **Backend API**: [http://localhost:30302](http://localhost:30302) (im Container Port `3001`; das Frontend leitet `/api` per nginx weiter)
- **MongoDB**: `localhost:30303`, Daten im Volume `mongo-data`

---

### Beispieldaten für die Entwicklung

Sobald MongoDB läuft, aus dem Projektordner:

```bash
npm run reset   # löscht ALLE lokalen Agenden und legt vier Beispiel-Agenden neu an (fragt vorher nach)
npm run links   # zeigt alle lokalen Agenden mit Links, ändert nichts
```

Nach dem Reset stehen die Links zu den Agenden und die Login-Codes der Beispiel-Personen in der Ausgabe (z. B. Max Mustermann: `1111`). Mit `npm run reset -- --yes` entfällt die Rückfrage. Admin-Einstellungen bleiben beim Reset erhalten.

Nur die Beispiele ergänzen, ohne andere Agenden zu löschen: `cd backend && npm run seed`.

Alle drei Befehle laufen ausschließlich gegen eine lokale Datenbank (`localhost`); für andere Ziele ist `SEED_FORCE=1` nötig.

---

## 🌐 Produktwebseite

Die englische Produktwebseite (Startseite und kurze Dokumentation) liegt in `website/` und wird mit [VitePress](https://vitepress.dev) gebaut:

```bash
npm run website:dev     # lokale Vorschau
npm run website:build   # statischer Build, schlägt bei kaputten internen Links fehl
```

Veröffentlicht wird sie als eigener Container `ghcr.io/marc2016/flashagenda-website` (nginx, Port 80). Der Workflow `website.yml` baut das Image bei Änderungen unter `website/` auf `main` (`latest`) und bei Release-Tags. Starten, z. B. hinter einem Reverse Proxy mit eigener Domain:

```bash
docker run -d -p 8080:80 ghcr.io/marc2016/flashagenda-website:latest
```

Lokal bauen (Kontext ist der Projektordner, weil die Seite die App-Version aus `frontend/package.json` liest):

```bash
docker build -f website/Dockerfile -t flashagenda-website .
```

### Impressum und Datenschutz

Die Seiten `/legal/imprint` und `/legal/privacy` sind im Repo enthalten, die Angaben des Betreibers (Name, Anschrift, Kontakt) aber nicht: Sie landen so weder in der Git-Historie noch im öffentlichen Image. Stattdessen legt der Betreiber zwei HTML-Schnipsel auf seinem Server ab und mountet den Ordner in den Container:

```
legal/
├── imprint.html   # Impressum (Pflicht), z. B. <p>Max Mustermann<br>Musterstraße 1<br>12345 Musterstadt</p><p>E-Mail: …</p>
└── privacy.html   # optional: Hoster und Speicherdauer der Server-Logs, z. B. <p>Server-Logs werden nach 7 Tagen gelöscht.</p>
```

```bash
docker run -d -p 8080:80 -v "$PWD/legal:/usr/share/nginx/html/site-legal:ro" ghcr.io/marc2016/flashagenda-website:latest
```

Die Dateien enthalten nur den Inhalt (kein `<html>`-Gerüst) und werden beim Aufruf der Seite nachgeladen; Änderungen wirken ohne neuen Build. Fehlt `imprint.html`, zeigt die Seite einen Hinweis. Zum lokalen Testen mit `npm run website:dev` die Dateien nach `website/public/site-legal/` legen (per `.gitignore` ausgeschlossen).

Die Schrift Bangers wird mitgebaut (`@fontsource/bangers`); die Seite lädt nichts von Drittanbietern und setzt keine Cookies.

---

## 📁 Projektstruktur

```
FlashAgenda/
├── backend/
│   ├── src/
│   │   ├── models/        # Mongoose-Modelle (Agenda, AdminSetting)
│   │   ├── routes/        # Express-API-Endpunkte (Agenden, Admin)
│   │   ├── services/      # Erfolge, Socket.io, TOTP
│   │   └── server.ts      # Server-Einstiegspunkt
│   ├── scripts/           # Dev-Skripte: Beispieldaten, Reset, Links
│   ├── tests/             # Vitest-/Supertest-Tests
│   ├── .env               # Umgebungsvariablen für das Backend
│   ├── Dockerfile
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/    # UI-Komponenten
│   │   ├── hooks/         # React-Hooks (Socket, PWA, Einklappen)
│   │   ├── pages/         # Seiten (Home, AgendaDetail, AdminPage)
│   │   ├── services/      # Offline-Sync, Erfolge, Benachrichtigungen, TOTP
│   │   ├── utils/         # Hilfsfunktionen
│   │   ├── index.css      # Globale Styles
│   │   └── App.tsx        # Routing & App-Root
│   ├── e2e/               # Playwright-E2E-Tests
│   ├── tests/unit/        # Vitest-Unit-Tests (Utils, Services, Hooks)
│   ├── Dockerfile
│   ├── nginx.conf
│   └── package.json
├── website/               # Produktwebseite (VitePress), Logo und Screenshots in public/images
├── openspec/              # Specs und archivierte Changes (OpenSpec)
├── docs/                  # Weitere Dokumentation
├── docker-compose.yml     # Multi-Container-Setup
├── start.sh               # Lokales Dev-Startskript
├── LICENSE
└── README.md
```

---

## ⚙️ Umgebungsvariablen

### Backend (`backend/.env`)

| Variable | Beschreibung | Standardwert |
|---|---|---|
| `PORT` | Port des Backend-Servers | `3188` |
| `MONGO_URI` | Verbindungs-URL zur MongoDB | `mongodb://localhost:27017/flashagenda` |
| `ADMIN_PASSWORD` | Passwort für den Admin-Bereich, solange keins in der Datenbank gesetzt ist | `admin123` |
| `ADMIN_JWT_SECRET` | Schlüssel zum Signieren der Admin-Sitzungen | fester Entwicklungswert |
| `FRONTEND_URL` | Basis-URL für die Links, die die Dev-Skripte ausgeben | `http://localhost:5188` |
| `SEED_FORCE` | `1` erlaubt den Dev-Skripten eine nicht-lokale Datenbank | – |
| `TRUST_PROXY` | Anzahl der Proxys vor dem Backend (siehe unten) | `1` |
| `WEBAUTHN_RP_ID` | Domain der App für Passkeys, z. B. `agenda.example.org` | `localhost` |
| `WEBAUTHN_ORIGIN` | Erlaubte Origins für Passkeys, kommagetrennt, z. B. `https://agenda.example.org` | `http://localhost:5188,http://localhost:3188` |
| `WEBAUTHN_RP_NAME` | Anzeigename beim Anlegen eines Passkeys | `FlashAgenda` |

> ⚠️ Für den Betrieb unbedingt `ADMIN_PASSWORD` und `ADMIN_JWT_SECRET` setzen. Die Standardwerte sind nur für die Entwicklung gedacht.

### Passkeys & Reverse Proxy

Passkeys (Anmeldung per Fingerabdruck oder Face ID) funktionieren nur über **HTTPS** (Ausnahme: `localhost`). Setze dafür `WEBAUTHN_RP_ID` auf die Domain, unter der die App erreichbar ist, und `WEBAUTHN_ORIGIN` auf die vollständige URL. Beide Werte müssen zur Adresse im Browser passen, sonst lehnt der Browser das Anlegen ab.

Das Backend begrenzt Anmeldeversuche pro IP-Adresse. Damit es hinter Proxys die Adresse des Clients sieht, muss `TRUST_PROXY` der Zahl der Proxys entsprechen:

| Aufbau | `TRUST_PROXY` |
|---|---|
| Nur `docker-compose` (Browser → Frontend-nginx → Backend) | `1` |
| Reverse Proxy mit TLS davor (Browser → Traefik/Caddy/nginx → Frontend-nginx → Backend) | `2` |

Der Reverse Proxy muss `X-Forwarded-For` weiterreichen (bei Traefik und Caddy Standard). Ein zu hoher Wert erlaubt Clients, ihre Adresse zu fälschen; ein zu niedriger sperrt alle Besucher gemeinsam.

---

## 📜 Skripte & Befehle

### Projektordner
- `npm test`: Führt alle Tests aus (Backend, Frontend-Unit, E2E, Website, Video).
- `npm run reset`: Löscht alle lokalen Agenden und legt die Beispiel-Agenden neu an.
- `npm run links`: Listet alle lokalen Agenden mit Links.
- `npm run build`: Baut das Frontend.
- `npm run website:dev`: Startet die Produktwebseite lokal (VitePress).
- `npm run website:build`: Baut die Produktwebseite nach `website/.vitepress/dist`.
- `npm run release`: Erstellt ein neues Release.

### Backend
- `npm run dev`: Startet den Entwicklungsserver mit Hot-Reloading (`tsx watch` auf Port `3188`).
- `npm run build`: Kompiliert TypeScript nach JavaScript (`dist/`).
- `npm run start`: Startet den gebauten Produktionsserver.
- `npm test`: Führt die Vitest-Tests aus.
- `npm run test:coverage`: Führt die Vitest-Tests mit Abdeckungsbericht aus.
- `npm run seed`: Legt Beispiel-Agenden in der lokalen MongoDB an, ohne andere zu löschen.
- `npm run seed:reset`: Löscht alle lokalen Agenden und legt die Beispiele neu an.
- `npm run seed:links`: Listet alle lokalen Agenden mit Links.

### Frontend
- `npm run dev`: Startet den Vite Dev Server (`http://localhost:5188`).
- `npm run build`: Erstellt das Produktions-Bundle (`dist/`).
- `npm run preview`: Zeigt das gebaute Bundle lokal an.
- `npm run lint`: Führt Linter-Überprüfungen durch (`oxlint`).
- `npm run test:unit`: Führt die Vitest-Unit-Tests aus.
- `npm run test:e2e`: Führt die Playwright-E2E-Tests aus (startet den Dev-Server selbst).

---

## 📄 Lizenz

FlashAgenda steht unter der [MIT-Lizenz](LICENSE).
