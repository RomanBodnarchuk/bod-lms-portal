/**
 * BOD Program — Enhanced Adobe Captivate HTML5 + SCORM 1.2 Interactive Player
 * Supports full slide TOC, bookmarking, Web Speech VO narration, CC bar, interactive Tabs & Step-by-Step procedures,
 * 2-attempt Drag/Match + Multi-Select + Scenario Knowledge Checks, 2-attempt 75%-pass Final Quiz, and Post-Module Survey.
 */
(function () {
  const params = new URLSearchParams(window.location.search);
  const courseId = Number(params.get('courseId') || 10501);
  const deck = BODStore.getModuleDeck(courseId);

  if (!deck) {
    document.getElementById('slideStage').innerHTML = '<div class="alert alert-danger">Module not found.</div>';
    return;
  }

  // Expose authentic SCORM 1.2 window.API
  window.API = BODStore.createScorm12API(courseId);
  window.API.LMSInitialize('');

  const { course, moduleData, roadmap } = deck;
  const st = BODStore.loadState();
  const existingScorm = st.scorm[String(courseId)] || {};

  // Build ordered Captivate slide deck
  const slides = [];
  slides.push({
    type: 'welcome',
    tocTitle: `Welcome — Module ${moduleData.moduleNumber}`,
    vo: `Welcome to the ${course.certTitle}, ${moduleData.title}. Select START to begin your training.`
  });
  slides.push({
    type: 'about_bod',
    tocTitle: 'About the BOD Program',
    vo: 'Welcome to the Building Operations Designation Program. Developed in tandem with Canadian commercial real estate professionals by the Property Management Institute of Canada and MEC Real Learning, this curriculum builds the practical competencies required to operate commercial buildings safely and effectively.'
  });
  slides.push({
    type: 'certs_22',
    tocTitle: 'BOD Program 22 Certificates',
    vo: 'The Building Operations Designation encompasses 22 specialized online self-paced certificates—each composed of eight 30-minute modules developed with Canadian subject matter experts.'
  });
  slides.push({
    type: 'roadmap',
    tocTitle: 'Certificate 8-Module Roadmap',
    vo: `Here is the eight-module roadmap for the ${course.certTitle}. You are currently in ${moduleData.title}.`
  });
  slides.push({
    type: 'objectives',
    tocTitle: 'Learning Objectives',
    vo: `Welcome to ${moduleData.title}. Review your learning objectives below. Now let's get started.`
  });

  moduleData.sections.forEach(sec => {
    slides.push({
      type: 'section',
      tocTitle: `${sec.num}. ${sec.title}`,
      section: sec,
      vo: sec.vo
    });
    const matchingKcs = (moduleData.kcs || []).filter(k => k.afterSection === sec.num);
    matchingKcs.forEach(kc => {
      slides.push({
        type: 'kc',
        tocTitle: kc.title.replace(/\s*\([^)]*\)/, ''),
        kc,
        vo: `${kc.title}. ${kc.stem} Remember, you have two chances to complete this knowledge check and can review previous slides at any time.`
      });
    });
  });

  slides.push({
    type: 'summary',
    tocTitle: 'Module Summary',
    vo: moduleData.summary
  });

  slides.push({
    type: 'quiz_intro',
    tocTitle: 'Final Quiz — Instructions',
    vo: 'Please complete the final quiz questions. You get two attempts to answer each question and must score at least 75 percent to pass this module. Click Start to begin, or click Review Course to revisit any lesson slide.'
  });

  (moduleData.quiz || []).forEach((q, idx) => {
    slides.push({
      type: 'quiz_question',
      tocTitle: `Quiz Question ${idx + 1}`,
      qIndex: idx,
      totalQ: moduleData.quiz.length,
      question: q,
      vo: `Question ${idx + 1}. ${q.stem}`
    });
  });

  slides.push({
    type: 'quiz_results',
    tocTitle: 'Quiz Results & Completion',
    vo: 'Review your final module quiz score and SCORM 1.2 completion status below.'
  });

  slides.push({
    type: 'survey',
    tocTitle: 'Post-Module Feedback Survey',
    vo: 'Thank you for completing the module assessment. Please share quick feedback to help MEC Real Learning continually refine BOD Program modules.'
  });

  slides.push({
    type: 'acknowledgements',
    tocTitle: 'Summary & Acknowledgements',
    vo: 'We thank the Canadian commercial real estate subject matter experts recognized on screen for their contribution to this module.'
  });

  // Runtime state
  let currentIdx = Math.min(slides.length - 1, Math.max(0, Number(existingScorm.lesson_location || 0)));
  const completedSet = new Set(Array.isArray(existingScorm.completedSlides) ? existingScorm.completedSlides : [0]);
  let ccVisible = true;
  let audioMuted = false;
  let isSpeaking = false;
  let sessionSeconds = 0;

  // Per-KC & Per-Quiz interactive state
  const kcState = {};
  const quizState = {
    answers: {},
    attemptsUsed: {},
    locked: {},
    awaitingRetry: {},
    interactions: [],
    finalPct: existingScorm.score_raw !== null && existingScorm.score_raw !== undefined ? existingScorm.score_raw : null,
    submitted: false
  };

  document.getElementById('topCertName').textContent = `${course.certTitle} — ${moduleData.title}`;
  document.getElementById('tocCertTitle').textContent = course.certTitle;
  document.getElementById('tocModTitle').textContent = moduleData.title;

  function stopSpeech() {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    isSpeaking = false;
    document.getElementById('btnPlayPause').textContent = '▶ Play VO';
  }

  function speakCurrentSlide() {
    if (audioMuted || !('speechSynthesis' in window)) return;
    stopSpeech();
    const u = new SpeechSynthesisUtterance(slides[currentIdx].vo || '');
    u.lang = 'en-CA';
    u.rate = 1.02;
    u.onend = () => {
      isSpeaking = false;
      document.getElementById('btnPlayPause').textContent = '▶ Play VO';
    };
    isSpeaking = true;
    document.getElementById('btnPlayPause').textContent = '⏸ Pause VO';
    window.speechSynthesis.speak(u);
  }

  function persistProgress(quizJustSubmitted = false) {
    completedSet.add(currentIdx);
    window.API.LMSSetValue('cmi.core.lesson_location', String(currentIdx));
    window.API.LMSSetValue('cmi.suspend_data', JSON.stringify({
      completedSlides: Array.from(completedSet),
      quizSubmitted: quizJustSubmitted
    }));
    window.API.LMSCommit({ interactions: quizState.interactions });
    renderToc();
  }

  function renderToc() {
    const ul = document.getElementById('tocList');
    ul.innerHTML = slides.map((sl, idx) => `
      <li class="cp-toc-item ${idx === currentIdx ? 'active' : ''}" data-idx="${idx}">
        <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">• ${sl.tocTitle}</span>
        <span class="cp-toc-check">${completedSet.has(idx) ? '✓' : ''}</span>
      </li>
    `).join('');
    ul.querySelectorAll('.cp-toc-item').forEach(li => {
      li.addEventListener('click', () => goToSlide(Number(li.dataset.idx)));
    });
    const best = window.API.LMSGetValue('cmi.core.score.raw');
    document.getElementById('tocScoreBadge').textContent = best ? `Best: ${best}%` : '';
  }

  function renderSlide() {
    stopSpeech();
    const sl = slides[currentIdx];
    const stage = document.getElementById('slideStage');
    document.getElementById('topSlideCounter').textContent = `Slide ${currentIdx + 1} of ${slides.length}`;
    document.getElementById('ccText').textContent = sl.vo || '';
    document.getElementById('ccBar').classList.toggle('hidden', !ccVisible);

    if (sl.type === 'welcome') {
      stage.innerHTML = `
        <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:36px;min-height:420px;padding:20px 10px;">
          <div style="width:230px;height:230px;background:#f8f9fa;border:1px solid #dee2e6;border-radius:14px;padding:14px;display:flex;align-items:center;justify-content:center;box-shadow:0 6px 18px rgba(0,0,0,0.08);">
            <img src="${course.thumb}" alt="${course.certTitle}" style="max-width:100%;max-height:100%;object-fit:contain;">
          </div>
          <div style="max-width:500px;">
            <div class="cp-slide-eyebrow">Welcome to the ${course.certTitle}</div>
            <h1 style="font-family:Outfit,sans-serif;font-size:32px;color:#2d2d2d;margin:6px 0 12px;">${moduleData.title}</h1>
            <p style="color:#555;font-size:15.5px;margin-bottom:22px;">
              Estimated Duration: <strong>${moduleData.durationMinutes} Minutes</strong> · Interactive Sections, Formative Knowledge Checks (2 Attempts), and Final Module Quiz (75% Pass Threshold).
            </p>
            <button class="btn btn-lg" style="background:#4AA8D8;color:#fff;font-weight:700;padding:10px 34px;border-radius:6px;" id="welcomeStartBtn">START ▶</button>
          </div>
        </div>
        <div style="text-align:right;margin-top:12px;opacity:0.75;">
          <img src="./media/BOD_MEC_Logo_3.png" alt="BOD MEC" style="max-height:44px;">
        </div>
      `;
      document.getElementById('welcomeStartBtn').onclick = () => goToSlide(currentIdx + 1);
    } else if (sl.type === 'about_bod') {
      stage.innerHTML = `
        <div class="cp-slide-eyebrow">Program Orientation</div>
        <h2 class="cp-slide-title">About the Building Operations Designation (BOD) Program</h2>
        <div style="display:grid;grid-template-columns:1.3fr 1fr;gap:24px;align-items:center;">
          <div>
            <ul class="cp-tos-list">
              <li>Developed for Canadian Commercial Real Estate (CRE) Building Operations teams first, and Property Management second.</li>
              <li>Delivered jointly by the Property Management Institute of Canada and MEC Real Learning with active Canadian subject matter experts.</li>
              <li>Applies Canadian national model codes first (NBC, NFC, NECB, NPC, CSA C22.1), flagging provincial regulations and authority boundaries clearly.</li>
              <li>Use the left Table of Contents, Closed Captions (CC), Reference Guide, and bottom navigation controls at your own pace.</li>
            </ul>
          </div>
          <div style="background:#f8f9fa;border:1px solid #dee2e6;border-radius:10px;padding:16px;text-align:center;">
            <img src="./media/1-Engage6.jpg" alt="BOD Program Overview" style="width:100%;border-radius:6px;margin-bottom:10px;">
            <div style="font-size:13px;color:#555;">Advancing Careers • Improving Building Performance</div>
          </div>
        </div>
      `;
    } else if (sl.type === 'certs_22') {
      const certs = BODStore.DATA.all22Certificates;
      stage.innerHTML = `
        <div class="cp-slide-eyebrow">Curriculum Architecture (22 Certificates × 8 Modules = 176 Modules)</div>
        <h2 class="cp-slide-title">BOD Program Certificates</h2>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(215px,1fr));gap:8px;font-size:13px;">
          ${certs.map(c => `
            <div style="padding:8px 10px;border-radius:6px;border:1px solid ${c.id === course.certId ? '#0077C8' : '#dee2e6'};background:${c.id === course.certId ? '#e3f3fc' : (c.unlocked ? '#ffffff' : '#f8f9fa')};font-weight:${c.id === course.certId ? '700' : '500'};">
              <span style="color:#0077C8;font-weight:700;">${c.num}.</span> ${c.title.replace(' Certificate', '')}
              ${c.id === course.certId ? ' <span style="color:#0077C8;">★</span>' : ''}
            </div>
          `).join('')}
        </div>
      `;
    } else if (sl.type === 'roadmap') {
      stage.innerHTML = `
        <div class="cp-slide-eyebrow">${course.certTitle}</div>
        <h2 class="cp-slide-title">Certificate 8-Module Roadmap</h2>
        <p style="margin-bottom:14px;color:#555;">In this certificate, you progress through eight sequential modules culminating in applied case studies:</p>
        <div style="display:grid;gap:8px;max-width:760px;">
          ${roadmap.map((mTitle, i) => {
            const active = (i + 1) === moduleData.moduleNumber;
            return `
              <div style="padding:10px 14px;border-radius:6px;border:1px solid ${active ? '#0077C8' : '#d0d5dd'};background:${active ? '#4AA8D8' : '#f8fafc'};color:${active ? '#ffffff' : '#2d2d2d'};font-weight:${active ? '700' : '500'};display:flex;align-items:center;gap:10px;">
                <span>${active ? '►' : '•'}</span>
                <span>${mTitle}</span>
              </div>
            `;
          }).join('')}
        </div>
      `;
    } else if (sl.type === 'objectives') {
      stage.innerHTML = `
        <div class="cp-slide-eyebrow">${moduleData.title}</div>
        <h2 class="cp-slide-title">Learning Objectives</h2>
        <p style="font-size:15.5px;color:#444;">Welcome to Module ${moduleData.moduleNumber} of eight in the <strong>${course.certTitle}</strong>. By the end of this module, you will understand how to:</p>
        <ul class="cp-tos-list">
          ${moduleData.learningObjectives.map(lo => `<li>${lo}</li>`).join('')}
        </ul>
        <p style="font-family:Outfit,sans-serif;font-size:18px;font-weight:700;color:#0077C8;margin-top:16px;">Now let's get started.</p>
      `;
    } else if (sl.type === 'section') {
      const sec = sl.section;
      const ob = sec.operatorBoundary;
      let tabsHtml = '';
      if (Array.isArray(sec.tabs) && sec.tabs.length) {
        tabsHtml = `
          <div style="margin-top:18px;border:1px solid #cbd5e1;border-radius:8px;overflow:hidden;">
            <div style="background:#eef2f6;padding:8px 12px;display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
              <span style="font-size:12px;font-weight:700;color:#0077C8;text-transform:uppercase;margin-right:6px;">Click Each Tab to Explore:</span>
              ${sec.tabs.map((t, ti) => `<button class="btn btn-sm sec-tab-btn ${ti === 0 ? 'btn-primary' : 'btn-outline-secondary'}" data-ti="${ti}" style="${ti === 0 ? 'background:#4AA8D8;border-color:#4AA8D8;' : ''}">${t.label}</button>`).join('')}
            </div>
            <div id="secTabBody" style="padding:14px 16px;background:#ffffff;"></div>
          </div>
        `;
      }
      let stepsHtml = '';
      if (Array.isArray(sec.steps) && sec.steps.length) {
        stepsHtml = `
          <div class="cp-stepper">
            <div>
              <div style="font-size:11.5px;font-weight:700;text-transform:uppercase;color:#0077C8;margin-bottom:8px;">Step-by-Step Procedure</div>
              ${sec.steps.map((s, si) => `<button class="cp-step-btn ${si === 0 ? 'active' : ''}" data-si="${si}">${si === 0 ? '► ' : ''}Step ${s.step}: ${s.title}</button>`).join('')}
            </div>
            <div id="secStepBody" style="background:#ffffff;border:1px solid #dee2e6;border-radius:6px;padding:16px;display:flex;flex-direction:column;justify-content:center;"></div>
          </div>
        `;
      }
      stage.innerHTML = `
        <div class="cp-slide-eyebrow">Section ${sec.num} of ${moduleData.sections.length} · ${sec.purpose}</div>
        <h2 class="cp-slide-title">${sec.num}. ${sec.title}</h2>
        <ul class="cp-tos-list">
          ${sec.tos.map(pt => `<li>${pt}</li>`).join('')}
        </ul>
        ${tabsHtml}
        ${stepsHtml}
        <div class="cp-boundary-grid">
          <div class="cp-boundary-card cando">
            <strong style="color:#1b6e32;display:block;margin-bottom:4px;">✓ What Building Operations Does</strong>
            ${ob.canDo}
          </div>
          <div class="cp-boundary-card cannot">
            <strong style="color:#a61e22;display:block;margin-bottom:4px;">⊘ Restricted (Qualified Professionals)</strong>
            ${ob.cannotDo}
          </div>
          <div class="cp-boundary-card oversight">
            <strong style="color:#005a9e;display:block;margin-bottom:4px;">⚙ Operator Oversight &amp; Records</strong>
            ${ob.oversight}
          </div>
        </div>
      `;
      if (Array.isArray(sec.tabs) && sec.tabs.length) {
        const renderTab = (ti) => {
          const t = sec.tabs[ti];
          document.getElementById('secTabBody').innerHTML = `
            <h4 style="font-size:16px;margin:0 0 8px;color:#2d2d2d;">${t.heading}</h4>
            <ul style="margin:0;padding-left:20px;font-size:14.5px;">${t.points.map(p => `<li style="margin-bottom:5px;">${p}</li>`).join('')}</ul>
          `;
          stage.querySelectorAll('.sec-tab-btn').forEach((b, idx) => {
            b.className = `btn btn-sm sec-tab-btn ${idx === ti ? 'btn-primary' : 'btn-outline-secondary'}`;
            b.style.background = idx === ti ? '#4AA8D8' : '';
            b.style.borderColor = idx === ti ? '#4AA8D8' : '';
          });
        };
        renderTab(0);
        stage.querySelectorAll('.sec-tab-btn').forEach(b => b.onclick = () => renderTab(Number(b.dataset.ti)));
      }
      if (Array.isArray(sec.steps) && sec.steps.length) {
        const renderStep = (si) => {
          const s = sec.steps[si];
          document.getElementById('secStepBody').innerHTML = `
            <div style="font-size:12px;font-weight:700;color:#0077C8;text-transform:uppercase;">Step ${s.step} of ${sec.steps.length}</div>
            <h4 style="font-size:18px;margin:4px 0 8px;color:#2d2d2d;">${s.title}</h4>
            <p style="margin:0;font-size:15px;color:#333;">${s.detail}</p>
          `;
          stage.querySelectorAll('.cp-step-btn').forEach((b, idx) => {
            b.classList.toggle('active', idx === si);
            b.textContent = `${idx === si ? '► ' : ''}Step ${sec.steps[idx].step}: ${sec.steps[idx].title}`;
          });
        };
        renderStep(0);
        stage.querySelectorAll('.cp-step-btn').forEach(b => b.onclick = () => renderStep(Number(b.dataset.si)));
      }
    } else if (sl.type === 'kc') {
      renderKnowledgeCheck(stage, sl.kc);
    } else if (sl.type === 'summary') {
      stage.innerHTML = `
        <div class="cp-slide-eyebrow">Module Wrap-Up</div>
        <h2 class="cp-slide-title">Module ${moduleData.moduleNumber} Summary</h2>
        <div style="background:#f1f8fc;border-left:5px solid #4AA8D8;padding:18px 22px;border-radius:0 8px 8px 0;font-size:16px;line-height:1.65;color:#2d2d2d;">
          ${moduleData.summary}
        </div>
        <div style="margin-top:22px;">
          <button class="btn" style="background:#4AA8D8;color:#fff;font-weight:700;padding:9px 22px;" onclick="document.getElementById('btnNext').click()">Proceed to Final Module Quiz ▶</button>
        </div>
      `;
    } else if (sl.type === 'quiz_intro') {
      stage.innerHTML = `
        <div class="cp-slide-eyebrow">Summative Module Assessment</div>
        <h2 class="cp-slide-title">Final Module Quiz</h2>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:26px;align-items:center;margin-top:18px;">
          <div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;padding:22px;">
            <h4 style="margin-top:0;color:#2d2d2d;">Quiz Rules &amp; Passing Threshold</h4>
            <p style="font-size:15px;">Please complete the final quiz questions. You get <strong>two (2) attempts</strong> to answer each question and must score at least <strong>75%</strong> to pass this module. Click Start to begin.</p>
            <button class="btn" style="background:#4AA8D8;color:#fff;font-weight:700;padding:9px 26px;" id="quizStartBtn">Start ▶</button>
          </div>
          <div style="background:#f8f9fa;border:1px solid #dee2e6;border-radius:10px;padding:22px;text-align:center;">
            <img src="${course.thumb}" alt="Badge" style="max-height:110px;margin-bottom:12px;">
            <p style="font-size:14.5px;color:#555;">Before you begin, you can go back and review the lesson content.</p>
            <button class="btn btn-outline-secondary" id="quizReviewBtn">Review Course</button>
          </div>
        </div>
      `;
      document.getElementById('quizStartBtn').onclick = () => goToSlide(currentIdx + 1);
      document.getElementById('quizReviewBtn').onclick = () => goToSlide(5);
    } else if (sl.type === 'quiz_question') {
      renderQuizQuestion(stage, sl);
    } else if (sl.type === 'quiz_results') {
      renderQuizResults(stage);
    } else if (sl.type === 'survey') {
      stage.innerHTML = `
        <div class="cp-slide-eyebrow">MEC Real Learning Quality Feedback</div>
        <h2 class="cp-slide-title">Post-Module Learner Survey</h2>
        <div style="max-width:640px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;padding:20px;">
          <div class="mb-3">
            <label class="form-label fw-bold">1. How directly applicable is ${moduleData.title} to your day-to-day Building Operations work?</label>
            <select class="form-select" id="survRating">
              <option value="5">5 — Immediately actionable on site next week</option>
              <option value="4">4 — Very helpful operational reference</option>
              <option value="3">3 — Moderately helpful</option>
            </select>
          </div>
          <div class="mb-3">
            <label class="form-label fw-bold">2. Which interactive feature helped you most?</label>
            <select class="form-select" id="survFeature">
              <option>Step-by-Step Field Procedures &amp; Work Boundary Cards</option>
              <option>2-Attempt Knowledge Checks &amp; Scenario Quiz</option>
              <option>Synchronized Closed Captions &amp; Voice-Over</option>
            </select>
          </div>
          <button class="btn" style="background:#4AA8D8;color:#fff;font-weight:700;" id="survSubmitBtn">Submit Feedback &amp; Continue ▶</button>
          <span id="survMsg" style="margin-left:12px;color:#1b6e32;font-weight:600;"></span>
        </div>
      `;
      document.getElementById('survSubmitBtn').onclick = () => {
        const s = BODStore.loadState();
        s.surveys.push({
          courseId,
          rating: document.getElementById('survRating').value,
          feature: document.getElementById('survFeature').value,
          ts: new Date().toISOString()
        });
        BODStore.saveState(s);
        document.getElementById('survMsg').textContent = 'Thank you! Feedback recorded.';
        setTimeout(() => goToSlide(currentIdx + 1), 650);
      };
    } else if (sl.type === 'acknowledgements') {
      const scoreVal = Number(window.API.LMSGetValue('cmi.core.score.raw') || 0);
      stage.innerHTML = `
        <div class="cp-slide-eyebrow">Module Conclusion</div>
        <h2 class="cp-slide-title">Summary and Subject Matter Expert Acknowledgements</h2>
        <p style="font-size:15.5px;">We thank the following Canadian commercial real estate subject matter experts for their contribution and support of this module and industry initiative:</p>
        <ul class="cp-tos-list">
          ${(moduleData.smeList || []).map(sme => `<li>${sme}</li>`).join('')}
        </ul>
        <p style="color:#555;font-size:14.5px;">A special thanks to the many CRE professionals across Canada who contributed operational insights to the Building Operations Designation Program.</p>
        <div style="margin-top:20px;display:flex;gap:12px;flex-wrap:wrap;">
          ${scoreVal >= 75 ? `<button class="btn" style="background:#38c566;color:#fff;font-weight:700;" id="ackPrintBtn">🖨 Print Module Completion Certificate</button>` : ''}
          <button class="btn btn-bod-primary" style="background:#444;color:#fff;" id="ackFinishBtn">Save &amp; Return to BOD Console</button>
        </div>
      `;
      const pb = document.getElementById('ackPrintBtn');
      if (pb) pb.onclick = () => window.open(`./print_certificate.html?certId=${course.certId}&courseId=${courseId}`, '_blank', 'width=960,height=740');
      document.getElementById('ackFinishBtn').onclick = () => exitPlayer();
    }

    persistProgress(false);
  }

  function renderKnowledgeCheck(stage, kc) {
    if (!kcState[kc.id]) {
      kcState[kc.id] = { attempts: 0, solved: false, selected: [], matchAnswers: {}, msg: '', msgType: '' };
    }
    const stKc = kcState[kc.id];
    let bodyHtml = '';

    if (kc.type === 'match') {
      const options = kc.pairs.map(p => p.match);
      bodyHtml = kc.pairs.map((p, idx) => `
        <div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:12px 14px;margin-bottom:10px;display:grid;grid-template-columns:220px 1fr;gap:14px;align-items:center;">
          <strong style="color:#1e3a5f;">${p.term}</strong>
          <select class="form-select kc-match-sel" data-pidx="${idx}" ${stKc.solved || stKc.attempts >= 2 ? 'disabled' : ''}>
            <option value="">-- Match to definition --</option>
            ${options.map((opt, oidx) => `<option value="${oidx}" ${String(stKc.matchAnswers[idx]) === String(oidx) ? 'selected' : ''}>${opt}</option>`).join('')}
          </select>
        </div>
      `).join('');
    } else {
      const isMulti = kc.type === 'multi';
      bodyHtml = kc.options.map((opt, oidx) => {
        const sel = stKc.selected.includes(oidx);
        return `
          <div class="cp-option-row ${sel ? 'selected' : ''}" data-oidx="${oidx}">
            <input type="${isMulti ? 'checkbox' : 'radio'}" ${sel ? 'checked' : ''} ${stKc.solved || stKc.attempts >= 2 ? 'disabled' : ''} style="margin-top:4px;">
            <span><strong>${String.fromCharCode(65 + oidx)})</strong> ${opt}</span>
          </div>
        `;
      }).join('');
    }

    stage.innerHTML = `
      <div class="cp-slide-eyebrow">Formative Check · Attempt ${Math.min(2, stKc.attempts + 1)} of 2</div>
      <h2 class="cp-slide-title">${kc.title}</h2>
      <div class="cp-quiz-banner">${kc.stem}</div>
      <div>${bodyHtml}</div>
      <div style="margin-top:14px;display:flex;align-items:center;gap:12px;flex-wrap:wrap;">
        <button class="btn" style="background:#4AA8D8;color:#fff;font-weight:700;padding:8px 24px;" id="kcSubmitBtn" ${stKc.solved || stKc.attempts >= 2 ? 'disabled' : ''}>SUBMIT</button>
        <span style="font-size:13px;color:#666;">Remember, you have two chances to complete the knowledge check and can review previous slides.</span>
      </div>
      ${stKc.msg ? `<div class="alert ${stKc.msgType === 'ok' ? 'alert-success' : 'alert-warning'} mt-3">${stKc.msg}</div>` : ''}
    `;

    if (kc.type === 'match') {
      stage.querySelectorAll('.kc-match-sel').forEach(sel => {
        sel.onchange = () => { stKc.matchAnswers[sel.dataset.pidx] = sel.value; };
      });
    } else {
      stage.querySelectorAll('.cp-option-row').forEach(row => {
        row.onclick = () => {
          if (stKc.solved || stKc.attempts >= 2) return;
          const oidx = Number(row.dataset.oidx);
          if (kc.type === 'multi') {
            stKc.selected = stKc.selected.includes(oidx) ? stKc.selected.filter(x => x !== oidx) : [...stKc.selected, oidx];
          } else {
            stKc.selected = [oidx];
          }
          renderKnowledgeCheck(stage, kc);
        };
      });
    }

    const sub = document.getElementById('kcSubmitBtn');
    if (sub) {
      sub.onclick = () => {
        let isCorrect = false;
        if (kc.type === 'match') {
          isCorrect = kc.pairs.every((_, idx) => String(stKc.matchAnswers[idx]) === String(idx));
        } else {
          const sortedSel = [...stKc.selected].sort().join(',');
          const sortedCor = [...kc.correct].sort().join(',');
          isCorrect = sortedSel.length > 0 && sortedSel === sortedCor;
        }
        stKc.attempts += 1;
        if (isCorrect) {
          stKc.solved = true;
          stKc.msgType = 'ok';
          stKc.msg = kc.feedbackCorrect;
        } else if (stKc.attempts < 2) {
          stKc.msgType = 'warn';
          stKc.msg = `Incorrect (Attempt 1 of 2). ${kc.feedbackRetry} Try one more time!`;
        } else {
          stKc.msgType = 'warn';
          stKc.msg = `Attempt 2 complete. ${kc.feedbackCorrect}`;
        }
        renderKnowledgeCheck(stage, kc);
      };
    }
  }

  function renderQuizQuestion(stage, sl) {
    const q = sl.question;
    const qid = q.id;
    const sel = quizState.answers[qid] || [];
    const used = quizState.attemptsUsed[qid] || 0;
    const locked = !!quizState.locked[qid];
    const waitingRetry = !!quizState.awaitingRetry[qid];

    stage.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
        <span class="cp-slide-eyebrow">Question ${sl.qIndex + 1} of ${sl.totalQ} (Multiple Choice Question)</span>
        <span style="font-size:13px;font-weight:600;color:#555;">Attempts Used: ${used} / 2 · Pass Requirement: 75%</span>
      </div>
      <div class="cp-quiz-banner">${q.stem}</div>
      <div>
        ${q.options.map((opt, oidx) => `
          <div class="cp-option-row ${sel.includes(oidx) ? 'selected' : ''}" data-oidx="${oidx}">
            <input type="radio" name="q_${qid}" ${sel.includes(oidx) ? 'checked' : ''} ${locked || waitingRetry ? 'disabled' : ''} style="margin-top:4px;">
            <span><strong>${String.fromCharCode(65 + oidx)})</strong> ${opt}</span>
          </div>
        `).join('')}
      </div>
      ${waitingRetry ? `
        <div class="cp-retry-strip" id="retryBanner">
          Incorrect — Click anywhere on this banner or press 'y' to try again (1 attempt remaining).
        </div>
      ` : ''}
      ${locked ? `
        <div class="alert ${sel[0] === q.correct[0] ? 'alert-success' : 'alert-danger'} mt-3">
          ${sel[0] === q.correct[0]
            ? '✓ Correct! Click Next ▶ to continue.'
            : `✕ Incorrect after 2 attempts. The correct answer is ${String.fromCharCode(65 + q.correct[0])}. Click Next ▶ to continue.`}
        </div>
      ` : (!waitingRetry ? `
        <div style="margin-top:16px;">
          <button class="btn" style="background:#4AA8D8;color:#fff;font-weight:700;padding:8px 28px;" id="qSubmitBtn">SUBMIT</button>
        </div>
      ` : '')}
    `;

    stage.querySelectorAll('.cp-option-row').forEach(row => {
      row.onclick = () => {
        if (locked || waitingRetry) return;
        quizState.answers[qid] = [Number(row.dataset.oidx)];
        renderQuizQuestion(stage, sl);
      };
    });

    const retryEl = document.getElementById('retryBanner');
    if (retryEl) {
      retryEl.onclick = () => {
        quizState.awaitingRetry[qid] = false;
        quizState.answers[qid] = [];
        renderQuizQuestion(stage, sl);
      };
    }

    const sub = document.getElementById('qSubmitBtn');
    if (sub) {
      sub.onclick = () => {
        const chosen = quizState.answers[qid] || [];
        if (!chosen.length) return;
        const nextUsed = used + 1;
        quizState.attemptsUsed[qid] = nextUsed;
        const ok = chosen[0] === q.correct[0];
        quizState.interactions.push({
          id: qid,
          timestamp: new Date().toISOString(),
          student_response: String.fromCharCode(65 + chosen[0]),
          correct_response: String.fromCharCode(65 + q.correct[0]),
          result: ok ? 'correct' : 'wrong',
          attempt: nextUsed
        });
        if (ok || nextUsed >= 2) {
          quizState.locked[qid] = true;
          quizState.awaitingRetry[qid] = false;
        } else {
          quizState.awaitingRetry[qid] = true;
        }
        renderQuizQuestion(stage, sl);
      };
    }
  }

  function renderQuizResults(stage) {
    const qs = moduleData.quiz || [];
    let correctCount = 0;
    qs.forEach(q => {
      const ans = quizState.answers[q.id] || [];
      if (ans[0] === q.correct[0]) correctCount++;
    });
    const answeredCount = qs.filter(q => (quizState.answers[q.id] || []).length > 0).length;
    const pct = qs.length ? Math.round((correctCount / qs.length) * 100) : 100;
    const passed = answeredCount === qs.length && pct >= 75;

    if (answeredCount === qs.length) {
      window.API.LMSSetValue('cmi.core.score.raw', String(pct));
      window.API.LMSSetValue('cmi.core.lesson_status', passed ? 'passed' : 'failed');
      persistProgress(true);
    }

    stage.innerHTML = `
      <div class="cp-slide-eyebrow">SCORM 1.2 Assessment Summary</div>
      <h2 class="cp-slide-title">Final Module Quiz Results</h2>
      ${answeredCount < qs.length ? `
        <div class="alert alert-warning">
          You have answered <strong>${answeredCount} of ${qs.length}</strong> quiz questions. Complete all quiz questions to record an official module score.
          <div class="mt-2"><button class="btn btn-sm btn-bod-primary" style="background:#444;color:#fff;" id="jumpUnansweredBtn">Go to Quiz Questions</button></div>
        </div>
      ` : `
        <div style="background:${passed ? '#eefaf2' : '#fdf2f2'};border:2px solid ${passed ? '#38c566' : '#d9534f'};border-radius:10px;padding:24px;max-width:640px;">
          <div style="font-size:13px;font-weight:700;text-transform:uppercase;color:${passed ? '#1b6e32' : '#a61e22'};">
            ${passed ? '✓ MODULE PASSED (SCORM 1.2 COMMITTED)' : '✕ BELOW 75% PASSING THRESHOLD'}
          </div>
          <div style="font-family:Outfit,sans-serif;font-size:42px;font-weight:700;margin:6px 0;">${pct}% <span style="font-size:18px;font-weight:500;">(${correctCount} / ${qs.length} Correct)</span></div>
          <p style="margin-bottom:16px;">
            ${passed
              ? 'Your score meets or exceeds the 75% BOD Program requirement. Your Transcript and Certificate progress bar have been updated automatically.'
              : 'A minimum score of 75% is required to pass this module. Review the lesson slides or retake the Final Quiz now.'}
          </p>
          <div style="display:flex;gap:10px;flex-wrap:wrap;">
            ${passed
              ? `<button class="btn" style="background:#4AA8D8;color:#fff;font-weight:700;" onclick="document.getElementById('btnNext').click()">Continue to Post-Module Survey ▶</button>`
              : `<button class="btn" style="background:#4AA8D8;color:#fff;font-weight:700;" id="retakeQuizBtn">↺ Retake Final Quiz</button>`}
            <button class="btn btn-outline-secondary" id="reviewSlidesBtn">Review Lesson Content</button>
          </div>
        </div>
      `}
    `;

    const jb = document.getElementById('jumpUnansweredBtn');
    if (jb) jb.onclick = () => goToSlide(slides.findIndex(s => s.type === 'quiz_question'));
    const rb = document.getElementById('retakeQuizBtn');
    if (rb) {
      rb.onclick = () => {
        quizState.answers = {};
        quizState.attemptsUsed = {};
        quizState.locked = {};
        quizState.awaitingRetry = {};
        goToSlide(slides.findIndex(s => s.type === 'quiz_question'));
      };
    }
    const rev = document.getElementById('reviewSlidesBtn');
    if (rev) rev.onclick = () => goToSlide(5);
  }

  function goToSlide(idx) {
    if (idx < 0 || idx >= slides.length) return;
    currentIdx = idx;
    renderSlide();
  }

  function exitPlayer() {
    stopSpeech();
    window.API.LMSFinish('');
    if (window.opener && !window.opener.closed) {
      window.close();
    } else {
      window.location.href = './index.html';
    }
  }

  // Controls binding
  document.getElementById('btnToggleToc').onclick = () => document.getElementById('tocPanel').classList.toggle('collapsed');
  document.getElementById('btnReplay').onclick = () => { renderSlide(); speakCurrentSlide(); };
  document.getElementById('btnPrev').onclick = () => goToSlide(currentIdx - 1);
  document.getElementById('btnNext').onclick = () => goToSlide(currentIdx + 1);
  document.getElementById('btnPlayPause').onclick = () => {
    if (isSpeaking) stopSpeech();
    else speakCurrentSlide();
  };
  document.getElementById('btnMute').onclick = (e) => {
    audioMuted = !audioMuted;
    if (audioMuted) stopSpeech();
    e.currentTarget.textContent = audioMuted ? '🔇 Muted' : '🔊 Audio';
  };
  document.getElementById('btnCC').onclick = (e) => {
    ccVisible = !ccVisible;
    e.currentTarget.classList.toggle('active-toggle', ccVisible);
    document.getElementById('ccBar').classList.toggle('hidden', !ccVisible);
  };
  document.getElementById('ccCloseBtn').onclick = () => {
    ccVisible = false;
    document.getElementById('btnCC').classList.remove('active-toggle');
    document.getElementById('ccBar').classList.add('hidden');
  };
  document.getElementById('btnGlossary').onclick = () => {
    document.getElementById('glossaryOverlay').style.display = 'flex';
  };
  document.getElementById('btnExit').onclick = exitPlayer;

  // Keyboard shortcuts: Left/Right arrows, 'c' for CC, 'y' to retry missed quiz attempt
  window.addEventListener('keydown', (e) => {
    if (e.target && ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
    if (e.key === 'ArrowRight') goToSlide(currentIdx + 1);
    else if (e.key === 'ArrowLeft') goToSlide(currentIdx - 1);
    else if (e.key.toLowerCase() === 'c') document.getElementById('btnCC').click();
    else if (e.key.toLowerCase() === 'y') {
      const rb = document.getElementById('retryBanner');
      if (rb) rb.click();
    }
  });

  // Live MM:SS / 30:00 timer
  setInterval(() => {
    sessionSeconds++;
    const m = String(Math.floor(sessionSeconds / 60)).padStart(2, '0');
    const s = String(sessionSeconds % 60).padStart(2, '0');
    document.getElementById('tocTimerText').textContent = `${m}:${s} / ${moduleData.durationMinutes}:00 Minutes`;
  }, 1000);

  window.addEventListener('beforeunload', () => {
    try { window.API.LMSFinish(''); } catch (e) {}
  });

  renderToc();
  renderSlide();
})();
