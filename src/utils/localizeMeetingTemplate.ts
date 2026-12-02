// Apply translations only while creating a new document from the bundled template.
// Saved and user-authored content never passes through this function.
export function localizeMeetingTemplate(html: string, translate: (key: string) => string): string {
  const keys: Record<string, string> = {
    'Meeting Notes': 'meeting', '[Meeting Title]': 'meeting_title',
    '[Optional: goal of the meeting]': 'meeting_goal', 'Date / Time': 'date_time',
    'Facilitator': 'facilitator', '[Name]': 'name', 'Attendees': 'attendees',
    '[Name 1], [Name 2], [Name 3]': 'attendee_names', 'Location': 'location',
    '[Zoom / Room / Link]': 'location_example', '1. Agenda': 'agenda',
    '[Topic 1]': 'topic_1', '[Topic 2]': 'topic_2', '2. Discussion Notes': 'discussion',
    '[Topic]:': 'topic', '[Key points, context, and takeaways]': 'points',
    '3. Decisions': 'decisions', 'Decision': 'decision', 'Owner': 'owner',
    'Rationale': 'rationale', '[Decision]': 'decision_value',
    '[Why we decided this]': 'decision_reason', '4. Action Items': 'actions',
    '[Action]': 'action',
    'Owner: [Name] • Due: [YYYY-MM-DD] • Priority: [High/Med/Low]': 'action_details',
    '5. Next Meeting': 'next_meeting', '[Date/time] • [Agenda preview]': 'next_details',
    'Notes by [Name] • [YYYY-MM-DD] • Contact: [email@example.com]': 'footer',
  };
  return localizeTemplateText(html, keys, 'DocsMeetingTemplate', translate);
}

function localizeTemplateText(html: string, keys: Record<string, string>, namespace: string, translate: (key: string) => string): string {
  return html.replace(/>([^<>]*)</g, (segment, text: string) => {
    const trimmed = text.trim();
    const key = keys[trimmed];
    if (!key) return segment;
    const translated = translate(`${namespace}.${key}`)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    return `>${text.replace(trimmed, translated)}<`;
  });
}


export function localizeLetterTemplate(html: string, translate: (key: string) => string): string {
  const keys: Record<string, string> = {
  "[Your Name]": "your_name",
  "123 Your Street": "your_street",
  "City, State 12345": "city",
  "your.email@example.com • (555) 123-4567": "contact",
  "[Current Date]": "date",
  "Recipient Name": "recipient",
  "Title, Company Name": "job_company",
  "123 Company Street": "company_street",
  "Dear [Recipient Name],": "greeting",
  "I am writing to express my strong interest in [position/opportunity]. With [X years] of experience in [field] and a proven track record in [key achievement], I am confident I can contribute meaningfully to [organization/goal].": "intro",
  "At [Current Company], I have [specific accomplishment with quantifiable result]. This experience has strengthened my expertise in [relevant skills] and prepared me to excel in [target role/objective].": "experience",
  "I am particularly drawn to [specific aspect] and believe my [unique qualification] aligns perfectly with your needs. I would welcome the opportunity to discuss how I can contribute to [specific goal].": "interest",
  "Thank you for your consideration. I look forward to speaking with you soon.": "thanks",
  "Sincerely,": "closing"
};
  return localizeTemplateText(html, keys, 'DocsLetterTemplate', translate);
}

export function localizeResumeTemplate(html: string, translate: (key: string) => string): string {
  const keys: Record<string, string> = {
  "Your Full Name": "name",
  "City, State • your.email@example.com • (555) 123-4567 • linkedin.com/in/profile • yourwebsite.com": "contact",
  "Professional Summary": "summary",
  "[X]+ years driving results in [industry]. Proven expertise in [key skill] with track record of [achievement]. Seeking to leverage [competency] to deliver impact at [target role].": "summary_body",
  "Experience": "experience",
  "Senior Position Title": "senior",
  "Company Name • City, State | 2020 – Present": "current_company",
  "Led [team size] to achieve [outcome], delivering": "led",
  "improvement": "improvement",
  "Implemented [initiative] improving [metric] by": "implemented",
  "[result]": "result",
  "Managed": "managed",
  "budget, consistently under target": "budget",
  "Previous Position": "previous",
  "Company Name • City, State | 2017 – 2019": "previous_company",
  "Executed [project] generating": "executed",
  "Streamlined [process], reducing [metric] by": "streamlined",
  "Education": "education",
  "[Degree Name]": "degree",
  "University Name | Graduated [Year] • GPA: 3.8 • Honors: [Dean's List, Cum Laude]": "university",
  "Skills": "skills",
  "Technical": "technical",
  "[Tools], [Software], [Platforms]": "tools",
  "Core Competencies": "competencies",
  "[Skill 1], [Skill 2], [Skill 3]": "skills_list",
  "Certifications & Awards": "certifications",
  "[Certification Name]": "certificate",
  "— Organization, [Year]": "organization",
  "[Award/Recognition]": "award",
  "— Awarding Body, [Year]": "awarding_body"
};
  return localizeTemplateText(html, keys, 'DocsResumeTemplate', translate);
}

export function localizeReportTemplate(html: string, translate: (key: string) => string): string {
  const keys: Record<string, string> = {
  "Project Analysis Report": "title",
  "Analysis of project performance and recommendations for improvement.": "subtitle",
  "Prepared By": "prepared",
  "Your Name — Department Name": "person",
  "Date": "date",
  "Audience": "audience",
  "Leadership / Team / Client": "readers",
  "Version": "version",
  "Executive Summary:": "summary",
  "This report analyzes project performance and identifies key opportunities for improvement. Our findings show that [main conclusion], with recommendations to [primary action] for optimal results.": "summary_body",
  "1. Background": "background",
  "This report analyzes project performance, including scope, timeframe, and data sources.": "background_body",
  "2. Key Findings": "findings",
  "Finding": "finding",
  "Evidence": "evidence",
  "Impact": "impact",
  "[Finding 1]": "finding1",
  "[Metric / quote / example]": "example",
  "[Business/user impact]": "impact_example",
  "[Finding 2]": "finding2",
  "3. Recommendations": "recommendations",
  "Priority": "priority",
  "Action": "action",
  "Owner": "owner",
  "Target Date": "target",
  "Immediate": "immediate",
  "[Short-term fix]": "short_term",
  "[Role]": "role",
  "Strategic": "strategic",
  "[Medium-term initiative]": "medium_term",
  "4. Next Steps": "next",
  "Align stakeholders on recommendation scope and owners.": "align",
  "Confirm tracking and measurement plan.": "tracking",
  "Schedule follow-up review.": "review",
  "For questions, contact Your Name at email@example.com": "contact"
};
  return localizeTemplateText(html, keys, 'DocsReportTemplate', translate);
}

export function localizeComplexTemplate(html: string, translate: (key: string) => string): string {
  const keys: Record<string, string> = {
  "Standard Operating Procedure": "sop_title",
  "[Procedure Title]": "procedure_title",
  "Owner": "owner",
  "Effective Date": "effective_date",
  "Version": "version",
  "Review Cycle": "review_cycle",
  "Applies To": "applies",
  "Purpose:": "purpose",
  "1. Scope": "scope",
  "2. Definitions": "definitions",
  "3. Roles & Responsibilities": "roles",
  "Role": "role",
  "Responsibilities": "responsibilities",
  "Executor": "executor",
  "Reviewer / Approver": "reviewer",
  "4. Prerequisites": "prerequisites",
  "5. Procedure": "procedure",
  "Prepare": "prepare",
  "Execute": "execute",
  "Validate": "validate",
  "Close": "close",
  "6. Exceptions & Escalation": "exceptions",
  "7. Quality Controls": "quality",
  "8. Records & References": "records",
  "9. Revision History": "revision",
  "Date": "date",
  "Author": "author",
  "Change Summary": "change",
  "Case Study": "case_title",
  "Industry": "industry",
  "Region": "region",
  "Product / Scope": "product",
  "Timeline": "timeline",
  "Authors": "authors",
  "Executive Summary:": "summary",
  "1. Context": "context",
  "Primary stakeholders:": "stakeholders",
  "Success criteria:": "criteria",
  "Constraints:": "constraints",
  "2. Challenge": "challenge",
  "Metric": "metric",
  "Before": "before",
  "Target": "target",
  "Notes": "notes",
  "3. Objectives": "objectives",
  "4. Solution": "solution",
  "4.1 What We Implemented": "implemented",
  "4.2 Architecture / Workflow": "architecture",
  "5. Results": "results",
  "Outcome": "outcome",
  "After": "after",
  "Delta": "delta",
  "Measurement notes:": "measurement",
  "6. Customer Quote": "quote",
  "7. Implementation Snapshot": "snapshot",
  "Team:": "team",
  "Milestones:": "milestones",
  "Integrations:": "integrations",
  "Risks mitigated:": "risks",
  "8. Lessons Learned & Next Steps": "lessons"
};
  return localizeTemplateText(html, keys, 'DocsComplexTemplate', translate);
}

export function localizeSopProse(html: string, translate: (key: string) => string): string {
  const keys: Record<string, string> = {
  "[Short one-line description of the purpose and outcome]": "p0",
  "[Role / Team]": "p1",
  "[Monthly / Quarterly / Annually]": "p2",
  "[Teams / Systems / Regions / Environments]": "p3",
  "[Why this SOP exists, what “good” looks like, and what outcome it ensures.]": "p4",
  "[Define where this procedure applies and where it does not. Mention boundaries, assumptions, and excluded scenarios.]": "p5",
  "[Term]": "p6",
  "— [Definition]": "p7",
  "[Accountable for accuracy, training, and periodic review.]": "p8",
  "[Performs the steps, captures evidence, escalates issues.]": "p9",
  "[Verifies completion and signs off on exceptions.]": "p10",
  "Access: [accounts, roles, permissions]": "p11",
  "Tools: [apps, dashboards, forms, scripts]": "p12",
  "Inputs: [data, tickets, approvals, documents]": "p13",
  "Follow the steps below in order. If you deviate, document the reason and notify the owner.": "p14",
  "Confirm prerequisites are met and required approvals are captured.": "p15",
  "Create a work record:": "p16",
  "[ticket / document link]": "p17",
  "Step: [Actionable instruction].": "p18",
  "Expected result:": "p19",
  "[What should happen / what you should see]": "p20",
  "Verify: [check / report / KPI / log].": "p21",
  "Capture evidence: [screenshots / links / exported file].": "p22",
  "Update work record with outcome, evidence, and any exceptions.": "p23",
  "Notify stakeholders: [channel / email / distribution].": "p24",
  "If a step cannot be completed or a threshold is exceeded, follow this path:": "p25",
  "Escalate to:": "p26",
  "[On-call / Team / Name]": "p27",
  "SLA:": "p28",
  "[time]": "p29",
  "for response": "p30",
  "Rollback / mitigation:": "p31",
  "[steps or link to runbook]": "p32",
  "All required fields completed and validated.": "p33",
  "Evidence captured and attached (links/screenshots/logs).": "p34",
  "Reviewer approval completed (if applicable).": "p35",
  "Work record template: [link]": "p36",
  "Runbook / technical docs: [link]": "p37",
  "Compliance policy: [link]": "p38",
  "[Name]": "p39",
  "Initial release.": "p40"
};
  return localizeTemplateText(html, keys, 'DocsSopProse', translate);
}

export function localizeCaseStudyProse(html: string, translate: (key: string) => string): string {
  const keys: Record<string, string> = {
  "[Customer / Project Name]": "p0",
  "[One-line summary of the challenge and measurable outcome]": "p1",
  "[SaaS / Ecommerce / Healthcare / …]": "p2",
  "[Product line, modules, or services]": "p3",
  "[Name] — [Role] • [Name] — [Role]": "p4",
  "[In 3–5 sentences: what was the situation, what did you do, and what measurable impact did it create?]": "p5",
  "[Brief background on the customer / project. Include business model, key constraints, and why it mattered now.]": "p6",
  "[Teams / roles]": "p7",
  "[KPIs / targets]": "p8",
  "[Budget, deadline, compliance, migration limits]": "p9",
  "[Describe the pain points and root causes. Quantify the baseline metrics before the work started.]": "p10",
  "[Activation rate]": "p11",
  "[What drives this KPI]": "p12",
  "[Cycle time]": "p13",
  "[x days]": "p14",
  "[y days]": "p15",
  "[Where time was lost]": "p16",
  "Objective 1: [Measurable outcome + owner]": "p17",
  "Objective 2: [Measurable outcome + owner]": "p18",
  "Objective 3: [Risk / compliance / reliability goal]": "p19",
  "[Explain the approach. Focus on decisions, trade-offs, and why this solution is durable.]": "p20",
  "Workstream A:": "p21",
  "[What changed] —": "p22",
  "[why it matters]": "p23",
  "Workstream B:": "p24",
  "Workstream C:": "p25",
  "[Enablement/process/tooling] —": "p26",
  "[Optional: bullet description of key components, data flows, or the before/after process.]": "p27",
  "[Activation]": "p28",
  "[Revenue / cost]": "p29",
  "[Define time window, data source, and attribution method.]": "p30",
  "“[Short, specific testimonial that highlights the outcome and experience.]”": "p31",
  "[Name]": "p32",
  ", [Title] — [Company]": "p33",
  "[Customer roles], [Partner], [Internal roles]": "p34",
  "Discovery → Build → Validation → Launch": "p35",
  "[Systems connected, data flows]": "p36",
  "[Security, performance, reliability]": "p37",
  "What worked: [repeatable practices]": "p38",
  "What we’d change: [improvements / avoid next time]": "p39",
  "Next steps: [phase 2, rollout plan, experiments]": "p40"
};
  return localizeTemplateText(html, keys, 'DocsCaseProse', translate);
}
