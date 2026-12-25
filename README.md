# APX Codeplug Studio

Edit Motorola APX codeplug XML in your browser: https://megahertzok.github.io/apx-codeplug-studio/

Export your codeplug to XML in CPS, open it here, make changes, and import only what changed. Files are read in the browser and never uploaded. There is no server and no account.

Independent project. Not made, approved or supported by Motorola Solutions. Work on a copy of your codeplug, and only program radios and systems you are authorized to use.

## What it does

- **Your export is the baseline.** Every edit is tracked against it, with full undo.
- **Editor** for every record type in the file. Fields CPS would grey out are greyed out, with the reason.
- **The CPS configuration tree,** in the same order as CPS, so everything is where you expect it. Choices and limits come from CPS help. Wording that has not been seen in a real export is marked.
- **One scrolling page per section,** like CPS, with buttons that jump to each part.
- **Hex and decimal together** on system, WACN, NAC, talkgroup, unit and key IDs. Type in either one. In tables, put `0x` in front to enter hex. The file keeps the format CPS uses.
- **Capacity** shows how full the radio is, how much room is left, and where each limit comes from.
- **Find a setting** searches every field in the file by name or by what it does.
- **Your radios:** if you agree, the browser keeps the codeplugs you open, named from the codeplug alias, with your edits. You can rename or forget them. Nothing is saved until you say yes.
- **Tables** with fill down, fill up, series, find and replace, drag to fill, and copy and paste with Excel.
- **Zones:** *Fill sequence* continues down a personality's own list. Drag channels to reorder them, onto another zone, or in from a personality. Scan lists, geofences and buttons keep pointing at the right channel.
- **Build from RadioReference:** drop in a state's CSV. The app works out the state, and you choose counties on a map, categories and departments. It makes a zone, personalities, a scan list, a geofence and a zone change action for each county. Works on a new codeplug or the open one. Radio models, bands and options come from FLASHlab's table.
- **Descriptions on hover** for every setting, option and section. They are short summaries written for this project. If you load your own CPS help file, its text shows too.
- **RadioReference** CSV import for conventional frequencies, talkgroups and trunked sites, any state.
- **Packs:** NIFOG interoperability channels and NOAA weather radio, fitted to the radio's bands.
- **Geofence builder:** county borders for every state, drawing, shared border editing, merging, KML and KMZ, and a test drive.
- **Radio page:** model lookup and FLASHcode reader. Missing options stay visible but greyed. Using one adds it to an upgrade list you can send to Motorola or a dealer. The app does not generate FLASHcodes.
- **Checks** for broken links, duplicate names, lengths, scan limits, bands, and settings CPS is known to reset.
- **Guided walkthrough** in 18 steps.

## Getting it into CPS without duplicates

CPS overwrites a record when its name matches and adds one when it does not. A zone's number is part of its name, so moving a zone creates a second copy unless the old one is deleted.

1. Use **Changes only** on the Export page. It holds just the records that differ.
2. Follow the list on that page. It names any old zones and records to delete.
3. Load your system keys before importing, or CPS skips protected trunking fields.
4. Export again from CPS and drop that file on **Compare after import**. It shows anything dropped, changed or doubled.

CPS refuses an XML import while any zone has Clone Enable on.

## About the help text

Descriptions, choices and limits are based on the help file from **CPS version 40**. Features added after that version may be missing or not work here. Credit for the help content goes to Motorola Solutions. The short descriptions are rewritten in this project's own words, so check CPS when it matters.

If you have the CPS help folder, choose its `index.html` on the Overview page. It is kept in your browser. This repository contains none of Motorola's help text.

## Moving to another radio

**Move to another radio** fits a codeplug to a different model, such as an APX 8000 to an APX NEXT XN. Copying between models in CPS can leave invalid fields behind. This avoids them in two ways.

- Give it an XML export of the new radio, with every section ticked. Your values are poured into the fields that radio really has, so a field it lacks is never sent.
- Values outside the new model's limits are corrected, and each change is listed. The limits come from CPS version 40 help.

You choose what to bring and whether the new radio keeps the old radio's IDs. Encryption keys never move, because CPS hides them. You also get a checklist for before, during and after the import. Without the new radio's export it still works, but only from the known limits.

## Getting CSV files from RadioReference

You need a RadioReference account, with Premium if the links do not work for you.

- **Conventional:** open your state or county in the database, go to its Downloads page, and choose "Download CSV File of All Identified Frequencies".
- **Trunked:** open the system, go to its Downloads page, and choose "Download CSV File of All Talkgroups" or "Download CSV File of All Sites and Frequencies".

If you cannot find the Downloads page, add `/download` to the end of the page address. Do not open and save the files in Excel first.

## Running it yourself

No build step. `python3 -m http.server 8000`, then open http://localhost:8000. Tests: `node --test tests/core.test.mjs`.

## Known limits

- Channel limits come from Motorola data sheets, and some sheets disagree with each other. If yours is different, read Maximum Channels in CPS and enter it on the radio page. There is also a total memory limit that Motorola does not publish.
- Other limits come from CPS help where it states them. A few, such as 625 channels in a zone, are reported by users and marked that way.
- CPS help does not say which fence wins when two overlap, or whether import clears old rows inside a changed zone.
- NIFOG data is version 2.01. Check the current guide before relying on it.

Data and code from others is listed in [THIRD_PARTY.md](THIRD_PARTY.md).
