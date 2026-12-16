# Spec Delta

## Purpose

Makes sure that no change, whether made in the content editor or by hand, can put broken or rule-breaking content on
the live guide: every change is checked before it is published, and a failed check keeps the previous version online.

## ADDED Requirements

### Requirement: Check before publishing
Every change pushed to the live branch SHALL be checked with the project's content checker before it is published; if the check finds an error, the change SHALL NOT go live and the previous version SHALL stay online.

#### Scenario: Broken content
- **WHEN** a change makes `content.json` invalid or points to a file that does not exist
- **THEN** publishing stops, the live guide keeps the previous version, and the hosting dashboard shows the checker's error

#### Scenario: Good content
- **WHEN** a change passes the check
- **THEN** it is published as before, within a few minutes

### Requirement: Printed QR sign ids protected
The check SHALL fail if a bee whose QR sign has been printed is missing or has a different id or hive number.

#### Scenario: Bee id changed by hand
- **WHEN** someone renames the id `itama` in `content.json`
- **THEN** the check fails and says that the printed QR sign for hive 1 would stop working

### Requirement: Health-claim warning
The check SHALL warn, without blocking, when a product, honey or story text contains words that suggest a health claim (for example cure, heal, treat, diabetes, obat, menyembuhkan, 治疗).

#### Scenario: Claim in a description
- **WHEN** a product description says the honey "heals wounds"
- **THEN** the checker prints a warning naming the product and the word, and publishing continues

### Requirement: Translation warning
The check SHALL warn, without blocking, when a visitor-facing text has English but no Indonesian or Chinese.

#### Scenario: New product in English only
- **WHEN** a new product is saved with only English texts
- **THEN** the checker warns which texts lack Indonesian or Chinese

### Requirement: Editor forms match the content
The check SHALL fail when the editor's form definition no longer matches the content structure (for example a new interface text missing from the forms).

#### Scenario: New text added in code
- **WHEN** a developer adds a new interface text to `content.json` but does not update the editor forms
- **THEN** the check fails and says how to update the forms
