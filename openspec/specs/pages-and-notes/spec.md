# pages-and-notes Specification

## Purpose

Pages and notes provide markdown-backed writing in two entry points over one document model: a nested Notion-like page tree and a flat quick-capture notes list that share the same block editor.

## Requirements

### Requirement: Unified document model
Pages and notes in a space SHALL share one document model in which markdown text is the stored source of truth, with each document belonging to the collection "page" or "note".

#### Scenario: Both collections share formatting
- **WHEN** the user formats content in a page or in a note
- **THEN** the same supported block and inline formatting is available and stored as markdown

### Requirement: Block editor
The editor SHALL provide block-based rich text editing with slash commands, headings, lists, task lists, blockquotes, code blocks, tables, links, and inline formatting, and SHALL autosave edits without an explicit save action.

#### Scenario: Slash command inserts a block
- **WHEN** the user types "/" on an empty block and chooses a block type such as a heading or task list
- **THEN** the block is converted to that type

#### Scenario: Edits persist automatically
- **WHEN** the user edits a document and reloads the app
- **THEN** the document opens with the edits intact

### Requirement: Markdown source toggle
The editor SHALL let the user switch to a raw markdown source view and edit the document as plain markdown, with both views reflecting the same stored content.

#### Scenario: Edit markdown source
- **WHEN** the user switches a document to markdown source view, edits the text, and switches back
- **THEN** the rich view shows the edited content and the markdown source reflects the same text

#### Scenario: Invalid markdown remains editable
- **WHEN** the markdown source contains syntax the rich view cannot represent
- **THEN** the raw text is preserved and shown in source view without being dropped

### Requirement: No image uploads
The editor SHALL NOT include local image uploads in this change, and pasted or inserted image files MUST be ignored with a brief explanation.

#### Scenario: Pasting an image
- **WHEN** the user pastes an image file into the editor
- **THEN** no image is added and a message explains that images are not supported yet

### Requirement: Page tree
Each space SHALL provide a page tree in which pages have a title and can be created at the top level or as a child page, renamed, reordered among siblings, and deleted.

#### Scenario: Create a child page
- **WHEN** the user creates a child page under a page
- **THEN** the child page appears inside that page in the sidebar tree and the breadcrumb shows the full path

#### Scenario: Delete a page with descendants
- **WHEN** the user deletes a page that has child pages
- **THEN** the system warns that the page and its descendant pages will be removed and removes them only after confirmation

#### Scenario: Page title shown in tree
- **WHEN** the user changes a page's title
- **THEN** the new title is persisted and shown in the tree, breadcrumb, and search results

### Requirement: Notes capture list
Each space SHALL provide one flat notes list sorted newest or last-edited first, where pinned notes appear first and notes carry optional tags.

#### Scenario: New note enters edit immediately
- **WHEN** the user triggers "New note" from the Notes tab
- **THEN** a new note is created and the cursor is placed in its body without further clicks

#### Scenario: Title derived from first line
- **WHEN** a note has no explicit title
- **THEN** the list shows a preview derived from its first line of content, or an untitled placeholder when empty

#### Scenario: Pin and tag notes
- **WHEN** the user pins a note or adds a tag to it
- **THEN** pinned notes sort above unpinned notes and the note can be filtered by that tag

#### Scenario: Tag filter and text search
- **WHEN** the user selects a tag or types a search query in Notes
- **THEN** the list shows only notes in the active space matching the tag or the title/body text

### Requirement: Move documents between collections
The system SHALL let a note be moved to Pages and a page be moved to Notes, preserving its content.

#### Scenario: Promote a note to a page
- **WHEN** the user moves a note to Pages
- **THEN** the document becomes a page with its title taken from the note's title or first line, and it no longer appears in the notes list

#### Scenario: Demote a page to a note
- **WHEN** the user moves a page to Notes
- **THEN** the document becomes a note, leaves the page tree, and any child pages are promoted to the page's previous position in the tree

#### Scenario: Content is preserved on move
- **WHEN** a document is moved between collections
- **THEN** its markdown content, formatting, creation time, and tags are preserved
