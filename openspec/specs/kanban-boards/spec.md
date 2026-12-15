# kanban-boards Specification

## Purpose

Kanban boards give each space user-defined workflows made of ordered columns and cards that can be created, edited, moved, and removed entirely offline.

## Requirements

### Requirement: Multiple boards per space
Each space SHALL support any number of boards that users can create, rename, recolor, reorder, and delete, and the space's Board tab SHALL open the last-opened board for that space.

#### Scenario: Create a board
- **WHEN** the user creates a board with a name
- **THEN** the board is added to the space, becomes the active board, and persists across reloads

#### Scenario: Empty board state
- **WHEN** a space has no boards and the user opens the Board tab
- **THEN** the system shows an empty state with an action to create the first board

#### Scenario: Delete a board
- **WHEN** the user deletes a board and confirms the warning that its columns and cards will be removed
- **THEN** the board and all its columns and cards are removed, and another board or the empty state is shown

### Requirement: Columns
A board SHALL contain ordered, user-named columns that can be added, renamed, reordered, and deleted.

#### Scenario: Add and rename a column
- **WHEN** the user adds a column or renames an existing one
- **THEN** the column appears in its position with the new name and the change persists

#### Scenario: Delete an empty column
- **WHEN** the user deletes a column that has no cards
- **THEN** the column is removed from the board

#### Scenario: Delete a column with cards
- **WHEN** the user deletes a column that contains cards
- **THEN** the system requires the user to either choose another column to move the cards to or explicitly confirm that the cards will be deleted

### Requirement: Cards
Each column SHALL hold ordered cards with a required title and optional markdown body and labels; cards can be created, edited, moved between columns, reordered, and deleted.

#### Scenario: Create a card
- **WHEN** the user adds a card to a column with a title
- **THEN** the card appears in that column and persists across reloads

#### Scenario: Edit a card
- **WHEN** the user changes a card's title, body, or labels and saves
- **THEN** the updated card content persists and is shown in the card view

#### Scenario: Delete a card
- **WHEN** the user deletes a card
- **THEN** the card is removed from its column and does not reappear after reload

### Requirement: Card ordering persists
The relative order of cards within a column and the order of columns within a board SHALL be preserved across moves, reloads, and re-exports, including when cards are moved between columns.

#### Scenario: Order survives reload
- **WHEN** the user reorders cards or columns and reloads the app
- **THEN** the cards and columns appear in the same order as before the reload

#### Scenario: Move card between columns
- **WHEN** the user drags a card to a new position in another column
- **THEN** the card is placed at that position in the destination column and removed from the source column

### Requirement: Accessible card movement
Moving cards and columns SHALL be possible by keyboard as well as by pointer drag-and-drop.

#### Scenario: Keyboard move
- **WHEN** a card has keyboard focus and the user triggers the move controls
- **THEN** the user can move the card up, down, or to another column without using a pointer
