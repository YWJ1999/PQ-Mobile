window.StaffAttendanceRecords = (() => {
  const records = [
    {
      empNo: '000008',
      cleanEmpNo: '000008',
      name: 'Aqilah antasha',
      assignment: 'Admin Executive',
      date: '20 Sep 2026',
      shift: '8.30AM-5.30PM (W01)',
      times: '07:44',
      normalHours: '0.00',
      otHours: '0.00',
      exception: '-',
      dayType: 'Work Day',
      shiftGroup: 'GROUP G',
      supervisor: 'Ariff',
      clockTimes: '07:44',
      lateIn: '-',
      earlyOut: '-',
      timeOff: '-',
      absent: 'No',
      approvedOt: '0.00',
      unapprovedOt: '0.00',
      docNo: '-',
      leaveInfo: '-',
      otInfo: '-',
      branch: 'HQ - KL Main',
      dept: 'HUMAN RESOURCE',
      verified: false
    },
    {
      empNo: '000009',
      cleanEmpNo: '000009',
      name: 'Chan Mee Ling',
      assignment: 'Barista Operations',
      date: '20 Sep 2026',
      shift: '8.30AM-5.30PM (W01)',
      times: '08:22',
      normalHours: '0.00',
      otHours: '0.00',
      exception: '-',
      dayType: 'Work Day',
      shiftGroup: 'GROUP G',
      supervisor: 'Ariff',
      clockTimes: '08:22',
      lateIn: '-',
      earlyOut: '-',
      timeOff: '-',
      absent: 'No',
      approvedOt: '0.00',
      unapprovedOt: '0.00',
      docNo: '-',
      leaveInfo: '-',
      otInfo: '-',
      branch: 'HQ - KL Main',
      dept: 'HUMAN RESOURCE',
      verified: false
    },
    {
      empNo: '000100',
      cleanEmpNo: '000100',
      name: 'Loh Siew Hong',
      assignment: 'Account Executive',
      date: '20 Sep 2026',
      shift: '8.30AM-5.30PM (W01)',
      times: '08:05',
      normalHours: '8.00',
      otHours: '1.50',
      exception: '-',
      dayType: 'Work Day',
      shiftGroup: 'GROUP A',
      supervisor: 'Lee Soon Hock',
      clockTimes: '08:05',
      lateIn: '-',
      earlyOut: '-',
      timeOff: '-',
      absent: 'No',
      approvedOt: '1.50',
      unapprovedOt: '0.00',
      docNo: '-',
      leaveInfo: '-',
      otInfo: 'Approved 1.5h OT',
      branch: 'Penang Branch',
      dept: 'ACCOUNTS',
      verified: false
    },
    {
      empNo: '004199',
      cleanEmpNo: '004199',
      name: 'Kavitha Raj',
      assignment: 'Plant Operations',
      date: '20 Sep 2026',
      shift: '8.00AM-5.00PM (W02)',
      times: '07:50',
      normalHours: '8.00',
      otHours: '0.00',
      exception: '-',
      dayType: 'Work Day',
      shiftGroup: 'GROUP B',
      supervisor: 'Lee Soon Hock',
      clockTimes: '07:50',
      lateIn: '-',
      earlyOut: '-',
      timeOff: '-',
      absent: 'No',
      approvedOt: '0.00',
      unapprovedOt: '0.00',
      docNo: '-',
      leaveInfo: '-',
      otInfo: '-',
      branch: 'Johor Bahru Branch',
      dept: 'PLANT OPERATIONS',
      verified: false
    }
  ];

  const sampleDays = [
    { empNo: '000008', date: '15 Dec 2026', times: '08:30,17:30', normalHours: '8.00', exception: 'No Exception' },
    { empNo: '000009', date: '14 Dec 2026', times: '08:45,17:30', normalHours: '7.75', exception: 'Late In', lateIn: '00:15' },
    { empNo: '000100', date: '10 Dec 2026', times: '08:30,19:00', normalHours: '8.00', exception: 'Unapproved OT',
      otHours: '1.50', approvedOt: '0.00', unapprovedOt: '1.50', otInfo: '1.50 hours awaiting approval' },
    { empNo: '004199', date: '8 Dec 2026', times: '08:00,16:30', normalHours: '7.50', exception: 'Early Out', earlyOut: '00:30' }
  ];
  for (const day of sampleDays) {
    const employee = records.find(record => record.empNo === day.empNo);
    records.push({ ...employee, ...day, clockTimes: day.times, verified: false });
  }

  function recordDate(record) {
    return AttendanceDateDisplay.parse(record.date)?.toISOString().slice(0, 10);
  }

  function key(record) {
    return record.cleanEmpNo + ':' + (recordDate(record) || record.date);
  }

  function last30Days() {
    const today = new Date();
    const end = new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()));
    const start = new Date(end);
    start.setUTCDate(start.getUTCDate() - 29);
    return { start: start.toISOString().slice(0, 10), end: end.toISOString().slice(0, 10) };
  }

  function inDateRange(record, start, end) {
    const date = recordDate(record);
    return Boolean(date && (!start || date >= start) && (!end || date <= end));
  }

  // Keep committed values separate from the checkboxes being edited on the list.
  const committed = new Map(records.map(record => [key(record), record.verified]));
  const storagePrefix = 'staff-attendance:verified:';

  function isVerified(record) {
    const id = key(record);
    try {
      const saved = sessionStorage.getItem(storagePrefix + id);
      if (saved !== null) return saved === 'true';
    } catch { /* The current page retains its committed values when storage is unavailable. */ }
    return committed.get(id) ?? record.verified;
  }

  function setVerified(record, verified) {
    const id = key(record);
    committed.set(id, verified);
    try {
      sessionStorage.setItem(storagePrefix + id, String(verified));
    } catch { /* The in-memory commit still applies on this page. */ }
  }

  function pendingCount() {
    const { start, end } = last30Days();
    return records.filter(record => inDateRange(record, start, end) && !isVerified(record)).length;
  }

  return { records, key, last30Days, inDateRange, isVerified, setVerified, pendingCount };
})();
