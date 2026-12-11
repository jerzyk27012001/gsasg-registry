# GSASG imaging gateway

Pulls registry patients' spine radiographs from a site's PACS, removes identifying
information, and hands them to the registry. Runs inside the site's network; medical
record numbers and names are used only to query the PACS and never leave the site.

## What it does each night

1. Reads the worklist: registry case number, MRN, date of surgery, region.
2. Asks the PACS (DICOM C-FIND) for each patient's studies from 180 days before surgery
   to 10 years after.
3. Keeps radiographs (CR, DX) of the right region that fall in a follow-up window
   (pre-op, 6 weeks, 3 months, 1 year, 2 years, then yearly), and labels each as
   neutral, flexion or extension from the series description.
4. Retrieves them (DICOM C-GET).
5. De-identifies: removes names, IDs, birth date, address, phone, accession number,
   physicians, institution, station, all dates and times, private tags and overlays;
   replaces UIDs with site-keyed pseudonyms; writes the registry case number, time
   point and day from surgery into the DICOM clinical-trial attributes; keeps age
   (capped at 90), sex, pixel spacing and the image itself.
6. Checks for burned-in text: an image is held for a person to review if it says it has
   burned-in annotation, or if text read from the pixels matches the patient's name, a
   date, or something that looks like a record number.
7. Writes ready images to `outbox/ready/<case>/<time point>/` and held ones to
   `outbox/held/`, with `manifest.json`. Remembers what it fetched, so the next run
   fetches only new films.

Uploading the ready folder to the registry happens only once the registry runs on
HIPAA-covered hosting under a business associate agreement.

## What the site's IT team does

- A small Linux or Windows machine (or VM) inside the network with Python 3.10+ and
  Tesseract OCR.
- Register the gateway as a DICOM node on the PACS: AE title `GSASG_GW`, allowed to
  query (C-FIND) and retrieve (C-GET) radiographs. No inbound port is needed for C-GET.
- Fill in `gateway.json` (copy `gateway.example.json`) with the PACS host, port and AE
  title, and a long random secret that stays on this machine.
- Schedule `python gsasg_gateway.py --config gateway.json --worklist worklist.csv --out outbox`
  nightly.

## Test

`python test/render_films.py ../dist/app.html /tmp/gw/png` then
`python test/test_gateway.py /tmp/gw/png /tmp/gw/work` runs the gateway against a
simulated PACS holding a registry patient's films and studies it must leave alone.
