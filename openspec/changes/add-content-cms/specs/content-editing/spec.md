# Spec Delta

## Purpose

Lets the farm team add and change the guide's content (shop products, bees and their stories, farm info and texts in
three languages) through forms in a browser, without editing files or code, with every change kept as a restorable version.

## ADDED Requirements

### Requirement: Editor page
The system SHALL provide a content editor at `<site>/cms/` that shows the guide's content as forms grouped into sections:
Shop products, Bees and stories, Farm and contact, FAQ, About our honey, Our story, Ranks, Tour, Interface texts.

#### Scenario: Open the editor
- **WHEN** a signed-in editor opens `<site>/cms/`
- **THEN** the editor shows the sections listed above, filled with the current live content

#### Scenario: Visitor guide unaffected
- **WHEN** a visitor uses the guide
- **THEN** the guide never links to `/cms/` and does not download or save any editor file for offline use

### Requirement: Three-language text fields
Every visitor-facing text in the editor SHALL have separate English, Indonesian and Chinese fields; English SHALL be required and the other two optional (the guide falls back to English).

#### Scenario: Missing English
- **WHEN** an editor tries to save a text whose English field is empty
- **THEN** the editor refuses to save and points to the empty field

#### Scenario: Missing translation
- **WHEN** an editor saves a text with only English filled in
- **THEN** the save succeeds and the guide shows the English text in all languages

### Requirement: Edit shop products
Editors SHALL be able to add, edit, reorder and remove shop products, each with group (Our honey / More from the farm), name, size, price, description and photo.

#### Scenario: Change a price
- **WHEN** an editor changes a product's price and saves
- **THEN** within a few minutes the live shop shows the new price

#### Scenario: Add a product
- **WHEN** an editor adds a product with a new id, name, price and photo and saves
- **THEN** the product appears in its group in the live shop and in the Bees & shop switches

#### Scenario: Empty price
- **WHEN** a product is saved with an empty price
- **THEN** the shop shows "Ask at reception" for it

### Requirement: Edit bees and story pages
Editors SHALL be able to edit each bee's names, safety label, product link, main photo, character animation and story pages (title, tag, text, page photo, voice file per language), and add, remove or reorder story pages.

#### Scenario: Fix a story text
- **WHEN** an editor changes the Indonesian text of a story page and saves
- **THEN** the live story page shows the new Indonesian text and the other languages are unchanged

#### Scenario: Add a voice recording
- **WHEN** an editor uploads an MP3 file as the Chinese voice of a story page and saves
- **THEN** that page in the live guide has a Listen button in Chinese that plays the file

### Requirement: Protected bee identity
The id and hive number of a bee whose QR sign is printed SHALL NOT reach the live guide changed; the editor SHALL warn against changing them and the publish check SHALL block such a change.

#### Scenario: Existing id changed
- **WHEN** an editor changes the hive number of Itama and saves
- **THEN** publishing stops with a message that the printed QR sign for hive 1 would stop working, and the live guide keeps the previous version

### Requirement: Add a bee species
Editors SHALL be able to add a new bee with its own id, hive number, names, safety label and story pages; the new bee SHALL get its own QR sign on the posters page, and bees SHALL NOT be deletable in the editor (hiding uses the staff switch).

#### Scenario: New species
- **WHEN** an editor adds a bee with id `tetragonula-x`, hive 8, names and one story page, and saves
- **THEN** the live guide shows 8 bees (passport, counts, badge), `#/bee/tetragonula-x?from=qr` opens its story and gives a stamp, and the QR posters page has a poster for hive 8

#### Scenario: Reminder to print
- **WHEN** a bee that is not yet in the printed-sign list is published
- **THEN** the checker shows a warning (not an error) to print its QR sign and add it to the printed-sign list

### Requirement: Photo uploads stay small
Photos uploaded through the editor SHALL be converted to WebP and resized to at most 800 px wide before they are saved; voice uploads SHALL be refused above 500 KB; a saved photo above 150 KB SHALL produce a checker warning. Animations SHALL NOT be converted.

#### Scenario: Large phone photo
- **WHEN** an editor uploads a 4 MB JPEG from a phone
- **THEN** the saved file is a WebP at most 800 px wide

### Requirement: Photo credit and licence
A bee's main photo SHALL NOT be saved without a credit and a licence; a story page's own photo without them SHALL NOT be published. Pages that reuse the bee's main photo and shop product photos (the farm's own) are exempt.

#### Scenario: Missing licence on a bee photo
- **WHEN** an editor adds a bee's main photo but leaves the licence empty
- **THEN** the editor refuses to save and asks for the licence

#### Scenario: Missing licence on a story photo
- **WHEN** an editor saves a story page with its own photo but no licence
- **THEN** the publish check fails with a message naming the page, and the live guide keeps the previous version

### Requirement: Versioned saves
Each save SHALL be recorded as a separate version with the editor's name and time, and any earlier version SHALL be restorable.

#### Scenario: Undo a mistake
- **WHEN** an editor saved a wrong price yesterday
- **THEN** a maintainer can restore yesterday's version and the guide shows the old price again

### Requirement: Rules shown where they apply
The editor SHALL show short hints next to the fields they concern: honey texts (taste and texture only, no health claims), bee texts (first person, 2-3 short sentences), photos (free licence only).

#### Scenario: Honey hint
- **WHEN** an editor opens a product description or a honey story page
- **THEN** a hint under the field says to describe taste and texture only, with no health claims
