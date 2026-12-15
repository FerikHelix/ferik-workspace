# Spec Delta

## ADDED Requirements

### Requirement: Space concept explanation
The new-space and edit-space dialogs SHALL explain in plain language that a space is a separate project container that keeps its own board, pages, notes, and timer, so users understand how spaces relate to the tools listed below them.

#### Scenario: Dialog explains spaces
- **WHEN** the user opens the New space or Edit space dialog
- **THEN** the dialog includes clear copy describing what a space owns and how it relates to the tools

## MODIFIED Requirements

### Requirement: Create and edit spaces
The system SHALL let users create a space with a name, optional description, an accent color drawn from a curated set, and an optional built-in preset, and SHALL let users rename, redescribe, and recolor an existing space at any time.

#### Scenario: Creating a space
- **WHEN** the user submits the new-space form with a name
- **THEN** the system creates the space, adds it to the sidebar, and switches to it

#### Scenario: Creating with a preset
- **WHEN** the user submits the new-space form with a name and a selected preset
- **THEN** the system creates the space with that preset's seeded content and opens it

#### Scenario: Editing a space
- **WHEN** the user changes a space's name, description, or accent color and saves
- **THEN** the updated values are persisted and reflected in the sidebar and space header

#### Scenario: Empty name rejected
- **WHEN** the user attempts to create or rename a space with a blank name
- **THEN** the system rejects the change and explains that a name is required
