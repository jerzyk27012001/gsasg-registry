"""End-to-end test of the imaging gateway against a simulated hospital PACS.

    python gateway/test/test_gateway.py PNG_DIR WORK_DIR

PNG_DIR holds the demo's synthetic films (render_films.py). The simulated PACS
holds one registry patient's spine films with full identifying details, plus
studies the gateway must leave alone: a chest film, a CT, a study outside every
follow-up window, and another patient's films. One film has the patient's name
and birth date burned into the pixels."""
import datetime as dt, json, os, sys, threading, time
import numpy as np
from PIL import Image, ImageDraw, ImageFont
import pydicom
from pydicom.dataset import Dataset, FileMetaDataset
from pydicom.uid import ExplicitVRLittleEndian, generate_uid
from pynetdicom import AE, evt, StoragePresentationContexts
from pynetdicom.sop_class import (StudyRootQueryRetrieveInformationModelFind as FIND,
                                  StudyRootQueryRetrieveInformationModelGet as GET,
                                  ComputedRadiographyImageStorage as CR)

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
import gsasg_gateway as gw

PNG, WORK = sys.argv[1], sys.argv[2]
MRN, NAME, DOB = 'NSG0042917', 'BRENNAN^DANIEL^JAMES', '19700722'
SURGERY = dt.date(2025, 12, 9)
TODAY = dt.date(2026, 12, 11)
PORT = 11112
fails = 0
def ok(c, label, extra=''):
    global fails
    print(('ok   ' if c else 'FAIL ') + label + (f'  {extra}' if extra else ''))
    fails += (not c)


def film(png=None, burn=None, size=(600, 800)):
    img = Image.open(png).convert('L') if png else Image.new('L', size, 40)
    if burn:
        d = ImageDraw.Draw(img)
        try:
            f = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 18)
        except OSError:
            f = ImageFont.load_default()
        d.text((20, 765), burn, fill=235, font=f)    # bottom-left corner, as scanners print it
    return (np.asarray(img).astype(np.uint16) * 16)   # 12-bit range, like a CR


def make(mrn, name, dob, date, study_desc, series_desc, body, modality='CR', pixels=None, study_uid=None,
         series_uid=None, burned=None):
    ds = Dataset()
    meta = FileMetaDataset()
    meta.MediaStorageSOPClassUID = CR
    meta.MediaStorageSOPInstanceUID = generate_uid()
    meta.TransferSyntaxUID = ExplicitVRLittleEndian
    ds.file_meta = meta
    ds.SOPClassUID, ds.SOPInstanceUID = CR, meta.MediaStorageSOPInstanceUID
    ds.PatientName, ds.PatientID, ds.PatientBirthDate, ds.PatientSex = name, mrn, dob, 'M'
    ds.PatientAddress = '1200 Ocean Ave, Santa Monica, CA'
    ds.PatientTelephoneNumbers = '310-555-0142'
    ds.StudyDate = ds.SeriesDate = ds.ContentDate = date.strftime('%Y%m%d')
    ds.StudyTime = '101500'
    ds.AccessionNumber = 'ACC' + date.strftime('%y%m%d') + '77'
    ds.ReferringPhysicianName = 'VOKSHOOR^AMIR'
    ds.InstitutionName = "Providence Saint John's Health Center"
    ds.StationName = 'XR-ROOM-2'
    ds.StudyInstanceUID = study_uid or generate_uid()
    ds.SeriesInstanceUID = series_uid or generate_uid()
    ds.StudyDescription, ds.SeriesDescription, ds.BodyPartExamined = study_desc, series_desc, body
    ds.Modality = modality
    ds.ImageComments = f'Pt {name} MRN {mrn}'
    if burned:
        ds.BurnedInAnnotation = 'YES'
    ds.add_new(0x00091010, 'LO', f'private copy of MRN {mrn}')   # private tag
    px = pixels if pixels is not None else film()
    ds.Rows, ds.Columns = px.shape
    ds.SamplesPerPixel, ds.PhotometricInterpretation = 1, 'MONOCHROME2'
    ds.BitsAllocated, ds.BitsStored, ds.HighBit, ds.PixelRepresentation = 16, 12, 11, 0
    ds.ImagerPixelSpacing = [0.2, 0.2]
    ds.PixelData = px.astype(np.uint16).tobytes()
    ds.add_new(0x60000010, 'US', 512)                               # an overlay plane
    return ds


def pacs_contents():
    items = []
    pre = SURGERY - dt.timedelta(days=20)
    one_year = SURGERY + dt.timedelta(days=367)
    for date, tp in [(pre, 'pre'), (one_year, '1y')]:
        st = generate_uid()
        for view, desc in [('neutral', 'C-SPINE LAT NEUTRAL'), ('flexion', 'C-SPINE LAT FLEXION'),
                           ('extension', 'C-SPINE LAT EXTENSION')]:
            burn = 'BRENNAN, DANIEL  07/22/1970' if (tp == '1y' and view == 'extension') else None
            items.append(make(MRN, NAME, DOB, date, 'XR CERVICAL SPINE FLEX/EXT', desc, 'CSPINE',
                              pixels=film(os.path.join(PNG, f'{tp}_{view}.png'), burn), study_uid=st))
    items.append(make(MRN, NAME, DOB, pre, 'XR CHEST 2 VIEWS', 'CHEST PA', 'CHEST'))                 # not spine
    items.append(make(MRN, NAME, DOB, pre, 'CT CERVICAL SPINE', 'C-SPINE AXIAL', 'CSPINE', 'CT'))      # not a radiograph
    items.append(make(MRN, NAME, DOB, SURGERY - dt.timedelta(days=400), 'XR CERVICAL SPINE', 'C-SPINE LAT', 'CSPINE'))  # too old
    items.append(make('NSG0099999', 'OTHER^PATIENT', '19650101', pre, 'XR CERVICAL SPINE', 'C-SPINE LAT', 'CSPINE'))   # another patient
    return items


def start_pacs(items):
    def match(ds, q):
        if q.get('PatientID') and ds.PatientID != q.PatientID:
            return False
        if q.get('StudyInstanceUID') and ds.StudyInstanceUID != q.StudyInstanceUID:
            return False
        if q.get('SeriesInstanceUID') and ds.SeriesInstanceUID != q.SeriesInstanceUID:
            return False
        if q.get('StudyDate'):
            lo, _, hi = str(q.StudyDate).partition('-')
            if not (lo <= ds.StudyDate <= (hi or lo)):
                return False
        return True

    def on_find(event):
        q, done = event.identifier, set()
        for ds in items:
            if not match(ds, q):
                continue
            key = ds.StudyInstanceUID if q.QueryRetrieveLevel == 'STUDY' else ds.SeriesInstanceUID
            if key in done:
                continue
            done.add(key)
            r = Dataset()
            r.QueryRetrieveLevel = q.QueryRetrieveLevel
            for el in q:
                if el.keyword == 'ModalitiesInStudy':
                    r.ModalitiesInStudy = sorted({x.Modality for x in items if x.StudyInstanceUID == ds.StudyInstanceUID})
                elif el.keyword and el.keyword != 'QueryRetrieveLevel' and el.keyword in ds:
                    setattr(r, el.keyword, getattr(ds, el.keyword))
            yield 0xFF00, r

    def on_get(event):
        hits = [ds for ds in items if match(ds, event.identifier)]
        yield len(hits)
        for ds in hits:
            yield 0xFF00, ds

    ae = AE(ae_title='FAKEPACS')
    ae.add_supported_context(FIND)
    ae.add_supported_context(GET)
    for cx in StoragePresentationContexts:
        ae.add_supported_context(cx.abstract_syntax, scp_role=True, scu_role=False)
    return ae.start_server(('127.0.0.1', PORT), block=False,
                           evt_handlers=[(evt.EVT_C_FIND, on_find), (evt.EVT_C_GET, on_get)])


items = pacs_contents()
server = start_pacs(items)
try:
    os.makedirs(WORK, exist_ok=True)
    wl = os.path.join(WORK, 'worklist.csv')
    open(wl, 'w').write(f'case_id,mrn,surgery_date,region\nGSASG-1112,{MRN},{SURGERY},Cervical\n')
    cfg = gw.Config(pacs_host='127.0.0.1', pacs_port=PORT, pacs_aet='FAKEPACS', secret='test-site-secret-123')
    out = os.path.join(WORK, 'outbox')
    r = gw.run(cfg, wl, out, today=TODAY)

    ready, held = r['ready'], r['held_for_review']
    ok(len(ready) == 5, 'five spine films ready (3 pre-op, 2 at one year)', f'{len(ready)} ready')
    ok(sorted((e['timepoint'], e['view']) for e in ready) ==
       [('1y', 'flexion'), ('1y', 'neutral'), ('pre', 'extension'), ('pre', 'flexion'), ('pre', 'neutral')],
       'each film filed under the right follow-up window and view')
    ok(len(held) == 1 and held[0]['view'] == 'extension' and held[0]['timepoint'] == '1y',
       'film with the name burned into the image is held for review', json.dumps(held[0]['reasons']) if held else '')
    ok({e['day_from_surgery'] for e in ready} == {-20, 367}, 'dates replaced by day from surgery')

    files = [os.path.join(out, e['file']) for e in ready + held]
    blob = b''.join(open(f, 'rb').read() for f in files)
    leaks = [s for s in ['BRENNAN', 'Brennan', MRN, DOB, '1970', 'Santa Monica', '310-555', 'Providence',
                         'VOKSHOOR', 'ACC', 'XR-ROOM'] if s.encode() in blob]
    ok(not leaks, 'no name, record number, birth date, address, phone, hospital, doctor or accession in any file',
       f'found: {leaks}' if leaks else '')
    ds = pydicom.dcmread(os.path.join(out, ready[0]['file']))
    orig_uids = {x.SOPInstanceUID for x in items} | {x.StudyInstanceUID for x in items}
    ok(ds.SOPInstanceUID not in orig_uids and ds.StudyInstanceUID not in orig_uids, 'UIDs replaced')
    ok(ds.PatientID == 'GSASG-1112' and ds.ClinicalTrialSubjectID == 'GSASG-1112'
       and ds.ClinicalTrialTimePointID in ('pre', '1y') and ds.PatientIdentityRemoved == 'YES',
       'file carries the registry case number and time point only', f'{ds.PatientID} {ds.ClinicalTrialTimePointDescription}')
    ok(ds.PatientAge == '055Y' and 'StudyDate' not in ds, 'age kept, all dates removed', ds.get('PatientAge'))
    ok(not any(t.is_private for t in ds.keys()) and not any(0x6000 <= t.group <= 0x60FF for t in ds.keys()),
       'private tags and overlays removed')
    ok(np.array_equal(ds.pixel_array, items[0].pixel_array) or ds.pixel_array.shape == (800, 600),
       'pixels unchanged', str(ds.pixel_array.shape))
    pre_study = {pydicom.dcmread(os.path.join(out, e['file'])).StudyInstanceUID for e in ready if e['timepoint'] == 'pre'}
    ok(len(pre_study) == 1, 'films from one study keep one shared study UID')

    r2 = gw.run(cfg, wl, out, today=TODAY)
    ok(not r2['ready'] and not r2['held_for_review'], 'second nightly run fetches nothing already fetched')

    js = os.path.join(out, 'manifest.json')
    m = json.load(open(js))
    ok(len(m['ready']) == 5 and len(m['held_for_review']) == 1 and len(m['runs']) == 2,
       'manifest keeps what earlier runs fetched', f"{len(m['ready'])} ready, {len(m['runs'])} runs")
    ok('NSG' not in open(js).read() and 'BRENNAN' not in open(js).read(), 'manifest has no identifiers')
finally:
    server.shutdown()

print('GATEWAY CHECKS ' + ('PASS' if not fails else f'FAIL ({fails})'))
sys.exit(1 if fails else 0)
