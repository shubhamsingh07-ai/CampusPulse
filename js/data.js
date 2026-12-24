/* ==========================================================================
   Seed Dataset for CampusPulse — PVG College of Science and Commerce
<<<<<<< HEAD
   Developed by Shubham Narendrabahadur Singh
=======
>>>>>>> origin/main
   Deterministic generation so attendance stats are realistic & stable.
   ========================================================================== */
(function () {
  function fmtDate(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function addDays(date, n) {
    const d = new Date(date.getFullYear(), date.getMonth(), date.getDate() + n);
    return d;
  }

  // Simple deterministic pseudo-random generator (mulberry32)
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const TEACHING_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const TIME_SLOTS = [
    { id: 'S1', start: '09:00', end: '10:00', label: '09:00 – 10:00' },
    { id: 'S2', start: '10:00', end: '11:00', label: '10:00 – 11:00' },
    { id: 'S3', start: '11:15', end: '12:15', label: '11:15 – 12:15' },
    { id: 'S4', start: '12:15', end: '13:15', label: '12:15 – 01:15' },
    { id: 'LUNCH', start: '13:15', end: '14:00', label: '01:15 – 02:00', isBreak: true },
    { id: 'S5', start: '14:00', end: '15:00', label: '02:00 – 03:00' },
    { id: 'S6', start: '15:00', end: '16:00', label: '03:00 – 04:00' }
  ];

  const HOD_PROFILE = {
    id: 'HOD1',
    name: 'Dr. Sanjay Deshpande',
    initials: 'SD',
    department: 'Computer Engineering',
    designation: 'Head of Department (HOD)',
    email: 'hod.comp@vidyatech.edu',
    phone: '+91 98201 44001',
    office: 'Block A, HOD Suite 401',
    color: '#6D28D9'
  };

  const TEACHERS = [
    {
      id: 'T1',
      name: 'Prof. Meera Deshmukh',
      initials: 'MD',
      department: 'Computer Engineering',
      designation: 'Associate Professor',
      email: 'm.deshmukh@vidyatech.edu',
      phone: '+91 98201 44120',
      office: 'Block A, Cabin 304',
      color: '#0F766E',
      status: 'Active',
      qualification: 'Ph.D. Computer Science',
      experience: 12,
      employeeCode: 'FAC-2014-01'
    },
    {
      id: 'T2',
      name: 'Prof. Arvind Joshi',
      initials: 'AJ',
      department: 'Computer Engineering',
      designation: 'Assistant Professor',
      email: 'a.joshi@vidyatech.edu',
      phone: '+91 98201 44215',
      office: 'Block A, Cabin 309',
      color: '#2563EB',
      status: 'Active',
      qualification: 'M.Tech CSE',
      experience: 7,
      employeeCode: 'FAC-2019-04'
    },
    {
      id: 'T3',
      name: 'Prof. Kavita Rao',
      initials: 'KR',
      department: 'Computer Engineering',
      designation: 'Assistant Professor',
      email: 'k.rao@vidyatech.edu',
      phone: '+91 98201 44380',
      office: 'Block B, Lab 201',
      color: '#7C3AED',
      status: 'Active',
      qualification: 'M.Tech AI & ML',
      experience: 6,
      employeeCode: 'FAC-2020-07'
    },
    {
      id: 'T4',
      name: 'Prof. Sameer Kulkarni',
      initials: 'SK',
      department: 'Computer Engineering',
      designation: 'Lecturer',
      email: 's.kulkarni@vidyatech.edu',
      phone: '+91 98201 44491',
      office: 'Block B, Cabin 112',
      color: '#C2410C',
      status: 'Active',
      qualification: 'M.E. Networks',
      experience: 4,
      employeeCode: 'FAC-2022-11'
    }
  ];

  const SUBJECTS = [
    { id: 'CS501', code: 'CS501', name: 'Data Structures & Algorithms', short: 'DSA', teacherId: 'T1', credits: 4, color: '#3B5BDB', room: 'Room A-204' },
    { id: 'CS502', code: 'CS502', name: 'Operating Systems', short: 'OS', teacherId: 'T2', credits: 4, color: '#0F766E', room: 'Room A-204' },
    { id: 'CS503', code: 'CS503', name: 'Database Management Systems', short: 'DBMS', teacherId: 'T3', credits: 3, color: '#7C3AED', room: 'Room A-206' },
    { id: 'CS504', code: 'CS504', name: 'Computer Networks', short: 'CN', teacherId: 'T4', credits: 3, color: '#D97706', room: 'Room B-105' },
    { id: 'CS505', code: 'CS505', name: 'Software Engineering', short: 'SE', teacherId: 'T1', credits: 3, color: '#0284C7', room: 'Room A-204' },
    { id: 'CS506', code: 'CS506', name: 'AI & ML Lab', short: 'AI Lab', teacherId: 'T3', credits: 2, color: '#BE185D', room: 'Lab B-301' }
  ];

  // Weekly Timetable: day -> slotId -> { subjectId, type, room }
  const TIMETABLE = {
    Mon: {
      S1: { subjectId: 'CS501', type: 'Lecture', room: 'A-204' },
      S2: { subjectId: 'CS502', type: 'Lecture', room: 'A-204' },
      S3: { subjectId: 'CS503', type: 'Lecture', room: 'A-206' },
      S4: { subjectId: 'CS504', type: 'Lecture', room: 'B-105' },
      S5: { subjectId: 'CS506', type: 'Lab', room: 'Lab B-301' },
      S6: { subjectId: 'CS506', type: 'Lab', room: 'Lab B-301' }
    },
    Tue: {
      S1: { subjectId: 'CS502', type: 'Lecture', room: 'A-204' },
      S2: { subjectId: 'CS501', type: 'Lecture', room: 'A-204' },
      S3: { subjectId: 'CS505', type: 'Lecture', room: 'A-204' },
      S4: { subjectId: 'CS503', type: 'Tutorial', room: 'A-206' },
      S5: { subjectId: 'CS504', type: 'Lecture', room: 'B-105' }
    },
    Wed: {
      S1: { subjectId: 'CS503', type: 'Lecture', room: 'A-206' },
      S2: { subjectId: 'CS504', type: 'Lecture', room: 'B-105' },
      S3: { subjectId: 'CS501', type: 'Tutorial', room: 'A-204' },
      S4: { subjectId: 'CS505', type: 'Lecture', room: 'A-204' },
      S5: { subjectId: 'CS502', type: 'Lab', room: 'Lab A-102' },
      S6: { subjectId: 'CS502', type: 'Lab', room: 'Lab A-102' }
    },
    Thu: {
      S1: { subjectId: 'CS505', type: 'Lecture', room: 'A-204' },
      S2: { subjectId: 'CS503', type: 'Lecture', room: 'A-206' },
      S3: { subjectId: 'CS502', type: 'Lecture', room: 'A-204' },
      S4: { subjectId: 'CS501', type: 'Lecture', room: 'A-204' },
      S5: { subjectId: 'CS506', type: 'Lab', room: 'Lab B-301' },
      S6: { subjectId: 'CS506', type: 'Lab', room: 'Lab B-301' }
    },
    Fri: {
      S1: { subjectId: 'CS504', type: 'Lecture', room: 'B-105' },
      S2: { subjectId: 'CS505', type: 'Tutorial', room: 'A-204' },
      S3: { subjectId: 'CS501', type: 'Lecture', room: 'A-204' },
      S4: { subjectId: 'CS502', type: 'Lecture', room: 'A-204' },
      S5: { subjectId: 'CS503', type: 'Lab', room: 'Lab B-202' }
    },
    Sat: {
      S1: { subjectId: 'CS501', type: 'Lecture', room: 'A-204' },
      S2: { subjectId: 'CS504', type: 'Tutorial', room: 'B-105' },
      S3: { subjectId: 'CS505', type: 'Lecture', room: 'A-204' }
    }
  };

  const STUDENTS = [
    {
      id: 'ST1', rollNo: 'CS-501', name: 'Aarav Kulkarni', initials: 'AK', color: '#3B5BDB',
      email: 'aarav.kulkarni@vidyatech.edu', phone: '+91 98111 22301',
      parentName: 'Rajesh Kulkarni', parentRelation: 'Father', parentEmail: 'rajesh.kulkarni@mail.com', parentPhone: '+91 98200 11001',
      cgpa: 8.64, attendanceBias: 0.88, feeStatus: 'Paid', feeTotal: 65000, feePaid: 65000, feeDueDate: '—'
    },
    {
      id: 'ST2', rollNo: 'CS-502', name: 'Ananya Sharma', initials: 'AS', color: '#0F766E',
      email: 'ananya.sharma@vidyatech.edu', phone: '+91 98111 22302',
      parentName: 'Sunita Sharma', parentRelation: 'Mother', parentEmail: 'sunita.sharma@mail.com', parentPhone: '+91 98200 11002',
      cgpa: 9.28, attendanceBias: 0.95, feeStatus: 'Paid', feeTotal: 65000, feePaid: 65000, feeDueDate: '—'
    },
    {
      id: 'ST3', rollNo: 'CS-503', name: 'Rohan Patil', initials: 'RP', color: '#DC2626',
      email: 'rohan.patil@vidyatech.edu', phone: '+91 98111 22303',
      parentName: 'Suresh Patil', parentRelation: 'Father', parentEmail: 'suresh.patil@mail.com', parentPhone: '+91 98200 11003',
      cgpa: 7.12, attendanceBias: 0.67, feeStatus: 'Pending', feeTotal: 65000, feePaid: 45000, feeDueDate: '15 Jan 2027'
    },
    {
      id: 'ST4', rollNo: 'CS-504', name: 'Sneha Iyer', initials: 'SI', color: '#7C3AED',
      email: 'sneha.iyer@vidyatech.edu', phone: '+91 98111 22304',
      parentName: 'Krishnan Iyer', parentRelation: 'Father', parentEmail: 'krishnan.iyer@mail.com', parentPhone: '+91 98200 11004',
      cgpa: 8.15, attendanceBias: 0.81, feeStatus: 'Paid', feeTotal: 65000, feePaid: 65000, feeDueDate: '—'
    },
    {
      id: 'ST5', rollNo: 'CS-505', name: 'Kabir Mehta', initials: 'KM', color: '#B45309',
      email: 'kabir.mehta@vidyatech.edu', phone: '+91 98111 22305',
      parentName: 'Vikram Mehta', parentRelation: 'Father', parentEmail: 'vikram.mehta@mail.com', parentPhone: '+91 98200 11005',
      cgpa: 6.74, attendanceBias: 0.61, feeStatus: 'Pending', feeTotal: 65000, feePaid: 32500, feeDueDate: '10 Jan 2027'
    },
    {
      id: 'ST6', rollNo: 'CS-506', name: 'Priya Nair', initials: 'PN', color: '#0284C7',
      email: 'priya.nair@vidyatech.edu', phone: '+91 98111 22306',
      parentName: 'Manoj Nair', parentRelation: 'Father', parentEmail: 'manoj.nair@mail.com', parentPhone: '+91 98200 11006',
      cgpa: 8.92, attendanceBias: 0.91, feeStatus: 'Paid', feeTotal: 65000, feePaid: 65000, feeDueDate: '—'
    },
    {
      id: 'ST7', rollNo: 'CS-507', name: 'Siddharth Rao', initials: 'SR', color: '#059669',
      email: 'siddharth.rao@vidyatech.edu', phone: '+91 98111 22307',
      parentName: 'Anil Rao', parentRelation: 'Father', parentEmail: 'anil.rao@mail.com', parentPhone: '+91 98200 11007',
      cgpa: 7.48, attendanceBias: 0.72, feeStatus: 'Paid', feeTotal: 65000, feePaid: 65000, feeDueDate: '—'
    },
    {
      id: 'ST8', rollNo: 'CS-508', name: 'Neha Verma', initials: 'NV', color: '#BE185D',
      email: 'neha.verma@vidyatech.edu', phone: '+91 98111 22308',
      parentName: 'Deepak Verma', parentRelation: 'Father', parentEmail: 'deepak.verma@mail.com', parentPhone: '+91 98200 11008',
      cgpa: 9.05, attendanceBias: 0.93, feeStatus: 'Paid', feeTotal: 65000, feePaid: 65000, feeDueDate: '—'
    }
  ];

  // Internal Marks per student & subject: { ut1 (20), ut2 (20), mid (30), lab (30) }
  const MARKS = {};
  const rngMarks = mulberry32(99101);
  STUDENTS.forEach((st) => {
    MARKS[st.id] = {};
    const base = st.cgpa * 9.3; // rough %
    SUBJECTS.forEach((sub) => {
      const jitter = (rngMarks() - 0.5) * 14;
      const pct = Math.max(48, Math.min(98, base + jitter)) / 100;
      const clamp = (v, max) => Math.max(Math.round(max * 0.4), Math.min(max, Math.round(v)));
      MARKS[st.id][sub.id] = {
        ut1: clamp(20 * pct + (rngMarks() - 0.5) * 2.5, 20),
        ut2: clamp(20 * pct + (rngMarks() - 0.5) * 2.5, 20),
        mid: clamp(30 * pct + (rngMarks() - 0.5) * 3.5, 30),
        lab: clamp(30 * pct + (rngMarks() - 0.5) * 2.5, 30)
      };
    });
  });

  // Fee Receipts
  const FEE_RECEIPTS = {};
  STUDENTS.forEach((st, idx) => {
    if (st.feeStatus === 'Paid') {
      FEE_RECEIPTS[st.id] = [
        { id: `RCP-2601${idx + 1}`, date: '18 Jul 2026', desc: 'Sem V Tuition Fee — Installment 1', amount: 35000, mode: 'UPI / NetBanking', status: 'Paid' },
        { id: `RCP-2609${idx + 1}`, date: '14 Oct 2026', desc: 'Sem V Tuition Fee — Installment 2 + Lab', amount: 30000, mode: 'NetBanking', status: 'Paid' }
      ];
    } else {
      FEE_RECEIPTS[st.id] = [
        { id: `RCP-2601${idx + 1}`, date: '22 Jul 2026', desc: 'Sem V Tuition Fee — Installment 1', amount: st.feePaid, mode: 'Card', status: 'Paid' },
        { id: `DUE-2612${idx + 1}`, date: st.feeDueDate, desc: 'Sem V Balance Tuition Fee', amount: st.feeTotal - st.feePaid, mode: 'Pending', status: 'Due' }
      ];
    }
  });

  // Library Books
  const LIBRARY = {
    ST1: [
      { title: 'Introduction to Algorithms (CLRS)', author: 'Cormen et al.', issued: '02 Dec 2026', due: '28 Dec 2026', status: 'Issued' },
      { title: 'Operating System Concepts', author: 'Silberschatz', issued: '12 Nov 2026', due: '05 Dec 2026', status: 'Returned' }
    ],
    ST3: [
      { title: 'Database System Concepts', author: 'Korth', issued: '15 Nov 2026', due: '10 Dec 2026', status: 'Overdue' }
    ],
    ST5: [
      { title: 'Computer Networks', author: 'Tanenbaum', issued: '20 Nov 2026', due: '16 Dec 2026', status: 'Overdue' }
    ]
  };

  function buildSeedState() {
    const today = new Date();
    const todayStr = fmtDate(today);
    const rng = mulberry32(20261220);

    // Generate 36 days of historical sessions ending yesterday (plus first 1-2 slots today)
    const sessions = [];
    for (let offset = 35; offset >= 1; offset--) {
      const d = addDays(today, -offset);
      const dayName = DAY_NAMES[d.getDay()];
      if (!TEACHING_DAYS.includes(dayName)) continue;
      const dateStr = fmtDate(d);
      const daySchedule = TIMETABLE[dayName] || {};

      Object.keys(daySchedule).forEach((slotId) => {
        const entry = daySchedule[slotId];
        const sub = SUBJECTS.find((s) => s.id === entry.subjectId);
        const records = {};
        const notes = {};
        STUDENTS.forEach((st) => {
          // Slight subject flavor so some students vary per subject realistically
          const subAdj = (st.id === 'ST1' && sub.id === 'CS504') ? -0.10
            : (st.id === 'ST7' && sub.id === 'CS502') ? -0.08
            : (st.id === 'ST3' && sub.id === 'CS501') ? -0.06
            : 0;
          const pChance = Math.max(0.45, Math.min(0.98, st.attendanceBias + subAdj));
          const r = rng();
          if (r < pChance) records[st.id] = 'P';
          else if (r < pChance + 0.05) {
            records[st.id] = 'L';
            notes[st.id] = 'Arrived 10 min late';
          } else if (r < pChance + 0.075 && st.attendanceBias > 0.78) {
            records[st.id] = 'E';
            notes[st.id] = 'Approved medical/event leave';
          } else {
            records[st.id] = 'A';
          }
        });
        sessions.push({
          id: `${dateStr}_${slotId}`,
          date: dateStr,
          dayName,
          slotId,
          subjectId: entry.subjectId,
          teacherId: sub.teacherId,
          type: entry.type,
          room: entry.room,
          records,
          notes,
          savedAt: `${dateStr} 16:05`
        });
      });
    }

    // Add first 2 lectures of today if today is a teaching day (leave later ones open to mark!)
    const todayDayName = DAY_NAMES[today.getDay()];
    if (TEACHING_DAYS.includes(todayDayName)) {
      const todaySched = TIMETABLE[todayDayName] || {};
      const slotKeys = Object.keys(todaySched).slice(0, 1);
      slotKeys.forEach((slotId) => {
        const entry = todaySched[slotId];
        const sub = SUBJECTS.find((s) => s.id === entry.subjectId);
        const records = {};
        STUDENTS.forEach((st) => {
          records[st.id] = st.id === 'ST5' ? 'A' : (st.id === 'ST3' ? 'L' : 'P');
        });
        sessions.push({
          id: `${todayStr}_${slotId}`,
          date: todayStr,
          dayName: todayDayName,
          slotId,
          subjectId: entry.subjectId,
          teacherId: sub.teacherId,
          type: entry.type,
          room: entry.room,
          records,
          notes: { ST3: 'Traffic delay at gate' },
          savedAt: `${todayStr} 09:58`
        });
      });
    }

    // Upcoming Exam Schedule anchored relative to today
    const examSchedule = [
      { subjectId: 'CS501', date: fmtDate(addDays(today, 14)), time: '10:00 AM – 01:00 PM', hall: 'Exam Hall A-101', type: 'Theory (End-Sem)' },
      { subjectId: 'CS502', date: fmtDate(addDays(today, 17)), time: '10:00 AM – 01:00 PM', hall: 'Exam Hall A-101', type: 'Theory (End-Sem)' },
      { subjectId: 'CS503', date: fmtDate(addDays(today, 20)), time: '10:00 AM – 01:00 PM', hall: 'Exam Hall B-202', type: 'Theory (End-Sem)' },
      { subjectId: 'CS504', date: fmtDate(addDays(today, 23)), time: '10:00 AM – 01:00 PM', hall: 'Exam Hall B-202', type: 'Theory (End-Sem)' },
      { subjectId: 'CS505', date: fmtDate(addDays(today, 26)), time: '10:00 AM – 01:00 PM', hall: 'Exam Hall A-104', type: 'Theory (End-Sem)' },
      { subjectId: 'CS506', date: fmtDate(addDays(today, 29)), time: '09:30 AM – 12:30 PM', hall: 'Lab B-301', type: 'Practical & Viva' }
    ];

    const notices = [
      {
        id: 'N1',
        title: 'Minimum 75% Presenty Mandatory for End-Sem Hall Ticket',
        body: 'Students below 75% aggregate attendance must meet Class Advisor Prof. Meera Deshmukh along with parents before Friday. Remedial clinic hours are available from 4:00 PM daily.',
        category: 'Academic',
        author: 'Principal Office',
        date: fmtDate(addDays(today, -1)),
        pinned: true,
        audience: 'All'
      },
      {
        id: 'N2',
        title: 'Parent–Teacher Review Meeting (PTM) Scheduled',
        body: 'Semester V Division A Parent–Teacher interaction will be held this Saturday from 10:00 AM to 1:00 PM in Seminar Hall B. Attendance registers and Mid-Sem answer sheets will be available.',
        category: 'Event',
        author: 'Prof. Meera Deshmukh',
        date: fmtDate(addDays(today, -3)),
        pinned: true,
        audience: 'Parents & Students'
      },
      {
        id: 'N3',
        title: 'AI & ML Lab Practical Journal Submission',
        body: 'All students must submit signed lab journals (Experiments 1–8) to Lab B-301 by next Tuesday before 3:00 PM. Late submissions will incur internal mark deductions.',
        category: 'Lab',
        author: 'Prof. Kavita Rao',
        date: fmtDate(addDays(today, -5)),
        pinned: false,
        audience: 'Students'
      },
      {
        id: 'N4',
        title: 'Semester V End-Sem Examination Timetable Released',
        body: 'The official examination seating plan and subject dates are now published under the Reports → Exam Schedule section of the portal.',
        category: 'Exam',
        author: 'Controller of Examinations',
        date: fmtDate(addDays(today, -7)),
        pinned: false,
        audience: 'All'
      }
    ];

    const remarks = [
      {
        id: 'R1',
        studentId: 'ST1',
        teacherId: 'T1',
        date: fmtDate(addDays(today, -2)),
        type: 'Positive',
        text: 'Aarav consistently participates in DSA tutorials and submitted his graph assignment ahead of schedule. Keep it up!'
      },
      {
        id: 'R2',
        studentId: 'ST3',
        teacherId: 'T1',
        date: fmtDate(addDays(today, -1)),
        type: 'Alert',
        text: 'Attendance has dropped below 75%. Requesting parents to ensure regular attendance in morning lectures and attend the upcoming PTM.'
      },
      {
        id: 'R3',
        studentId: 'ST5',
        teacherId: 'T2',
        date: fmtDate(addDays(today, -2)),
        type: 'Alert',
        text: 'Kabir missed 4 consecutive Operating Systems sessions. Immediate parent consultation recommended.'
      },
      {
        id: 'R4',
        studentId: 'ST7',
        teacherId: 'T1',
        date: fmtDate(addDays(today, -4)),
        type: 'Note',
        text: 'Borderline attendance (below 75%). Attending the next 6 lectures without absence will restore eligibility.'
      }
    ];

    const leaveRequests = [
      {
        id: 'LR1',
        studentId: 'ST1',
        fromDate: fmtDate(addDays(today, 2)),
        toDate: fmtDate(addDays(today, 2)),
        reason: 'Inter-college hackathon representation (CSI TechFest)',
        submittedBy: 'Student',
        status: 'Pending',
        teacherNote: '',
        createdAt: fmtDate(addDays(today, -1))
      },
      {
        id: 'LR2',
        studentId: 'ST3',
        fromDate: fmtDate(addDays(today, -4)),
        toDate: fmtDate(addDays(today, -3)),
        reason: 'Viral fever (medical certificate attached at office)',
        submittedBy: 'Parent',
        status: 'Approved',
        teacherNote: 'Approved — please cover missed DBMS notes.',
        createdAt: fmtDate(addDays(today, -5))
      },
      {
        id: 'LR3',
        studentId: 'ST4',
        fromDate: fmtDate(addDays(today, 4)),
        toDate: fmtDate(addDays(today, 5)),
        reason: 'Family wedding out of station',
        submittedBy: 'Parent',
        status: 'Pending',
        teacherNote: '',
        createdAt: todayStr
      }
    ];

    const subjectAssignments = {};
    SUBJECTS.forEach((s) => { subjectAssignments[s.id] = s.teacherId; });

    const studentPasswords = {};
    STUDENTS.forEach((st) => {
      studentPasswords[st.id] = 'pass123';
    });

    const teacherPasswords = {};
    TEACHERS.forEach((t) => {
      teacherPasswords[t.id] = 'teacher123';
    });

    const parentPasswords = {};
    STUDENTS.forEach((st) => {
      parentPasswords[st.id] = 'parent123';
    });

    // Seed 1 sample pending student & 1 pending teacher so Class Teacher & HOD can immediately test verification!
    const pendingStudents = [
      {
        id: 'PST1',
        rollNo: 'CS-509',
        name: 'Tanvi Joshi',
        email: 'tanvi.joshi@vidyatech.edu',
        phone: '+91 98765 43210',
        dob: '2006-05-14',
        gender: 'Female',
        parentName: 'Prakash Joshi',
        parentRelation: 'Father',
        parentPhone: '+91 98222 33445',
        parentEmail: 'prakash.joshi@mail.com',
        address: '42 Shivaji Nagar, Pune, Maharashtra 411005',
        password: 'pass123',
        status: 'Pending',
        rejectionReason: '',
        submittedAt: todayStr
      }
    ];

    const pendingTeachers = [
      {
        id: 'PTR1',
        name: 'Prof. Ritu Sharma',
        employeeCode: 'FAC-2026-15',
        department: 'Computer Engineering',
        designation: 'Assistant Professor',
        qualification: 'M.Tech Data Science',
        experience: 5,
        email: 'r.sharma@vidyatech.edu',
        phone: '+91 98190 55432',
        office: 'Block A, Cabin 315',
        preferredSubjects: 'Data Structures & Algorithms, AI & ML Lab',
        password: 'teacher123',
        status: 'Pending',
        rejectionReason: '',
        submittedAt: todayStr
      }
    ];

    return {
      meta: {
        collegeName: 'PVG College of Science and Commerce',
<<<<<<< HEAD
        developer: 'Shubham Narendrabahadur Singh',
        program: 'B.Sc. Computer Science',
        semester: 'SY B.Sc. CS · Division A',
=======
        program: 'B.Tech Computer Engineering',
        semester: 'Semester V · Division A',
>>>>>>> origin/main
        academicYear: '2026–27',
        threshold: 75
      },
      hod: { ...HOD_PROFILE, password: 'hod123' },
      teachers: TEACHERS.map((t) => ({ ...t })),
      students: STUDENTS.map((s) => ({ ...s })),
      subjects: SUBJECTS.map((s) => ({ ...s })),
<<<<<<< HEAD
      classes: [
        { id: 'FY-BSC-CS', name: 'FY B.Sc. Computer Science', shortName: 'FY B.Sc. CS', program: 'B.Sc. Computer Science', academicYear: '2026-27' },
        { id: 'SY-BSC-CS', name: 'SY B.Sc. Computer Science', shortName: 'SY B.Sc. CS', program: 'B.Sc. Computer Science', academicYear: '2026-27' },
        { id: 'TY-BSC-CS', name: 'TY B.Sc. Computer Science', shortName: 'TY B.Sc. CS', program: 'B.Sc. Computer Science', academicYear: '2026-27' }
      ],
      classTeachers: {
        'FY-BSC-CS': 'T2',
        'SY-BSC-CS': 'T1',
        'TY-BSC-CS': 'T3'
      },
=======
>>>>>>> origin/main
      timeSlots: TIME_SLOTS.map((sl) => ({ ...sl, breakLabel: sl.isBreak ? 'Lunch Break & Campus Recess' : '' })),
      timetable: JSON.parse(JSON.stringify(TIMETABLE)),
      collegeHours: { start: '09:00', end: '16:00', label: 'Regular Morning Shift' },
      timetableOverrides: [],
      subjectAssignments,
      classTeacherId: 'T1',
      studentPasswords,
      teacherPasswords,
      parentPasswords,
      pendingStudents,
      pendingTeachers,
      sessions,
      examSchedule,
      notices,
      remarks,
      leaveRequests,
      marks: JSON.parse(JSON.stringify(MARKS))
    };
  }

  window.CAMPUS_DATA = {
    DAY_NAMES,
    TEACHING_DAYS,
    TIME_SLOTS,
    HOD_PROFILE,
    TEACHERS,
    SUBJECTS,
    TIMETABLE,
    STUDENTS,
    FEE_RECEIPTS,
    LIBRARY,
    fmtDate,
    addDays,
    buildSeedState
  };
})();
