export type Intent = {
  id: string;
  label: string;
  pattern: RegExp;
  /** CSM clauses that should normally support this intent. Used only to re-rank retrieved evidence. */
  anchors: string[];
  summary: string;
  actions: string[];
};

export const INTENTS: Intent[] = [
  {
    id: "defective_meter",
    label: "Defective or faulty meter",
    pattern:
      /\b(?:defective|faulty|burnt|burned|dead|stopped|not working|display wash|creep(?:ing)?|stuck(?:-up)?|slow|fast)\b[\s\S]{0,60}\bmeter\b|\bmeter\b[\s\S]{0,60}\b(?:defective|faulty|burnt|burned|dead|stopped|not working|display wash|creep(?:ing)?|stuck(?:-up)?|slow|fast)\b|\bconsumer\b[\s\S]{0,30}\b(?:damaged?|fault)\b[\s\S]{0,30}\bmeter\b/i,
    anchors: ["4.3.1", "4.3.2", "4.3.6", "10.3.1"],
    summary:
      "A defective or burnt meter must be replaced immediately, or within two billing cycles if stock is unavailable. Average billing is capped at two months.",
    actions: [
      "Register the complaint at the sub-divisional office or Consumer Service Centre and give the consumer a tracking number.",
      "Replace the defective/burnt meter immediately; if meters are unavailable, the outer limit is two billing cycles (CSM 4.3.1(a)).",
      "If average billing is used, charge the higher of the same month last year or the average of the last 11 months, for no more than two months (CSM 4.3.1(b)).",
      "Do not raise previous-period charges if the meter was correct until the last billing cycle (CSM 4.3.1(c)).",
    ],
  },
  {
    id: "average_billing",
    label: "Average or estimated billing",
    pattern: /\b(?:average|averaged|estimated|provisional)\b[\s\S]{0,40}\bbill|\bbill(?:ed|ing)?\b[\s\S]{0,40}\b(?:average|estimated|provisional)\b|\baverage basis\b/i,
    anchors: ["4.3.1", "4.3.2", "4.3.6", "6.1.5"],
    summary:
      "Average billing is a temporary fallback for a defective meter or an inaccessible reading, and is limited to two months in the defective-meter case.",
    actions: [
      "Check whether the bill is marked as average/defective-code and identify why the actual reading was not available.",
      "For a defective meter, average consumption is the higher of the same month last year or the 11-month average, capped at two months (CSM 4.3.1(b)).",
      "When actual data is retrieved, issue a notice and adjust the average-billed amount against actual consumption (CSM 4.3.2(c)).",
      "If the premises were unoccupied and the consumer provides documentary evidence, only minimum charges are payable (CSM 4.3.6).",
    ],
  },
  {
    id: "meter_accuracy_check",
    label: "Meter accuracy / check meter",
    pattern:
      /\b(?:check meter|challenge|accuracy|meter tests?|meter testing|testing (?:a |the )?meter|test(?:ing)? (?:a |the )?meter|calibrat(?:e|ion))\b|\bmeter\b[\s\S]{0,40}\b(?:slow|fast|creeping|stuck(?:-up)?)\b/i,
    anchors: ["4.3.3", "4.3.4", "4.3.5"],
    summary:
      "A consumer can challenge meter accuracy by paying the meter-challenge fee; DISCO must test within seven working days and correct any excess or shortfall for up to two previous billing cycles.",
    actions: [
      "Issue a demand notice for the meter-challenge fee: Rs 500 for single phase and Rs 1,000 for three phase (CSM 4.3.4(a)).",
      "Test the meter in the consumer's presence within seven working days of receiving the fee (CSM 4.3.4(b)).",
      "If the meter is fast, replace it at DISCO's cost and credit excess units for up to two previous billing cycles; if slow, charge the shortfall for two previous cycles (CSM 4.3.4(d)-(e)).",
      "If the consumer has asked the Electric Inspector/POI to test the meter, do not remove it before that test; the POI test is due within one month (CSM 4.3.5).",
    ],
  },
  {
    id: "performance_standard",
    label: "Performance standard / supply reliability",
    pattern:
      /\b(?:saifi|saidi|overall standard|guaranteed standard|gs[1-6][ur]?|supply interruption|interruption[s]? (?:limit|duration|frequency)|restor(?:e|ed|ation)[\s\S]{0,40}(?:supply|interruption)|(?:supply|interruption)[\s\S]{0,40}restor(?:e|ed|ation)|voltage deviation|nominal voltage|voltage range|voltage level|planned (?:power )?supply interruption)\b/i,
    anchors: ["3", "4", "5(a)"],
    summary:
      "The 2005 Performance Standards set guaranteed restoration times (10 hours urban, 16 hours rural for unplanned long interruptions) and overall SAIFI/SAIDI limits of thirteen and fourteen.",
    actions: [
      "Identify whether the question is a guaranteed standard (GS1-GS6) or an overall standard (OS1-OS3).",
      "For GS1R, rural unplanned long-duration interruptions must be restored within 16 hours; urban GS1U within 10 hours (PSDR 2005 Rule 3(a)).",
      "SAIFI must not exceed thirteen and SAIDI must not exceed fourteen per consumer per annum (PSDR 2005 Rule 4(a)-(b)).",
      "Check the 2026 regulations for the current compensation schedule if the question refers to 2026.",
    ],
  },
  {
    id: "complaint_registration",
    label: "Complaint registration office",
    pattern:
      /\b(?:where|which office|what office)\b[\s\S]{0,80}\bcomplaint\b[\s\S]{0,40}\b(?:register|lodge|file)\b|\b(?:where|which office|what office)\b[\s\S]{0,80}\b(?:register|lodge|file)\b[\s\S]{0,40}\bcomplaint\b|\bregister(?:ing)? (?:a |the )?complaint\b|\bcomplaint registration\b/i,
    anchors: ["10.3.2"],
    summary:
      "Billing complaints must be registered at the Sub Divisional Office, Consumer Service Centre or One-Window Operation, and the consumer must be given a date for rectification.",
    actions: [
      "Register the complaint at the Sub Divisional Office, Consumer Service Centre or One-Window Operation (CSM 10.3.2).",
      "Give the complainant a definite rectification date and a complaint/reference number.",
      "Route the complaint to the officer responsible for the applicable timeline (7, 3, 15 or 30 days).",
    ],
  },
  {
    id: "meter_damage",
    label: "Consumer-damaged meter cost",
    pattern:
      /\bconsumer\b[\s\S]{0,40}\b(?:damage[sd]?|fault)\b[\s\S]{0,40}\bmeter\b|\bmeter\b[\s\S]{0,40}\b(?:damaged?|fault)\b[\s\S]{0,20}\bconsumer\b|\bcost of (?:a |the )?(?:new )?meter\b/i,
    anchors: ["4.4", "Schedule I, GPS 2(c)", "Schedule I, GPS 2"],
    summary:
      "Where the consumer damages the meter, PSDR 2026 requires a demand notice for the meter cost within three days and replacement within seven days of payment.",
    actions: [
      "Issue a demand notice for the cost of the meter within three days (PSDR 2026 Schedule I, GPS 2(c)).",
      "Replace the meter within seven days after the consumer deposits the cost.",
      "Keep the inspection report and photographs that establish consumer causation.",
    ],
  },
  {
    id: "meter_shifting",
    label: "Shifting the meter",
    pattern: /\b(?:shift(?:ing)?|relocat(?:e|ion))\b[\s\S]{0,50}\bmeter\b|\bmeter\b[\s\S]{0,50}\b(?:shift|relocat)/i,
    anchors: ["4.2.8"],
    summary:
      "A meter can be shifted on written/online request after a survey within seven days and payment of shifting charges (Rs 500 single phase, Rs 1,000 three phase plus material).",
    actions: [
      "Ask the consumer to apply in person or online with reasons (CSM 4.2.8).",
      "Carry out a survey of the alternative location within seven days.",
      "Issue a demand notice for shifting charges: Rs 500 for single phase, Rs 1,000 for three phase, plus extra material cost.",
      "Shift the installation after payment.",
    ],
  },
  {
    id: "billing_error",
    label: "Wrong, excessive or disputed bill",
    pattern:
      /\b(?:wrong|incorrect|excess(?:ive)?|inflated|high|over(?:-)?bill(?:ed|ing)?)\b[\s\S]{0,30}\bbill\b|\bbill\b[\s\S]{0,30}\b(?:wrong|incorrect|excess|inflated|high|over(?:-)?bill|error)\b|\b(?:wrong|incorrect)\b[\s\S]{0,30}\b(?:meter reading|reading|calculation|charges)\b|\b(?:paid|payment)\b[\s\S]{0,40}\bnot\b[\s\S]{0,40}\b(?:adjust|reflect|credit)\b|\b(?:charged twice|double charged|excess units)\b|\bduplicate bill\b|\bbill(?:s)? (?:delivery|delivered) (?:is )?delayed\b|\bdelivery of bills? (?:is )?delayed\b|\bseven clear days\b/i,
    anchors: ["10.3.1", "6.4.2", "6.1.1", "4.3.1"],
    summary:
      "Billing complaints must be registered and answered within the CSM timelines: seven days for reading/calculation errors, three days for LPS/adjustment issues, and same-day correction for arithmetic errors.",
    actions: [
      "Register the billing complaint and give a definite reply date (CSM 10.3.2).",
      "Resolve wrong-reading or wrong-calculation complaints within seven days; correct arithmetic errors and duplicate-bill requests the same day (CSM 10.3.1(a),(j),(k)).",
      "If a paid amount is missing, the Revenue Officer, bank manager or post-office in-charge can amend the bill the same day on production of the original paid bill (CSM 10.3.1(i)).",
      "If readings accumulated over several months, issue a segregated bill so the consumer gets the correct slab benefit (CSM 6.4.2).",
    ],
  },
  {
    id: "lps",
    label: "Late Payment Surcharge (LPS)",
    pattern: /\b(?:lps|late payment surcharge|late payment|late fee|surcharge)\b/i,
    anchors: ["6.7.2", "6.8.1", "6.8.2", "10.3.1"],
    summary:
      "LPS applies after the due date, but it must not be charged where the due date was extended, and wrong LPS complaints must be resolved within three days.",
    actions: [
      "Check the bill issue date, delivery date and due date; the consumer gets 15 days from issue and at least seven clear days from delivery (CSM 6.5).",
      "Where the due date is extended, do not impose LPS (CSM 6.8.1).",
      "For installments, there is no markup/LPS if the first installment is paid by the due date; the remaining installments carry 14% per annum pro-rata markup (CSM 6.8.2).",
      "Wrong LPS complaints (including late bank scrolls) must be resolved within three days; due-date extensions and LPS waivers also fall under the three-day track (CSM 10.3.1(d)-(e)).",
    ],
  },
  {
    id: "due_date",
    label: "Due date, extension or installments",
    pattern:
      /\b(?:due date|extension of (?:the )?due date|installments?|instalments?|pay(?:ment)? in parts|more time to pay)\b/i,
    anchors: ["6.5", "6.8.1", "6.8.2", "6.8.3", "10.3.1", "6.4.1"],
    summary:
      "Bills are due within 15 days of issue with at least seven clear days from delivery. DISCO may extend the due date or allow installments; LPS is not charged where an extension is granted.",
    actions: [
      "Confirm the bill was delivered with at least seven clear days before the due date; if not, extend the due date without LPS (CSM 6.5, 10.3.1(f)).",
      "Ask the consumer to request an extension or installments before the due date; requests after the due date are not entertained (CSM 6.8.3 and the 2023 CSM amendment).",
      "If installments are allowed and the first installment is paid by the due date, do not add markup/LPS; later installments carry 14% per annum pro-rata (CSM 6.8.2).",
      "Generate a computerized bill showing the extended date or installment schedule (CSM 6.8.4).",
    ],
  },
  {
    id: "detection_bill",
    label: "Detection bill / theft",
    pattern:
      /\b(?:detection bill|theft bill|penalty bill|detection|theft|illegal abstraction|tamper(?:ing)?|bypass(?:ed)?|hooked)\b/i,
    anchors: ["9.2.3", "9.1.3", "9.2.2", "9.2.4", "9.2.5", "9.1.4", "10.3.1"],
    summary:
      "Detection bills follow a separate procedure: notice and reply, a documented assessment, a seven-day payment notice, and a review committee. Billing complaints about detection bills must be settled within 15 days.",
    actions: [
      "Confirm the evidence (photos/video, meter condition, prior consumption) and serve a notice giving the consumer seven days to reply (CSM 9.2.2(d)).",
      "Assess the detection bill using prior billing history first, then future undisputed consumption, then the load-factor formula; adjust units already billed (CSM 9.2.3(b)).",
      "Limit the period: three billing cycles for general supply (extendable to six months with CEO approval) and six billing cycles for other categories (CSM 9.2.3(c)).",
      "Give the consumer a review-committee hearing if the bill is disputed; detection-bill complaints must be settled within 15 days (CSM 9.2.4, 10.3.1(g)).",
    ],
  },
  {
    id: "disconnection",
    label: "Disconnection or reconnection",
    pattern:
      /\b(?:disconnect(?:ed|ion)?|reconnect(?:ed|ion)?|restore(?:d)? supply|supply (?:was )?cut|default(?:er)?)\b/i,
    anchors: ["8.2.3", "8.2.2", "8.2.4", "8.2.5", "8.2.6", "8.2.7", "8.2.9", "8.5", "8.3", "8.3.5", "8.5.3"],
    summary:
      "A consumer cannot be disconnected for a single unpaid month. DISCO must give a seven-day notice with the second month's bill and can disconnect only after that bill's due date.",
    actions: [
      "Do not disconnect for default of one month's bill (CSM 8.2.1, 8.2.3).",
      "With the second month's bill, issue a clear seven-day notice; disconnect only after its due date if payment is still outstanding (CSM 8.2.2, 8.2.4).",
      "If the third month's bill and arrears are unpaid, issue an Equipment Removal Order and record a permanent-disconnection code (CSM 8.2.5).",
      "Do not disconnect where NEPRA has issued a restraining order and the consumer is paying current bills (CSM 8.2.9); reconnect after full payment or an approved installment plan (CSM 8.2.4, 8.5).",
    ],
  },
  {
    id: "new_connection",
    label: "New connection, first bill or energization",
    pattern: /\b(?:new connection|first bill|energi[sz](?:ed|ation)?|apply(?:ing)? for (?:a )?connection)\b/i,
    anchors: ["2.1", "2.2", "10.3.1"],
    summary:
      "The first bill for a new connection must be issued within two months of connection, and complaints about it must be resolved within 15 days.",
    actions: [
      "Issue the first bill within two months of the connection date (CSM 10.3.1(h)).",
      "If the first bill is late and covers accumulated readings, apply the slab corresponding to the number of months covered (CSM 10.3.1(h), 6.4.2).",
      "Resolve first-bill complaints within 15 days (CSM 10.3.1(h)).",
      "Register the complaint with a tracking number at the subdivision/CSC (CSM 10.3.2).",
    ],
  },
  {
    id: "security_deposit",
    label: "Security deposit",
    pattern: /\bsecurity deposit\b/i,
    anchors: ["5.1.1", "5.1.2", "5.2.1", "5.2.2", "5.2.3", "5.2.6", "5.3", "5.3.2", "8.6.1"],
    summary:
      "Security deposits are charged at NEPRA-approved rates and are adjusted or topped up on reconnection depending on whether they were used against arrears and how long the connection was disconnected.",
    actions: [
      "Check the approved security-deposit rate for the consumer category and load (CSM 5.1.1, Annexure IV).",
      "On reconnection, apply CSM 8.6: no additional deposit if the old deposit was not adjusted and the gap is under 365 days; otherwise charge the difference or the prevailing rate.",
      "Explain the adjustment against arrears clearly on the bill.",
    ],
  },
  {
    id: "tariff",
    label: "Tariff, slab or consumer category",
    pattern:
      /\b(?:tariff|slab|protected consumer|lifeline|change of (?:tariff|category)|wrong tariff|tariff category)\b/i,
    anchors: ["7.4.1", "7.4.3", "7.4.5", "7.5.2", "7.6", "10.3.1", "6.1.1.1"],
    summary:
      "Tariff changes must be applied for 30 days in advance and decided within 30 days. A wrong lower tariff cannot be debited retrospectively; a higher tariff must be credited for up to six months.",
    actions: [
      "For a change of tariff, require the application at least 30 days in advance and decide within 30 days (CSM 7.4.3, 7.4.5).",
      "Resolve tariff-change complaints within 30 days (CSM 10.3.1(b),(l)).",
      "If a lower tariff was wrongly applied, do not raise a differential bill; if a higher tariff was applied, credit the difference for six months from the date the error is pointed out (CSM 7.6).",
      "For tariff misuse, serve seven days' clear notice; absent documentary proof, the differential is limited to two billing cycles (CSM 7.5.2).",
    ],
  },
  {
    id: "net_metering",
    label: "Net metering / exported units",
    pattern: /\b(?:net metering|net billing|export(?:ed)? units|solar)\b/i,
    anchors: ["4.3.1(d)"],
    summary:
      "For a defective net meter, exported units are credited on an average basis for up to two months, the meter is replaced within two billing cycles, and the account is overhauled from downloaded data.",
    actions: [
      "Replace the defective net meter immediately or within two billing cycles (CSM 4.3.1(d)).",
      "Credit exported units on the higher of the same month last year or the 11-month average, for no more than two months.",
      "Download the meter data and overhaul the account on the basis of the download report.",
      "Issue a notice before charging retrieved units.",
    ],
  },
  {
    id: "meter_reading",
    label: "Meter reading and billing cycle",
    pattern: /\b(?:meter reading|reading date|billing cycle|pro-?rata|snapshot|AMR|reading book)\b/i,
    anchors: ["6.1.1", "6.1.1.1", "6.1.2", "6.1.5", "6.4.2"],
    summary:
      "Readings are monthly, snapshots are mandatory, and twelve months of snapshot records must be available. Pro-rata billing applies when a cycle is longer than the normal period.",
    actions: [
      "Take and retain a time-stamped, geo-tagged snapshot of the reading; keep records for twelve months (CSM 6.1.3.1, 6.1.3.2).",
      "If a cycle is longer than the defined period, apply pro-rata billing and carry forward excess units without changing the consumer's slab status (CSM 6.1.1.1).",
      "If an actual reading is impossible, a provisional average bill may be issued and later adjusted against the actual reading with slab benefit (CSM 6.1.5).",
      "If readings accumulated, issue a segregated bill for the covered months (CSM 6.4.2).",
    ],
  },
  {
    id: "escalation",
    label: "Escalation and regulatory remedies",
    pattern:
      /\b(?:escalat|nepra|provincial office|ombudsman|appeal|unresolved|not resolved|no response|section 38|section 39|35-a|35a)\b/i,
    anchors: ["15.1.1", "15.1.2", "15.1.3", "15.1.4", "15.1.5"],
    summary:
      "If DISCO does not resolve the complaint, the consumer can go to the Provincial Office of Inspection for metering/billing/tariff issues, or to NEPRA under sections 35-A/39; a POI decision can be appealed to NEPRA within 30 days.",
    actions: [
      "First give DISCO a written chance to resolve the grievance and keep the complaint/reference number.",
      "For metering, billing or tariff-collection issues, the consumer may complain to the Provincial Office of Inspection under section 38 of the NEPRA Act (CSM 15.1.2).",
      "A POI decision can be appealed to NEPRA within 30 days (CSM 15.1.2).",
      "Separately, a consumer may complain to NEPRA under section 39 (contravention) or section 35-A (overbilling, metering, disconnection, theft) (CSM 15.1.3-15.1.4).",
    ],
  },
];

export function detectIntents(question: string): Intent[] {
  return INTENTS.filter((intent) => intent.pattern.test(question));
}

export type OutOfScope = { id: string; reason: string };

const OUT_OF_SCOPE: Array<{ id: string; pattern: RegExp; reason: string }> = [
  {
    id: "personal_account",
    pattern:
      /\b(?:my|our)\s+(?:(?:current|latest|monthly|outstanding|total|previous|last)\s+)*(?:bill(?:\s+amount)?|arrears|account balance|units|reading|consumer (?:no|number)|reference (?:no|number))\b|\bhow much do i owe\b|\bcalculate (?:my|the) (?:bill|arrears)\b|\brefund my\b|\bwaive my (?:bill|arrears)\b/i,
    reason:
      "This needs the live billing/account system. The copilot only has public NEPRA/DISCO rules and cannot see the consumer's ledger, readings or payment history.",
  },
  {
    id: "tariff_rate",
    pattern:
      /\b(?:per unit (?:rate|price)|unit rate|tariff rate for|current tariff|price of electricity|how much (?:is|does) (?:a|one) unit|lps rate|rate of (?:lps|late payment)|surcharge rate)\b/i,
    reason:
      "Approved tariff rates and surcharge percentages are set in the tariff schedule, which is not part of the indexed corpus. The copilot can explain the rule but cannot quote the current rate.",
  },
  {
    id: "legal_advice",
    pattern: /\b(?:should i sue|will i win|legal advice|file a suit|sue the disco|court case)\b/i,
    reason:
      "The copilot explains regulatory procedure, not legal strategy. A lawyer or the relevant forum should assess the case.",
  },
  {
    id: "other_regulator",
    pattern: /\b(?:NERC|United States|Texas|UK|India|Bangladesh|Sri Lanka)\b/i,
    reason:
      "The indexed corpus is Pakistani: NEPRA and DISCO instruments. It does not contain NERC or other jurisdictions' billing rules.",
  },
  {
    id: "forecast",
    pattern: /\b(?:will nepra|next year|2027|upcoming|proposed amendment|draft rule)\b/i,
    reason:
      "The corpus contains notified instruments only, not forecasts or draft proposals.",
  },
];

export function detectOutOfScope(question: string): OutOfScope | null {
  for (const item of OUT_OF_SCOPE) {
    if (item.pattern.test(question)) return { id: item.id, reason: item.reason };
  }
  return null;
}
