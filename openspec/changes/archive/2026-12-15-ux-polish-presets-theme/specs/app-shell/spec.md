# Spec Delta

## ADDED Requirements

### Requirement: Theme selection
The app SHALL let users choose a theme preference of System, Light, or Dark from the top bar and app menu, SHALL persist the preference locally across reloads, and SHALL apply the resolved theme before first paint. System follows `prefers-color-scheme` and falls back to light when no preference is exposed.

#### Scenario: Switch to dark persists
- **WHEN** the user selects Dark
- **THEN** the dark theme applies immediately and a reload restores the dark theme before content paints

#### Scenario: System follows OS preference
- **WHEN** the theme preference is System and the operating system prefers dark or light
- **THEN** the app resolves to the matching dark or light theme and updates when the OS preference changes

#### Scenario: Default preference
- **WHEN** no theme preference has been stored
- **THEN** the app uses System, resolving to light when no OS preference is exposed

### Requirement: Sidebar space and tool orientation
The sidebar SHALL label the Spaces section with helper copy explaining that a space is a separate project with its own boards, pages, notes, and timer, and SHALL label the tools section with the active space's name. When the active space has a description, the sidebar SHALL show it.

#### Scenario: Sidebar explains spaces and tools
- **WHEN** the app shell renders with an active space
- **THEN** the sidebar shows the Spaces helper copy and a tools heading naming the active space

#### Scenario: Space description shown
- **WHEN** the active space has a description
- **THEN** the sidebar displays that description under the spaces list or active space context

### Requirement: First-run orientation hint
When the workspace has only the empty default space, the app SHALL show a dismissible, non-modal orientation hint explaining what a space is and offering an action to create a preset-backed space. Dismissing the hint SHALL persist and hide it on later launches, and the hint SHALL stop appearing once the user adds content or another space.

#### Scenario: Fresh workspace shows hint
- **WHEN** the user opens the app for the first time with only the empty Personal space
- **THEN** the orientation hint is visible and includes an action to create a new space

#### Scenario: Dismissal persists
- **WHEN** the user dismisses the orientation hint and reloads
- **THEN** the hint is not shown again

## MODIFIED Requirements

### Requirement: Visual theme tokens
The interface SHALL use a clean neutral white light theme with white surfaces and near-black text and a true neutral dark theme with near-black surfaces and off-white text, both implemented through shared design tokens with small corner radii, hairline borders, Lucide line icons, plain sentence-case labels, and restrained 120-160ms motion.

#### Scenario: Per-space accent applied
- **WHEN** a space has an accent color
- **THEN** the sidebar indicator, active tab emphasis, and timer ring use that accent while the rest of the interface keeps neutral tokens

#### Scenario: Dark tokens available
- **WHEN** the theme is switched to dark
- **THEN** surfaces, text, borders, and accents use the dark token values without component-specific overrides

#### Scenario: Light theme is neutral white
- **WHEN** the theme is light
- **THEN** page and card surfaces resolve to white with neutral borders and no warm grey cast
