"""GSASG Registry imaging gateway.

Runs inside the site's network. For every registry patient on the worklist it
asks the site PACS for spine radiographs in each follow-up window, retrieves
them, removes identifying information, holds back any image that may carry
burned-in identifying text, and writes the rest to an outbox for upload to
the registry. Medical record numbers and patient names never leave the site:
they are used only to query the PACS and are not written to the outbox.

    python gsasg_gateway.py --config gateway.json --worklist worklist.csv --out outbox

worklist.csv columns: case_id, mrn, surgery_date (YYYY-MM-DD), region (Cervical|Lumbar)
"""
from __future__ import annotations

import argparse, csv, datetime as dt, hashlib, hmac, json, os, re, shutil, subprocess, tempfile
from dataclasses import dataclass, field

import pydicom
from pydicom.dataset import Dataset
from pydicom.uid import generate_uid
from pynetdicom import AE, build_role, evt
from pynetdicom.sop_class import (
    StudyRootQueryRetrieveInformationModelFind as FIND,
    StudyRootQueryRetrieveInformationModelGet as GET,
    ComputedRadiographyImageStorage, DigitalXRayImageStorageForPresentation,
    DigitalXRayImageStorageForProcessing, SecondaryCaptureImageStorage,
)

XRAY_STORAGE = [ComputedRadiographyImageStorage, DigitalXRayImageStorageForPresentation,
                DigitalXRayImageStorageForProcessing, SecondaryCaptureImageStorage]

# Follow-up windows in days from surgery: (label, first day, last day)
WINDOWS = [
    ('pre', -180, 0), ('6w', 28, 70), ('3m', 71, 135), ('1y', 300, 450), ('2y', 640, 820),
    *[(f'{y}y', 365 * y - 90, 365 * y + 90) for y in range(3, 11)],
]
VIEW_WORDS = {'flexion': r'\bflex', 'extension': r'\bext(?!ernal)', 'neutral': r'\blat|neutral|\bnu?tr'}
REGION_WORDS = {'Cervical': r'c[-\s]?spine|cervical|\bneck\b', 'Lumbar': r'l[-\s]?spine|lumbar|lumbo'}

# Attributes removed outright (DICOM PS3.15 basic profile, the ones radiographs carry)
REMOVE = [
    'PatientName', 'PatientID', 'PatientBirthDate', 'PatientBirthTime', 'OtherPatientIDs',
    'OtherPatientNames', 'OtherPatientIDsSequence', 'PatientAddress', 'PatientTelephoneNumbers',
    'PatientMotherBirthName', 'MedicalRecordLocator', 'EthnicGroup', 'PatientComments',
    'IssuerOfPatientID', 'AccessionNumber', 'StudyID', 'ReferringPhysicianName',
    'ReferringPhysicianAddress', 'ReferringPhysicianTelephoneNumbers', 'PerformingPhysicianName',
    'NameOfPhysiciansReadingStudy', 'OperatorsName', 'PhysiciansOfRecord', 'RequestingPhysician',
    'InstitutionName', 'InstitutionAddress', 'InstitutionalDepartmentName', 'StationName',
    'DeviceSerialNumber', 'RequestAttributesSequence', 'ImageComments', 'AdmittingDiagnosesDescription',
    'StudyDate', 'SeriesDate', 'AcquisitionDate', 'ContentDate', 'StudyTime', 'SeriesTime',
    'AcquisitionTime', 'ContentTime', 'AcquisitionDateTime', 'InstanceCreationDate',
    'InstanceCreationTime', 'PerformedProcedureStepStartDate', 'PerformedProcedureStepStartTime',
    'PerformedProcedureStepID', 'ScheduledProcedureStepID', 'RequestedProcedureID',
    'FrameOfReferenceUID', 'IrradiationEventUID', 'StorageMediaFileSetUID',
]
UID_ATTRS = ['StudyInstanceUID', 'SeriesInstanceUID', 'SOPInstanceUID']
# Words that are expected on a radiograph and are not identifying
ALLOWED_TEXT = {'l', 'r', 'left', 'right', 'flex', 'flexion', 'ext', 'extension', 'lat', 'lateral',
                'neutral', 'ap', 'pa', 'upright', 'standing', 'erect', 'supine', 'c-spine', 'l-spine'}


@dataclass
class Config:
    pacs_host: str
    pacs_port: int
    pacs_aet: str
    local_aet: str = 'GSASG_GW'
    secret: str = ''                 # site secret for pseudonymous UIDs; never leaves the site
    modalities: list = field(default_factory=lambda: ['CR', 'DX'])
    ocr: bool = True

    @classmethod
    def load(cls, path):
        d = json.load(open(path))
        if not d.get('secret'):
            raise SystemExit('config: set a long random "secret" (kept at the site)')
        return cls(**d)


# ---------------------------------------------------------------- PACS queries
def _assoc(cfg: Config, contexts, roles=(), handlers=()):
    ae = AE(ae_title=cfg.local_aet)
    for c in contexts:
        ae.add_requested_context(c)
    a = ae.associate(cfg.pacs_host, cfg.pacs_port, ae_title=cfg.pacs_aet,
                     ext_neg=list(roles), evt_handlers=list(handlers))
    if not a.is_established:
        raise ConnectionError(f'PACS {cfg.pacs_aet}@{cfg.pacs_host}:{cfg.pacs_port} refused the association')
    return a


def find(cfg: Config, level: str, **keys) -> list[Dataset]:
    q = Dataset()
    q.QueryRetrieveLevel = level
    for k, v in keys.items():
        setattr(q, k, v)
    out = []
    a = _assoc(cfg, [FIND])
    try:
        for status, ident in a.send_c_find(q, FIND):
            if status and status.Status in (0xFF00, 0xFF01) and ident is not None:
                out.append(ident)
    finally:
        a.release()
    return out


def get_series(cfg: Config, study_uid: str, series_uid: str) -> list[Dataset]:
    got = []

    def on_store(event):
        ds = event.dataset
        ds.file_meta = event.file_meta
        got.append(ds)
        return 0x0000

    roles = [build_role(c, scp_role=True) for c in XRAY_STORAGE]
    a = _assoc(cfg, [GET, *XRAY_STORAGE], roles, [(evt.EVT_C_STORE, on_store)])
    try:
        q = Dataset()
        q.QueryRetrieveLevel = 'SERIES'
        q.StudyInstanceUID = study_uid
        q.SeriesInstanceUID = series_uid
        for status, _ in a.send_c_get(q, GET):
            pass
    finally:
        a.release()
    return got


# ---------------------------------------------------------------- selection
def _d(s: str) -> dt.date:
    return dt.datetime.strptime(s, '%Y%m%d').date()


def window_for(days: int):
    for label, lo, hi in WINDOWS:
        if lo <= days <= hi:
            return label
    return None


def classify_view(text: str):
    t = text.lower()
    for view, pat in VIEW_WORDS.items():
        if re.search(pat, t):
            return view
    return None


def is_spine_region(text: str, region: str) -> bool:
    return bool(re.search(REGION_WORDS.get(region, r'spine'), text.lower()))


# ---------------------------------------------------------------- de-identification
def pseudo_uid(secret: str, uid: str) -> str:
    """Same input UID always maps to the same new UID at this site, so series stay together
    across nightly runs, but the original cannot be recovered without the site secret."""
    return generate_uid(entropy_srcs=[secret, uid])


def age_at(birth: str, on: dt.date) -> str | None:
    try:
        b = _d(birth)
    except Exception:
        return None
    years = on.year - b.year - ((on.month, on.day) < (b.month, b.day))
    return f'{min(years, 90):03d}Y'   # HIPAA: ages over 89 reported as 90


def deidentify(ds: Dataset, case_id: str, timepoint: str, day: int, view: str | None, secret: str) -> Dataset:
    study_day = _d(ds.StudyDate) if ds.get('StudyDate') else None
    age = age_at(ds.get('PatientBirthDate', ''), study_day) if study_day else None
    for uid_attr in UID_ATTRS:
        if uid_attr in ds:
            setattr(ds, uid_attr, pseudo_uid(secret, getattr(ds, uid_attr)))
    if ds.file_meta is not None and 'SOPInstanceUID' in ds:
        ds.file_meta.MediaStorageSOPInstanceUID = ds.SOPInstanceUID
    for name in REMOVE:
        if name in ds:
            delattr(ds, name)
    ds.remove_private_tags()
    for tag in [t for t in ds.keys() if 0x6000 <= t.group <= 0x60FF]:   # overlays can hold annotations
        del ds[tag]
    ds.PatientName = case_id
    ds.PatientID = case_id
    if age:
        ds.PatientAge = age
    ds.PatientIdentityRemoved = 'YES'
    ds.DeidentificationMethod = 'GSASG gateway; PS3.15 basic; dates as days'
    ds.ClinicalTrialSponsorName = 'GSASG Registry'
    ds.ClinicalTrialProtocolID = 'GSASG-REG-OBS-001'
    ds.ClinicalTrialSubjectID = case_id
    ds.ClinicalTrialTimePointID = timepoint
    ds.ClinicalTrialTimePointDescription = f'day {day:+d} from surgery' + (f', {view}' if view else '')
    return ds


# ---------------------------------------------------------------- burned-in text
def to_png(ds: Dataset, path: str):
    import numpy as np
    from PIL import Image
    a = ds.pixel_array.astype('float32')
    lo, hi = float(a.min()), float(a.max())
    a = (a - lo) / max(1.0, hi - lo) * 255
    if ds.get('PhotometricInterpretation') == 'MONOCHROME1':
        a = 255 - a
    Image.fromarray(a.astype('uint8')).save(path)


def burned_in_text(ds: Dataset, names: list[str], use_ocr: bool) -> list[str]:
    """Reasons to hold the image for a person to check; empty means it can go."""
    why = []
    if str(ds.get('BurnedInAnnotation', '')).upper() == 'YES':
        why.append('image says it has burned-in annotation')
    if not use_ocr or not shutil.which('tesseract'):
        return why
    # Labels on radiographs are usually light text on a dark film: read the image as it is and
    # inverted, enlarged and thresholded, which Tesseract needs to see such text reliably.
    from PIL import Image, ImageOps
    txt = ''
    with tempfile.TemporaryDirectory() as tmp:
        p = os.path.join(tmp, 'f.png')
        to_png(ds, p)
        im = Image.open(p).convert('L')
        im = im.resize((im.width * 2, im.height * 2), Image.LANCZOS)
        for k, variant in enumerate([im, ImageOps.invert(im.point(lambda v: 255 if v > 200 else 0))]):
            q = os.path.join(tmp, f'v{k}.png')
            variant.save(q)
            txt += ' ' + subprocess.run(['tesseract', q, '-', '--psm', '11'], capture_output=True, text=True).stdout
    words = [w.strip('.,:;()[]').lower() for w in txt.split()]
    words = [w for w in words if len(w) >= 2 and w not in ALLOWED_TEXT]
    name_parts = {n.lower() for n in names if len(n) >= 2}
    for w in dict.fromkeys(words):
        if w in name_parts:
            why.append(f'patient name on image ("{w}")')
        elif re.fullmatch(r'\d{1,4}[/-]\d{1,2}[/-]\d{2,4}|\d{8}', w):
            why.append(f'date on image ("{w}")')
        elif re.fullmatch(r'[a-z]{0,3}\d{5,}', w):
            why.append(f'number that may be a record number ("{w}")')
    return why


# ---------------------------------------------------------------- the nightly run
def run(cfg: Config, worklist: str, out: str, today: dt.date | None = None) -> dict:
    today = today or dt.date.today()
    seen_path = os.path.join(out, '.seen.json')
    seen = set(json.load(open(seen_path))) if os.path.exists(seen_path) else set()
    manifest, held = [], []
    for row in csv.DictReader(open(worklist)):
        case, mrn, region = row['case_id'], row['mrn'], row.get('region', 'Cervical')
        surgery = dt.date.fromisoformat(row['surgery_date'])
        lo = surgery + dt.timedelta(days=WINDOWS[0][1])
        hi = min(today, surgery + dt.timedelta(days=WINDOWS[-1][2]))
        studies = find(cfg, 'STUDY', PatientID=mrn, StudyDate=f'{lo:%Y%m%d}-{hi:%Y%m%d}',
                       StudyInstanceUID='', StudyDescription='', ModalitiesInStudy='', PatientName='')
        for st in studies:
            day = (_d(st.StudyDate) - surgery).days if st.get('StudyDate') else None
            tp = window_for(day) if day is not None else None
            if not tp:
                continue
            for se in find(cfg, 'SERIES', StudyInstanceUID=st.StudyInstanceUID, SeriesInstanceUID='',
                           Modality='', SeriesDescription='', BodyPartExamined=''):
                desc = ' '.join(str(x) for x in (st.get('StudyDescription', ''), se.get('SeriesDescription', ''),
                                                 se.get('BodyPartExamined', '')))
                if se.get('Modality') not in cfg.modalities or not is_spine_region(desc, region):
                    continue
                key = hashlib.sha256((cfg.secret + se.SeriesInstanceUID).encode()).hexdigest()
                if key in seen:
                    continue
                view = classify_view(str(se.get('SeriesDescription', '')))
                names = re.split(r'[\^\s,]+', str(st.get('PatientName', '')))
                for i, ds in enumerate(get_series(cfg, st.StudyInstanceUID, se.SeriesInstanceUID)):
                    why = burned_in_text(ds, names, cfg.ocr)
                    ds = deidentify(ds, case, tp, day, view, cfg.secret)
                    folder = os.path.join(out, 'held' if why else 'ready', case, tp)
                    os.makedirs(folder, exist_ok=True)
                    path = os.path.join(folder, f'{view or "image"}_{i + 1}.dcm')
                    ds.save_as(path, enforce_file_format=True)
                    entry = {'case_id': case, 'timepoint': tp, 'day_from_surgery': day, 'view': view,
                             'file': os.path.relpath(path, out)}
                    (held if why else manifest).append({**entry, **({'reasons': why} if why else {})})
                seen.add(key)
    os.makedirs(out, exist_ok=True)
    json.dump(sorted(seen), open(seen_path, 'w'))
    result = {'run_at': today.isoformat(), 'ready': manifest, 'held_for_review': held}
    # manifest.json keeps everything fetched so far; each run adds to it
    mpath = os.path.join(out, 'manifest.json')
    allm = json.load(open(mpath)) if os.path.exists(mpath) else {'ready': [], 'held_for_review': [], 'runs': []}
    allm['ready'] += manifest
    allm['held_for_review'] += held
    allm['runs'].append({'run_at': result['run_at'], 'ready': len(manifest), 'held_for_review': len(held)})
    json.dump(allm, open(mpath, 'w'), indent=2)
    return result


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--config', required=True)
    ap.add_argument('--worklist', required=True)
    ap.add_argument('--out', required=True)
    a = ap.parse_args()
    r = run(Config.load(a.config), a.worklist, a.out)
    print(f"{len(r['ready'])} images ready, {len(r['held_for_review'])} held for review")


if __name__ == '__main__':
    main()
