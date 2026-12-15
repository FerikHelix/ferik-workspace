# space-presets Specification

## Purpose

Built-in space presets seed a newly created space with useful starter structure, such as boards, columns, pages, notes, and timer settings, so common workflows are ready to use immediately.

## Requirements

### Requirement: Built-in preset catalog
The system SHALL provide built-in space presets with stable ids `blank`, `todo`, `project-tracker`, `personal-planner`, and `study`, each with a readable name, a short description, and a preview of the boards, pages, notes, and timer settings it will create. `blank` SHALL be the default selection.

#### Scenario: Preset picker shows previews
- **WHEN** the user opens the New space dialog
- **THEN** every built-in preset is listed with its description and included items, and Blank is selected by default

#### Scenario: Blank preset creates no seed content
- **WHEN** the user creates a space with the Blank preset
- **THEN** the space is created with default timer settings and no boards, pages, or notes

### Requirement: Todo preset
The `todo` preset SHALL create one board named "Todo" with ordered columns "Todo", "In progress", and "Done".

#### Scenario: Create a todo space
- **WHEN** the user creates a space with the Todo preset
- **THEN** the new space contains the Todo board with those three columns in order and no pages or notes

### Requirement: Project tracker preset
The `project-tracker` preset SHALL create a "Roadmap" board with ordered columns "Backlog", "Next", "In progress", and "Done", a top-level page "Project brief" with starter markdown, and a note titled "Meeting notes".

#### Scenario: Create a project tracker space
- **WHEN** the user creates a space with the Project tracker preset
- **THEN** the new space contains the Roadmap board and columns, the Project brief page, and the Meeting notes note

### Requirement: Personal planner preset
The `personal-planner` preset SHALL create a "This week" board with ordered columns "To do", "Doing", and "Done", a top-level page "Weekly review" with starter markdown, and a note titled "Inbox".

#### Scenario: Create a personal planner space
- **WHEN** the user creates a space with the Personal planner preset
- **THEN** the new space contains the This week board and columns, the Weekly review page, and the Inbox note

### Requirement: Study preset
The `study` preset SHALL create a "Study plan" board with ordered columns "To study", "Studying", and "Reviewed", a top-level page "Lecture notes" with starter markdown, and timer settings of 50-minute focus, 10-minute short break, 20-minute long break, and 3 rounds before a long break.

#### Scenario: Create a study space
- **WHEN** the user creates a space with the Study preset
- **THEN** the new space contains the Study plan board and columns, the Lecture notes page, and the 50/10/20/3 timer settings

### Requirement: Preset application is atomic and isolated
Applying a preset SHALL create the space and all of its seeded content together, SHALL activate the new space with its first board (if any) open, and MUST NOT affect any other space's data.

#### Scenario: Failed preset application leaves no partial space
- **WHEN** applying a selected preset fails before completion
- **THEN** no space or partial seeded content from that attempt is left in the workspace

#### Scenario: Existing spaces stay unchanged
- **WHEN** the user creates a preset-backed space while other spaces already contain data
- **THEN** the seeded items exist only in the new space and existing spaces' boards, pages, notes, and timer settings are unchanged
