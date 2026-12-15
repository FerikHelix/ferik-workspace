# pomodoro-timer Specification

## Purpose

The Pomodoro timer provides per-space focus and break intervals that stay accurate offline across reloads and background tabs, with one globally visible running timer and a per-space session history.

## Requirements

### Requirement: Per-space timer settings
Each space SHALL have its own focus duration, short break duration, long break duration, and number of focus sessions before a long break, with defaults of 25, 5, 15, and 4 minutes/sessions respectively.

#### Scenario: Change a space's durations
- **WHEN** the user edits the focus duration for space A and saves
- **THEN** space A uses the new duration for future focus sessions and space B's settings are unchanged

#### Scenario: Invalid duration rejected
- **WHEN** the user enters a non-positive or non-numeric duration
- **THEN** the system rejects the value and keeps the previous setting

### Requirement: Timer controls
The Timer tab SHALL let the user start a focus or break session, pause and resume it, stop it, and reset it.

#### Scenario: Start and pause a focus session
- **WHEN** the user starts a focus session and later pauses it
- **THEN** the remaining time stops decreasing and stays fixed until the user resumes

#### Scenario: Stop discards an active run
- **WHEN** the user stops a running session
- **THEN** the run ends without being recorded as a completed session and the timer returns to idle

### Requirement: Wall-clock accuracy
A running timer SHALL be driven by persisted wall-clock deadlines so that elapsed time remains correct across tab throttling, sleep, reloads, and closing and reopening the app.

#### Scenario: Reload while running
- **WHEN** the user reloads the app with 12 minutes left on a focus session
- **THEN** the timer shows the focus session still running with the correctly decreased remaining time

#### Scenario: Time elapsed while app was closed
- **WHEN** the app is reopened after a session's deadline has already passed
- **THEN** the session is treated as completed at its deadline time and the timer is shown in its post-completion state

### Requirement: Single global running timer
The system SHALL allow at most one running timer across all spaces, SHALL keep it running when the user switches tools or spaces, and SHALL show its remaining time and owning space in a top-bar indicator visible from every space and tool.

#### Scenario: Timer visible in another space
- **WHEN** a timer started in space A is running and the user switches to space B
- **THEN** the top-bar indicator shows the remaining time and identifies space A as its owner

#### Scenario: Starting a second timer requires confirmation
- **WHEN** a timer is running and the user attempts to start another session
- **THEN** the system asks the user to confirm stopping the running timer before the new session starts

### Requirement: Phase completion
When a session reaches its deadline, the system SHALL mark it complete, record it in the owning space's log, notify the user with an in-app message and, when permission is granted, a browser notification and an audible cue, and SHALL wait for the user to start the next phase rather than auto-starting it.

#### Scenario: Focus session completes
- **WHEN** a focus session's deadline is reached while the app is open
- **THEN** the session is marked complete, recorded in the log, the user is notified, and the next suggested phase is a break

#### Scenario: Long break after configured rounds
- **WHEN** the configured number of focus sessions for a space has completed since the last long break
- **THEN** the next suggested break is a long break and the round count resets after it completes

#### Scenario: Notification permission denied
- **WHEN** the browser has not granted notification permission
- **THEN** completion is still communicated through the in-app message and audible cue

### Requirement: Session log
Each space SHALL keep a log of completed focus and break sessions with their kind, start and end times, and SHALL show that log in the Timer tab.

#### Scenario: Completed session appears in log
- **WHEN** a focus session completes in space A
- **THEN** the Timer tab for space A lists it with its kind and times, and space B's log does not include it
