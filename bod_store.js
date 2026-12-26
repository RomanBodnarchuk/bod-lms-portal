/**
 * BOD Program LMS — Client Store, Catalog Hydrator, Search Engine & SCORM 1.2 Runtime Adapter (window.API)
 * Persists across sessions in localStorage and syncs live across tabs/windows via BroadcastChannel + storage events.
 */
(function () {
  const ACTIVE_USER_KEY = 'bod_lms_portal_active_user_v3';
  const STORAGE_PREFIX = 'bod_lms_portal_state_v3_';
  const MEM_STORE = Object.create(null);

  // 3-tier fail-safe storage: localStorage -> sessionStorage -> in-memory fallback
  // Prevents crashes or infinite login loops in Safari Private Mode, locked-down corporate Edge/Chrome, or Outlook/Teams webviews.
  function safeGet(key) {
    try {
      const v = window.localStorage.getItem(key);
      if (v !== null) return v;
    } catch (e) {}
    try {
      const v = window.sessionStorage.getItem(key);
      if (v !== null) return v;
    } catch (e) {}
    return Object.prototype.hasOwnProperty.call(MEM_STORE, key) ? MEM_STORE[key] : null;
  }

  function safeSet(key, value) {
    const str = String(value);
    MEM_STORE[key] = str;
    try { window.localStorage.setItem(key, str); } catch (e) {}
    try { window.sessionStorage.setItem(key, str); } catch (e) {}
  }

  function getStorageKey() {
    const uid = safeGet(ACTIVE_USER_KEY) || 'guest';
    return STORAGE_PREFIX + uid;
  }
  const SYNC_CHANNEL = 'bod_scorm_sync_v2';
  const DATA = window.BOD_DATA;

  function buildAllCourses() {
    const list = [];
    for (const mod of DATA.iemModules) {
      list.push({
        courseId: mod.courseId,
        certId: 1050,
        certTitle: 'Interior & Exterior Maintenance Certificate',
        moduleNumber: mod.moduleNumber,
        title: mod.title,
        type: 'Web-based',
        locale: 'English',
        proficiency: mod.moduleNumber <= 2 ? 'Foundation' : (mod.moduleNumber <= 7 ? 'Intermediate' : 'Expert'),
        durationMinutes: mod.durationMinutes,
        points: 10,
        thumb: './media/iem_badge.svg',
        isFullInteractive: true,
        isNew: true,
        recommended: true,
        description: mod.learningObjectives.join(' '),
        keywords: 'interior exterior maintenance CRE Canadian building operations CMMS inspections envelope grounds HVAC case studies'
      });
    }
    for (const cert of DATA.all22Certificates) {
      const liveMods = DATA.live5ModuleTitles[String(cert.id)];
      if (!liveMods) continue;
      liveMods.forEach((mTitle, idx) => {
        const mNum = idx + 1;
        list.push({
          courseId: cert.id * 10 + mNum,
          certId: cert.id,
          certTitle: cert.title,
          moduleNumber: mNum,
          title: mTitle,
          type: 'Web-based',
          locale: 'English',
          proficiency: mNum <= 2 ? 'Foundation' : (mNum <= 7 ? 'Intermediate' : 'Expert'),
          durationMinutes: 30,
          points: 10,
          thumb: cert.thumb,
          isFullInteractive: false,
          isNew: false,
          recommended: mNum === 1,
          description: `${mTitle} — 30-minute self-paced BOD Program module within the ${cert.title}, featuring synchronized narration, formative Knowledge Checks, and a 75%-pass Final Module Quiz.`,
          keywords: `${cert.title} ${mTitle} BOD MEC Real Learning commercial building operations`
        });
      });
    }
    return list;
  }

  const ALL_COURSES = buildAllCourses();

  function defaultState() {
    return {
      authenticated: false,
      user: {
        firstName: 'Roman',
        lastName: 'Wisdom',
        salutation: 'Mr.',
        email: 'roman.wisdom@bodprogram.ca',
        badgeId: '66095',
        province: 'ON',
        role: 'All 4+ DC-B + IEM',
        timezone: 'America/Toronto',
        locale: 'English',
        manager: 'Chuck Nervick (SVP, MEC Real Learning)',
        bio: 'Senior Instructional Systems & Canadian Commercial Building Operations Reviewer — BOD Program.'
      },
      preferences: {
        hoverDescriptions: true,
        alwaysPreferredCampus: true,
        preferredCampus: 'Building Operations Designation',
        emailDevPlan: true,
        emailUpdates: true,
        emailApprovals: true,
        emailResources: false,
        emailDeals: false,
        emailDigest: true,
        mobileZoom: true,
        iltEnrollment: true,
        iltCancelation: true,
        iltWaitlist: true,
        iltUnwaitlist: false
      },
      activity: {
        logins: 5,
        posts: 0,
        resourceViews: 12,
        coursesStarted: 1
      },
      channels: {
        subscribed: [
          'BOD Program Announcements',
          'Canadian CRE Building Operations',
          'Interior & Exterior Maintenance Cohort'
        ],
        suggested: [
          'BOMA BEST & Decarbonization',
          'Ontario Building & Fire Code Updates'
        ],
        available: [
          { name: 'BOD Program Announcements', access: 'public', members: 412 },
          { name: 'Canadian CRE Building Operations', access: 'public', members: 328 },
          { name: 'Interior & Exterior Maintenance Cohort', access: 'public', members: 64 },
          { name: 'BOMA BEST & Decarbonization', access: 'public', members: 189 },
          { name: 'Ontario Building & Fire Code Updates', access: 'public', members: 154 },
          { name: 'Smart Buildings & BAS Practitioners', access: 'public', members: 141 },
          { name: 'Water Treatment & Legionella Control', access: 'public', members: 118 },
          { name: 'MECRL SME & Editorial Review Board', access: 'private', members: 27 }
        ],
        pendingApproval: []
      },
      recentConsoles: [
        { title: 'BOD Home Console', view: 'home', certId: null, ts: Date.now() }
      ],
      lastLaunchedCourseId: 10501,
      openPlayerCount: 0,
      scorm: {
        '10501': {
          courseId: 10501,
          lesson_location: '0',
          lesson_status: 'incomplete',
          score_raw: null,
          total_time: '00:04:15',
          suspend_data: '{}',
          attempts: 0,
          completedSlides: [0],
          interactions: [],
          startedAt: '2026-12-11T23:10:00Z',
          completedAt: null,
          lastUpdated: '2026-12-11T23:14:15Z'
        }
      },
      ratings: {
        '10501': { stars: 5.0, count: 14 },
        '10071': { stars: 4.9, count: 38 },
        '2961': { stars: 5.0, count: 42 }
      },
      surveys: []
    };
  }

  function loadState() {
    try {
      const raw = safeGet(getStorageKey());
      if (!raw) {
        const init = defaultState();
        safeSet(getStorageKey(), JSON.stringify(init));
        return init;
      }
      return Object.assign(defaultState(), JSON.parse(raw));
    } catch (e) {
      return defaultState();
    }
  }

  let bc = null;
  try { bc = new BroadcastChannel(SYNC_CHANNEL); } catch (e) {}

  function saveState(state, notify = true) {
    try {
      safeSet(getStorageKey(), JSON.stringify(state));
      if (notify && bc) bc.postMessage({ type: 'STATE_UPDATED', ts: Date.now() });
    } catch (e) {}
  }

  function getCertificates() {
    const st = loadState();
    return DATA.all22Certificates.map(cert => {
      const certCourses = ALL_COURSES.filter(c => c.certId === cert.id);
      let completedModules = 0;
      let activeModules = 0;
      let pointsAwarded = 0;
      let latestCompletion = null;
      certCourses.forEach(c => {
        const rec = st.scorm[String(c.courseId)];
        if (rec) {
          if (rec.lesson_status === 'passed' || rec.lesson_status === 'completed') {
            completedModules++;
            pointsAwarded += c.points;
            if (!latestCompletion || (rec.completedAt && rec.completedAt > latestCompletion)) {
              latestCompletion = rec.completedAt;
            }
          } else if (rec.lesson_status === 'incomplete' || rec.lesson_status === 'failed') {
            activeModules++;
          }
        }
      });
      const totalModules = certCourses.length || 8;
      const progressPct = cert.unlocked ? Math.round((completedModules / totalModules) * 100) : 0;
      const status = !cert.unlocked
        ? 'Not Provisioned'
        : (completedModules === totalModules ? 'Complete' : (completedModules > 0 || activeModules > 0 ? 'Active' : 'Not Started'));
      return {
        ...cert,
        totalModules,
        completedModules,
        progressPct,
        pointsAwarded,
        completedAt: completedModules === totalModules ? (latestCompletion || new Date().toISOString()) : null,
        status
      };
    });
  }

  function getCourses() {
    const st = loadState();
    return ALL_COURSES.map(c => {
      const rec = st.scorm[String(c.courseId)] || null;
      const rt = st.ratings[String(c.courseId)] || { stars: 4.9, count: 11 };
      let status = 'Not Started';
      if (rec) {
        if (rec.lesson_status === 'passed' || rec.lesson_status === 'completed') status = 'Complete';
        else if (rec.lesson_status === 'failed') status = 'Active';
        else status = 'Active';
      }
      return {
        ...c,
        status,
        rawStatus: rec ? rec.lesson_status : 'not attempted',
        score: rec ? rec.score_raw : null,
        attempts: rec ? (rec.attempts || 0) : 0,
        lessonLocation: rec ? rec.lesson_location : '0',
        totalTime: rec ? rec.total_time : '00:00:00',
        startedAt: rec ? rec.startedAt : null,
        completedAt: rec ? rec.completedAt : null,
        lastUpdated: rec ? rec.lastUpdated : null,
        rating: rt
      };
    });
  }

  function getModuleDeck(courseId) {
    const cid = Number(courseId);
    const course = ALL_COURSES.find(c => c.courseId === cid);
    if (!course) return null;
    if (course.certId === 1050) {
      const mod = DATA.iemModules.find(m => m.courseId === cid);
      return { course, moduleData: mod, roadmap: DATA.iemRoadmap };
    }
    const roadmap = DATA.live5ModuleTitles[String(course.certId)] || [];
    const certObj = DATA.all22Certificates.find(x => x.id === course.certId);
    return {
      course,
      roadmap,
      moduleData: {
        moduleNumber: course.moduleNumber,
        courseId: course.courseId,
        title: course.title,
        durationMinutes: 30,
        smeList: ['MEC Real Learning Subject Matter Expert Committee', 'Property Management Institute of Canada (PMIC) Advisors'],
        learningObjectives: [
          `Apply core Canadian commercial Building Operations concepts and approved terminology for ${course.title}.`,
          `Distinguish authorized in-house Building Operations responsibilities from work reserved for external qualified professionals.`,
          `Document inspection observations, compliance records, and CMMS follow-up actions accurately.`
        ],
        sections: [
          {
            num: 1,
            title: `${course.title.replace(/^Module\s*\d+\s*[:\-]\s*/i, '')} — Live Certificate Reference Scope`,
            purpose: `Verified module in the live ${course.certTitle} on learning.bodprogram.com.`,
            tos: [
              `${course.certTitle}: ${certObj ? certObj.description : ''}`,
              `Standard 30-minute BOD Captivate architecture: Welcome Splash, Program Orientation, 22-Certificate Overview, 8-Module Roadmap, Learning Objectives, Core Sections, 2-Attempt Knowledge Checks, and 75%-Pass Final Quiz.`,
              `Building Operations personnel monitor, document, perform permitted checks within training and authority, and oversee external qualified professionals.`
            ],
            vo: `Welcome to ${course.title} in the ${course.certTitle}. Across all 22 certificates in the Building Operations Designation Program, Building Operations teams protect safety, reliability, and asset value by pairing disciplined daily observations with clear Work Boundaries and qualified contractor oversight.`,
            operatorBoundary: {
              canDo: 'Conduct daily visual checks, monitor operating logs/alarms, verify compliance documentation, and coordinate approved contractors.',
              cannotDo: 'Perform regulated trade, structural engineering, or statutory life-safety certification work outside personal licences and Work Boundaries.',
              oversight: 'Verify licences, workers\' compensation clearance, insurance, safe on-site execution, and complete CMMS close-out records.'
            }
          }
        ],
        kcs: [
          {
            id: `c${cid}_kc1`,
            afterSection: 1,
            type: 'single',
            title: 'Knowledge Check 1 (Multiple Choice Question)',
            stem: `In ${course.title}, what determines whether Building Operations staff may perform a task in-house?`,
            options: [
              'Having physical keys to the mechanical room.',
              'Assigned Work Boundaries, required qualifications and training, and applicable legal and code requirements.',
              'Whether the equipment is out of sight of tenants.',
              'Whether an external contractor is busy that afternoon.'
            ],
            correct: [1],
            feedbackCorrect: 'Correct! Formal Work Boundaries, training/qualifications, and applicable legal requirements always govern permitted work.',
            feedbackRetry: 'Remember the BOD Editorial Handbook rule: room access or familiarity never authorizes work outside formal Work Boundaries.'
          }
        ],
        summary: `You now understand the operational scope and Work Boundaries for ${course.title} within the ${course.certTitle}. Complete the Final Module Quiz at 75% or higher to record SCORM 1.2 credit.`,
        quiz: [
          {
            id: `c${cid}_q1`,
            type: 'single',
            stem: 'What minimum score is required on a BOD Program Final Module Quiz to pass the module?',
            options: ['50%', '60%', '75% (with up to two attempts per question)', '95% on a single attempt'],
            correct: [2]
          },
          {
            id: `c${cid}_q2`,
            type: 'single',
            stem: 'How does the BOD Common Terminology Guide define external personnel who hold required licences, training, certifications, and authorization to perform regulated work?',
            options: ['Qualified professionals', 'General visitors', 'Retail tenants', 'Leasing agents'],
            correct: [0]
          },
          {
            id: `c${cid}_q3`,
            type: 'single',
            stem: 'Which modal verb is reserved strictly for mandatory legal, regulatory, or organizational requirements across BOD certificates?',
            options: ['May', 'Should', 'Must', 'Could'],
            correct: [2]
          },
          {
            id: `c${cid}_q4`,
            type: 'single',
            stem: 'What final action completes contractor oversight after physical work is inspected and accepted?',
            options: [
              'Discarding test reports.',
              'Archiving warranties, service reports, and updated As-Built Documentation in the CMMS.',
              'Leaving BAS points in permanent manual override.',
              'Skipping work-order closure.'
            ],
            correct: [1]
          }
        ]
      }
    };
  }

  // Smart / Lucene Search Helper ("exact phrase", !exclude, NOT, AND, OR, *, ?)
  function matchesSmartQuery(haystack, query, opts = {}) {
    if (!query || !query.trim()) return true;
    const text = (opts.caseSensitive ? haystack : haystack.toLowerCase());
    const q = (opts.caseSensitive ? query.trim() : query.trim().toLowerCase());
    if (opts.exactMatch) return text.includes(q);

    // Extract quoted phrases
    const phrases = [];
    const stripped = q.replace(/"([^"]+)"/g, (_, ph) => { phrases.push(ph); return ' '; });
    for (const ph of phrases) {
      if (!text.includes(ph)) return false;
    }

    const tokens = stripped.split(/\s+/).filter(Boolean);
    let negateNext = false;
    let orMode = false;
    let anyOrMatched = false;
    let hadOrGroup = false;

    for (let tok of tokens) {
      if (tok === 'and' || tok === '+') continue;
      if (tok === 'not') { negateNext = true; continue; }
      if (tok === 'or') { orMode = true; hadOrGroup = true; continue; }
      let neg = negateNext;
      negateNext = false;
      if (tok.startsWith('!') || tok.startsWith('-')) {
        neg = true;
        tok = tok.slice(1);
      }
      if (!tok) continue;

      let matched = false;
      if (tok.includes('*') || tok.includes('?')) {
        const rxStr = tok.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.');
        matched = new RegExp(rxStr, 'i').test(text);
      } else if (opts.fuzzy && opts.fuzzy !== 'off' && tok.length >= 4) {
        matched = text.includes(tok) || text.includes(tok.slice(0, -1)) || text.includes(tok.slice(1));
      } else if (opts.partialWords === false) {
        const rx = new RegExp(`\\b${tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
        matched = rx.test(text);
      } else {
        matched = text.includes(tok);
      }

      if (neg && matched) return false;
      if (!neg) {
        if (orMode) {
          if (matched) anyOrMatched = true;
          orMode = false;
        } else if (!matched) {
          return false;
        }
      }
    }
    if (hadOrGroup && !anyOrMatched) return false;
    return true;
  }

  // Create a SCORM 1.2 API instance bound to a specific courseId
  function createScorm12API(courseId) {
    const cid = String(courseId);
    let initialized = false;
    let lastError = '0';
    let startEpoch = Date.now();

    function ensureRecord(st) {
      if (!st.scorm[cid]) {
        st.scorm[cid] = {
          courseId: Number(cid),
          lesson_location: '0',
          lesson_status: 'incomplete',
          score_raw: null,
          total_time: '00:00:00',
          suspend_data: '{}',
          attempts: 0,
          completedSlides: [0],
          interactions: [],
          startedAt: new Date().toISOString(),
          completedAt: null,
          lastUpdated: new Date().toISOString()
        };
        st.activity.coursesStarted = (st.activity.coursesStarted || 0) + 1;
      }
      return st.scorm[cid];
    }

    function addSecondsToHHMMSS(prev, addSec) {
      const parts = (prev || '00:00:00').split(':').map(Number);
      const base = (parts[0] || 0) * 3600 + (parts[1] || 0) * 60 + (parts[2] || 0);
      const tot = base + Math.max(0, Math.round(addSec));
      const h = String(Math.floor(tot / 3600)).padStart(2, '0');
      const m = String(Math.floor((tot % 3600) / 60)).padStart(2, '0');
      const s = String(tot % 60).padStart(2, '0');
      return `${h}:${m}:${s}`;
    }

    const cache = {};

    return {
      openAPIs: 1,
      LMSInitialize: function () {
        const st = loadState();
        const rec = ensureRecord(st);
        st.lastLaunchedCourseId = Number(cid);
        st.openPlayerCount = Math.max(1, (st.openPlayerCount || 0) + 1);
        Object.assign(cache, {
          'cmi.core.student_id': st.user.badgeId,
          'cmi.core.student_name': `${st.user.lastName}, ${st.user.firstName}`,
          'cmi.core.lesson_location': rec.lesson_location || '0',
          'cmi.core.lesson_status': rec.lesson_status || 'incomplete',
          'cmi.core.score.raw': rec.score_raw !== null && rec.score_raw !== undefined ? String(rec.score_raw) : '',
          'cmi.core.score.min': '0',
          'cmi.core.score.max': '100',
          'cmi.core.total_time': rec.total_time || '00:00:00',
          'cmi.suspend_data': rec.suspend_data || '{}'
        });
        saveState(st);
        initialized = true;
        startEpoch = Date.now();
        lastError = '0';
        return 'true';
      },
      LMSGetValue: function (element) {
        lastError = '0';
        return cache[element] !== undefined ? cache[element] : '';
      },
      LMSSetValue: function (element, value) {
        if (!initialized) this.LMSInitialize('');
        cache[element] = String(value);
        lastError = '0';
        return 'true';
      },
      LMSCommit: function (extraPayload) {
        const st = loadState();
        const rec = ensureRecord(st);
        const elapsedSec = (Date.now() - startEpoch) / 1000;
        startEpoch = Date.now();

        if (cache['cmi.core.lesson_location'] !== undefined) {
          rec.lesson_location = cache['cmi.core.lesson_location'];
        }
        const incomingStatus = cache['cmi.core.lesson_status'];
        if (incomingStatus) {
          if (!((rec.lesson_status === 'passed' || rec.lesson_status === 'completed') && incomingStatus === 'incomplete')) {
            rec.lesson_status = incomingStatus;
          }
        }
        if (cache['cmi.core.score.raw'] !== undefined && cache['cmi.core.score.raw'] !== '') {
          const numScore = Number(cache['cmi.core.score.raw']);
          if (!Number.isNaN(numScore)) {
            rec.score_raw = rec.score_raw !== null ? Math.max(rec.score_raw, numScore) : numScore;
          }
        }
        if (cache['cmi.suspend_data'] !== undefined) {
          rec.suspend_data = cache['cmi.suspend_data'];
          try {
            const parsed = JSON.parse(rec.suspend_data);
            if (Array.isArray(parsed.completedSlides)) rec.completedSlides = parsed.completedSlides;
            if (parsed.quizSubmitted) rec.attempts = (rec.attempts || 0) + 1;
          } catch (e) {}
        }
        if (extraPayload && typeof extraPayload === 'object') {
          if (Array.isArray(extraPayload.interactions)) rec.interactions = extraPayload.interactions;
        }
        rec.total_time = addSecondsToHHMMSS(rec.total_time, elapsedSec);
        cache['cmi.core.total_time'] = rec.total_time;
        if ((rec.lesson_status === 'passed' || rec.lesson_status === 'completed') && !rec.completedAt) {
          rec.completedAt = new Date().toISOString();
        }
        rec.lastUpdated = new Date().toISOString();
        saveState(st, true);
        if (window.opener && !window.opener.closed && typeof window.opener.bodRefreshFromScorm === 'function') {
          try { window.opener.bodRefreshFromScorm(); } catch (e) {}
        }
        lastError = '0';
        return 'true';
      },
      LMSFinish: function () {
        this.LMSCommit('');
        const st = loadState();
        st.openPlayerCount = Math.max(0, (st.openPlayerCount || 1) - 1);
        saveState(st, true);
        initialized = false;
        this.openAPIs = 0;
        return 'true';
      },
      LMSGetLastError: function () { return lastError; },
      LMSGetErrorString: function (code) { return code === '0' ? 'No error' : 'General SCORM error'; },
      LMSGetDiagnostic: function (code) { return `SCORM 1.2 status ${code}`; }
    };
  }

  // Export CSV with UTF-8 BOM
  function exportTableCSV(filename, headers, rows) {
    const esc = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csv = '\uFEFF' + [headers.map(esc).join(','), ...rows.map(r => r.map(esc).join(','))].join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { document.body.removeChild(a); URL.revokeObjectURL(url); }, 300);
  }

  window.BODStore = {
    DATA,
    ALL_COURSES,
    safeGet,
    safeSet,
    loadState,
    saveState,

    loginAccount: function (account) {
      safeSet(ACTIVE_USER_KEY, account.id);
      const st = loadState();
      if (!st.user || st.user.badgeId !== account.profile.badgeId) {
        st.user = Object.assign({}, st.user, account.profile);
      }
      st.authenticated = true;
      st.activity.logins = (st.activity.logins || 0) + 1;
      saveState(st, true);
      return st;
    },
    logoutAccount: function () {
      const st = loadState();
      st.authenticated = false;
      saveState(st, true);
      return st;
    },
    resetState: function () {
      const uid = safeGet(ACTIVE_USER_KEY);
      const acct = window.BODAuth ? window.BODAuth.getAccountById(uid) : null;
      const fresh = defaultState();
      if (acct) {
        fresh.user = Object.assign({}, fresh.user, acct.profile);
        fresh.authenticated = true;
      }
      saveState(fresh, true);
      return fresh;
    },
    getCertificates,
    getCourses,
    getModuleDeck,
    matchesSmartQuery,
    createScorm12API,
    exportTableCSV,
    onSync: function (cb) {
      window.addEventListener('storage', (e) => { if (e.key === getStorageKey() || e.key === ACTIVE_USER_KEY) cb(); });
      if (bc) bc.addEventListener('message', () => cb());
    }
  };
})();
