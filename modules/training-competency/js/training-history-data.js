const TrainingHistory = (() => {
  const submissionsKey = 'peoplehcm.trainingNeed.submissions.v1';
  const statuses = { submitted: 'Submitted', resubmit: 'Resubmit', approved: 'Approved', rejected: 'Rejected' };

  function statusKey(status) {
    const key = String(status || '').trim().toLowerCase();
    return ['pending', 'next approval', 'pending approval', 'resubmitted'].includes(key) ? 'submitted' : key;
  }

  function records() {
    const employee = window.TRAINING_COMPETENCY_INDIVIDUAL?.employee;
    if (!employee?.empNo) return [];
    const own = (window.STAFF_TNA_RECORDS || []).filter(row => row.empNo === employee.empNo);
    const calendar = (window.TRAINING_CALENDAR_DATA?.events || [])
      .filter(event => event.requestDetails?.employee?.empNo === employee.empNo)
      .map(event => {
        const request = event.requestDetails;
        const approvers = workflowAssignedApprovers(request);
        return {
          id: event.id, kind: 'course', name: event.classDetails.courseTitle,
          workflow: request.workflow ?? event.workflow,
          levels: workflowRecordedLevels(request) ?? workflowRecordedLevels(event),
          approvers: approvers.length ? approvers : workflowAssignedApprovers(event),
          workflowHistory: workflowHistoryResponse(request) ?? workflowHistoryResponse(event),
          reference: request.documentReference, status: request.documentStatus,
          employee: request.employee.name, empNo: employee.empNo, position: employee.position,
          submittedBy: request.submittedBy, submittedDate: request.submittedAt,
          periodStart: event.date, periodEnd: event.date
        };
      });
    let saved;
    try { saved = JSON.parse(localStorage.getItem(submissionsKey) || '[]'); } catch { saved = []; }
    const submissions = (Array.isArray(saved) ? saved : []).filter(row => row?.id && row.employee?.empNo === employee.empNo).map(row => ({
      ...row, employee: row.employee.name, empNo: row.employee.empNo, submittedBy: row.submittedBy || row.employee.name,
      position: row.employee.position, department: row.employee.department, submittedDate: row.submittedAt,
      details: (Array.isArray(row.details) ? row.details : []).filter(Boolean).map(item => ({
        ...item, course: window.TRAINING_COMPETENCY_COURSES.find(course => course.id === item.course)?.title || item.course
      }))
    }));
    return [...submissions.reverse(), ...own, ...calendar];
  }

  function href(status, theme) {
    return 'staff-tna.html?' + new URLSearchParams({ scope: 'individual', status, theme });
  }

  return { records, statuses, statusKey, submissionsKey, href };
})();
