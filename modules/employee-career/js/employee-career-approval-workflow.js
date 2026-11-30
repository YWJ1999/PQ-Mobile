const EmployeeCareerApprovalWorkflow = (() => {
  // Default approval routing for the local preview. A saved workflow takes precedence.
  function previewWorkflow(type, savedBackup, pending) {
    const engagement = type === 'Staff Engagement';
    const administrator = { name: 'Kavitha A/P Gopal', id: 'EBB19', role: 'HR Administrator' };
    const reviewer = engagement
      ? { name: 'Siti Nurhaliza', id: 'EBB05', role: 'Senior HR Executive' }
      : administrator;
    const delegate = engagement
      ? administrator
      : { name: 'Marcus Chen', id: 'EBB31', role: 'HRIS Analyst' };
    return [
      {
        label: engagement ? 'Staff engagement review' : 'CV change verification', status: pending ? 'active' : '',
        approvers: [{ ...reviewer, backup: savedBackup ? null : delegate }]
      },
      {
        label: 'HR manager approval', status: pending ? 'upcoming' : '',
        approvers: [{
          name: 'Angeline Loren Alan', id: 'EBB04', role: 'HR Manager',
          backup: savedBackup ? null : { name: 'Natasha Thean Mei Hoi', id: 'A0001', role: 'HR Manager' }
        }]
      }
    ];
  }
  function model(item, type, status = item.status) {
    const workflow = item.workflow || {};
    const submittedAt = workflow.submittedAt || item.submittedAt || item.submittedDate || item.submitDate;
    const actor = workflow.actor || employeeCardHeading.text(item.empNo, item.employeeName || item.name);
    const pending = /^(?:submitted|pending(?: .*approval)?|awaiting approval)$/i.test(status || '');
    const submitted = workflow.submitted ?? (!/^draft$/i.test(status) && (Boolean(submittedAt) || item.documentStatus === 'Submitted'));
    const events = Array.isArray(workflow.events) && workflow.events.length ? workflow.events : (item.audit || []).map(event => ({
      action: event.action || event.title || 'Activity', actor: event.actor, date: event.date, time: event.time, note: event.note || event.description
    }));
    if (pending && !events.length) {
      events.push(submitted ? { action: 'Submitted', actor, date: submittedAt } : { action: workflow.status || 'Awaiting Approval' });
    }
    const recordedLevels = workflowRecordedLevels(item);
    const approvers = workflowAssignedApprovers(item);
    const backup = workflow.backup || item.backupApprover;
    const stages = {
      active: 'active', 'active now': 'active', 'in review': 'active',
      complete: 'complete', completed: 'complete', approved: 'complete',
      upcoming: 'upcoming', 'not started': 'upcoming'
    };
    let levels = recordedLevels?.map(step => typeof step === 'string' ? step : ({
      ...step,
      label: step.label || step.title || 'Approval Step',
      status: stages[String(step.status || '').trim().toLowerCase()] || step.status
    }));
    const hasRouting = [item, workflow].some(source => ['levels', 'approver', 'approvers'].some(key => source[key] != null));
    if (!levels && !hasRouting && (pending || item.previewApprovalRoute) && ['CV Change Request', 'Staff Engagement'].includes(type)) {
      levels = previewWorkflow(type, backup, pending);
    }
    if (!levels && approvers.length) {
      levels = [{ label: type + ' approval', status: pending ? 'active' : /^approved$/i.test(status) ? 'complete' : status, approvers }];
    }
    return {
      ...(typeof workflow === 'object' && workflow), status: workflow.status || (pending ? 'Awaiting Approval' : status),
      history: workflowHistoryResponse(item),
      reviewLabel: workflow.reviewLabel || type + ' approval', submitted, submittedAt, actor,
      actionDate: workflow.actionDate || item.approvalDate, approvers,
      backup, levels, events
    };
  }
  return { model };
})();
