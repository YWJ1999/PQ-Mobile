function payrollRequestWorkflow(record) {
  const workflow = record.workflow || {};
  const key = String(record.status || 'submitted').toLowerCase();
  const states = { draft: 'Draft', submitted: 'Awaiting Approval', approved: 'Approved', rejected: 'Rejected', resubmit: 'Resubmission requested', cancelled: 'Cancelled' };
  const status = states[key] || record.status;
  const reference = record.reference || record.id;
  const actor = employeeCardHeading.text(record.empNo, record.employeeName || record.name);
  const assigned = workflowAssignedApprovers(record);
  const events = Array.isArray(workflow.events) && workflow.events.length ? [...workflow.events] : [{
    action: key === 'draft' ? 'Draft' : 'Submitted',
    actor,
    date: key === 'draft' ? record.savedDate : record.submittedAt || record.submitDate || record.requestDate,
    requestType: record.rebateItem || record.deductionType, reference
  }];
  if (key !== 'draft' && key !== 'submitted' && !events.some(event => event.action === status)) {
    events.push({ action: status, date: record.decidedAt || record.approvalDate, note: record.approverActionComments || record.approverRemarks });
  }
  return {
    status: workflow.status || status,
    submitted: key !== 'draft',
    approvers: assigned,
    backup: PendingApprovalBackup.assigned('payroll', record.id || reference) || workflow.backup,
    levels: workflowRecordedLevels(record) || [{
      label: 'Payroll Approval',
      status: { draft: 'upcoming', submitted: 'active', approved: 'complete' }[key] || status,
      approvers: assigned.length || !record.previewPayrollRoute ? assigned : [
        { name: 'Ahmad Razak', id: 'EBB08', role: 'Payroll Officer' },
        { name: 'Crystal chong ya hui', id: 'EBB09', role: 'Payroll Executive' }
      ]
    }],
    events, history: workflowHistoryResponse(record)
  };
}
