// One demo roster keeps the four dashboard totals and their drill-downs in sync.
window.AttendanceWorkforce = (() => {
  const otEnds = { 1: '18:00', 1.5: '18:30', 2: '19:00' };
  const absent = 'Unexcused Absence';
  const missing = 'No Clock In Recorded';
  const pending = 'Pending Emergency Leave Verification';

  // Each department has a stable branch, division, section and cost center across all reports.
  const hq = 'HEADQUARTERS (HQ)';
  const north = 'NORTHERN REGION BRANCH';
  const south = 'SOUTHERN REGION BRANCH';
  const departments = {
    Operations: [hq, 'BUSINESS OPERATIONS', 'REGIONAL OPERATIONS', 'CC-OPS'],
    'Production A': [north, 'MANUFACTURING', 'LINE A', 'CC-PROD'],
    'Production B': [south, 'MANUFACTURING', 'LINE B', 'CC-PROD'],
    Logistics: [south, 'BUSINESS OPERATIONS', 'DISTRIBUTION', 'CC-LOG'],
    'Quality Control': [north, 'QUALITY', 'INSPECTION', 'CC-QC'],
    Engineering: [hq, 'TECHNOLOGY', 'ENGINEERING SERVICES', 'CC-ENG'],
    'Assembly Line': [north, 'MANUFACTURING', 'ASSEMBLY', 'CC-PROD'],
    Warehouse: [south, 'BUSINESS OPERATIONS', 'INVENTORY', 'CC-LOG'],
    Maintenance: [north, 'MANUFACTURING', 'PLANT MAINTENANCE', 'CC-MAINT'],
    Packaging: [south, 'MANUFACTURING', 'PACKING', 'CC-PROD'],
    'IT Support': [hq, 'TECHNOLOGY', 'TECHNOLOGY SERVICES', 'CC-IT'],
    'QA Testing': [north, 'QUALITY', 'TESTING', 'CC-QA'],
    Safety: [hq, 'CORPORATE SERVICES', 'WORKPLACE SAFETY', 'CC-SAFETY'],
    Procurement: ['TIMES SQUARE BRANCH', 'CORPORATE SERVICES', 'PURCHASING', 'CC-PUR'],
    Facilities: [hq, 'CORPORATE SERVICES', 'FACILITIES MANAGEMENT', 'CC-ADMIN']
  };

  function punches(start, end, location) {
    const [startHour, startMinute] = start.split(':').map(Number);
    const [endHour, endMinute] = end.split(':').map(Number);
    const minutes = (endHour - startHour) * 60 + endMinute - startMinute;
    const hour = String(startHour % 12 || 12).padStart(2, '0');
    return {
      clocking: `${hour}:${start.slice(3)} ${startHour < 12 ? 'AM' : 'PM'} (${location})`,
      clockTimes: `${start} – ${end}`,
      presentHours: ((minutes < 0 ? minutes + 1440 : minutes) / 60).toFixed(2)
    };
  }

  function employee(id, name, department, position, { attendance, hours, reason, night = false }) {
    const shiftName = night ? 'Night Shift' : 'Day Shift';
    const scheduledTimes = night ? '20:00 – 05:00' : '08:00 – 17:00';
    const otTimes = hours ? `17:00 – ${otEnds[hours]}` : undefined;
    const [branch, division, section, costCenter] = departments[department];
    const grade = /Lead|Supervisor|Engineer|Specialist/.test(position) ? 'G3-EXECUTIVE'
      : position.endsWith('Executive') ? 'G2-EXECUTIVE'
      : /Operator|Assistant/.test(position) ? 'G1-STAFF' : 'G2-OFFICER';
    return {
      empNo: 'EMP-' + id, name, department, position, ...attendance, reason, shiftName,
      company: 'PEOPLE QUEST SDN BHD', branch, division, section, costCenter, grade, job: position,
      scheduledTimes,
      shift: `${shiftName} (${scheduledTimes})`,
      otType: hours ? 'OT 1.5 · After work' : undefined,
      otTimes,
      otPlan: hours ? `${otTimes} (${hours}h)` : undefined
    };
  }

  const roster = [
    employee(1002, 'Alex Tan', 'Operations', 'Operations Executive', { attendance: punches('07:55', '19:04', 'HQ Main Gate'), hours: 2 }),
    employee(1015, 'Sarah Lim', 'Production A', 'Production Lead', { attendance: punches('08:02', '18:32', 'Turnstile #2'), hours: 1.5 }),
    employee(1024, 'Jason Lee', 'Logistics', 'Logistics Coordinator', { attendance: punches('07:48', '18:54', 'Warehouse South'), hours: 2 }),
    employee(1031, 'Kevin Wong', 'Quality Control', 'Quality Controller', { attendance: punches('19:58', '05:07', 'Lab A'), night: true }),
    employee(1048, 'Michelle Chen', 'Engineering', 'Senior Engineer', { attendance: punches('08:10', '19:10', 'Office Block'), hours: 2 }),
    employee(1052, 'David Miller', 'Assembly Line', 'Assembly Supervisor', { attendance: punches('07:50', '18:02', 'Line 1 Gate'), hours: 1 }),
    employee(1066, 'Amanda Lee', 'Warehouse', 'Warehouse Assistant', { reason: absent, night: true, attendance: { lateHours: '1.50' } }),
    employee(1073, 'Kenji Sato', 'Maintenance', 'Maintenance Technician', { attendance: punches('07:42', '19:08', 'Workshop Main'), hours: 2 }),
    employee(1089, 'Maria Garcia', 'Packaging', 'Packaging Operator', { attendance: punches('08:05', '19:01', 'Pack Station'), hours: 2 }),
    employee(1094, 'Daniel Park', 'IT Support', 'IT Support Engineer', { attendance: punches('08:00', '18:36', 'HQ IT Hub'), hours: 1.5 }),
    employee(1102, 'Rachel Adams', 'QA Testing', 'QA Tester', { attendance: punches('07:59', '19:02', 'Lab A'), hours: 2 }),
    employee(1115, 'Victor Hugo', 'Safety', 'Safety Specialist', { attendance: punches('07:53', '19:00', 'HQ Main Gate'), hours: 2 }),
    employee(1120, 'Emily Watson', 'Procurement', 'Procurement Executive', { attendance: punches('07:57', '18:06', 'Office Block'), hours: 1 }),
    employee(1134, 'Brian Schmidt', 'Facilities', 'Facilities Officer', { attendance: punches('07:48', '19:03', 'HQ Main Gate'), hours: 2 }),
    employee(1142, 'Robert Taylor', 'Logistics', 'Logistics Coordinator', { reason: missing, attendance: { lateHours: '2.00' } }),
    employee(1158, 'Chung Wei', 'Production B', 'Production Specialist', { reason: pending, attendance: { lateHours: '0.75' } }),
    employee(1167, 'Siti Nur', 'Assembly Line', 'Production Operator', { reason: absent, attendance: { lateHours: '3.00' } }),
    employee(1175, 'John Smith', 'Quality Control', 'Quality Inspector', { reason: missing, attendance: { lateHours: '1.25' } }),
    employee(1180, 'Lina Goh', 'Production A', 'Production Operator', { reason: pending, attendance: { lateHours: '0.50' } }),
    employee(1192, 'Amir Hassan', 'Warehouse', 'Warehouse Assistant', { reason: missing, night: true, attendance: { lateHours: '1.00' } })
  ];

  // Complete the sample day with stable employee IDs, names and clockings.
  const given = ['Aina', 'Grace', 'Chloe', 'Daniel', 'Farah', 'Hafiz', 'Izzati', 'Jay', 'Kavitha', 'Leon', 'Mei', 'Nadia'];
  const family = ['Abdullah', 'Chan', 'Devi', 'Goh', 'Hassan', 'Ibrahim', 'Kaur', 'Lim', 'Rahman', 'Wong'];
  const roles = roster.slice();
  for (let i = 0; roster.length < 135; i++) {
    const { department, position } = roles[i % roles.length];
    const name = given[i % given.length] + ' ' + family[Math.floor(i / given.length)];
    const night = i % 3 === 2;
    const start = `${night ? '19' : '07'}:${40 + i % 20}`;
    const end = `${night ? '05' : '17'}:${String(i * 7 % 16).padStart(2, '0')}`;
    roster.push(employee(1200 + i, name, department, position, { night, attendance: punches(start, end, 'HQ Main Gate') }));
  }

  const reports = {
    scheduled: { title: 'Scheduled to Work Today', rows: roster },
    ot: { title: 'OT Planned Today', rows: roster.filter(e => e.otPlan) },
    present: { title: 'Present Today', rows: roster.filter(e => e.clocking) },
    noshow: { title: 'No Show Today', groupLabel: 'Reason', field: 'reason', rows: roster.filter(e => e.reason) }
  };
  const counts = Object.fromEntries(Object.entries(reports).map(([key, report]) => [key, report.rows.length]));

  function getReport(key) {
    if (!Object.hasOwn(reports, key)) return null;
    const { title, groupLabel, field, rows } = reports[key];
    const today = new Date();
    const asAt = [today.getFullYear(), today.getMonth() + 1, today.getDate()].map(n => String(n).padStart(2, '0')).join('-');
    if (!field) return { title, asAt, statuses: [], employees: rows };

    const colors = ['#7c3aed', '#14b8a6', '#f59e0b'];
    const groups = new Map();
    const employees = rows.map(row => {
      const value = row[field];
      if (!groups.has(value)) {
        const label = value === pending ? 'Leave Verification' : value === missing ? 'No Clock In' : value;
        const id = label.toLowerCase().replace(/[^a-z0-9]+/g, '-');
        groups.set(value, { id, label, count: 0, color: colors[groups.size] });
      }
      const group = groups.get(value);
      group.count++;
      return { ...row, status: group.id };
    });
    return { title, groupLabel, asAt, statuses: [...groups.values()], employees };
  }

  return { counts, getReport };
})();
