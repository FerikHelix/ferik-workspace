# workspace-portability Specification

## Purpose

Workspace portability lets users move all or part of their workspace between laptops through versioned JSON files, safely validating, migrating, previewing, and applying imports without partial writes.

## Requirements

### Requirement: Export workspace or single space
The system SHALL let the user export either one space or the entire workspace as a downloadable JSON file using the same versioned envelope containing the app identifier, schema version, export timestamp, and spaces with their boards, columns, cards, pages, notes, timer settings, and timer logs.

#### Scenario: Export entire workspace
- **WHEN** the user chooses to export the entire workspace
- **THEN** the system downloads one JSON file containing every space and all of its boards, columns, cards, pages, notes, timer settings, and timer logs

#### Scenario: Export one space
- **WHEN** the user chooses to export a single space
- **THEN** the system downloads one JSON file in the same envelope containing only that space and its owned data

#### Scenario: Active run and device preferences excluded
- **WHEN** a timer is currently running and the user exports
- **THEN** the exported file does not contain the active timer run or device-local UI preferences

### Requirement: Import validation
The system SHALL validate an imported file against the expected envelope and schema before offering to apply it, and MUST reject invalid files with a clear message while leaving local data untouched.

#### Scenario: Malformed file rejected
- **WHEN** the user selects a file that is not valid JSON or does not match the expected envelope or required fields
- **THEN** the system shows an error explaining the file is not a valid workspace export and changes nothing

#### Scenario: File from a newer version rejected
- **WHEN** the file's schema version is newer than the app supports
- **THEN** the system refuses the import and explains that the file was created by a newer app version

#### Scenario: Older schema version migrated
- **WHEN** the file's schema version is older than the current version
- **THEN** the system migrates the data in memory to the current schema before previewing and applying it

### Requirement: Import preview and mode choice
After a file validates, the system SHALL show a preview summarizing the spaces and item counts contained in the file and SHALL require the user to choose between "Replace workspace" and "Add as new spaces" before applying it.

#### Scenario: Preview shows contents
- **WHEN** a valid file is selected
- **THEN** the preview lists the spaces in the file with counts of boards, pages, notes, and cards, and offers the two import modes and a cancel action

#### Scenario: Cancel leaves data untouched
- **WHEN** the user cancels from the import preview
- **THEN** no local data is changed

### Requirement: Replace workspace with automatic safety backup
Choosing "Replace workspace" SHALL download a safety backup of the current local data before removing it, then write the imported spaces and all their data atomically.

#### Scenario: Replace downloads backup first
- **WHEN** the user confirms "Replace workspace"
- **THEN** the system first downloads a JSON backup of the existing local workspace, then replaces local data with the imported content

#### Scenario: Backup fails prevents replacement
- **WHEN** the safety backup cannot be produced
- **THEN** the system aborts the replacement and reports that the backup failed, leaving local data unchanged

### Requirement: Add imported spaces as new spaces
Choosing "Add as new spaces" SHALL keep all existing local data, assign fresh identifiers to every imported space and item, and suffix an imported space's name with " (imported)" when it collides with an existing space name.

#### Scenario: Existing data preserved
- **WHEN** the user imports a file using "Add as new spaces"
- **THEN** existing spaces and their contents are unchanged and each imported space appears as an additional space

#### Scenario: Name collision suffixed
- **WHEN** an imported space has the same name as an existing local space
- **THEN** the imported space is saved with the name followed by " (imported)"

### Requirement: Atomic import
The system SHALL apply an import in a single all-or-nothing operation so that if any part fails, no imported or deleted data remains.

#### Scenario: Failure mid-import rolls back
- **WHEN** an error occurs while writing imported data
- **THEN** the local workspace remains exactly as it was before the import began and the user sees an error message

### Requirement: Round-trip fidelity
Exporting a workspace and importing that file as new spaces SHALL reproduce the spaces' boards, columns, cards with their order and content, pages with their hierarchy, notes with tags and pin state, timer settings, and timer logs.

#### Scenario: Round trip preserves content
- **WHEN** the user exports a workspace, imports the file as new spaces, and compares the imported space with the original
- **THEN** boards, columns, card order and content, page hierarchy, notes, tags, pin state, timer settings, and timer logs match, with the imported space having new identifiers
