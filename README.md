<div align="center">
  <img src="/docs/src/assets/lilbox.svg" height="200"/>
</div>

<h1 align="center" style="margin-top: -10px;"> HomeBox </h1>
<p align="center" style="width: 100%;">
   <a href="https://homebox.software/en/">Docs</a>
   |
   <a href="https://demo.homebox.software">Demo</a>
   |
   <a href="https://discord.gg/aY4DCkpNA9">Discord</a>
</p>
<p align="center" style="width: 100%;">
    <img src="https://img.shields.io/github/check-runs/sysadminsmedia/homebox/main" alt="Github Checks"/>
    <img src="https://img.shields.io/github/license/sysadminsmedia/homebox"/>
    <img src="https://img.shields.io/github/v/release/sysadminsmedia/homebox?sort=semver&display_name=release"/>
    <img src="https://img.shields.io/weblate/progress/homebox?server=https%3A%2F%2Ftranslate.sysadminsmedia.com"/>
</p>
<p align="center" style="width: 100%;">
    <img src="https://img.shields.io/reddit/subreddit-subscribers/homebox"/>
    <img src="https://img.shields.io/mastodon/follow/110749314839831923?domain=infosec.exchange"/>
    <img src="https://img.shields.io/lemmy/homebox%40lemmy.world?label=lemmy"/>
</p>
<p align="center" style="width: 100%;">
  <a href="https://www.pikapods.com/pods?run=homebox"><img src="https://www.pikapods.com/static/run-button.svg"/></a>
</p>

> [!NOTE]
> **Dies ist ein Fork von [sysadminsmedia/homebox](https://github.com/sysadminsmedia/homebox)** mit Benutzer- und
> Rollenverwaltung, Rechten pro Collection und QR-Etiketten für Etikettendrucker. Was der Fork ergänzt und wie man ihn
> betreibt, steht im Abschnitt [Dieser Fork](#dieser-fork); der Rest dieser Datei beschreibt das Originalprojekt.

## Dieser Fork

### Was dazukommt

- **Benutzer und Rollen** – Admin-Bereich (*Administration → Benutzer / Rollen*): Benutzer einladen, bearbeiten,
  deaktivieren und löschen; eigene Rollen mit fein einstellbaren Rechten. Vier Standardrollen: **Administrator**,
  **Manager**, **Benutzer** und **Betrachter**.
- **Rechte pro Collection** – Jedes Mitglied hat in jeder Collection eine Rolle; zusätzlich kann eine ganze Rolle
  Zugriff auf eine Collection bekommen (*Sammlung → Mitglieder → Zugriff über Rollen*). Wer welche Collections und
  Gegenstände sieht, entscheidet der Server – auch bei Suche, Export und direkten Links.
- **QR-Etiketten** (*QR-Etiketten* in der Seitenleiste) – kompakte QR-Codes für Brother P-touch (9–36 mm) und
  DK-Rollen, Vorschau, Download als PDF/PNG/SVG und Drucken aus dem Browser in exakter Etikettengröße.
- **Standardvorlagen** – fertige Vorlagen für P-touch 12/18/24 mm, Brother DK 62 mm und A4-Bögen
  (Avery Zweckform 3474). Sie werden automatisch angelegt, wenn eine Sammlung noch keine Vorlage hat; zurückholen
  lassen sie sich über *Profil → Etiketten-Vorlagen → Standardvorlagen anlegen*. Im Editor sind sie frei anpassbar.
- **Drucken aus dem Browser** – öffnet ein Druckfenster mit einer Seite pro Etikett in exakter Etikettengröße
  (CSS `@page`) statt eines Letter-Blatts.

Ausführlich: [Benutzer und Rollen](docs/src/content/docs/en/user-guide/users-and-roles.mdx),
[QR-Etiketten](docs/src/content/docs/en/user-guide/quick-labels.mdx),
[Etiketten-Vorlagen](docs/src/content/docs/en/user-guide/label-templates.mdx),
[technische Beschreibung](docs/src/content/docs/en/contribute/development/rbac-and-quick-labels.mdx).

### Docker-Images

Die Images werden bei jedem Push auf `main` von GitHub Actions gebaut (amd64 und arm64):

| Image                                            | Inhalt                                   |
|--------------------------------------------------|------------------------------------------|
| `ghcr.io/derunbekanntemrx/homebox:main`          | aktueller Stand von `main`               |
| `ghcr.io/derunbekanntemrx/homebox:main-rootless` | dasselbe, läuft ohne Root (UID 65532)    |
| `ghcr.io/derunbekanntemrx/homebox:main-hardened` | dasselbe, gehärtet (distroless)          |
| `…:1.2.3`, `…:1.2`, `…:1`, `…:latest`            | entstehen beim Versions-Tag `v1.2.3`     |

Der Image-Name muss **klein geschrieben** werden (`derunbekanntemrx`), sonst lehnt Docker ihn ab.

### Docker Compose

`compose.yml`:

```yaml
services:
  homebox:
    image: ghcr.io/derunbekanntemrx/homebox:main
    restart: always
    environment:
      - HBOX_LOG_LEVEL=info
      - HBOX_LOG_FORMAT=text
      - HBOX_WEB_MAX_UPLOAD_SIZE=10
      - HBOX_OPTIONS_ALLOW_ANALYTICS=false
      # Pflicht: langer Zufallswert, danach nicht mehr ändern (sonst werden API-Schlüssel ungültig)
      - HBOX_AUTH_API_KEY_PEPPER=${HBOX_AUTH_API_KEY_PEPPER}
      # Neue Benutzer nur per Einladung (Administration → Benutzer)
      - HBOX_OPTIONS_ALLOW_REGISTRATION=false
      # Neu, optional: Rolle für selbst registrierte Konten: admin | manager | user | viewer (Standard: user)
      # - HBOX_OPTIONS_DEFAULT_ROLE=user
      # Neu, optional: Adresse in den QR-Codes, z. B. die öffentliche Domain
      # - HBOX_LABEL_MAKER_QR_BASE_URL=https://homebox.example.com
    volumes:
      - homebox-data:/data/
    ports:
      - 3100:7745

volumes:
  homebox-data:
    driver: local
```

`.env` daneben:

```bash
# einmalig erzeugen: openssl rand -base64 48
HBOX_AUTH_API_KEY_PEPPER=hier-den-erzeugten-wert-eintragen
```

Starten und aktualisieren:

```bash
docker compose pull
docker compose up -d
docker compose logs -f homebox
```

### Neue Einstellungen

| Variable                       | Standard | Bedeutung |
|--------------------------------|----------|-----------|
| `HBOX_OPTIONS_DEFAULT_ROLE`    | `user`   | Rolle für selbst registrierte und SSO-Konten (`admin`, `manager`, `user`, `viewer`). Das erste Konto wird immer Administrator. Nur Rollen mit dem Recht „Sammlungen anlegen“ bekommen bei der Registrierung eine eigene Collection – mit `manager` verhält sich Homebox wie das Original. |
| `HBOX_LABEL_MAKER_QR_BASE_URL` | –        | Adresse, die in QR-Etiketten steht, wenn die Collection keine eigene hat (*Sammlung → Einstellungen → Basis-URL für QR-Etiketten*). Ohne Angabe wird die Adresse verwendet, unter der Homebox aufgerufen wurde. |

Alle übrigen Einstellungen gelten unverändert, siehe
[Konfiguration](https://homebox.software/en/quick-start/configure/).

### Umstieg von einer bestehenden Installation

1. **Daten sichern** (Volume bzw. Ordner `/data`). Beim ersten Start legt der Fork die Rollen-Tabellen an.
2. In der `compose.yml` das Image auf `ghcr.io/derunbekanntemrx/homebox:main` umstellen und neu starten.
3. Bestehende Konten werden automatisch zugeordnet: Superuser werden **Administrator** (gibt es keinen, das älteste
   Konto), Eigentümer einer Collection werden dort **Manager**, alle anderen **Benutzer**.
4. Ein Wechsel zurück zum Original-Image ist danach nur mit der Sicherung sauber möglich.

Datenbanken, die eine nachträglich eingefügte Migration des Originalprojekts übersprungen haben (Fehler
„found 1 missing migrations“), werden beim Start automatisch nachgezogen.

### Erste Schritte

1. Als Administrator unter **Administration → Benutzer** Personen einladen und ihnen Rollen und Collections geben.
2. Unter **Administration → Rollen** bei Bedarf eigene Rollen anlegen (Rechte lassen sich nur vergeben, wenn man sie
   selbst hat).
3. **Profil → Etiketten-Vorlagen** öffnen: Die Standardvorlagen werden beim ersten Aufruf automatisch angelegt.
   Für schnelle QR-Etiketten gibt es **QR-Etiketten** in der Seitenleiste.
4. **Empfohlen für Brother P-touch:** auf **QR-Etiketten** (Schalter **„Ohne Rand“** ist an) oder im Druckdialog
   einer Vorlage **PNG herunterladen** und die Datei in den Druckbereich von **P-touch Editor** ziehen. Die Etiketten
   sind randlos zugeschnitten und heißen nach Gegenstand und Nummer, z. B. `Antirutschmatten_000-022.png`;
   mehrere kommen als ZIP mit einer Datei pro Gegenstand.
5. Drucken direkt aus dem Browser: Das Druckfenster zeigt oben das nötige **Papierformat**. Für Bandgeräte ist das
   Hochformat *Bandbreite × Länge*, z. B. **12 × 45 mm**; das Etikett wird dafür automatisch gedreht.
   - Am Mac (Safari / Systemdialog) einmal **Papierformat → Eigene Papierformate verwalten …** öffnen, ein Format
     mit Breite 12 mm, Höhe 45 mm und allen Rändern 0 anlegen, Ausrichtung **Hochformat**, Skalierung **100 %**,
     und das Ganze unter **Voreinstellungen** sichern (z. B. „Homebox 12 mm“).
   - Steht im Dialog A4 oder ein anderes Format, landet eine falsche Seite auf dem Band.
   - Kommt der Druck leer oder abgeschnitten, im Druckfenster das Häkchen **„Für Bandgeräte drehen“** umschalten.

### Builds im eigenen Fork

Die Workflows sind so angepasst, dass sie in Forks laufen:

- Unter *Settings → Actions → General* müssen Actions erlaubt sein und unter *Workflow permissions*
  „Read and write permissions“ gesetzt sein, damit Images nach GHCR geschrieben werden dürfen.
- Docker Hub wird nur genutzt, wenn die Secrets `DOCKER_USERNAME` und `DOCKER_PASSWORD` gesetzt sind; das Ziel legt
  die Repository-Variable `DOCKERHUB_REPO` fest.
- Nächtliche Builds, das Aufräumen alter Images und die Währungsaktualisierung laufen nur im Originalprojekt.
- Ist das Paket nach dem ersten Build privat, unter *Packages → homebox → Package settings* auf „Public“ stellen
  oder auf dem Server `docker login ghcr.io` ausführen.

### Änderungen aus dem Originalprojekt übernehmen

```bash
git remote add upstream https://github.com/sysadminsmedia/homebox.git   # einmalig
git fetch upstream
git checkout main
git merge upstream/main
git push origin main      # löst den Image-Build aus
```

---

## What is HomeBox

HomeBox is the inventory and organization system built for the Home User! With a focus on simplicity and ease of use, Homebox is the perfect solution for your home inventory, organization, and management needs. While developing this project, We've tried to keep the following principles in mind:

- 🧘 _Simple but Expandable_ - Homebox is designed to be simple and easy to use. No complicated setup or configuration required. But expandable to whatever level of infrastructure you want to put into it.
- 🚀 _Blazingly Fast_ - Homebox is written in Go, which makes it extremely fast and requires minimal resources to deploy. In general, idle memory usage is less than 50MB for the whole container.
- 📦 _Portable_ - Homebox is designed to be portable and run on anywhere. We use SQLite and an embedded Web UI to make it easy to deploy, use, and backup.

### Key Features
- 📇 Rich Organization - Organize your items into categories, locations, and tags. You can also create custom fields to store additional information about your items.
- 🔍 Powerful Search - Quickly find items in your inventory using the powerful search feature.
- 📸 Image Upload - Upload images of your items to make it easy to identify them.
- 📄 Document and Warranty Tracking - Keep track of important documents and warranties for your items.
- 💰 Purchase & Maintenance Tracking - Track purchase dates, prices, and maintenance schedules for your items.
- 📱 Responsive Design - Homebox is designed to work on any device, including desktops, tablets, and smartphones.

## Screenshots
![Login Screen](.github/screenshots/1.png)
![Dashboard](.github/screenshots/2.png)
![Item View](.github/screenshots/3.png)
![Create Item](.github/screenshots/9.png)
![Search](.github/screenshots/8.png)

You can also try the demo instances of Homebox:
- [Demo](https://demo.homebox.software)
- [Nightly](https://nightly.homebox.software)

## Quick Start

[Configuration & Docker Compose](https://homebox.software/en/quick-start/)

```bash
# Save pepper to local file
openssl rand -base64 48 > hbox.pepper
chmod 400 hbox.pepper
# If using the rootless or hardened image, ensure data 
# folder has correct permissions
mkdir -p /path/to/data/folder
chown 65532:65532 -R /path/to/data/folder
docker run -d \
  --name homebox \
  --restart unless-stopped \
  --publish 3100:7745 \
  --env TZ=Europe/Bucharest \
  --env HBOX_AUTH_API_KEY_PEPPER=$(cat hbox.pepper) \
  --volume /path/to/data/folder/:/data \
  ghcr.io/sysadminsmedia/homebox:latest
# ghcr.io/sysadminsmedia/homebox:latest-rootless
# ghcr.io/sysadminsmedia/homebox:latest-hardened
```

<!-- CONTRIBUTING -->

## Contributing

Contributions are what make the open source community such an amazing place to learn, inspire, and create. Any contributions you make are **greatly appreciated**.

To get started with code based contributions, please see our [contributing guide](https://homebox.software/en/contribute/).

If you are not a coder and can't help translate, you can still contribute financially. Financial contributions help us maintain the project and keep demos running.

## Help us Translate
We want to make sure that Homebox is available in as many languages as possible. If you are interested in helping us translate Homebox, please help us via our [Weblate instance](https://translate.sysadminsmedia.com/projects/homebox/).

[![Translation status](https://translate.sysadminsmedia.com/widget/homebox/multi-auto.svg)](https://translate.sysadminsmedia.com/engage/homebox/)

## Credits
- Original project by [@hay-kot](https://github.com/hay-kot)
- Logo by [@lakotelman](https://github.com/lakotelman)

### Contributors
<a href="https://github.com/sysadminsmedia/homebox/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=sysadminsmedia/homebox" />
</a>
