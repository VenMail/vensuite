// Translate only the bundled proposal used to create a new document.
export function localizeProposalTemplate(html: string, translate: (key: string) => string): string {
  const keys: Record<string, string> = {
  "[Project Title]": "DocsProposalTemplate.v1",
  "[One-line description of the initiative and the value it delivers]": "DocsProposalTemplate.v3",
  "Prepared For": "DocsProposalTemplate.v4",
  "[Client / Team]": "DocsProposalTemplate.v5",
  "[Owner Name]": "DocsProposalTemplate.v7",
  "[Summarize the problem, the proposed solution, expected impact, and top-line timeline in 3–5 sentences.]": "DocsProposalTemplate.v13",
  "1. Objectives": "DocsProposalTemplate.v14",
  "Objective": "DocsProposalTemplate.v16",
  "Primary": "DocsProposalTemplate.v19",
  "[Objective 1]": "DocsProposalTemplate.v20",
  "[Metric / target]": "DocsProposalTemplate.v21",
  "Secondary": "DocsProposalTemplate.v23",
  "[Objective 2]": "DocsProposalTemplate.v24",
  "2. Scope & Deliverables": "DocsProposalTemplate.v25",
  "Deliverable 1:": "DocsProposalTemplate.v26",
  "[Description] — [Owner] — [Due date]": "DocsProposalTemplate.v27",
  "Deliverable 2:": "DocsProposalTemplate.v28",
  "Out of scope:": "DocsProposalTemplate.v29",
  "[Explicitly list exclusions]": "DocsProposalTemplate.v30",
  "3. Approach": "DocsProposalTemplate.v31",
  "[Outline the methodology, technologies, and collaboration plan. Include assumptions and dependencies.]": "DocsProposalTemplate.v32",
  "4. Timeline & Milestones": "DocsProposalTemplate.v33",
  "Milestone": "DocsProposalTemplate.v34",
  "Due": "DocsProposalTemplate.v35",
  "Discovery & alignment": "DocsProposalTemplate.v37",
  "Planned": "DocsProposalTemplate.v39",
  "Design & validation": "DocsProposalTemplate.v40",
  "Build & QA": "DocsProposalTemplate.v42",
  "Engineering": "DocsProposalTemplate.v43",
  "Launch": "DocsProposalTemplate.v44",
  "5. Risks & Mitigations": "DocsProposalTemplate.v46",
  "Risk": "DocsProposalTemplate.v47",
  "Mitigation": "DocsProposalTemplate.v49",
  "[Risk]": "DocsProposalTemplate.v50",
  "[Impact]": "DocsProposalTemplate.v51",
  "[Mitigation]": "DocsProposalTemplate.v52",
  "6. Budget Summary": "DocsProposalTemplate.v53",
  "Item": "DocsProposalTemplate.v54",
  "Estimate": "DocsProposalTemplate.v55",
  "[Notes]": "DocsProposalTemplate.v58",
  "Project Proposal": "DocsTemplateTitles.proposal",
  "Prepared By": "DocsReportTemplate.prepared",
  "Date": "Commons.button.date",
  "Version": "DocsReportTemplate.version",
  "Executive Summary:": "DocsReportTemplate.summary",
  "Priority": "DocsReportTemplate.priority",
  "Owner": "DocsMeetingTemplate.owner",
  "[Role]": "DocsReportTemplate.role",
  "Status": "Commons.text.status",
  "Design": "FormDesign.design",
  "Impact": "DocsReportTemplate.impact",
  "Notes": "Commons.heading.notes",
  "Other": "Commons.text.other"
};
  return html.replace(/>([^<>]*)</g, (segment, text: string) => {
    const trimmed = text.trim();
    const key = keys[trimmed];
    if (!key) return segment;
    const translated = translate(key).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    return `>${text.replace(trimmed, translated)}<`;
  });
}
