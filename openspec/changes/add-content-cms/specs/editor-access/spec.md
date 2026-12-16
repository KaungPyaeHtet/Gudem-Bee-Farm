# Spec Delta

## Purpose

Controls who can open and save in the content editor: editors sign in with their own GitHub account, and only people
the repository owner has added can change the guide.

## ADDED Requirements

### Requirement: Sign in with GitHub
The editor SHALL require signing in with a GitHub account before showing or saving any content.

#### Scenario: Not signed in
- **WHEN** someone opens `<site>/cms/` without being signed in
- **THEN** they see only a "Sign in with GitHub" button

#### Scenario: Sign in
- **WHEN** an editor taps "Sign in with GitHub" and approves on GitHub
- **THEN** they return to the editor, signed in, without typing any code or token

### Requirement: Only repository collaborators can save
Saving SHALL only work for GitHub accounts that have write access to the guide's repository.

#### Scenario: Stranger signs in
- **WHEN** a GitHub user without write access signs in and tries to save
- **THEN** the save is refused and the live guide is unchanged

#### Scenario: Remove an editor
- **WHEN** the owner removes a student from the repository
- **THEN** that student can no longer save, even if they were signed in before

### Requirement: No secrets in the site files
The GitHub sign-in secret SHALL be stored only in the hosting provider's environment settings, never in the repository or in files served to browsers.

#### Scenario: Inspect site files
- **WHEN** anyone downloads the editor's files or the repository
- **THEN** they contain no sign-in secret

### Requirement: Sign-in failure is explained
If sign-in cannot complete (setup missing, access denied, network), the editor SHALL show a short message saying what to do.

#### Scenario: Sign-in not set up
- **WHEN** the sign-in settings are missing on the hosting provider
- **THEN** the sign-in page says that sign-in is not set up yet and names the README section that explains it
