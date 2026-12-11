/* ========================= DATA MODEL ========================= */
function renderModel(){
  const schema = `<b>patient</b>        id · demographics · comorbidity · smoking · prior_index_surgery
<b>episode</b>        patient_id · diagnosis (ICD-10) · region · consent_version · site · surgeon
<b>procedure</b>      episode_id · date · approach · operative_time · blood_loss · <em>revision_of</em>
  └ <b>level_treatment</b>   procedure_id · <em>level</em> (C2-C3 … L5-S1) · <em>treatment</em>
                      {decompression | adr | facet_arthroplasty | dynamic |
                       interspinous | fusion} · segment_motion_retained (bool)
      └ <b>implant</b>       level_treatment_id · device · manufacturer · <em>udi_di</em> · <em>udi_pi</em>
                      · size · lot · implanted_at
<b>construct</b>      procedure_id · <em>derived</em>: classification · mobile_segments ·
                      fused_segments · index_levels[] · adjacent_at_risk[] · hybrid(bool)
<b>radiographic</b>   episode_id · timepoint · modality · reader_id · blinded(bool)
  └ <b>segmental</b>        level · flexion_extension_rom · disc_height · translation ·
                      ho_mcafee_grade · facet_degeneration · device_status
  └ <b>adjacent</b>         level · pfirrmann · asd_radiographic · asd_symptomatic
<b>visit</b>          episode_id · date · <em>visit_type</em> · timepoint · clinician ·
                      exam · notes — the unit a coordinator actually enters
<b>prom</b>           visit_id · timepoint · instrument · score · raw_items ·
                      mode (portal|sms|phone|in-clinic) · window_status
<b>test</b>           episode_id · date · <em>test_type</em> (MRI | CT | DEXA | flex-ex |
                      EMG | discography | injection | lab …) · ordered_by ·
                      structured findings by type · <em>file_ref</em> (DICOM)
<b>comorbidity</b>    patient_id · condition · onset · active
<b>substance</b>      patient_id · <em>agent</em> (tobacco|alcohol|cannabis|other) ·
                      status · quantity (pack-years, units/wk) · <em>duration_years</em>
<b>medication</b>     patient_id · class · agent · dose · route · start · stop ·
                      <em>mme</em> (opioids) — current and recent
<b>trial</b>          patient_id · participating · trial_name · registry_id · arm
<b>event</b>          episode_id · date · type {reoperation | device_failure | AE | SAE}
                      · severity · relatedness · reported_to_mfr(bool)
<b>followup_task</b>  episode_id · timepoint · due_date · window_close · status · attempts[]`;

  const standards = [
    ['Procedure & diagnosis coding','ICD-10-PCS and CPT retained for billing reconciliation, but never used as the unit of analysis — CPT cannot express a hybrid construct.'],
    ['Device identity','UDI-DI and UDI-PI captured at the level, not the case. This is what makes device-level survivorship and manufacturer reporting possible.'],
    ['Common data model','Tables map to OMOP CDM v5.4 for federated analysis; FHIR R4 resources (Procedure, Device, Observation, QuestionnaireResponse) for EHR ingest.'],
    ['PROM instruments','ODI 2.1a, NDI, NRS, EQ-5D-5L, PROMIS-10 — deliberately overlapping the American Spine Registry set so cases remain comparable to the national denominator.'],
    ['Radiographic reading','Central, blinded, duplicate reads on a 10% sample with reported inter-reader agreement. Site-reported ROM alone is not credible to regulators or payers.'],
  ];
  const governance = [
    ['Regulatory posture','Observational registry under a single central IRB (commercial IRB) with site reliance agreements; 21 CFR Part 11 audit trail and e-signature from day one so the registry can later host FDA post-approval study obligations.'],
    ['Consent','eConsent with explicit re-contact permission out to 10 years and separate optional consent for imaging and for industry data sharing.'],
    ['Privacy','HIPAA limited data set for analysis; BAAs with each site; a one-way hashed enterprise identifier so a patient can be followed across sites without a shared MRN.'],
    ['Data ownership','The Institute of Neuro Innovation holds the dataset as the coordinating non-profit. Sponsors buy pre-specified analyses and pre-competitive access windows, never veto rights or exclusivity over the data.'],
    ['Publication policy','Writing committee appointed by the study group; sponsors see manuscripts for factual review on a fixed clock with no right to delay or suppress. Published up front — this is what makes the registry credible rather than marketing.'],
    ['Industry funding firewall','Multi-sponsor from the start, unrestricted grants to the Institute rather than to a practice, Sunshine Act reporting, and no sponsor-specific endpoint written into the core dataset.'],
  ];
  const build = [
    ['Phase 0 — this prototype','Construct model, operative form, radiographic and PROM modules, cohort query. Used to align the founding surgeons on the dataset before a line of production code.'],
    ['Phase 1 — single site, real data','REDCap or OpenClinica as the validated backend with this interface in front of it. REDCap is free to consortium members and credible with IRBs; OpenClinica community edition is built for 21 CFR Part 11. Either removes the compliance burden from the build.'],
    ['Phase 2 — multi-site','Site onboarding, central imaging reads, coordinator tooling, the follow-up engine running on automated outreach. This is the point at which capture rate becomes the operational KPI.'],
    ['Phase 3 — study group','Writing committees, annual meeting, multi-sponsor funding. The International Spine Study Group reached 2,000+ abstracts and 550+ papers on exactly this structure — in deformity, which already had its consortium. Motion preservation does not. The Institute of Neuro Innovation is already the non-profit, so the structural step most study groups spend a year building is in place.'],
  ];

  return el('div',{},
    el('div',{class:'sect'},
      el('h2',{},'Data model, standards and governance'),
      el('p',{},'What a sponsor’s clinical affairs team and a site IRB will ask about first. The schema is the pitch: the construct is a first-class object, and motion is measured rather than assumed.')),

    card('Core schema','The construct and level_treatment tables are the departure from every existing spine registry.',
      el('div',{class:'schema',html:schema})),

    el('div',{class:'grid g2 mt'},
      card('Standards and interoperability',null,
        el('dl',{class:'kv'}, standards.flatMap(([k,v])=>[el('dt',{},k),el('dd',{},v)]))),
      card('Governance',null,
        el('dl',{class:'kv'}, governance.flatMap(([k,v])=>[el('dt',{},k),el('dd',{},v)])))),

    el('div',{class:'mt'},
      card('Build path',null,
        el('dl',{class:'kv'}, build.flatMap(([k,v])=>[el('dt',{},k),el('dd',{},v)])))),

    el('div',{class:'mt'},
      card('What this registry adds','Where a dedicated arthroplasty registry complements existing ones.',
        el('div',{class:'banner'},
          el('span',{html:ICON.info}),
          el('div',{html:`National registries such as the American Spine Registry cover the full range of spine surgery,
            most of it fusion, with outcome follow-up focused on the first year. This registry focuses on arthroplasty and
            adds what that focus needs: segmental motion at every level, ossification grade, construct-level detail
            including hybrids, and follow-up to ten years.`})),
        el('div',{class:'banner warn',style:'margin-top:12px'},
          el('span',{html:ICON.alert}),
          el('div',{html:`<b>A worked example from this group’s own practice.</b> The 360° artificial disc plus
            artificial facet replacement construct — reported by Ament, Petros, Gardner and Vokshoor in the
            <em>International Journal of Spine Surgery</em> for grade III spondylolisthesis — is a combined
            arthroplasty with no procedure code that describes it and no registry field that can hold it.
            In the GSASG Registry it classifies automatically, counts two preserved motion segments and puts the levels above
            and below under surveillance.`}))))
  );
}

