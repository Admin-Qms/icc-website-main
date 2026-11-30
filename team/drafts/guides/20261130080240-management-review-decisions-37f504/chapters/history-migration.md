---
slug: history-migration
title: Migrate management review history
description: >-
  Migrate management review history in management review decision tracking
  software: inventory and classify historical records.
primaryKeyword: management review decision tracking software
keywords:
  - >-
    management review decision tracking software migrate management review
    history
  - management review decision tracking software
  - management review action records
author: ISO Certification Consultants Editorial Team
date: '2026-11-30'
imageBrief: >-
  technician organizing production records near receiving racks; authentic
  industrial setting, no readable text or logos
sourceIds:
  - icc-certification-process
  - iso-apg-management-review
  - nist-management-review-outline
capabilityIds: []
---
## Inventory and classify historical records

Before moving management review history into a different system, identify which records are needed to carry current work forward and which are retained as historical evidence. An inventory should identify the record's source, owner, period, format and present location. It should also distinguish the authoritative version from a copy used for discussion. The migration team can then decide what must be available to continue an open action and what can remain accessible through an archive, subject to the organization's own retention and access requirements.

The [NIST management review outline](https://www.nist.gov/system/files/documents/2021/12/07/owm-mgmt-rev-outline-20211015.pdf) lists previous review outcomes, action status and effectiveness among topics for a laboratory review. Its action-plan example separates assignment, completion and effectiveness information. The document concerns laboratory recognition and does not mandate a migration method for Canadian manufacturers. It illustrates why an inventory that captures only completed task names could omit context needed to understand an open follow-up.

Ask each records owner where decisions and actions are currently maintained. A decision may appear in a review summary, while an action is tracked in a separate log and its supporting evidence is stored elsewhere. Record these locations and the role able to explain each source. If a summary and a detailed log disagree, do not choose one silently. Mark the conflict, identify its owners and ask an authorized person to determine which record controls the next operational step.

Classify records according to the decision they support. Open work needs an accountable owner, the current decision or authorization, the next expected output and any unresolved dependency. Historical material may be retained for context without being presented as an active assignment. A record with no identifiable source or owner should be marked for investigation, not given an invented owner to make it look complete. Record who will resolve the gap and whether the unresolved item blocks migration of that particular work.

**Illustrative example:** An unnamed manufacturer has a two-site inspection-record comparison arising from a management review. The migration team finds a leadership decision, a quality lead's open action and an older spreadsheet copy. The lead confirms which action is current; a records custodian identifies the source of the decision. The spreadsheet remains historical context unless an authorized owner determines otherwise. The example is hypothetical and does not describe an actual customer's records or results.

Access deserves the same attention as location. A restricted source may contain details that an action owner does not need to see in full. Identify who may inspect the original and what authorized summary can accompany the active work. A migration inventory should not broaden access merely because a record is technically convenient to copy. During evaluation, ask how a proposed arrangement would preserve the organization's access decisions; do not assume a specific product feature.

The [ICC certification process page](https://isocertificationconsultants.ca/process/) describes management review within its published process. It does not establish how a particular installation imports archives or resolves duplicates. Treat those as questions to test with the supplier and the organization's own records owners, not as capabilities proven by the page.

A practical inventory can include the record identifier, source location, owner, status, access restriction, relationship to other records and the intended disposition. Add an explicit category for uncertainty. For example, “owner not confirmed” should lead to a named follow-up, not an assumption that the last person who edited a spreadsheet is accountable for the action. This preparation makes the later sample-import test more meaningful without claiming that the inventory alone proves a migration is complete.

## Map decisions and action relationships

A mapping explains how an identified source record will be represented and how its relationships will remain understandable. Begin with the decision that authorized the work, then identify each related action and its responsible owner. If an action has been superseded, deferred or split, retain enough context to distinguish the history from the current instruction. A new destination identifier may be useful, but the original identifier or another reliable reference is needed to trace the record back to its source.

The [ISO 9001 Auditing Practices Group guidance](https://committee.iso.org/files/live/sites/tc176/files/PDF%20APG%20New%20Disclaimer%2012-2023/ISO-TC%20176-TF_APG-PolicyObjectivesManagementReview.pdf) discusses management-review inputs, decisions and documented information in multiple forms. This 2016 paper is educational guidance; ISO and IAF did not endorse it. It does not prescribe a software schema. It supports paying attention to the relationship between information considered and decisions made, while the organization determines its own mapping.

Create a mapping for each important relationship, not just for each column. A decision identifier can point to several actions; one action may depend on evidence held in another record. For each link, identify the source reference, the intended destination reference and the person who can confirm the relationship. If two records use the same label but refer to different review cycles, preserve the distinction. If a source identifier is missing, document the gap and seek confirmation rather than generating a link that looks authoritative but has not been verified.

Owner mapping requires a similar decision. A historical record may name a person who has changed roles or left the organization. Preserve the historical attribution where appropriate and ask the responsible leader to identify the current owner of any open work. Do not overwrite the history to make it resemble the present organization. Where a role rather than a person owns the current action, record the role and how an authorized participant can find its current contact.

For the hypothetical two-site comparison, the team can map the leadership decision to the quality lead's open action and to references for the two source records. If the second site's record is unavailable, the mapping should show an unresolved reference and the role responsible for obtaining it. It should not claim that a link works merely because a destination field contains text. A records owner can later confirm the relationship against the original source.

A mapping review should ask whether an authorized reader can follow the chain in both directions: from the decision to its current actions, and from an action back to the decision and evidence that explain it. Test a superseded decision as well as a current one. If a prior action was completed but its effectiveness was not assessed, preserve that distinction rather than importing a single “closed” status that suggests both questions were answered.

Record proposed transformations and their limitations before a sample is imported. If two source statuses would be represented by one destination status, explain what detail would be lost and where it will remain accessible. If the proposed system cannot represent a relationship shown in the source, leave the issue open for the organization's decision. A supplier may demonstrate a possible configuration, but an observed sample is evidence of that test, not proof that every record or future configuration will migrate correctly.

The [NIST laboratory action-plan example](https://www.nist.gov/system/files/documents/2021/12/07/owm-mgmt-rev-outline-20211015.pdf) records an action's assignment and later evaluation separately. In this chapter it is a scoped example for preserving distinct relationships, not a claim that every organization must use the same fields. The following sections test sample imports and plan cutover; the inventory and mapping provide the source references against which those later checks can be performed.
