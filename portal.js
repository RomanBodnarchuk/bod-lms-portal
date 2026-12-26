/**
 * BOD Program LMS — Complete Portal Controller
 * Replicates LogicBay Performance Center v24.5 (campusId=22, BODHOME) + Live-Calibrated Enhancements:
 * - Login / First-Time 96h Activation / Forgot Access / Terms & Privacy PDFs
 * - Master Shell (Header with ResizeObserver actions + Black SmartMenus Navbar + Recent Consoles)
 * - Home Dashboard (6 Unlocked Certificate Cards incl. NEW Interior & Exterior Maintenance + Welcome + 10-Slide Tour Carousel)
 * - Certification Requirements (Exact 8-Module rows for all 5 Live Certificates + 8-Module IEM + Print Certificate)
 * - Browse Certifications (All 22 Official BOD Certificates + Child Rows + CSV/Copy/Print Exports)
 * - Course Catalog (All 48 Modules + Options Filter + Grid/List View + Course Properties & 5-Star Ratings)
 * - My Transcript (Course History & Certification History Tabs + Printable Transcript)
 * - My Profile, Edit Profile, Change Access Phrase, My Preferences (5 Panels), Channels, and Lucene Global Search
 */
(function () {
  const CAROUSEL_SLIDES = [
    { src: './media/1-Engage6.jpg', caption: 'Slide 1 — Engaging Self-Paced Commercial Building Operations Training' },
    { src: './media/2-22certs1.jpg', caption: 'Slide 2 — 22 Comprehensive BOD Program Certificates (176 Modules)' },
    { src: './media/3-Industry.jpg', caption: 'Slide 3 — Built With Leading Canadian Commercial Real Estate SMEs' },
    { src: './media/4-8mods.jpg', caption: 'Slide 4 — Eight 30-Minute Structured Modules Per Certificate' },
    { src: './media/5-StepbyStep2.jpg', caption: 'Slide 5 — Interactive Step-by-Step Field Procedures & Video Walkthroughs' },
    { src: './media/6-Proven.jpg', caption: 'Slide 6 — Synchronized Voice-Over, Closed Captions & Equipment Diagrams' },
    { src: './media/7-effective.jpg', caption: 'Slide 7 — System Schematics & Real-World Operator Work Boundaries' },
    { src: './media/8-Quiz.jpg', caption: 'Slide 8 — Two-Attempt Formative Checks & 75%-Gated Final Module Quizzes' }
  ];

  let ui = {
    view: 'home', // 'home' | 'cert_reqs' | 'cert_list' | 'course_list' | 'transcript' | 'profile' | 'channels' | 'search' | 'improvements'
    activeCertId: 1050,
    certReqFilter: 'all', // 'all' | 'incomplete'
    certCatalogFilter: 'all',
    certSearch: '',
    expandedCertRows: {},
    courseViewMode: 'grid', // 'grid' | 'list'
    courseSearch: '',
    courseStatusFilter: 'All',
    courseCatalogFilter: 'All',
    courseProficiency: 'All',
    courseNewOnly: false,
    courseRecOnly: false,
    courseOptionsOpen: false,
    transcriptTab: 1,
    transcriptStatus: 'All',
    channelFilter: '',
    globalSearchQuery: '',
    searchOpts: {
      content: true,
      training: true,
      exactMatch: false,
      partialWords: true,
      fuzzy: 'off'
    },
    carouselIdx: 0,
    carouselPaused: false,
    recentMenuOpen: false,
    userMenuOpen: false
  };

  let carouselTimer = null;

  function openModal(title, htmlContent, maxWidth = '740px') {
    document.getElementById('modalTitle').textContent = title;
    document.getElementById('modalBody').innerHTML = htmlContent;
    document.getElementById('modalCard').style.maxWidth = maxWidth;
    document.getElementById('modalOverlay').style.display = 'flex';
  }

  function closeModal() {
    document.getElementById('modalOverlay').style.display = 'none';
  }

  document.getElementById('modalCloseX').onclick = closeModal;
  document.getElementById('modalOverlay').addEventListener('click', (e) => {
    if (e.target.id === 'modalOverlay') closeModal();
  });

  function navigate(view, opts = {}) {
    ui.view = view;
    ui.recentMenuOpen = false;
    ui.userMenuOpen = false;
    if (opts.certId) ui.activeCertId = Number(opts.certId);

    const st = BODStore.loadState();
    const titles = {
      home: 'BOD Home Console',
      cert_reqs: (BODStore.getCertificates().find(c => c.id === ui.activeCertId) || {}).title || 'Certificate Requirements',
      cert_list: 'Browse Certifications (22)',
      course_list: 'Course Catalog (48 Modules)',
      transcript: 'My Transcript',
      profile: 'My Profile',
      channels: 'My Channels',
      search: 'Global Search',
      improvements: 'Live-Course Improvements Audit'
    };
    const label = titles[view] || 'BOD Console';
    st.recentConsoles = [
      { title: label, view, certId: view === 'cert_reqs' ? ui.activeCertId : null, ts: Date.now() },
      ...(st.recentConsoles || []).filter(r => !(r.view === view && r.certId === (view === 'cert_reqs' ? ui.activeCertId : null)))
    ].slice(0, 7);
    BODStore.saveState(st, false);
    renderApp();
  }

  function launchModulePlayer(courseId, mode = 'popup') {
    const url = `./player.html?courseId=${courseId}`;
    if (mode === 'inline') {
      const dock = document.getElementById('inlinePlayerDock');
      const frame = document.getElementById('inlinePlayerFrame');
      frame.src = url;
      dock.style.display = 'block';
      return;
    }
    const win = window.open(url, `bod_scorm_${courseId}`, 'width=1180,height=780,resizable=yes,scrollbars=yes');
    if (!win) {
      // Fallback gracefully to inline docked player if browser blocks popups
      launchModulePlayer(courseId, 'inline');
    }
  }

  window.bodRefreshFromScorm = function () {
    document.getElementById('inlinePlayerDock').style.display = 'none';
    document.getElementById('inlinePlayerFrame').src = 'about:blank';
    renderApp();
  };

  BODStore.onSync(() => renderApp());

  // Warn before closing tab if a SCORM course window is open (exact frameset.jsp appClosing() rule)
  window.addEventListener('beforeunload', (e) => {
    const st = BODStore.loadState();
    if (st.openPlayerCount > 0) {
      e.preventDefault();
      e.returnValue = 'An active BOD Program training module is currently open. Closing this console may interrupt SCORM tracking.';
    }
  });

  // Pause carousel on window blur, resume on focus (exact console.js behavior)
  window.addEventListener('blur', () => { ui.carouselPaused = true; });
  window.addEventListener('focus', () => { ui.carouselPaused = false; });

  function startCarouselTimer() {
    if (carouselTimer) clearInterval(carouselTimer);
    carouselTimer = setInterval(() => {
      if (ui.view !== 'home' || ui.carouselPaused) return;
      ui.carouselIdx = (ui.carouselIdx + 1) % CAROUSEL_SLIDES.length;
      const img = document.getElementById('bodTourImg');
      const cap = document.getElementById('bodTourCaption');
      if (img && cap) {
        img.src = CAROUSEL_SLIDES[ui.carouselIdx].src;
        cap.textContent = `${ui.carouselIdx + 1} / ${CAROUSEL_SLIDES.length} — ${CAROUSEL_SLIDES[ui.carouselIdx].caption}`;
      }
    }, 7000);
  }

  function renderLoginScreen(st) {
    const root = document.getElementById('appRoot');
    root.innerHTML = `
      <div class="bod-login-screen">
        <div class="bod-login-card">
          <div style="padding:32px 28px 26px;text-align:center;">
            <img src="./media/banner.png" alt="BOD Building Operations Designation — MEC Real Learning" class="bod-login-logo mb-3">
            <h4 class="outfit mb-1" style="color:#2d2d2d;">Building Operations Designation (BOD) Program</h4>
            <p style="font-size:14px;color:#666;margin-bottom:22px;">Performance Center Campus 22 · Canadian Commercial Real Estate Learning Portal</p>
            <div class="bod-login-elements text-start">
              <div id="loginErrorBox" class="alert alert-danger py-2 px-3 mb-3" style="display:none;font-size:13.5px;"></div>
              <div class="mb-3">
                <label class="form-label fw-bold mb-1">User Name (Email):</label>
                <input type="text" id="loginUser" class="form-control" maxlength="64" autocomplete="username" placeholder="e.g. chuckn@mediaedge.ca or kevinb@mediaedge.ca" value="">
              </div>
              <div class="mb-3">
                <label class="form-label fw-bold mb-1">Password or Permanent Access Code:</label>
                <div style="display:flex;gap:6px;">
                  <input type="password" id="loginSecret" class="form-control" maxlength="64" autocomplete="current-password" placeholder="Enter your BOD password or Permanent Access Code" value="">
                  <button type="button" class="btn btn-outline-secondary" id="toggleEyeBtn" title="Show / Hide Password">👁</button>
                </div>
              </div>
              <div class="d-grid gap-2 mt-3">
                <button type="button" class="btn btn-bod-primary py-2 fw-bold" id="btnDoLogin">⇥ Login to BOD Campus</button>
              </div>
              <div style="display:flex;justify-content:space-between;margin-top:14px;font-size:13.5px;">
                <a href="#" id="lnkForgot" style="color:#000;">Need your permanent link?</a>
                <a href="#" id="lnkSupportLogin" style="color:#0077C8;">Contact Help Centre</a>
              </div>
            </div>
          </div>
          <div class="bod-login-footer d-flex flex-wrap justify-content-between align-items-center gap-2">
            <div>
              <a href="./legal/BOD_Program_TermsandConditions.pdf" target="_blank" style="color:#000;margin-right:16px;font-weight:600;">Terms of Service (PDF)</a>
              <a href="./legal/BOD_Program_PrivacyPolicy.pdf" target="_blank" style="color:#000;font-weight:600;">Privacy Policy (PDF)</a>
            </div>
            <div style="color:#555;">MEC Real Learning Inc. · BOD Program Executive Review Portal</div>
          </div>
        </div>
      </div>
    `;

    document.getElementById('toggleEyeBtn').onclick = () => {
      const inp = document.getElementById('loginSecret');
      inp.type = inp.type === 'password' ? 'text' : 'password';
    };
    const doLogin = () => {
      const u = document.getElementById('loginUser').value;
      const p = document.getElementById('loginSecret').value;
      const errBox = document.getElementById('loginErrorBox');
      const res = window.BODAuth.authenticate(u, p);
      if (!res.ok) {
        errBox.textContent = res.error;
        errBox.style.display = 'block';
        return;
      }
      errBox.style.display = 'none';
      BODStore.loginAccount(res.account);
      renderApp();
    };
    document.getElementById('btnDoLogin').onclick = doLogin;
    document.getElementById('loginUser').addEventListener('keydown', (e) => { if (e.key === 'Enter') doLogin(); });
    document.getElementById('loginSecret').addEventListener('keydown', (e) => { if (e.key === 'Enter') doLogin(); });
    document.getElementById('lnkForgot').onclick = (e) => {
      e.preventDefault();
      openModal('Permanent Executive Access & Recovery', `
        <p><strong>No expiring links:</strong> Your BOD Executive Review Portal uses a permanent, non-expiring access link that works on desktop, tablet, and corporate browsers without being invalidated by email security scanners.</p>
        <ul style="font-size:14px;line-height:1.65;">
          <li><strong>Option 1 (1-Click):</strong> Open your bookmarked Permanent Access Link to sign in automatically.</li>
          <li><strong>Option 2 (Backup Code):</strong> Paste your Permanent Access Code directly into the Password field above and click <em>Login to BOD Campus</em>.</li>
          <li><strong>Option 3 (Need a Fresh Copy):</strong> Email <strong>roman@wisdomtwin.ai</strong> or <strong>chuckn@mediaedge.ca</strong> to have your personal link resent immediately.</li>
        </ul>
      `, '560px');
    };
    document.getElementById('lnkSupportLogin').onclick = (e) => { e.preventDefault(); showHelpModal(); };
  }

  function showFirstTimeActivationModal() {
    openModal('First-Time User Access (4-Step BOD Activation)', `
      <ol style="font-size:14.5px;line-height:1.6;">
        <li><strong>Step 1:</strong> Verify your unique 96-hour BOD activation token. <span class="badge bg-success">Verified</span></li>
        <li><strong>Step 2:</strong> Review and accept the <a href="./legal/BOD_Program_TermsandConditions.pdf" target="_blank">BOD Program Terms &amp; Conditions</a>.</li>
        <li><strong>Step 3:</strong> Confirm your learner profile and account settings.</li>
        <li><strong>Step 4:</strong> Enter the BOD Program Campus and begin your certificate training.</li>
      </ol>
      <div class="form-check my-3">
        <input class="form-check-input" type="checkbox" id="chkAcceptTerms" checked>
        <label class="form-check-label fw-bold" for="chkAcceptTerms">I accept the MEC Real Learning Inc. / BOD Program Terms and Conditions and Privacy Policy.</label>
      </div>
      <button class="btn btn-bod-cyan" id="btnCompleteActivation">Accept &amp; Enter BOD Campus ▶</button>
    `, '600px');
    document.getElementById('btnCompleteActivation').onclick = () => {
      if (!document.getElementById('chkAcceptTerms').checked) return;
      const s = BODStore.loadState();
      s.authenticated = true;
      BODStore.saveState(s);
      closeModal();
      renderApp();
    };
  }

  function showHelpModal() {
    const p = BODStore.DATA.platform;
    openModal('Contact BOD Program Help Centre', `
      <div class="text-center mb-3">
        <img src="./media/BOD_MEC_Logo_3.png" alt="BOD MEC" style="max-height:70px;">
      </div>
      <p>Need assistance with your Building Operations Designation (BOD) certificates, module quizzes, or corporate enrollment?</p>
      <div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:14px 16px;font-size:15px;">
        <div class="mb-2"><strong>Help Centre Email:</strong> ${p.supportEmail}</div>
        <div class="mb-2"><strong>Help Centre Telephone:</strong> ${p.supportPhone}</div>
        <div><strong>Certificate Provisioning &amp; SVP Contact:</strong> ${p.programContact}</div>
      </div>
    `, '540px');
  }

  function showPreferencesModal() {
    const st = BODStore.loadState();
    const pr = st.preferences;
    openModal('My Preferences', `
      <div style="display:grid;gap:14px;font-size:14.5px;">
        <div class="p-3 border rounded bg-light">
          <h6 class="outfit mb-2">1. Menu Preferences</h6>
          <label class="form-check"><input type="checkbox" class="form-check-input" id="pfHover" ${pr.hoverDescriptions ? 'checked' : ''}> Show content descriptions on hover</label>
        </div>
        <div class="p-3 border rounded bg-light">
          <h6 class="outfit mb-2">2. Login Preferences</h6>
          <label class="form-check mb-2"><input type="checkbox" class="form-check-input" id="pfCampusChk" ${pr.alwaysPreferredCampus ? 'checked' : ''}> Always take me to my preferred campus</label>
          <select class="form-select form-select-sm" id="pfCampusSel">
            <option value="Building Operations Designation" ${pr.preferredCampus === 'Building Operations Designation' ? 'selected' : ''}>Building Operations Designation (Campus 22)</option>
            <option value="None" ${pr.preferredCampus === 'None' ? 'selected' : ''}>None</option>
          </select>
        </div>
        <div class="p-3 border rounded bg-light">
          <h6 class="outfit mb-2">3. Email Notification Preferences</h6>
          <label class="form-check"><input type="checkbox" class="form-check-input" id="pfEm1" ${pr.emailDevPlan ? 'checked' : ''}> Development plan &amp; certificate assignment updates</label>
          <label class="form-check"><input type="checkbox" class="form-check-input" id="pfEm2" ${pr.emailUpdates ? 'checked' : ''}> Module revision &amp; new BOD certificate releases</label>
          <label class="form-check"><input type="checkbox" class="form-check-input" id="pfEm3" ${pr.emailApprovals ? 'checked' : ''}> Supervisor / channel approval notifications</label>
          <label class="form-check"><input type="checkbox" class="form-check-input" id="pfEm4" ${pr.emailResources ? 'checked' : ''}> New downloadable field checklists &amp; resources</label>
        </div>
        <div class="p-3 border rounded bg-light">
          <h6 class="outfit mb-2">4. Mobile &amp; Instructor-Led Preferences</h6>
          <label class="form-check"><input type="checkbox" class="form-check-input" id="pfMob" ${pr.mobileZoom ? 'checked' : ''}> Enable pinch-zooming on mobile devices</label>
          <label class="form-check"><input type="checkbox" class="form-check-input" id="pfIlt" ${pr.iltEnrollment ? 'checked' : ''}> Receive workshop enrollment &amp; waitlist alerts</label>
        </div>
      </div>
      <div class="mt-3 text-end">
        <button class="btn btn-outline-secondary me-2" id="pfCancel">Cancel</button>
        <button class="btn btn-bod-primary" id="pfSave">Save Preferences</button>
      </div>
    `, '614px');
    document.getElementById('pfCancel').onclick = closeModal;
    document.getElementById('pfSave').onclick = () => {
      const s = BODStore.loadState();
      Object.assign(s.preferences, {
        hoverDescriptions: document.getElementById('pfHover').checked,
        alwaysPreferredCampus: document.getElementById('pfCampusChk').checked,
        preferredCampus: document.getElementById('pfCampusSel').value,
        emailDevPlan: document.getElementById('pfEm1').checked,
        emailUpdates: document.getElementById('pfEm2').checked,
        emailApprovals: document.getElementById('pfEm3').checked,
        emailResources: document.getElementById('pfEm4').checked,
        mobileZoom: document.getElementById('pfMob').checked,
        iltEnrollment: document.getElementById('pfIlt').checked
      });
      BODStore.saveState(s);
      closeModal();
    };
  }

  function showCoursePropsModal(courseId) {
    const c = BODStore.getCourses().find(x => x.courseId === Number(courseId));
    if (!c) return;
    openModal(`Course Properties — ${c.title}`, `
      <div style="display:flex;gap:18px;align-items:flex-start;flex-wrap:wrap;margin-bottom:16px;">
        <img src="${c.thumb}" alt="${c.title}" style="width:104px;height:104px;object-fit:contain;border:1px solid #dee2e6;border-radius:8px;padding:6px;background:#f8f9fa;">
        <div style="flex:1;min-width:240px;">
          <div style="font-size:12px;font-weight:700;color:#0077C8;text-transform:uppercase;">${c.certTitle}</div>
          <h4 class="outfit mt-1 mb-2">${c.title}</h4>
          <p style="font-size:14.5px;color:#444;margin-bottom:10px;">${c.description}</p>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button class="btn btn-sm btn-bod-cyan" id="modalLaunchPopup">▶ Launch in SCORM Popup</button>
            <button class="btn btn-sm btn-bod-primary" id="modalLaunchInline">⛶ Launch Full-Screen Here</button>
          </div>
        </div>
      </div>
      <table class="bod-table" style="font-size:13.5px;">
        <tbody>
          <tr><th style="width:34%;">Course ID / Format</th><td>#${c.courseId} · ${c.type} (SCORM 1.2 / Enhanced HTML5 Captivate)</td></tr>
          <tr><th>Current Status &amp; Best Score</th><td><strong>${c.status}</strong> ${c.score !== null ? `· Best Quiz Score: <strong>${c.score}%</strong>` : ''}</td></tr>
          <tr><th>Duration &amp; Training Points</th><td>${c.durationMinutes} Minutes · ${c.points} BOD Points</td></tr>
          <tr><th>Proficiency &amp; Language</th><td>${c.proficiency} · ${c.locale} (Canadian English Editorial Standard)</td></tr>
          <tr><th>Pass Threshold &amp; Attempts</th><td>75% minimum on Final Quiz · Two (2) attempts per question</td></tr>
          <tr><th>Learner Rating</th><td>
            <span id="ratingSummary">★ ${c.rating.stars} / 5.0 (${c.rating.count} ratings)</span>
            <span style="margin-left:12px;">Rate:
              ${[1,2,3,4,5].map(n => `<button class="btn btn-sm btn-outline-warning py-0 px-2 ms-1 rate-star-btn" data-stars="${n}">${n}★</button>`).join('')}
            </span>
          </td></tr>
        </tbody>
      </table>
    `, '700px');

    document.getElementById('modalLaunchPopup').onclick = () => { closeModal(); launchModulePlayer(c.courseId, 'popup'); };
    document.getElementById('modalLaunchInline').onclick = () => { closeModal(); launchModulePlayer(c.courseId, 'inline'); };
    document.querySelectorAll('.rate-star-btn').forEach(btn => {
      btn.onclick = () => {
        const stars = Number(btn.dataset.stars);
        const s = BODStore.loadState();
        const prev = s.ratings[String(c.courseId)] || { stars: 4.9, count: 11 };
        const cnt = prev.count + 1;
        const avg = Math.round(((prev.stars * prev.count + stars) / cnt) * 10) / 10;
        s.ratings[String(c.courseId)] = { stars: avg, count: cnt };
        BODStore.saveState(s);
        document.getElementById('ratingSummary').textContent = `★ ${avg} / 5.0 (${cnt} ratings) — Saved!`;
      };
    });
  }

  function renderHomeView(certs) {
    // Provisioned dashboard certificates: NEW IEM (1050) + the 5 live unlocked certificates (1007, 945, 553, 296, 1029)
    const order = [1050, 1007, 945, 553, 296, 1029];
    const provisioned = order.map(id => certs.find(c => c.id === id)).filter(Boolean);
    const welcomeCollapsed = BODStore.safeGet('ppc_22_BODHOME~CP_873~State') === 'collapsed';
    const slide = CAROUSEL_SLIDES[ui.carouselIdx];

    return `
      <div class="row g-3">
        <div class="col-12 col-lg-6">
          ${provisioned.map(cert => {
            const collapsed = BODStore.safeGet(`ppc_22_BODHOME~CP_${cert.id}~State`) === 'collapsed';
            return `
              <div class="bod-card">
                <div class="bod-card-header">
                  <span>
                    ${cert.title}
                    ${cert.isNew ? '<span class="badge ms-2" style="background:#0077C8;color:#fff;font-size:11px;">NEW · LIVE-CALIBRATED M1–M8</span>' : ''}
                  </span>
                  <button class="btn btn-sm btn-link text-dark text-decoration-none p-0 toggle-widget-btn" data-wid="CP_${cert.id}">
                    ${collapsed ? '▼ Expand' : '▲'}
                  </button>
                </div>
                ${collapsed ? '' : `
                  <div class="cert-tile-body open-cert-btn" data-cid="${cert.id}" title="Click to open ${cert.title} modules">
                    <div class="cert-tile-thumb-wrap">
                      <img src="${cert.thumb}" alt="${cert.title}">
                    </div>
                    <div>
                      <h3 class="cert-tile-title">${cert.title}</h3>
                      <div style="font-size:13px;color:#dbe4ec;margin-top:6px;">
                        ${cert.completedModules} of ${cert.totalModules} Modules Completed · Click to Open Modules
                      </div>
                    </div>
                  </div>
                  <div class="cert-tile-footer open-cert-btn" data-cid="${cert.id}" title="View Certification Requirements (${cert.progressPct}%)">
                    <span style="font-size:12.5px;font-weight:600;min-width:88px;">Progress: ${cert.progressPct}%</span>
                    <div class="bod-progress-track">
                      <div class="bod-progress-fill" style="width:${Math.max(cert.progressPct, 0)}%;">${cert.progressPct > 8 ? cert.progressPct + '%' : ''}</div>
                    </div>
                  </div>
                `}
              </div>
            `;
          }).join('')}
        </div>

        <div class="col-12 col-lg-6">
          <div class="bod-card">
            <div class="bod-card-header">
              <span>Welcome to the Building Operations Designation (BOD) Program</span>
              <button class="btn btn-sm btn-link text-dark text-decoration-none p-0 toggle-widget-btn" data-wid="CP_873">
                ${welcomeCollapsed ? '▼ Expand' : '▲'}
              </button>
            </div>
            ${welcomeCollapsed ? '' : `
              <div style="padding:16px 18px;font-size:15px;">
                <p class="mb-2">Welcome to the <strong>Building Operations Designation (BOD) Program</strong> delivered by MEC Real Learning and the Property Management Institute of Canada.</p>
                <p class="mb-2">The full BOD curriculum comprises <strong>22 industry-validated certificates</strong> (8 thirty-minute modules per certificate). Your account is provisioned with the <strong>5 live certificates</strong> plus the newly upgraded <strong>Interior &amp; Exterior Maintenance Certificate (Modules 1 to 8)</strong>.</p>
                <p class="mb-2">For access to additional certificates, contact <strong>chuckn@mediaedge.ca</strong>. <em>Please click any certificate image on the left to begin or resume your training.</em></p>
                <div class="mt-3 d-flex flex-wrap gap-2">
                  <button class="btn btn-sm btn-bod-cyan" id="btnQuickStartIem">▶ Launch Interior &amp; Exterior Maintenance (Module 1)</button>
                  <button class="btn btn-sm btn-outline-dark" id="btnOpenAudit">★ View 6 Live-Course Content Upgrades</button>
                </div>
              </div>
            `}
          </div>

          <div class="bod-card d-none d-md-block">
            <div class="bod-card-header">
              <span>BOD Program Tour (8 Modules · Step-by-Step · Gated 75% Quizzes)</span>
              <span style="font-size:12px;color:#666;">Auto-advances every 7s</span>
            </div>
            <div class="bod-carousel-stage">
              <img id="bodTourImg" src="${slide.src}" alt="BOD Tour Slide">
            </div>
            <div class="bod-carousel-footer">
              <button class="btn btn-sm btn-outline-secondary" id="carPrevBtn">◀ Prev</button>
              <span id="bodTourCaption" style="font-weight:600;color:#333;text-align:center;">${ui.carouselIdx + 1} / ${CAROUSEL_SLIDES.length} — ${slide.caption}</span>
              <button class="btn btn-sm btn-outline-secondary" id="carNextBtn">Next ▶</button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderCertRequirementsView(certs, courses, st) {
    const cert = certs.find(c => c.id === ui.activeCertId) || certs[0];
    let modList = courses.filter(c => c.certId === cert.id).sort((a, b) => a.moduleNumber - b.moduleNumber);
    if (ui.certReqFilter === 'incomplete') {
      modList = modList.filter(m => m.status !== 'Complete');
    }

    return `
      <div class="bod-card">
        <div class="bod-card-header dark-header">
          <span>Certification Requirements — ${cert.title}</span>
          <button class="btn btn-sm btn-light" id="btnBackHome">← Back to Dashboard</button>
        </div>
        <div style="padding:18px;">
          <div style="display:flex;gap:18px;align-items:center;flex-wrap:wrap;margin-bottom:18px;padding-bottom:14px;border-bottom:1px solid #e2e5e9;">
            <img src="${cert.thumb}" alt="${cert.title}" style="width:88px;height:88px;object-fit:contain;border:1px solid #dee2e6;border-radius:8px;padding:4px;background:#fff;">
            <div style="flex:1;min-width:250px;">
              <h3 class="outfit mb-1" style="font-size:22px;">${cert.title}</h3>
              <p class="mb-2" style="font-size:14.5px;color:#555;">${cert.description}</p>
              <div style="max-width:420px;display:flex;align-items:center;gap:10px;">
                <div class="bod-progress-track" style="background:#dee2e6;">
                  <div class="bod-progress-fill" style="width:${cert.progressPct}%;">${cert.progressPct > 10 ? cert.progressPct + '%' : ''}</div>
                </div>
                <strong style="font-size:13.5px;">${cert.completedModules} / ${cert.totalModules} Complete (${cert.progressPct}%)</strong>
              </div>
            </div>
            <div class="d-flex flex-column gap-2">
              <button class="btn btn-sm btn-bod-cyan" id="btnPrintCert">🖨 Print Official Certificate</button>
              <button class="btn btn-sm btn-outline-secondary" id="btnCertResources">📎 Editorial &amp; SME Standards</button>
            </div>
          </div>

          <div class="bod-dt-toolbar">
            <div class="d-flex align-items-center gap-2">
              <label class="fw-bold" style="font-size:14px;">Show:</label>
              <select class="form-select form-select-sm" id="selReqFilter" style="width:160px;">
                <option value="all" ${ui.certReqFilter === 'all' ? 'selected' : ''}>All Modules (8)</option>
                <option value="incomplete" ${ui.certReqFilter === 'incomplete' ? 'selected' : ''}>Incomplete Only</option>
              </select>
            </div>
            <div style="font-size:13px;color:#555;">
              Pass Gate: <strong>75% minimum</strong> on each module's Final Quiz (2 attempts per question) · Last-launched module highlighted in blue
            </div>
          </div>

          <div class="table-responsive">
            <table class="bod-table">
              <thead>
                <tr>
                  <th style="width:70px;">Mod #</th>
                  <th>Module Name</th>
                  <th style="width:130px;">Status</th>
                  <th style="width:115px;">Best Score</th>
                  <th style="width:110px;">Time Logged</th>
                  <th style="width:245px;">Actions</th>
                </tr>
              </thead>
              <tbody>
                ${modList.map(m => `
                  <tr class="${m.courseId === st.lastLaunchedCourseId ? 'hilite-current' : ''}">
                    <td><strong>Module ${m.moduleNumber}</strong></td>
                    <td>
                      <a href="#" class="fw-bold text-decoration-none course-props-lnk" data-cid="${m.courseId}" style="color:#000;">${m.title}</a>
                      ${m.isFullInteractive ? '<span class="badge bg-info text-dark ms-2" style="font-size:10.5px;">Full Interactive Deck</span>' : ''}
                    </td>
                    <td>
                      <span class="badge ${m.status === 'Complete' ? 'bg-success' : (m.status === 'Active' ? 'bg-warning text-dark' : 'bg-secondary')}">${m.status}</span>
                    </td>
                    <td>${m.score !== null ? `<strong>${m.score}%</strong>` : '—'}</td>
                    <td>${m.totalTime}</td>
                    <td>
                      <button class="btn btn-sm btn-bod-cyan me-1 launch-mod-btn" data-cid="${m.courseId}" data-mode="popup">▶ Launch</button>
                      <button class="btn btn-sm btn-bod-primary me-1 launch-mod-btn" data-cid="${m.courseId}" data-mode="inline" title="Play Full-Screen In-Tab">⛶ In-Tab</button>
                      <button class="btn btn-sm btn-outline-secondary course-props-lnk" data-cid="${m.courseId}" title="Properties &amp; Rating">ℹ</button>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  function renderBrowseCertificationsView(certs) {
    const unlockedCatalogs = certs.filter(c => c.unlocked);
    const filtered = certs.filter(c => {
      if (ui.certCatalogFilter !== 'all' && String(c.id) !== ui.certCatalogFilter) return false;
      const hay = `${c.title} ${c.description} ${c.industry} ${c.status}`;
      return BODStore.matchesSmartQuery(hay, ui.certSearch);
    });

    return `
      <div class="bod-card">
        <div class="bod-card-header dark-header">
          <span>Certifications — Full 22-Certificate BOD Program Directory</span>
          <span style="font-size:13px;">Provisioned: 6 Certificates · Total Catalog: 22 Certificates</span>
        </div>
        <div style="padding:18px;">
          <div class="bod-dt-toolbar">
            <div class="d-flex flex-wrap align-items-center gap-2">
              <label class="fw-bold" style="font-size:14px;">Catalog:</label>
              <select class="form-select form-select-sm" id="selCertCatalog" style="width:280px;">
                <option value="all">All 22 BOD Certificates</option>
                ${unlockedCatalogs.map(c => `<option value="${c.id}" ${ui.certCatalogFilter === String(c.id) ? 'selected' : ''}>${c.catalogId} — ${c.title}</option>`).join('')}
              </select>
              <input type="search" class="form-control form-control-sm" id="inpCertSearch" placeholder='Smart Search (e.g. "water" !math)' value="${ui.certSearch}" style="width:250px;">
            </div>
            <div class="bod-export-group btn-group">
              <button class="btn btn-outline-secondary" id="expCertCopy">Copy</button>
              <button class="btn btn-outline-secondary" id="expCertCsv">CSV</button>
              <button class="btn btn-outline-secondary" onclick="window.print()">Print</button>
            </div>
          </div>

          <div class="table-responsive">
            <table class="bod-table">
              <thead>
                <tr>
                  <th style="width:42px;">+</th>
                  <th>Name</th>
                  <th style="width:155px;">Action</th>
                  <th style="width:145px;">Status</th>
                  <th style="width:130px;">Progress</th>
                  <th style="width:130px;">Points Available</th>
                </tr>
              </thead>
              <tbody>
                ${filtered.map(c => {
                  const exp = !!ui.expandedCertRows[c.id];
                  return `
                    <tr>
                      <td>
                        <button class="btn btn-sm btn-outline-secondary py-0 px-2 exp-cert-row" data-cid="${c.id}">${exp ? '−' : '+'}</button>
                      </td>
                      <td>
                        <strong>${c.num}. ${c.title}</strong>
                        ${c.isNew ? '<span class="badge ms-1" style="background:#0077C8;color:#fff;">NEW</span>' : ''}
                      </td>
                      <td>
                        ${c.unlocked
                          ? `<button class="btn btn-sm btn-bod-primary open-cert-btn" data-cid="${c.id}">View 8 Modules</button>`
                          : `<button class="btn btn-sm btn-outline-secondary req-access-btn" data-title="${c.title}">Request Access</button>`}
                      </td>
                      <td><span class="badge ${c.status === 'Complete' ? 'bg-success' : (c.status === 'Active' ? 'bg-warning text-dark' : 'bg-secondary')}">${c.status}</span></td>
                      <td>${c.unlocked ? `${c.completedModules}/8 (${c.progressPct}%)` : '—'}</td>
                      <td>${c.points} pts</td>
                    </tr>
                    ${exp ? `
                      <tr class="bod-child-row">
                        <td></td>
                        <td colspan="5">
                          <div><strong>Description:</strong> ${c.description}</div>
                          <div class="mt-1"><strong>Industry:</strong> ${c.industry} · <strong>Points Awarded:</strong> ${c.pointsAwarded} / ${c.points} · <strong>Access Details:</strong> ${c.unlocked ? 'Provisioned for active role' : 'Contact chuckn@mediaedge.ca to unlock'}</div>
                        </td>
                      </tr>
                    ` : ''}
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  function renderCourseCatalogView(certs, courses) {
    const unlockedCerts = certs.filter(c => c.unlocked);
    const filtered = courses.filter(c => {
      if (ui.courseStatusFilter !== 'All' && c.status !== ui.courseStatusFilter) return false;
      if (ui.courseCatalogFilter !== 'All' && String(c.certId) !== ui.courseCatalogFilter) return false;
      if (ui.courseProficiency !== 'All' && c.proficiency !== ui.courseProficiency) return false;
      if (ui.courseNewOnly && !c.isNew) return false;
      if (ui.courseRecOnly && !c.recommended) return false;
      const hay = `${c.title} ${c.certTitle} ${c.description} ${c.keywords}`;
      return BODStore.matchesSmartQuery(hay, ui.courseSearch);
    });

    return `
      <div class="bod-card">
        <div class="bod-card-header dark-header">
          <span>Course Listing — All 48 Provisioned BOD Modules</span>
          <div class="btn-group btn-group-sm">
            <button class="btn ${ui.courseViewMode === 'grid' ? 'btn-info text-white' : 'btn-outline-light'}" id="btnViewGrid">⊞ Grid View</button>
            <button class="btn ${ui.courseViewMode === 'list' ? 'btn-info text-white' : 'btn-outline-light'}" id="btnViewList">☰ List View</button>
          </div>
        </div>
        <div style="padding:18px;">
          <div class="d-flex flex-wrap gap-2 align-items-center justify-content-between mb-3">
            <div class="d-flex flex-wrap gap-2 align-items-center">
              <input type="search" class="form-control form-control-sm" id="inpCourseSearch" placeholder="Search 48 modules (e.g. chiller, roof, WHMIS)..." value="${ui.courseSearch}" style="width:290px;">
              <button class="btn btn-sm btn-outline-dark" id="btnToggleCourseOpts">⚙ Options ${ui.courseOptionsOpen ? '▲' : '▼'}</button>
              <label class="form-check form-switch ms-2 mb-0"><input class="form-check-input" type="checkbox" id="swNewOnly" ${ui.courseNewOnly ? 'checked' : ''}> <span style="font-size:13.5px;">New (IEM)</span></label>
              <label class="form-check form-switch ms-2 mb-0"><input class="form-check-input" type="checkbox" id="swRecOnly" ${ui.courseRecOnly ? 'checked' : ''}> <span style="font-size:13.5px;">Recommended</span></label>
            </div>
            <span style="font-size:13px;color:#555;">Showing <strong>${filtered.length}</strong> of ${courses.length} modules</span>
          </div>

          ${ui.courseOptionsOpen ? `
            <div class="p-3 mb-3 border rounded bg-light row g-2">
              <div class="col-12 col-md-4">
                <label class="form-label small fw-bold mb-1">Certificate Catalog</label>
                <select class="form-select form-select-sm" id="fltCourseCat">
                  <option value="All">All Provisioned Certificates (6)</option>
                  ${unlockedCerts.map(c => `<option value="${c.id}" ${ui.courseCatalogFilter === String(c.id) ? 'selected' : ''}>${c.title}</option>`).join('')}
                </select>
              </div>
              <div class="col-6 col-md-4">
                <label class="form-label small fw-bold mb-1">Course Status</label>
                <select class="form-select form-select-sm" id="fltCourseStat">
                  ${['All', 'Not Started', 'Active', 'Complete'].map(s => `<option value="${s}" ${ui.courseStatusFilter === s ? 'selected' : ''}>${s}</option>`).join('')}
                </select>
              </div>
              <div class="col-6 col-md-4">
                <label class="form-label small fw-bold mb-1">Proficiency Level</label>
                <select class="form-select form-select-sm" id="fltCourseProf">
                  ${['All', 'Foundation', 'Intermediate', 'Expert'].map(p => `<option value="${p}" ${ui.courseProficiency === p ? 'selected' : ''}>${p}</option>`).join('')}
                </select>
              </div>
            </div>
          ` : ''}

          ${ui.courseViewMode === 'grid' ? `
            <div class="course-grid">
              ${filtered.map(c => `
                <div class="course-grid-card">
                  <div style="background:#444444;padding:14px;display:flex;align-items:center;gap:12px;cursor:pointer;" class="course-props-lnk" data-cid="${c.courseId}">
                    <img src="${c.thumb}" alt="${c.title}" style="width:58px;height:58px;object-fit:contain;background:#fff;border-radius:6px;padding:3px;">
                    <div style="color:#fff;">
                      <div style="font-size:11px;color:#8fd3f4;font-weight:700;text-transform:uppercase;">${c.certTitle.replace(' Certificate', '')}</div>
                      <div class="outfit" style="font-size:15px;line-height:1.25;">${c.title}</div>
                    </div>
                  </div>
                  <div style="padding:12px 14px;flex:1;display:flex;flex-direction:column;justify-content:space-between;font-size:13.5px;">
                    <p style="color:#555;margin-bottom:10px;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;">${c.description}</p>
                    <div>
                      <div class="d-flex justify-content-between align-items-center mb-2">
                        <span class="badge ${c.status === 'Complete' ? 'bg-success' : (c.status === 'Active' ? 'bg-warning text-dark' : 'bg-secondary')}">${c.status}${c.score !== null ? ` (${c.score}%)` : ''}</span>
                        <span style="color:#d97706;font-weight:700;">★ ${c.rating.stars}</span>
                      </div>
                      <div class="d-flex gap-1">
                        <button class="btn btn-sm btn-bod-cyan flex-grow-1 launch-mod-btn" data-cid="${c.courseId}" data-mode="popup">▶ Launch</button>
                        <button class="btn btn-sm btn-bod-primary launch-mod-btn" data-cid="${c.courseId}" data-mode="inline" title="Play In-Tab">⛶</button>
                        <button class="btn btn-sm btn-outline-secondary course-props-lnk" data-cid="${c.courseId}">Details</button>
                      </div>
                    </div>
                  </div>
                </div>
              `).join('')}
            </div>
          ` : `
            <div class="table-responsive">
              <table class="bod-table">
                <thead><tr><th>Certificate</th><th>Module Title</th><th>Level</th><th>Status</th><th>Rating</th><th>Action</th></tr></thead>
                <tbody>
                  ${filtered.map(c => `
                    <tr>
                      <td>${c.certTitle}</td>
                      <td><a href="#" class="fw-bold text-dark course-props-lnk" data-cid="${c.courseId}">${c.title}</a></td>
                      <td>${c.proficiency}</td>
                      <td><span class="badge ${c.status === 'Complete' ? 'bg-success' : (c.status === 'Active' ? 'bg-warning text-dark' : 'bg-secondary')}">${c.status}</span></td>
                      <td>★ ${c.rating.stars}</td>
                      <td>
                        <button class="btn btn-sm btn-bod-cyan launch-mod-btn" data-cid="${c.courseId}" data-mode="popup">▶ Launch</button>
                        <button class="btn btn-sm btn-bod-primary ms-1 launch-mod-btn" data-cid="${c.courseId}" data-mode="inline">⛶ In-Tab</button>
                      </td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          `}
        </div>
      </div>
    `;
  }

  function renderTranscriptView(certs, courses) {
    const nowFmt = new Date().toLocaleString('en-CA', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' });
    const courseRows = courses.filter(c => {
      if (ui.transcriptStatus === 'All') return true;
      return c.status === ui.transcriptStatus;
    });
    const unlockedCerts = certs.filter(c => c.unlocked);

    return `
      <div class="bod-card">
        <div class="bod-card-header dark-header">
          <span>Building Operations Designation — ${nowFmt}</span>
          <button class="btn btn-sm btn-light" id="btnPrintTranscriptModal">🖨 Print Transcript</button>
        </div>
        <div style="padding:18px;">
          <ul class="nav nav-tabs mb-3">
            <li class="nav-item">
              <button class="nav-link ${ui.transcriptTab === 1 ? 'active fw-bold' : ''}" id="tabTrans1">Course History (${courses.filter(c => c.status !== 'Not Started').length} Started / ${courses.filter(c => c.status === 'Complete').length} Complete)</button>
            </li>
            <li class="nav-item">
              <button class="nav-link ${ui.transcriptTab === 2 ? 'active fw-bold' : ''}" id="tabTrans2">Certification History (${unlockedCerts.length})</button>
            </li>
          </ul>

          ${ui.transcriptTab === 1 ? `
            <div class="bod-dt-toolbar">
              <div class="d-flex align-items-center gap-2">
                <label class="fw-bold" style="font-size:14px;">Course Status:</label>
                <select class="form-select form-select-sm" id="selTransStatus" style="width:180px;">
                  ${['All', 'Active', 'Complete', 'Not Started'].map(s => `<option value="${s}" ${ui.transcriptStatus === s ? 'selected' : ''}>${s}</option>`).join('')}
                </select>
              </div>
              <div class="bod-export-group btn-group">
                <button class="btn btn-outline-secondary" id="expTransCsv">CSV Export</button>
              </div>
            </div>
            <div class="table-responsive">
              <table class="bod-table">
                <thead>
                  <tr><th>Certificate</th><th>Module</th><th>Status</th><th>Best Quiz Score</th><th>Total Time</th><th>Action</th></tr>
                </thead>
                <tbody>
                  ${courseRows.map(c => `
                    <tr>
                      <td>${c.certTitle}</td>
                      <td><strong>${c.title}</strong></td>
                      <td><span class="badge ${c.status === 'Complete' ? 'bg-success' : (c.status === 'Active' ? 'bg-warning text-dark' : 'bg-secondary')}">${c.status}</span></td>
                      <td>${c.score !== null ? `<strong>${c.score}%</strong>` : '—'}</td>
                      <td>${c.totalTime}</td>
                      <td>
                        <button class="btn btn-sm btn-bod-cyan launch-mod-btn" data-cid="${c.courseId}" data-mode="popup">${c.status === 'Complete' ? 'Review' : 'Launch'}</button>
                        ${c.status === 'Complete' ? `<button class="btn btn-sm btn-outline-success ms-1 print-mod-cert" data-cert="${c.certId}" data-cid="${c.courseId}">🖨 Cert</button>` : ''}
                      </td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          ` : `
            <div class="table-responsive">
              <table class="bod-table">
                <thead>
                  <tr><th>Certificate Name</th><th>Status</th><th>Modules Passed</th><th>Progress</th><th>Points Awarded</th><th>Action</th></tr>
                </thead>
                <tbody>
                  ${unlockedCerts.map(c => `
                    <tr>
                      <td><strong>${c.title}</strong></td>
                      <td><span class="badge ${c.status === 'Complete' ? 'bg-success' : (c.status === 'Active' ? 'bg-warning text-dark' : 'bg-secondary')}">${c.status}</span></td>
                      <td>${c.completedModules} / ${c.totalModules}</td>
                      <td>${c.progressPct}%</td>
                      <td>${c.pointsAwarded} / ${c.points}</td>
                      <td>
                        <button class="btn btn-sm btn-bod-primary open-cert-btn" data-cid="${c.id}">Requirements</button>
                        <button class="btn btn-sm btn-outline-success ms-1 print-full-cert" data-cert="${c.id}">🖨 Print</button>
                      </td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          `}
        </div>
      </div>
    `;
  }

  function renderProfileView(st, certs, courses) {
    const u = st.user;
    const completedCourses = courses.filter(c => c.status === 'Complete').length;
    const completedCerts = certs.filter(c => c.status === 'Complete').length;

    return `
      <div class="bod-card">
        <div class="bod-profile-cover"></div>
        <div class="bod-profile-bar">
          <img src="./media/member.png" alt="Avatar" class="bod-profile-avatar">
          <div>
            <h3 class="outfit mb-0" style="color:#fff;">${u.salutation} ${u.firstName} ${u.lastName}</h3>
            <div style="font-size:13.5px;color:#dbe4ec;">Province: ${u.province} · Badge ID: ${u.badgeId} · Role: ${u.role} · Time Zone: ${u.timezone}</div>
          </div>
          <button class="btn btn-light btn-sm rounded-pill px-3 fw-bold" id="btnEditProfile">✎ Edit Profile</button>
        </div>
        <div style="padding:20px;" class="row g-3">
          <div class="col-12 col-md-6">
            <div class="p-3 border rounded h-100">
              <h5 class="outfit">About</h5>
              <p class="mb-2" style="font-size:14.5px;">${u.bio}</p>
              <div style="font-size:13px;color:#666;"><strong>Manager / Sponsor:</strong> ${u.manager}</div>
            </div>
          </div>
          <div class="col-12 col-md-6">
            <div class="p-3 border rounded h-100">
              <div class="d-flex justify-content-between align-items-center mb-2">
                <h5 class="outfit mb-0">My Channels</h5>
                <button class="btn btn-sm btn-outline-primary" id="btnManageChannels">✎ Manage Channels</button>
              </div>
              <div>
                ${st.channels.subscribed.map(ch => `<span class="channel-pill">${ch}</span>`).join('')}
              </div>
            </div>
          </div>
          <div class="col-12 col-md-6">
            <div class="p-3 border rounded">
              <h5 class="outfit mb-3">Activity — Last 4 Weeks</h5>
              <div class="d-flex justify-content-around text-center">
                <div><div class="fs-4 fw-bold">${st.activity.logins}</div><div class="small text-muted">Logins</div></div>
                <div><div class="fs-4 fw-bold">${st.activity.posts}</div><div class="small text-muted">Posts</div></div>
                <div><div class="fs-4 fw-bold">${st.activity.resourceViews}</div><div class="small text-muted">Resource Views</div></div>
                <div><div class="fs-4 fw-bold">${courses.filter(c => c.status !== 'Not Started').length}</div><div class="small text-muted">Courses Started</div></div>
              </div>
            </div>
          </div>
          <div class="col-12 col-md-6">
            <div class="p-3 border rounded">
              <h5 class="outfit mb-3">Training Completions</h5>
              <div class="d-flex justify-content-around text-center">
                <div style="cursor:pointer;" id="profJumpTrans1"><div class="fs-4 fw-bold text-success">${completedCourses}</div><div class="small text-muted">Completed Modules</div></div>
                <div style="cursor:pointer;" id="profJumpTrans2"><div class="fs-4 fw-bold text-primary">${completedCerts}</div><div class="small text-muted">Completed Certifications</div></div>
                <div><div class="fs-4 fw-bold">0</div><div class="small text-muted">Completed Curricula</div></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderChannelsView(st) {
    const chs = st.channels;
    const avail = chs.available.filter(c => !chs.subscribed.includes(c.name) && (!ui.channelFilter || c.name.toLowerCase().includes(ui.channelFilter.toLowerCase())));

    return `
      <div class="bod-card">
        <div class="bod-card-header dark-header">
          <span>Channels — Peer &amp; Cohort Subscriptions</span>
          <button class="btn btn-sm btn-light" onclick="window._bodNav('profile')">← Back to Profile</button>
        </div>
        <div style="padding:18px;" class="row g-3">
          <div class="col-12 col-md-6">
            <h5 class="outfit">My Subscribed Channels (${chs.subscribed.length})</h5>
            <div class="p-3 border rounded bg-light mb-3">
              ${chs.subscribed.map(name => `
                <span class="channel-pill">
                  <strong>${name}</strong>
                  <button class="btn btn-sm btn-link text-danger p-0 text-decoration-none leave-ch-btn" data-ch="${name}" title="Unsubscribe">✕</button>
                </span>
              `).join('')}
            </div>
            ${chs.pendingApproval.length ? `
              <h6 class="outfit">Pending Private Channel Approval</h6>
              <div class="p-2 border rounded">${chs.pendingApproval.map(n => `<span class="channel-pill">${n} <span class="badge bg-warning text-dark">Pending</span></span>`).join('')}</div>
            ` : ''}
          </div>
          <div class="col-12 col-md-6">
            <div class="d-flex justify-content-between align-items-center mb-2">
              <h5 class="outfit mb-0">Available BOD Channels</h5>
              <input type="search" class="form-control form-control-sm" id="inpChFilter" placeholder="Filter channels..." value="${ui.channelFilter}" style="width:200px;">
            </div>
            <div class="p-3 border rounded">
              ${avail.map(c => `
                <div class="d-flex justify-content-between align-items-center py-2 border-bottom">
                  <div>
                    <strong>${c.name}</strong>
                    <span class="badge ${c.access === 'private' ? 'bg-dark' : 'bg-secondary'} ms-1">${c.access}</span>
                    <div class="small text-muted">${c.members} members</div>
                  </div>
                  <button class="btn btn-sm btn-bod-cyan join-ch-btn" data-ch="${c.name}">+ ${c.access === 'private' ? 'Request' : 'Join'}</button>
                </div>
              `).join('')}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderSearchView(certs, courses) {
    const q = ui.globalSearchQuery;
    const matchedCerts = ui.searchOpts.training && q.trim()
      ? certs.filter(c => BODStore.matchesSmartQuery(`${c.title} ${c.description}`, q, ui.searchOpts))
      : [];
    const matchedCourses = ui.searchOpts.training && q.trim()
      ? courses.filter(c => BODStore.matchesSmartQuery(`${c.title} ${c.certTitle} ${c.description} ${c.keywords}`, q, ui.searchOpts))
      : [];

    // Also search deep inside IEM Module 1-8 sections, procedures, and case studies!
    const deepSlideHits = [];
    if (ui.searchOpts.content && q.trim()) {
      BODStore.DATA.iemModules.forEach(m => {
        m.sections.forEach(s => {
          const text = `${m.title} ${s.title} ${s.purpose} ${s.tos.join(' ')} ${s.vo}`;
          if (BODStore.matchesSmartQuery(text, q, ui.searchOpts)) {
            deepSlideHits.push({ courseId: m.courseId, moduleTitle: m.title, sectionTitle: `${s.num}. ${s.title}`, snippet: s.vo.slice(0, 190) + '...' });
          }
        });
      });
    }

    return `
      <div class="bod-card">
        <div class="bod-card-header dark-header">
          <span>Global Campus Search (Boolean, Wildcard &amp; Deep Slide Search)</span>
          <button class="btn btn-sm btn-light" id="btnSearchHelp">? Search Syntax Help</button>
        </div>
        <div style="padding:18px;">
          <div class="d-flex gap-2 mb-3">
            <input type="search" class="form-control" id="inpGlobalSearch" placeholder='Enter search criteria (e.g. chiller AND 20,000, "low-slope", !math, roof*)...' value="${q}">
            <button class="btn btn-bod-primary px-4" id="btnRunSearch">Search</button>
          </div>
          <div class="p-3 mb-3 border rounded bg-light d-flex flex-wrap gap-3 align-items-center" style="font-size:13.5px;">
            <label class="form-check mb-0"><input type="checkbox" class="form-check-input" id="soContent" ${ui.searchOpts.content ? 'checked' : ''}> Search Slide &amp; Case Study Content</label>
            <label class="form-check mb-0"><input type="checkbox" class="form-check-input" id="soTraining" ${ui.searchOpts.training ? 'checked' : ''}> Search Certificates &amp; Modules</label>
            <label class="form-check mb-0"><input type="checkbox" class="form-check-input" id="soExact" ${ui.searchOpts.exactMatch ? 'checked' : ''}> Exact match only</label>
            <label class="form-check mb-0"><input type="checkbox" class="form-check-input" id="soPartial" ${ui.searchOpts.partialWords ? 'checked' : ''}> Match partial words</label>
            <select class="form-select form-select-sm" id="soFuzzy" style="width:155px;">
              <option value="off" ${ui.searchOpts.fuzzy === 'off' ? 'selected' : ''}>Fuzzy: Off</option>
              <option value="fuzzy" ${ui.searchOpts.fuzzy === 'fuzzy' ? 'selected' : ''}>Fuzzy: Tolerant</option>
            </select>
          </div>

          ${!q.trim() ? `<div class="text-muted">Enter a keyword, phrase, or Boolean query above to search across all 22 BOD certificates, 48 modules, and Interior &amp; Exterior Maintenance slide content.</div>` : `
            <h5 class="outfit mt-2">Matching Modules (${matchedCourses.length})</h5>
            ${matchedCourses.length ? `
              <table class="bod-table mb-4">
                <thead><tr><th>Certificate</th><th>Module</th><th>Status</th><th>Action</th></tr></thead>
                <tbody>
                  ${matchedCourses.map(c => `
                    <tr>
                      <td>${c.certTitle}</td>
                      <td><strong>${c.title}</strong></td>
                      <td>${c.status}</td>
                      <td><button class="btn btn-sm btn-bod-cyan launch-mod-btn" data-cid="${c.courseId}" data-mode="popup">▶ Launch</button></td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            ` : '<p class="text-muted small">No module titles matched.</p>'}

            <h5 class="outfit">Matching Deep Lesson Sections &amp; Case Studies (${deepSlideHits.length})</h5>
            ${deepSlideHits.length ? `
              <table class="bod-table mb-4">
                <thead><tr><th>Module</th><th>Section</th><th>Excerpt</th><th>Action</th></tr></thead>
                <tbody>
                  ${deepSlideHits.map(h => `
                    <tr>
                      <td>${h.moduleTitle}</td>
                      <td><strong>${h.sectionTitle}</strong></td>
                      <td style="font-size:13px;color:#555;">${h.snippet}</td>
                      <td><button class="btn btn-sm btn-bod-primary launch-mod-btn" data-cid="${h.courseId}" data-mode="popup">Open Deck</button></td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            ` : '<p class="text-muted small">No deep slide sections matched.</p>'}

            <h5 class="outfit">Matching Certifications (${matchedCerts.length})</h5>
            ${matchedCerts.length ? `
              <ul>${matchedCerts.map(c => `<li><strong>${c.title}</strong> (${c.status})</li>`).join('')}</ul>
            ` : '<p class="text-muted small">No certifications matched.</p>'}
          `}
        </div>
      </div>
    `;
  }

  function renderImprovementsView() {
    const imps = BODStore.DATA.liveImprovementsSummary || [];
    const live5 = BODStore.DATA.live5ModuleTitles;
    const certNames = {
      '1007': 'Occupational Health & Safety Certificate (ID 1007)',
      '945': 'Smart Buildings Certificate (ID 945)',
      '553': 'Customer Service Certificate (ID 553)',
      '296': 'Water Treatment Systems Certificate (ID 296)',
      '1029': 'Decarbonization - Pathway to Net Zero Certificate (ID 1029)'
    };

    return `
      <div class="bod-card">
        <div class="bod-card-header dark-header">
          <span>Live-Course Calibration &amp; Content Improvements Applied to Modules 1–8</span>
          <button class="btn btn-sm btn-bod-cyan" onclick="window._bodNav('cert_reqs', {certId: 1050})">Open Improved IEM Modules 1–8 ▶</button>
        </div>
        <div style="padding:20px;">
          <h4 class="outfit mb-3">Six Pedagogical, Safety &amp; Interactive Upgrades From the 5 Live BOD Courses</h4>
          <div class="row g-3 mb-4">
            ${imps.map(item => `
              <div class="col-12 col-md-6">
                <div class="p-3 border rounded h-100 bg-light">
                  <h6 class="outfit" style="color:#0077C8;">${item.area}</h6>
                  <div style="font-size:13.5px;margin-bottom:8px;"><strong>Learned from 5 Live Courses:</strong> ${item.fromLive5}</div>
                  <div style="font-size:13.5px;"><strong>Applied to IEM Modules 1–8:</strong> ${item.appliedToIEM}</div>
                </div>
              </div>
            `).join('')}
          </div>

          <h4 class="outfit mb-3">Verified 8-Module Structures Across All 5 Unlocked Live Certificates (40 Live Modules)</h4>
          <div class="row g-3">
            ${Object.keys(certNames).map(cid => `
              <div class="col-12 col-md-6">
                <div class="p-3 border rounded h-100">
                  <div class="d-flex justify-content-between align-items-center mb-2">
                    <strong class="outfit">${certNames[cid]}</strong>
                    <button class="btn btn-sm btn-outline-dark open-cert-btn" data-cid="${cid}">Open</button>
                  </div>
                  <ol style="margin:0;padding-left:20px;font-size:13.5px;">
                    ${(live5[cid] || []).map(m => `<li>${m}</li>`).join('')}
                  </ol>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    `;
  }

  function renderApp() {
    const st = BODStore.loadState();
    if (!st.authenticated) {
      renderLoginScreen(st);
      return;
    }

    const certs = BODStore.getCertificates();
    const courses = BODStore.getCourses();
    const root = document.getElementById('appRoot');

    let mainHtml = '';
    if (ui.view === 'home') mainHtml = renderHomeView(certs);
    else if (ui.view === 'cert_reqs') mainHtml = renderCertRequirementsView(certs, courses, st);
    else if (ui.view === 'cert_list') mainHtml = renderBrowseCertificationsView(certs);
    else if (ui.view === 'course_list') mainHtml = renderCourseCatalogView(certs, courses);
    else if (ui.view === 'transcript') mainHtml = renderTranscriptView(certs, courses);
    else if (ui.view === 'profile') mainHtml = renderProfileView(st, certs, courses);
    else if (ui.view === 'channels') mainHtml = renderChannelsView(st);
    else if (ui.view === 'search') mainHtml = renderSearchView(certs, courses);
    else if (ui.view === 'improvements') mainHtml = renderImprovementsView();

    root.innerHTML = `
      <div class="bod-shell">
        <header class="bod-top-header" id="topHeaderBar">
          <img src="./media/BOD_MEC_Logo_3.png" alt="BOD Program — MEC Real Learning" class="bod-brand-img" id="brandHomeLogo">
          <div class="bod-utility-actions" id="utilityBar">
            <button class="bod-util-btn" id="utilSearchBtn" title="Global Search">🔍 <span class="util-label">Search</span></button>
            <button class="bod-util-btn" id="utilHelpBtn" title="Contact Support">❓ <span class="util-label">Help</span></button>
            <button class="bod-util-btn" id="utilLogoffBtn" title="Log Off">⇥ <span class="util-label">Log Off</span></button>
            <div style="position:relative;">
              <button class="bod-util-btn fw-bold" id="utilUserBtn">👤 <span class="util-label">${st.user.firstName} ${st.user.lastName}</span> ▾</button>
              ${ui.userMenuOpen ? `
                <div style="position:absolute;right:0;top:105%;background:#fff;border:1px solid #c0c4c8;border-radius:8px;min-width:190px;box-shadow:0 8px 20px rgba(0,0,0,0.14);z-index:80;overflow:hidden;">
                  <button class="dropdown-item py-2 px-3 text-start w-100 border-0 bg-transparent" id="ddMyProfile">👤 My Profile</button>
                  <button class="dropdown-item py-2 px-3 text-start w-100 border-0 bg-transparent" id="ddMyPrefs">⚙ My Preferences</button>
                  <button class="dropdown-item py-2 px-3 text-start w-100 border-0 bg-transparent text-danger border-top" id="ddResetDemo">↺ Reset Demo Progress</button>
                </div>
              ` : ''}
            </div>
          </div>
        </header>

        <nav class="bod-black-nav">
          <ul class="bod-nav-list">
            <li><button class="bod-nav-link ${ui.view === 'home' ? 'active' : ''}" id="navHome" title="Home Dashboard">⌂ Home</button></li>
            <li style="position:relative;">
              <button class="bod-nav-link" id="navRecent">⊞ Recent Consoles ▾</button>
              ${ui.recentMenuOpen ? `
                <div style="position:absolute;left:0;top:105%;background:#ffffff;color:#000;border:1px solid #c0c4c8;border-radius:8px;min-width:250px;box-shadow:0 8px 22px rgba(0,0,0,0.18);z-index:90;overflow:hidden;">
                  ${(st.recentConsoles || []).map((rc, idx) => `
                    <button class="w-100 text-start py-2 px-3 border-0 bg-transparent border-bottom recent-item-btn" data-idx="${idx}" style="font-size:13.5px;color:#000;">
                      ${rc.title}
                    </button>
                  `).join('')}
                </div>
              ` : ''}
            </li>
            <li><button class="bod-nav-link ${ui.view === 'transcript' ? 'active' : ''}" id="navTranscript">My Transcript</button></li>
            <li><button class="bod-nav-link ${ui.view === 'cert_list' ? 'active' : ''}" id="navCerts">Browse Certifications</button></li>
            <li><button class="bod-nav-link ${ui.view === 'course_list' ? 'active' : ''}" id="navCourses">Course Catalog <span class="bod-nav-badge">48</span></button></li>
            <li><button class="bod-nav-link ${ui.view === 'improvements' ? 'active' : ''}" id="navImprovements">★ Live-Calibrated IEM M1–M8</button></li>
          </ul>
          <div class="d-none d-xl-block" style="font-size:12px;color:#adb5bd;">Campus 22 · Role: ${st.user.role}</div>
        </nav>

        <main class="bod-main-frame">
          ${mainHtml}
        </main>
      </div>
    `;

    bindEvents(st, certs, courses);
  }

  function bindEvents(st, certs, courses) {
    window._bodNav = navigate;

    document.getElementById('brandHomeLogo').onclick = () => navigate('home');
    document.getElementById('navHome').onclick = () => navigate('home');
    document.getElementById('navTranscript').onclick = () => navigate('transcript');
    document.getElementById('navCerts').onclick = () => navigate('cert_list');
    document.getElementById('navCourses').onclick = () => navigate('course_list');
    document.getElementById('navImprovements').onclick = () => navigate('improvements');

    document.getElementById('navRecent').onclick = () => { ui.recentMenuOpen = !ui.recentMenuOpen; ui.userMenuOpen = false; renderApp(); };
    document.querySelectorAll('.recent-item-btn').forEach(b => {
      b.onclick = () => {
        const rc = st.recentConsoles[Number(b.dataset.idx)];
        if (rc) navigate(rc.view, { certId: rc.certId });
      };
    });

    document.getElementById('utilSearchBtn').onclick = () => navigate('search');
    document.getElementById('utilHelpBtn').onclick = showHelpModal;
    document.getElementById('utilLogoffBtn').onclick = () => {
      BODStore.logoutAccount();
      renderApp();
    };
    document.getElementById('utilUserBtn').onclick = () => { ui.userMenuOpen = !ui.userMenuOpen; ui.recentMenuOpen = false; renderApp(); };

    const ddProf = document.getElementById('ddMyProfile');
    if (ddProf) ddProf.onclick = () => navigate('profile');
    const ddPref = document.getElementById('ddMyPrefs');
    if (ddPref) ddPref.onclick = () => { ui.userMenuOpen = false; renderApp(); showPreferencesModal(); };
    const ddReset = document.getElementById('ddResetDemo');
    if (ddReset) ddReset.onclick = () => { BODStore.resetState(); ui.userMenuOpen = false; renderApp(); };

    // ResizeObserver auto-collapse for banner utility labels (fitBannerActions replica)
    const hdr = document.getElementById('topHeaderBar');
    const ubar = document.getElementById('utilityBar');
    if (hdr && ubar && 'ResizeObserver' in window) {
      const ro = new ResizeObserver(() => {
        ubar.classList.toggle('compact-icons', hdr.clientWidth < 760);
      });
      ro.observe(hdr);
    }

    // Widget collapse persistence in resilient storage
    document.querySelectorAll('.toggle-widget-btn').forEach(btn => {
      btn.onclick = () => {
        const key = `ppc_22_BODHOME~${btn.dataset.wid}~State`;
        const cur = BODStore.safeGet(key);
        BODStore.safeSet(key, cur === 'collapsed' ? 'expanded' : 'collapsed');
        renderApp();
      };
    });

    document.querySelectorAll('.open-cert-btn').forEach(el => {
      el.onclick = () => navigate('cert_reqs', { certId: Number(el.dataset.cid) });
    });

    document.querySelectorAll('.launch-mod-btn').forEach(btn => {
      btn.onclick = () => launchModulePlayer(Number(btn.dataset.cid), btn.dataset.mode || 'popup');
    });

    document.querySelectorAll('.course-props-lnk').forEach(el => {
      el.onclick = (e) => { e.preventDefault(); showCoursePropsModal(Number(el.dataset.cid)); };
    });

    const qsIem = document.getElementById('btnQuickStartIem');
    if (qsIem) qsIem.onclick = () => launchModulePlayer(10501, 'popup');
    const oa = document.getElementById('btnOpenAudit');
    if (oa) oa.onclick = () => navigate('improvements');

    const prevC = document.getElementById('carPrevBtn');
    if (prevC) prevC.onclick = () => { ui.carouselIdx = (ui.carouselIdx - 1 + CAROUSEL_SLIDES.length) % CAROUSEL_SLIDES.length; renderApp(); };
    const nextC = document.getElementById('carNextBtn');
    if (nextC) nextC.onclick = () => { ui.carouselIdx = (ui.carouselIdx + 1) % CAROUSEL_SLIDES.length; renderApp(); };

    const bh = document.getElementById('btnBackHome');
    if (bh) bh.onclick = () => navigate('home');
    const srf = document.getElementById('selReqFilter');
    if (srf) srf.onchange = () => { ui.certReqFilter = srf.value; renderApp(); };
    const bpc = document.getElementById('btnPrintCert');
    if (bpc) bpc.onclick = () => window.open(`./print_certificate.html?certId=${ui.activeCertId}`, '_blank', 'width=955,height=740');
    const bcr = document.getElementById('btnCertResources');
    if (bcr) bcr.onclick = () => {
      const s = BODStore.loadState();
      s.activity.resourceViews = (s.activity.resourceViews || 0) + 1;
      BODStore.saveState(s, false);
      openModal('Certificate Resources & BOD Editorial Standards', `
        <ul style="font-size:14.5px;line-height:1.65;">
          <li><strong>Authoritative Editorial Standard:</strong> BOD Program Editorial Handbook (December 10, 2026) — Canadian English, active voice, strict must/should/may requirement verbs, national codes first (NBC, NFC, NECB, NPC, CSA C22.1).</li>
          <li><strong>Six-Step Contractor Oversight Framework:</strong> 1. Written Scope &amp; Site Walk → 2. Competitive Quotations → 3. Verify Licences, Workers' Compensation &amp; Insurance → 4. On-Site Supervision &amp; Stop-Work Authority → 5. Workmanship Inspection → 6. CMMS Record &amp; As-Built Close-Out.</li>
          <li><strong>Legal &amp; Policy Documents:</strong> <a href="./legal/BOD_Program_TermsandConditions.pdf" target="_blank">BOD Terms &amp; Conditions (PDF)</a> · <a href="./legal/BOD_Program_PrivacyPolicy.pdf" target="_blank">Privacy Policy (PDF)</a></li>
        </ul>
      `);
    };

    // Browse Certifications bindings
    const scc = document.getElementById('selCertCatalog');
    if (scc) scc.onchange = () => { ui.certCatalogFilter = scc.value; renderApp(); };
    const ics = document.getElementById('inpCertSearch');
    if (ics) ics.oninput = () => { ui.certSearch = ics.value; renderApp(); };
    document.querySelectorAll('.exp-cert-row').forEach(b => {
      b.onclick = () => { ui.expandedCertRows[b.dataset.cid] = !ui.expandedCertRows[b.dataset.cid]; renderApp(); };
    });
    document.querySelectorAll('.req-access-btn').forEach(b => {
      b.onclick = () => openModal('Request Certificate Provisioning', `
        <p><strong>${b.dataset.title}</strong> is part of the 22-certificate BOD Program catalog and is not yet unlocked on your current role profile.</p>
        <p>To add this certificate to your dashboard, contact <strong>chuckn@mediaedge.ca</strong> or <strong>helpcentre@BuildingOperationsDesignation.com</strong>.</p>
      `, '520px');
    });
    const expCsv = document.getElementById('expCertCsv');
    if (expCsv) expCsv.onclick = () => {
      BODStore.exportTableCSV('BOD_Certifications.csv', ['Number', 'Certificate', 'Status', 'Completed Modules', 'Progress %', 'Points'],
        certs.map(c => [c.num, c.title, c.status, `${c.completedModules}/${c.totalModules}`, c.progressPct, c.points]));
    };
    const expCopy = document.getElementById('expCertCopy');
    if (expCopy) expCopy.onclick = () => {
      const txt = certs.map(c => `${c.num}. ${c.title}\t${c.status}\t${c.progressPct}%`).join('\n');
      if (navigator.clipboard) navigator.clipboard.writeText(txt);
      expCopy.textContent = 'Copied!';
      setTimeout(() => { expCopy.textContent = 'Copy'; }, 1200);
    };

    // Course Catalog bindings
    const bvg = document.getElementById('btnViewGrid');
    if (bvg) bvg.onclick = () => { ui.courseViewMode = 'grid'; renderApp(); };
    const bvl = document.getElementById('btnViewList');
    if (bvl) bvl.onclick = () => { ui.courseViewMode = 'list'; renderApp(); };
    const icrs = document.getElementById('inpCourseSearch');
    if (icrs) icrs.oninput = () => { ui.courseSearch = icrs.value; renderApp(); };
    const btco = document.getElementById('btnToggleCourseOpts');
    if (btco) btco.onclick = () => { ui.courseOptionsOpen = !ui.courseOptionsOpen; renderApp(); };
    const swn = document.getElementById('swNewOnly');
    if (swn) swn.onchange = () => { ui.courseNewOnly = swn.checked; renderApp(); };
    const swr = document.getElementById('swRecOnly');
    if (swr) swr.onchange = () => { ui.courseRecOnly = swr.checked; renderApp(); };
    const fcat = document.getElementById('fltCourseCat');
    if (fcat) fcat.onchange = () => { ui.courseCatalogFilter = fcat.value; renderApp(); };
    const fstat = document.getElementById('fltCourseStat');
    if (fstat) fstat.onchange = () => { ui.courseStatusFilter = fstat.value; renderApp(); };
    const fprof = document.getElementById('fltCourseProf');
    if (fprof) fprof.onchange = () => { ui.courseProficiency = fprof.value; renderApp(); };

    // Transcript bindings
    const tt1 = document.getElementById('tabTrans1');
    if (tt1) tt1.onclick = () => { ui.transcriptTab = 1; renderApp(); };
    const tt2 = document.getElementById('tabTrans2');
    if (tt2) tt2.onclick = () => { ui.transcriptTab = 2; renderApp(); };
    const sts = document.getElementById('selTransStatus');
    if (sts) sts.onchange = () => { ui.transcriptStatus = sts.value; renderApp(); };
    const etc = document.getElementById('expTransCsv');
    if (etc) etc.onclick = () => {
      BODStore.exportTableCSV('BOD_Transcript.csv', ['Certificate', 'Module', 'Status', 'Best Score %', 'Total Time'],
        courses.map(c => [c.certTitle, c.title, c.status, c.score ?? '', c.totalTime]));
    };
    const ptm = document.getElementById('btnPrintTranscriptModal');
    if (ptm) ptm.onclick = () => {
      openModal('Print Official Transcript', `
        <p>Configure your printable BOD Program Transcript view:</p>
        <label class="form-check mb-3">
          <input type="checkbox" class="form-check-input" id="chkShowTransDetails" checked>
          <span class="form-check-label fw-bold">Show Detailed Module &amp; Certification History</span>
        </label>
        <button class="btn btn-bod-primary" id="btnOpenPrintTrans">Open Printable Transcript 🖨</button>
      `, '480px');
      document.getElementById('btnOpenPrintTrans').onclick = () => {
        const det = document.getElementById('chkShowTransDetails').checked;
        closeModal();
        window.open(`./print_transcript.html?showDetails=${det}`, '_blank', 'width=940,height=740');
      };
    };
    document.querySelectorAll('.print-mod-cert').forEach(b => {
      b.onclick = () => window.open(`./print_certificate.html?certId=${b.dataset.cert}&courseId=${b.dataset.cid}`, '_blank', 'width=955,height=740');
    });
    document.querySelectorAll('.print-full-cert').forEach(b => {
      b.onclick = () => window.open(`./print_certificate.html?certId=${b.dataset.cert}`, '_blank', 'width=955,height=740');
    });

    // Profile & Channels bindings
    const bep = document.getElementById('btnEditProfile');
    if (bep) bep.onclick = () => {
      const u = st.user;
      openModal('Edit Profile (Popup 900×800 Replica)', `
        <div class="row g-3" style="font-size:14px;">
          <div class="col-md-3">
            <label class="form-label fw-bold">Salutation</label>
            <select class="form-select" id="epSal">
              ${['--', 'Mr.', 'Ms.', 'Mrs.', 'Dr.', 'Prof.'].map(s => `<option value="${s}" ${u.salutation === s ? 'selected' : ''}>${s}</option>`).join('')}
            </select>
          </div>
          <div class="col-md-4"><label class="form-label fw-bold">*First Name</label><input class="form-control" id="epFirst" value="${u.firstName}"></div>
          <div class="col-md-5"><label class="form-label fw-bold">*Last Name</label><input class="form-control" id="epLast" value="${u.lastName}"></div>
          <div class="col-md-6"><label class="form-label fw-bold">*Email Address</label><input class="form-control" id="epEmail" value="${u.email}"></div>
          <div class="col-md-3"><label class="form-label fw-bold">Province</label><input class="form-control" id="epProv" value="${u.province}"></div>
          <div class="col-md-3">
            <label class="form-label fw-bold">Time Zone</label>
            <select class="form-select" id="epTz">
              ${['America/Toronto', 'America/Vancouver', 'America/Edmonton', 'America/Winnipeg', 'America/Halifax', 'America/St_Johns'].map(tz => `<option value="${tz}" ${u.timezone === tz ? 'selected' : ''}>${tz}</option>`).join('')}
            </select>
          </div>
          <div class="col-md-6"><label class="form-label fw-bold">*Locale</label><select class="form-select" id="epLoc"><option>English</option><option>French (Canadian)</option></select></div>
          <div class="col-md-6"><label class="form-label fw-bold">Manager</label><input class="form-control" id="epMgr" value="${u.manager}"></div>
          <div class="col-12"><label class="form-label fw-bold">Bio (max 1020 chars)</label><textarea class="form-control" rows="3" maxlength="1020" id="epBio">${u.bio}</textarea></div>
        </div>
        <div class="mt-3 d-flex justify-content-between align-items-center">
          <a href="./legal/BOD_Program_PrivacyPolicy.pdf" target="_blank" style="font-size:13.5px;">Privacy Policy (PDF)</a>
          <div>
            <button class="btn btn-outline-secondary me-2" onclick="document.getElementById('modalCloseX').click()">Cancel</button>
            <button class="btn btn-bod-primary" id="epSaveBtn">Submit Changes</button>
          </div>
        </div>
      `, '760px');
      document.getElementById('epSaveBtn').onclick = () => {
        const s = BODStore.loadState();
        Object.assign(s.user, {
          salutation: document.getElementById('epSal').value,
          firstName: document.getElementById('epFirst').value.trim() || s.user.firstName,
          lastName: document.getElementById('epLast').value.trim() || s.user.lastName,
          email: document.getElementById('epEmail').value.trim() || s.user.email,
          province: document.getElementById('epProv').value.trim() || s.user.province,
          timezone: document.getElementById('epTz').value,
          locale: document.getElementById('epLoc').value,
          manager: document.getElementById('epMgr').value.trim(),
          bio: document.getElementById('epBio').value.trim()
        });
        BODStore.saveState(s);
        closeModal();
        renderApp();
      };
    };
    const bmc = document.getElementById('btnManageChannels');
    if (bmc) bmc.onclick = () => navigate('channels');
    const pj1 = document.getElementById('profJumpTrans1');
    if (pj1) pj1.onclick = () => { ui.transcriptTab = 1; navigate('transcript'); };
    const pj2 = document.getElementById('profJumpTrans2');
    if (pj2) pj2.onclick = () => { ui.transcriptTab = 2; navigate('transcript'); };

    const icf = document.getElementById('inpChFilter');
    if (icf) icf.oninput = () => { ui.channelFilter = icf.value; renderApp(); };
    document.querySelectorAll('.join-ch-btn').forEach(b => {
      b.onclick = () => {
        const s = BODStore.loadState();
        const ch = s.channels.available.find(x => x.name === b.dataset.ch);
        if (ch) {
          if (ch.access === 'private') {
            if (!s.channels.pendingApproval.includes(ch.name)) s.channels.pendingApproval.push(ch.name);
          } else if (!s.channels.subscribed.includes(ch.name)) {
            s.channels.subscribed.push(ch.name);
          }
          BODStore.saveState(s);
          renderApp();
        }
      };
    });
    document.querySelectorAll('.leave-ch-btn').forEach(b => {
      b.onclick = () => {
        const s = BODStore.loadState();
        s.channels.subscribed = s.channels.subscribed.filter(x => x !== b.dataset.ch);
        BODStore.saveState(s);
        renderApp();
      };
    });

    // Global Search bindings
    const runSearch = () => {
      const inp = document.getElementById('inpGlobalSearch');
      if (!inp) return;
      ui.globalSearchQuery = inp.value;
      ui.searchOpts = {
        content: document.getElementById('soContent').checked,
        training: document.getElementById('soTraining').checked,
        exactMatch: document.getElementById('soExact').checked,
        partialWords: document.getElementById('soPartial').checked,
        fuzzy: document.getElementById('soFuzzy').value
      };
      renderApp();
    };
    const brs = document.getElementById('btnRunSearch');
    if (brs) brs.onclick = runSearch;
    const igs = document.getElementById('inpGlobalSearch');
    if (igs) igs.onkeydown = (e) => { if (e.key === 'Enter') runSearch(); };
    const bsh = document.getElementById('btnSearchHelp');
    if (bsh) bsh.onclick = () => openModal('Advanced Lucene Search Syntax Help', `
      <ul style="font-size:14px;line-height:1.65;">
        <li><strong>Exact Phrase:</strong> Enclose words in quotes, such as <code>"low-slope roof"</code> or <code>"prudent owner"</code>.</li>
        <li><strong>Boolean Exclusion:</strong> Prefix excluded terms with <code>!</code>, <code>-</code>, or <code>NOT</code>, such as <code>chiller !boiler</code>.</li>
        <li><strong>Boolean OR:</strong> Combine alternatives with <code>OR</code>, such as <code>TSSA OR ABSA</code>.</li>
        <li><strong>Wildcards:</strong> Use <code>*</code> for multiple characters or <code>?</code> for a single character, such as <code>commission*</code>.</li>
        <li><strong>Fuzzy Tolerance:</strong> Switch Fuzzy to <em>Tolerant</em> to catch minor spelling variations.</li>
      </ul>
    `, '580px');
  }

  function tryAutoLoginFromUrl() {
    if (!window.BODAuth || typeof window.BODAuth.extractTokenFromLocation !== 'function') return false;
    const token = window.BODAuth.extractTokenFromLocation(window.location);
    if (!token) return false;
    const res = window.BODAuth.authenticateToken(token);
    if (!res.ok) return false;
    BODStore.loginAccount(res.account);
    try {
      if (window.location.protocol !== 'file:' && window.history && typeof window.history.replaceState === 'function') {
        window.history.replaceState(null, '', window.location.pathname);
      }
    } catch (e) {}
    return true;
  }

  window.addEventListener('hashchange', () => {
    if (tryAutoLoginFromUrl()) renderApp();
  });

  tryAutoLoginFromUrl();
  startCarouselTimer();
  renderApp();
})();
