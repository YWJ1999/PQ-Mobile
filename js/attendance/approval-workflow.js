const attendanceLineManagers = [
  { name: 'Sarah Jenkins', id: 'EBB01' },
  { name: 'Farhan Rahmat', id: 'EBB12' },
  { name: 'Benjamin Lee', id: 'EBB31' }
];
const attendanceOperationsHead = { name: 'Marcus Vance', id: 'HOD01', role: 'Operations Manager' };

// Pending approvals and history use the same attendance routing when no saved route is available.
function attendanceApprovalWorkflow(record, preview = false) {
  const { status, workflow, employee, supervisor, submittedAt, submittedTime, createdAt, createdBy, actionDate, comments } = record;
  const state = workflow?.status || status;
  const draft = /draft/i.test(state || '');
  const waiting = /^(submitted|pending(?: approve| approval| review)?)$/i.test(state || '');
  const approved = /^approved$/i.test(state || '');
  const stages = approved ? ['complete', 'complete'] : draft ? ['upcoming', 'upcoming'] : [];
  if (waiting) stages.push('active', 'upcoming');
  else if (/^final approval$/i.test(state || '')) stages[1] = 'active';
  const assigned = workflowAssignedApprovers(record);
  const supervisors = workflowApprovers(supervisor);
  const levels = assigned.length || !preview ? [{
    label: 'Attendance approval', status: stages[0] || state,
    approvers: assigned.length ? assigned : supervisors
  }] : [
    { label: 'Level 1', rule: 'Line manager approval', status: stages[0],
      approvers: supervisors.length ? supervisors : attendanceLineManagers },
    { label: 'Level 2', rule: 'Operations head approval', status: stages[1],
      approvers: [attendanceOperationsHead] }
  ];
  const actor = workflowActorName(record.submitter || record.submittedBy || employee);
  const events = draft
    ? [{ action: 'Draft', date: createdAt, actor: createdBy, note: ['Awaiting submission', employee].filter(Boolean).join(' · ') }]
    : [{ action: 'Submitted', actor, date: String(submittedAt || '').replace(/^[A-Za-z]+,\s*(?=\d{1,2}\/\d{1,2}\/\d{4})/, ''), time: submittedTime }];
  if (approved || /reject|declin|resubmi|cancel/i.test(state || '')) {
    events.push({ action: state, date: actionDate, note: comments });
  }
  return {
    status: waiting ? 'Awaiting Approval' : state, submitted: workflow?.submitted ?? !draft,
    approvers: assigned.length ? assigned : supervisors,
    approverDirectory: preview ? [...attendanceLineManagers, attendanceOperationsHead] : [],
    levels: workflowRecordedLevels(record) || levels,
    events: Array.isArray(workflow?.events) && workflow.events.length ? workflow.events : events,
    history: workflowHistoryResponse(record), backup: workflow?.backup
  };
}
