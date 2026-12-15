# offline-shell Specification

## Purpose

The offline shell makes the static app installable and fully usable without a network after the first visit, updates safely, and works when hosted under a GitHub Pages repository subpath or a custom domain.

## Requirements

### Requirement: Static hosting under configurable base path
The app SHALL build as static files that run from a GitHub Pages repository subpath or a custom domain without code changes, with all assets, links, and service worker resources resolved under the configured base path.

#### Scenario: Subpath deployment loads correctly
- **WHEN** the app is deployed to `https://<user>.github.io/<repo>/`
- **THEN** pages, scripts, styles, icons, manifest, and service worker load from under `/<repo>/` without 404s

#### Scenario: Domain root deployment loads correctly
- **WHEN** the app is deployed at a custom domain root
- **THEN** the same build configuration loads all resources from the root without a subpath prefix

### Requirement: Offline load after first visit
After one successful online visit, the app SHALL precache its shell and static assets so that reloading or reopening the app without a network loads the full interface and all locally stored data.

#### Scenario: Reload offline
- **WHEN** the user has loaded the app once, then disconnects from the network and reloads
- **THEN** the app loads from the service worker cache and shows the user's spaces and content

#### Scenario: Navigate offline between tools
- **WHEN** the app is running offline and the user switches between spaces, boards, pages, notes, and timer
- **THEN** every view loads without network requests

### Requirement: Hash-based routing
The app SHALL use client-side hash routes for spaces and tools so that reloading any view, including offline, works on static hosting without server rewrite rules.

#### Scenario: Deep link reload offline
- **WHEN** the user reloads the app while the URL points at a note or board inside a space and the network is unavailable
- **THEN** the app loads the shell and opens that view from local data

### Requirement: Update prompt
When a new version of the app has been deployed and is ready, the app SHALL present a non-blocking prompt offering to reload to update, and MUST NOT replace the running version without the user's consent.

#### Scenario: Update available prompt
- **WHEN** a new service worker version has finished installing while an older version is in use
- **THEN** the app shows an update prompt, and choosing reload activates the new version

#### Scenario: No silent replacement mid-edit
- **WHEN** the user is editing a page or note and an update becomes available
- **THEN** the current editing session continues uninterrupted until the user accepts the update

### Requirement: Persistent storage request and backup reminder
The app SHALL request persistent browser storage when the user first saves data, and SHALL show a dismissible, non-blocking reminder to export a backup that resets after a successful export.

#### Scenario: Request persistent storage
- **WHEN** the user saves content for the first time
- **THEN** the app requests persistent storage from the browser if supported

#### Scenario: Backup reminder resets on export
- **WHEN** the user exports the workspace or a space
- **THEN** the backup reminder is cleared until enough new changes accumulate to warrant showing it again
