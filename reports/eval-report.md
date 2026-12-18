# DISCO Copilot — evaluation report

Generated: 2026-12-17 11:53:51 UTC

## Corpus
- NEPRA Consumer Service Manual (Revised 2025)
- NEPRA Performance Standards (Distribution) Rules 2005
- NEPRA Performance Standards (Distribution) Regulations 2026

## Headline

| Metric | Result |
| --- | --- |
| **Answers fully correct** | **92 / 100 (92%)** |
| Status correct (answer vs abstain) | 100% |
| Correct clause cited | 86% |
| All expected facts present | 95% |
| Correct clause retrieved (top evidence) | 89% |
| Average latency | 24 ms |

The set has 92 answerable questions and 8 abstention questions.

A pass requires the right status, the right clause in the citations, and every expected fact in the answer. Out-of-scope questions pass only when the copilot abstains. This is deliberately strict: a plausible answer that cites the wrong clause counts as a failure.

## By category

| Category | Pass | Accuracy |
| --- | --- | --- |
| billing | 14 / 15 | 93.3% |
| complaints | 12 / 12 | 100% |
| connection | 11 / 12 | 91.7% |
| detection | 10 / 11 | 90.9% |
| disconnection | 10 / 13 | 76.9% |
| metering | 19 / 21 | 90.5% |
| out_of_scope | 8 / 8 | 100% |
| performance | 8 / 8 | 100% |

## By question type

| Type | Pass | Accuracy |
| --- | --- | --- |
| false_premise | 3 / 5 | 60% |
| multi_hop | 1 / 1 | 100% |
| out_of_scope | 8 / 8 | 100% |
| single_hop | 80 / 86 | 93% |

## Failures

8 of 100 questions fail under the strict definition. They are listed in full below, including the retrieved clause, the cited clause, and the missing facts.

### q003 · metering · single_hop

**Q:** How is average consumption calculated for a defective meter?

**Expected:** csm-2025:4.3.1(b) · answered
**Got:** answered (high, score 36.8) · intent `defective_meter`
**Cited:** csm-2025:4.3.6, csm-2025:4.3.2(c), csm-2025:10.3.1(c), csm-2025:4.3.1(d)
**Missing facts:** none
**Ground truth note:** Higher of the same month last year or the average of the last eleven months.

> A defective or burnt meter must be replaced immediately, or within two billing cycles if stock is unavailable. Average billing is capped at two months. What the rules say: In case of defective meter, if DISCOs charges bills on average basis/defective code and the consumer produces documentary evidence regarding non occupancy of the premises then only minimum charges are liable to be paid by the consumer. [1] (c) Data of the impugned meter shall be retrieved and actual consumption as per retrieved data shall be charged to the consumer after issuing a notice to the consumer and already charged b

### q020 · billing · single_hop

**Q:** What happens if the bill due date falls on a holiday?

**Expected:** csm-2025:6.4.1 · answered
**Got:** answered (high, score 39.4) · intent `due_date`
**Cited:** csm-2025:6.8.3, csm-2025:10.3.1(f), csm-2025:6.8.1, csm-2025:6.5
**Missing facts:** next working day
**Ground truth note:** The due date moves to the next working day.

> Bills are due within 15 days of issue with at least seven clear days from delivery. DISCO may extend the due date or allow installments; LPS is not charged where an extension is granted. What the rules say: The DISCOs may provide facility of installments and extension in due date for payment of bills as per their business requirements. [1] In such cases the competent officer(s) of DISCO can extend the due date for payment without LPS. [2] Late Payment Surcharge (LPS) will not be imposed where due date is extended, [3] The due date for payment of bills shall be within fifteen (15) days from the

### q041 · disconnection · single_hop

**Q:** How long after disconnection can a consumer apply for reconnection?

**Expected:** csm-2025:8.5 · answered
**Got:** answered (high, score 30.2) · intent `disconnection`
**Cited:** csm-2025:8.3.3, csm-2025:8.5.3, csm-2025:8.2.3, csm-2025:8.2.2
**Missing facts:** ten years
**Ground truth note:** Reconnection can be applied for up to ten years.

> A consumer cannot be disconnected for a single unpaid month. DISCO must give a seven-day notice with the second month's bill and can disconnect only after that bill's due date. What the rules say: That no reconnection fees shall be charged if the consumer applies for reconnection within seven days after the expiry of disconnection period. [1] DISCO shall reconnect/restore the electricity supply within four (04) working days after completion of codal formalities. [1] (d) In case a disconnected consumer applies for reconnection after a period of three years of disconnection, no credit of the cos

### q042 · disconnection · single_hop

**Q:** What is the reconnection fee where arrears are up to Rs 5,000?

**Expected:** csm-2025:8.5.3(a) · answered
**Got:** answered (high, score 43.1) · intent `disconnection`
**Cited:** csm-2025:8.5.3(b), csm-2025:8.3.3, csm-2025:8.2.5, csm-2025:8.5.3(c)
**Missing facts:** none
**Ground truth note:** The reconnection fee is Rs 500.

> A consumer cannot be disconnected for a single unpaid month. DISCO must give a seven-day notice with the second month's bill and can disconnect only after that bill's due date. What the rules say: Payment of Reconnection Fee: Description Reconnection Fee (Rs.) Arrears up to Rs. 5000/- 500/- Arrears between Rs. 5,001/- and Rs. 20000/- 800/- Arrears between Rs. 20001/- and Rs. 1 Lac 2,000/- Arrears between Rs. 1 Lac to Rs. 10 Lac 4,000/- Arrears over Rs. 10 Lac 10,000/- Disconnection of electricity supply due to dishonest abstraction of electricity 2,000/- Seasonal Consumer Nil Reconnections cha

### q044 · disconnection · single_hop

**Q:** What charge applies if the consumer asks DISCO to remove material on temporary disconnection?

**Expected:** csm-2025:8.3.5 · answered
**Got:** answered (high, score 37.6) · intent `disconnection`
**Cited:** csm-2025:8.3.3, csm-2025:8.5.3, csm-2025:8.3.5, csm-2025:8.5.3(c)
**Missing facts:** 10%
**Ground truth note:** Removal and re-installation cost 10% of material cost.

> A consumer cannot be disconnected for a single unpaid month. DISCO must give a seven-day notice with the second month's bill and can disconnect only after that bill's due date. What the rules say: That no reconnection fees shall be charged if the consumer applies for reconnection within seven days after the expiry of disconnection period. [1] DISCO shall reconnect/restore the electricity supply within four (04) working days after completion of codal formalities. [1] (d) In case a disconnected consumer applies for reconnection after a period of three years of disconnection, no credit of the cos

### q070 · connection · single_hop

**Q:** Within how many days must DISCO decide a change of tariff application?

**Expected:** csm-2025:7.4.5 · answered
**Got:** answered (high, score 23.5) · intent `tariff`
**Cited:** csm-2025:7.4.3, csm-2025:10.3.1, csm-2025:7.5.2, csm-2025:10.3.1(b)
**Missing facts:** none
**Ground truth note:** Approval is due within thirty days of receipt.

> Tariff changes must be applied for 30 days in advance and decided within 30 days. A wrong lower tariff cannot be debited retrospectively; a higher tariff must be credited for up to six months. What the rules say: The consumer shall apply, at least 30 days in advance, for the change of his existing tariff to the competent load sanctioning officer. [1] (l) Change of Tariff: The complaints pertaining to change of tariff shall be resolved within 30 days from the date of receipt of the complaint. [2] However in the absence of any documentary proof, the maximum period of such charges shall not be mo

### q098 · metering · false_premise

**Q:** Meter testing is free for consumers, isn't it?

**Expected:** csm-2025:4.3.4(a) · answered
**Got:** answered (high, score 18.5) · intent `meter_accuracy_check`
**Cited:** csm-2025:4.3.4(c), csm-2025:4.3.5(a), csm-2025:4.3.3, csm-2025:4.3.4(b)
**Missing facts:** 1000
**Ground truth note:** A meter challenge fee of Rs 500/1,000 applies.

> A consumer can challenge meter accuracy by paying the meter-challenge fee; DISCO must test within seven working days and correct any excess or shortfall for up to two previous billing cycles. What the rules say: Where a consumer is not satisfied with the accuracy of the metering installation, he/she may inform DISCO for checking of the said metering installation.. [1] (c) DISCO will install a duly calibrated check metering installation in series with the impugned metering installation or in the absence of a check metering installation, through a Rotary Sub Standard or digital power analyzer or

### q099 · detection · false_premise

**Q:** A detection bill can cover an unlimited past period, correct?

**Expected:** csm-2025:9.1.3 · answered
**Got:** answered (high, score 41.6) · intent `detection_bill`
**Cited:** csm-2025:9.2.5, csm-2025:10.3.1(g), csm-2025:9.2.3
**Missing facts:** twelve months
**Ground truth note:** Detection billing is capped at 12 months (unregistered) or 6 months (registered).

> Detection bills follow a separate procedure: notice and reply, a documented assessment, a seven-day payment notice, and a review committee. Billing complaints about detection bills must be settled within 15 days. What the rules say: Theft detection bills shall be issued separately, showing details i.e. reasons, number of units, amount, period of detection bill, taxes. [1] The DISCO shall separately maintain record of theft detection bills issued and payments made by the consumers. [1] (g) Complaints regarding detection bills are required to be settled by DISCO within 15 days from the date of r

## Known limitations (read before trusting the score)

- Answers are extractive: they quote the retrieved clause rather than rewriting it, so some answers are long or contain PDF text-layer artifacts.
- Retrieval is local BM25 with query expansion and intent anchors. It has no embeddings, so paraphrases that avoid the corpus vocabulary can miss.
- The corpus is three NEPRA instruments. Tariff schedules, the live consumer ledger, draft rules and other regulators are intentionally out of scope.
- The expected facts were written from the clause text. A failure means the pipeline did not surface that clause text in the final answer, not that the model disagreed with the ground truth.
