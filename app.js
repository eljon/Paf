/* ================================================================
   Payment Approval Form — mobile web app
   Vanilla JS, no build step. All data lives in Firestore (nothing on the device).
   ================================================================ */
(() => {
  'use strict';

  // Keys older versions used for on-device copies; cleared at launch.
  const OLD_KEYS = ['paf.records.v1', 'paf.draft.v1'];

  /* ---------- Signature field definitions ---------- */
  const SIG_FIELDS = {
    foMember:   'Member receiving assistance',
    requestor:  'Requestor / organization leader',
    approver1:  '1st approver',
    approver2:  '2nd approver',
    reimburse:  'Reimbursement recipient',
    caReceive:  'Person receiving cash advance',
    caReturn:   'Person returning excess cash',
    caBishop:   'Bishop / President',
    acknowledge:'Received by',
  };

  /* Signature key -> date field it should auto-fill when signed */
  const SIG_DATE = {
    requestor:  'requestorDate',
    approver1:  'approver1Date',
    approver2:  'approver2Date',
    reimburse:  'reimburseDate',
    caReceive:  'caReceiveDate',
    caReturn:   'caReturnDate',
    caBishop:   'caBishopDate',
    acknowledge:'ackDate',
  };

  /* ---------- Workflow statuses ---------- */
  const STATUS_LABEL = {
    draft:           'Not Submitted',   // shared before being submitted
    withdrawal:      'For Withdrawal',
    acknowledgement: 'For Acknowledgement',
    documents:       'For Document Upload',
    approval:        'For Approval',
    recording:       'For Recording',
    done:            'Recorded',
  };

  /* ---------- Version / changelog ---------- */
  // Newest last. The current version is the last entry; reach any version at
  // /v<number> (e.g. /v3) — see the version-history modal.
  const CHANGELOG = [
    { v: 1, notes: 'Digitized PAF: overlay output on the real form image, on-screen signatures, receipt photos, transaction history, PDF/PNG export.' },
    { v: 2, notes: 'Auto-advancing question wizard; separate requestor and approver signing; inline activity-date calendar.' },
    { v: 3, notes: 'Apple-style redesign; peso amounts; shareable transaction links.' },
    { v: 4, notes: 'Firebase cloud sync and a workflow queue: For Withdrawal → Acknowledgement → Approval → Recording.' },
    { v: 5, notes: 'Proper icons in place of emojis; dark mode removed; Document Upload stage for cash advances; auto-approve after both signatures.' },
    { v: 6, notes: 'Required-field checks before each step; sequential transaction numbers on the form; History shows only recorded transactions; full-screen document viewer; Open PDF and gallery save.' },
    { v: 7, notes: 'Everything stored in Firestore (photos inline, auto-compressed to fit); removed the New tab; icon+text top-bar buttons; tab bar stays put when the keyboard opens.' },
    { v: 8, notes: 'Version numbers with a /v<number> route and the current version shown at the bottom of History.' },
    { v: 9, notes: 'Pull down to refresh the Queue and History; live cloud updates now refresh the Queue too.' },
    { v: 10, notes: 'Action buttons keep their labels on a single line.' },
    { v: 11, notes: 'Queue list clears the bottom tab bar so the last item is no longer hidden.' },
    { v: 12, notes: 'Sharing a transaction links to the saved cloud record and opens the recipient at the same stage it was sent from.' },
    { v: 13, notes: 'Approver buttons hide the name when an approver will be chosen from options, showing it only when fixed or already selected.' },
    { v: 14, notes: 'Share sends just the link, without an extra text blurb.' },
    { v: 15, notes: 'Preview shows only the form; tap any document to open a larger view with a Download button.' },
    { v: 16, notes: 'Cache-busting so each new version loads fresh (fixes an old cached build opening documents as a raw image).' },
    { v: 17, notes: 'Removed the Mark approved button — the two approver signatures complete the approval automatically.' },
    { v: 18, notes: 'Form output: reimbursement and cash-advance signatures render at full size; checkbox marks centered in their boxes; fixed scattered letter spacing in exported PDF/images on iPhone.' },
    { v: 19, notes: 'The Bishop can no longer be the 1st approver when he is the payee or the recipient of a reimbursement or cash advance; name matching is more forgiving (e.g. "Bishop Eljon Serrano").' },
    { v: 20, notes: 'The Bishop cannot approve or sign off on a reimbursement or cash advance he is receiving: not as 1st or 2nd approver, and not on the cash-advance Bishop/President line (a counselor signs instead).' },
    { v: 21, notes: 'Fixed cloud sync and "Storage full" errors: photo limits now measure the real stored size so forms fit in Firestore, signatures are saved smaller, the device keeps a light copy without photos, and forms that fail to upload are kept and retried instead of disappearing.' },
    { v: 22, notes: 'Signatures and in-progress forms save reliably: device storage left full by older versions is freed as soon as the app opens, a warning appears if a form cannot be saved on the device, and unexpected errors are shown on screen.' },
    { v: 23, notes: 'Cloud only: nothing is saved on the device any more (old on-device copies are cleared). A step only moves forward once Firestore confirms the save, otherwise you are told it was not saved. Signatures and photos on a form already in the cloud save to the cloud as soon as they are added.' },
    { v: 24, notes: 'Uploaded documents are visible at every step after upload (withdrawal, acknowledgement, approval, recording and done), not just during approval. Tap one to view it larger or download it.' },
    { v: 25, notes: 'Fast offering: the member receiving assistance now signs at acknowledgement for every transaction type (including reimbursements and cash advances), and the signature prints on the fast offering signature line.' },
    { v: 26, notes: 'Every step after submission shows the whole form for editing: transaction type and category, details, fast offering, requestor, documents, and each earlier step (acknowledgement, approvals). Changes save to the cloud automatically.' },
    { v: 27, notes: 'Each step shows only its own section again. An Edit button at the top opens the whole form (type, category, details, fast offering, requestor, documents and earlier steps) for changes; Done editing returns to the step. Changes save to the cloud automatically.' },
    { v: 28, notes: 'Every open transaction has its own address (#id=…), so reloading or sharing it reopens the same form instead of the start page. Links load that one transaction directly instead of waiting for every form to download, so they no longer show "not found" on slow connections.' },
    { v: 29, notes: 'Admin login (bottom of History): only a logged-in admin sees Delete on transactions. The login lasts until the page is closed or reloaded.' },
    { v: 30, notes: 'Admins can delete transactions from the Queue as well as History. The admin login button is at the bottom of both tabs.' },
    { v: 31, notes: 'Fixed details leaking between forms: starting a new request no longer carries over the previous form\'s transaction number, approver names and dates, or step. Duplicate copies only the request details (no signatures, receipt or approvals). The Bishop check for the 1st approver only runs at the approval step.' },
    { v: 32, notes: 'Queue cards show the transaction number (e.g. PAF-0020) under the payee, as History does.' },
    { v: 33, notes: 'Transaction numbers come from a shared counter in the cloud, so two phones submitting at the same time (or before the list has loaded) can no longer get the same PAF number.' },
    { v: 34, notes: 'Large bug-fix release. Phones no longer erase each other\'s signatures or edits: each save sends only what changed, open forms update live, and deleted forms stay deleted. Moving a step checks everything before it. Also fixed: double submits, re-signing, approver mix-ups, dates before 8 AM, long text on the printed form, and unsafe links.' },
    { v: 35, notes: 'Changing the amount or payee after an approver has signed removes the approval signatures and sends the form back For Approval. The app asks first, and Cancel puts the old value back.' },
    { v: 36, notes: 'Links are always short. Sharing a request before submitting it saves it to the cloud as Not Submitted (listed at the top of the Queue), so the link no longer carries the whole form, and photos and signatures are included. Old long links still open.' },
    { v: 37, notes: 'The app updates itself: it checks for a new version when opened, when you come back to it, and every few minutes, and reloads when nothing would be interrupted or lost.' },
    { v: 38, notes: 'New requests save themselves to the cloud as soon as they have a payee or an uploaded document, and wait in the Queue under Not Submitted. Anyone can delete a request that has not been submitted.' },
    { v: 39, notes: 'Opening a transaction link shows "Opening transaction…" until it is ready, instead of the new-request screen. If it cannot be opened, the app says why and offers Try again or Go to Queue.' },
    { v: 40, notes: 'A logged-in admin can change the amount of an approved form without it needing approval again. Changing the payee still does.' },
    { v: 41, notes: 'View PAF and Download PDF are on every Queue card, on open transactions and in History. The PDF has the form on page 1, then one page per receipt, turned the right way up automatically. Tap a page to turn it by hand before downloading. (Replaces Preview and Open PDF.)' },
  ];
  const APP_VERSION = CHANGELOG[CHANGELOG.length - 1].v;

  /* ---------- App state ---------- */
  const state = {
    signatures: {},   // key -> dataURL
    receipts: [],     // array of dataURL
    editingId: null,  // record id being edited, or null for new
    activeSig: null,  // key currently open in modal
  };

  /* ---------- Element helpers ---------- */
  const $  = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const form = $('#pafForm');

  /* ================================================================
     Persistence
     ================================================================ */
  // Records come only from Firestore and are held in memory while the app is
  // open. Nothing is written to the device.
  let memRecords = [];
  const cloudReady = () => !!(window.Cloud && window.Cloud.enabled);
  function loadRecords() { return memRecords; }
  function setRecords(recs) { memRecords = recs; }
  function clearOldDeviceData() {
    OLD_KEYS.forEach(k => { try { localStorage.removeItem(k); } catch {} });
  }

  /* ================================================================
     Collect / apply form data
     ================================================================ */
  function collect() {
    const data = {};
    const fd = new FormData(form);
    for (const [k, v] of fd.entries()) {
      // foType is multi-select (checkboxes) → join into one comma list
      if (k === 'foType') data.foType = data.foType ? data.foType + ', ' + v : v;
      else data[k] = v;
    }
    return {
      fields: data,
      signatures: { ...state.signatures },
      receipts: [...state.receipts],
    };
  }

  function applyRecord(rec) {
    resetForm(false);
    const f = rec.fields || {};
    // radios / checkboxes
    setRadio('txnType', f.txnType);
    setRadio('category', f.category);
    setFoTypes(f.foType);
    // text/date/number
    Object.entries(f).forEach(([k, v]) => {
      const el = form.elements[k];
      if (!el) return;
      if (el instanceof RadioNodeList || el.type === 'radio') return;
      if (el.type === 'checkbox') { el.checked = (v === 'on' || v === true || v === 'true'); return; }
      el.value = v;
    });
    state.signatures = { ...(rec.signatures || {}) };
    state.receipts = [...(rec.receipts || [])];
    renderSignatures();
    renderReceipts();
    updateConditionals();
    computeExcess();
  }

  function setRadio(name, val) {
    const els = form.elements[name];
    if (!els) return;
    const list = els.length ? Array.from(els) : [els];
    list.forEach(el => { el.checked = (el.value === val); });
  }

  // Currently-checked foType values
  function foTypeValues() {
    const els = form.elements['foType'];
    if (!els) return [];
    const list = els.length ? Array.from(els) : [els];
    return list.filter(el => el.checked).map(el => el.value);
  }
  function setFoTypes(val) {
    const set = (val || '').split(',').map(s => s.trim()).filter(Boolean);
    const els = form.elements['foType'];
    if (!els) return;
    const list = els.length ? Array.from(els) : [els];
    list.forEach(el => { el.checked = set.includes(el.value); });
  }

  /* ================================================================
     Conditional sections
     ================================================================ */
  function updateConditionals() {
    // Only the request-side Fast Offering card (recipient name/MRN).
    const isFO = form.elements['category'].value === 'Fast Offering';
    $('#fastOfferingCard').hidden = !isFO;
    if (!isFO && form.elements['category'].value) {     // stale fast offering answers
      $$('input[name="foType"]', form).forEach(el => { el.checked = false; });
      form.elements['foRecipient'].value = '';
      form.elements['foMRN'].value = '';
    }
    syncRequestorSame();
    syncCaExcess();
  }

  // "Same as payee": hide the requestor name field and mirror the payee into it.
  function syncRequestorSame() {
    const chk = $('#requestorSame');
    if (!chk) return;
    const on = chk.checked;
    $('#requestorNameField').hidden = on;
    if (on) form.elements['requestorName'].value = form.elements['payee'].value || '';
  }

  // "With excess cash": reveal the return/excess fields.
  function syncCaExcess() {
    const chk = $('#withExcess');
    if (!chk) return;
    $('#caExcessFields').hidden = !chk.checked;
  }

  // Which acknowledgement card applies to the current transaction.
  function ackKind() {
    const t = radioVal('txnType');
    if (t === 'Reimbursement') return { card: 'reimbursementCard', sig: 'reimburse' };
    if (t === 'Cash Advance') return { card: 'cashAdvanceCard', sig: 'caReceive' };
    if (radioVal('category') === 'Fast Offering') return { card: 'ackFoCard', sig: 'foMember' };
    return { card: 'ackGenericCard', sig: 'acknowledge' };
  }
  // Fast offering always needs the member's signature, even when the money
  // itself is a reimbursement or cash advance acknowledged on its own card.
  const needsFoMember = () => radioVal('category') === 'Fast Offering';
  function renderAckCards() {
    const which = ackKind().card;
    ['reimbursementCard', 'cashAdvanceCard', 'ackFoCard', 'ackGenericCard']
      .forEach(id => { $('#' + id).hidden = id !== which && !(id === 'ackFoCard' && needsFoMember()); });
  }
  function ackSigned() { return !!state.signatures[ackKind().sig]; }
  function bothApproversSigned() { return !!(state.signatures.approver1 && state.signatures.approver2); }

  // Read-only view of uploaded documents, shown at every stage once there are
  // any (except where the editable upload card is already showing them).
  function renderApprovalDocs() {
    const card = $('#approvalDocsCard');
    const grid = $('#approvalDocs');
    const docs = state.receipts || [];
    card.hidden = !isStage() || !$('#receiptsCard').hidden || docs.length === 0;
    grid.innerHTML = docs.map((src, i) =>
      `<button type="button" class="receipt" data-i="${i}"><img src="${safeImg(src)}" alt="Document ${i + 1}"></button>`
    ).join('');
  }

  // Cash received equals the amount requested; excess = requested − spent.
  function computeExcess() {
    const rec = parseFloat(form.elements['amount'].value) || 0;
    const spentRaw = form.elements['caSpent'].value;
    const spent = parseFloat(spentRaw);
    const ok = radioVal('txnType') === 'Cash Advance' && spentRaw !== '' && spent >= 0 && spent <= rec;
    form.elements['caExcess'].value = ok ? (rec - spent).toFixed(2) : '';
  }

  /* ================================================================
     Wizard (auto-advancing questions) + Request/Approval tabs
     ================================================================ */
  // formMode: 'wizard' | 'create' | 'withdrawal' | 'acknowledgement' | 'approval' | 'done'
  let formMode = 'wizard';
  let wizIndex = 0;
  let advanceTimer;
  const STAGES = ['withdrawal', 'acknowledgement', 'documents', 'approval', 'recording', 'done'];
  const isStage = () => STAGES.includes(formMode);
  // True once the open form has reached (or passed) the given stage.
  const reached = st => STAGES.indexOf(formMode) >= STAGES.indexOf(st);
  // A request shared before it's submitted is in the cloud as a draft: it opens
  // as a request form, but saves and updates live like any other step.
  const modeOf = st => st === 'draft' ? 'create' : st;
  const isDraft = () => formMode === 'create' && !!base;
  let editStage = null;   // stage to return to after changing a wizard answer
  let editAll = false;    // Edit tapped: show the whole form, not just this step

  /* Approver roster */
  const BISHOP = 'Eljon Serrano';
  const COUNSELORS = ['John Sombrero', 'John Magno'];
  const EXTRA_APPROVER = 'John Carlo Eduria';

  // True when a typed name refers to the Bishop ("Eljon Serrano", "Bishop Eljon
  // Serrano", "Serrano, Eljon", or just "Bishop"), ignoring case and punctuation.
  function isBishopName(v) {
    const words = String(v || '').toLowerCase().replace(/[^a-z\s]/g, ' ').split(/\s+/).filter(Boolean);
    if (!words.length) return false;
    if (words.length === 1 && words[0] === 'bishop') return true;
    if ((words.includes('bishop') || words.includes('bp')) && words.includes('serrano')) return true;
    return BISHOP.toLowerCase().split(/\s+/).every(w => words.includes(w));
  }

  // The Bishop is receiving the reimbursement / cash advance (as payee or as the
  // named recipient) → he can't be the 1st approver on his own request.
  function isSelfApprovalCase() {
    const t = radioVal('txnType');
    if (t !== 'Reimbursement' && t !== 'Cash Advance') return false;
    const el = n => form.elements[n] ? form.elements[n].value : '';
    const recipient = t === 'Reimbursement' ? el('reimburseName') : el('caReceiveName');
    return isBishopName(el('payee')) || isBishopName(recipient);
  }

  // Sign-offs the Bishop can't give on a payment he is receiving.
  const BISHOP_BLOCKED_SIGS = ['approver1', 'approver2', 'caBishop'];
  const sigName = key => { const el = form.elements[key + 'Name']; return el ? el.value : ''; };
  // Blocked when the Bishop receives the payment and the signer is (or would
  // default to) the Bishop. The 1st approver defaults to the Bishop; the
  // cash-advance Bishop/President line needs a named counselor instead.
  function bishopBlockedFor(key) {
    if (!BISHOP_BLOCKED_SIGS.includes(key) || !isSelfApprovalCase()) return false;
    const n = sigName(key);
    return isBishopName(n) || (key === 'caBishop' && !n.trim());
  }

  // Void any approval the Bishop already gave on a payment he is receiving.
  function enforceBishopNotApprover() {
    if (!isSelfApprovalCase()) return false;
    let voided = false;
    BISHOP_BLOCKED_SIGS.forEach(key => {
      if (!isBishopName(sigName(key))) return;
      if (!state.signatures[key] && key === 'caBishop') return;   // typed name only: signing is blocked
      form.elements[key + 'Name'].value = '';
      if (form.elements[SIG_DATE[key]]) form.elements[SIG_DATE[key]].value = '';
      if (state.signatures[key]) { delete state.signatures[key]; voided = true; }
    });
    return voided;
  }
  function checkBishopRule() {
    if (approvalChangePending()) return;               // checked once it's confirmed
    if (!enforceBishopNotApprover()) return;
    renderSignatures();
    if (reached('recording')) { backToApproval(); return; }
    saveDraft();
    toast('The Bishop is receiving this payment, so he can\'t approve it. A counselor must sign.');
  }

  // Approved already, but the approval no longer stands: approve it again.
  async function backToApproval() {
    const token = openToken;
    if (!await persist('approval') || token !== openToken) return;
    formMode = 'approval';
    form.elements['status'].value = 'approval';
    if (currentTab === 'form' && !$('#viewForm').hidden) { const y = window.scrollY; showDetails(); window.scrollTo(0, y); }
    toast('The Bishop is receiving this payment, so he can\'t approve it. It\'s back For Approval.');
  }

  function radioVal(name) {
    const el = form.elements[name];
    return el ? el.value : '';
  }
  function shortFO(v) { return v === 'Short-Term Shelter (Housing)' ? 'Housing' : v; }
  function foTypeLabel() { return foTypeValues().map(shortFO).join(', '); }

  // Is a wizard question answered? (foType is multi-select)
  function answered(q) {
    if (q === 'foType') return foTypeValues().length > 0;
    return radioVal(q) !== '';
  }

  // Ordered list of visible questions (foType only for Fast Offering)
  function wizQuestions() {
    const qs = ['txnType', 'category'];
    if (radioVal('category') === 'Fast Offering') qs.push('foType');
    return qs;
  }

  function renderWizProgress(activeIdx) {
    const total = wizQuestions().length + 1; // + details step
    const prog = $('#wizProgress');
    prog.innerHTML = '';
    for (let i = 0; i < total; i++) {
      const d = document.createElement('span');
      d.className = 'wiz-dot' + (i < activeIdx ? ' is-done' : '') + (i === activeIdx ? ' is-active' : '');
      prog.appendChild(d);
    }
  }

  function showWizardStep(idx) {
    const qs = wizQuestions();
    idx = Math.max(0, Math.min(idx, qs.length - 1));
    formMode = 'wizard';
    wizIndex = idx;
    $('#wizard').hidden = false;
    $('#detailsStep').hidden = true;
    $$('.wiz-step').forEach(s => { s.hidden = s.dataset.q !== qs[idx]; });
    $('#wizBack').hidden = idx === 0;
    renderWizProgress(idx);
    $('#formActions').hidden = true;
    $('#btnShare').hidden = true;
    window.scrollTo(0, 0);
  }

  // Show the details step (create request, or a workflow stage).
  function showDetails() {
    if (formMode === 'wizard') {
      formMode = editStage || 'create';
      if (editStage || base) saveDraft();         // save the changed answer
      editStage = null;
    }
    $('#wizard').hidden = true;
    $('#detailsStep').hidden = false;
    clearInvalid();
    const create = formMode === 'create';

    // A stage shows only its own step. Edit (editAll) opens the whole form:
    // the request details plus each step reached so far, saved automatically.
    const full = create || editAll;
    const isCA = radioVal('txnType') === 'Cash Advance';
    const showAck = editAll ? reached('acknowledgement') : formMode === 'acknowledgement';
    const showApprovals = editAll ? reached('approval') : formMode === 'approval';
    $('#summary').hidden = !full;
    $('#stageSummary').hidden = create;
    $('#requestContent').hidden = !full;
    $('#ackContent').hidden = !showAck;
    $('#approvalsSection').hidden = !showApprovals;
    // Receipts: request (not cash advance), Document Upload stage, or editing.
    $('#receiptsCard').hidden = !((create && !isCA) || formMode === 'documents' || editAll);

    if (full) { renderSummary(); refreshCalendar(); }
    if (create) renderWizProgress(wizQuestions().length);
    else {
      renderStageSummary();
      if (showAck) renderAckCards();
      if (showApprovals) updateApproverButtons();
    }
    renderApprovalDocs();
    renderStageActions();
    $('#btnShare').hidden = currentTab !== 'form';
    window.scrollTo(0, 0);
  }

  // Which action-bar buttons show for the current mode.
  function renderStageActions() {
    ['#btnSubmitRequest', '#btnClear', '#btnPreview', '#btnFormPdf', '#btnSubmitDocs',
     '#btnMarkWithdrawn', '#btnConfirmAck', '#btnFinishApproval', '#btnMarkRecorded']
      .forEach(id => { $(id).hidden = true; });
    if (currentTab !== 'form') { $('#formActions').hidden = true; return; }
    $('#formActions').hidden = false;
    switch (formMode) {
      case 'create':
        $('#btnClear').hidden = false;
        $('#btnSubmitRequest').hidden = false;
        break;
      case 'withdrawal':
        $('#btnPreview').hidden = $('#btnFormPdf').hidden = false;
        $('#btnMarkWithdrawn').hidden = false;
        break;
      case 'acknowledgement':
        $('#btnPreview').hidden = $('#btnFormPdf').hidden = false;
        $('#btnConfirmAck').hidden = false;
        break;
      case 'documents':
        $('#btnPreview').hidden = $('#btnFormPdf').hidden = false;
        $('#btnSubmitDocs').hidden = false;
        break;
      case 'approval':
        // Both signatures complete the approval by themselves; the button is
        // only for finishing one that couldn't be saved at the time.
        $('#btnPreview').hidden = $('#btnFormPdf').hidden = false;
        $('#btnFinishApproval').hidden = !bothApproversSigned();
        break;
      case 'recording':
        $('#btnPreview').hidden = $('#btnFormPdf').hidden = false;
        $('#btnMarkRecorded').hidden = false;
        break;
      default: // done
        $('#btnPreview').hidden = $('#btnFormPdf').hidden = false;
    }
  }

  function renderStageSummary() {
    const f = collect().fields;
    const amt = money(f.amount) ? '₱' + money(f.amount) : '';
    const date = f.activityDate ? fmtLongDate(f.activityDate) : '';
    const meta = [f.txnType, f.category, date].filter(Boolean).join(' · ');
    $('#stageSummary').innerHTML =
      `<span class="stage-summary__status">${STATUS_LABEL[form.elements['status'].value] || ''}${f.txnNo ? ' · ' + escapeHtml(f.txnNo) : ''}</span>
       ${amt ? `<span class="stage-summary__amount">${amt}</span>` : ''}
       <div class="stage-summary__payee">${escapeHtml(f.payee || 'Untitled')}</div>
       <div class="stage-summary__meta">${escapeHtml(meta)}</div>
       ${f.purpose ? `<div class="stage-summary__purpose">${escapeHtml(f.purpose)}</div>` : ''}
       <button type="button" class="btn btn--sm stage-summary__edit" id="btnEditAll">${editAll ? 'Done editing' : 'Edit'}</button>`;
  }

  /* ---------- Inline calendar (activity date) ---------- */
  const cal = { y: 0, m: 0 };   // month currently on screen
  let calOpen = true;           // grid shown vs. collapsed date
  function parseISO(s) {
    if (!s) return null;
    const [y, mo, d] = s.split('-').map(Number);
    return y ? { y, m: mo - 1, d } : null;
  }
  function isoOf(y, m, d) {
    return `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }
  function fmtLongDate(iso) {
    const p = parseISO(iso);
    if (!p) return '';
    return new Date(p.y, p.m, p.d).toLocaleDateString(undefined,
      { weekday: 'short', month: 'long', day: 'numeric', year: 'numeric' });
  }
  function syncCalToValue() {
    const p = parseISO(form.elements['activityDate'] ? form.elements['activityDate'].value : '');
    const now = new Date();
    cal.y = p ? p.y : now.getFullYear();
    cal.m = p ? p.m : now.getMonth();
  }
  function renderActivity() {
    const mount = $('#activityCal');
    if (!mount) return;
    const val = form.elements['activityDate'].value;
    // Collapsed: a date is chosen and the grid isn't open → show a compact field.
    if (val && !calOpen) {
      mount.classList.add('is-collapsed');
      mount.innerHTML =
        `<button type="button" class="cal-selected" data-cal="edit">
          <span class="cal-selected__date">${fmtLongDate(val)}</span>
          <span class="cal-selected__edit">Change</span>
        </button>`;
      return;
    }
    mount.classList.remove('is-collapsed');
    const sel = parseISO(val);
    const today = new Date();
    const startDow = new Date(cal.y, cal.m, 1).getDay();
    const daysIn = new Date(cal.y, cal.m + 1, 0).getDate();
    const title = new Date(cal.y, cal.m, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
    let h = `<div class="cal-head">
      <button type="button" class="cal-nav" data-cal="prev" aria-label="Previous month">‹</button>
      <span class="cal-title">${title}</span>
      <button type="button" class="cal-nav" data-cal="next" aria-label="Next month">›</button>
    </div><div class="cal-grid">`;
    ['S', 'M', 'T', 'W', 'T', 'F', 'S'].forEach(w => h += `<div class="cal-wd">${w}</div>`);
    for (let i = 0; i < startDow; i++) h += `<button type="button" class="cal-day is-empty" tabindex="-1"></button>`;
    for (let d = 1; d <= daysIn; d++) {
      const isToday = today.getFullYear() === cal.y && today.getMonth() === cal.m && today.getDate() === d;
      const isSel = sel && sel.y === cal.y && sel.m === cal.m && sel.d === d;
      h += `<button type="button" class="cal-day${isToday ? ' is-today' : ''}${isSel ? ' is-selected' : ''}" data-day="${d}">${d}</button>`;
    }
    mount.innerHTML = h + '</div>';
  }
  // Show collapsed if a date exists, otherwise the open grid.
  function refreshCalendar() {
    syncCalToValue();
    calOpen = !(form.elements['activityDate'] && form.elements['activityDate'].value);
    renderActivity();
  }

  /* ---------- Persist + workflow transitions ---------- */
  function genId() { return 'rec_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

  // Highest transaction number among the records loaded so far.
  function maxLocalTxnSeq() {
    return loadRecords().reduce((m, r) => {
      const n = parseInt(r.fields && r.fields.txnSeq, 10);
      return n > m ? n : m;
    }, 0);
  }
  function formatTxnNo(seq) { return 'PAF-' + String(seq).padStart(4, '0'); }

  // Give the form a transaction number the first time it's submitted. The
  // number comes from a shared cloud counter, so it's unique across phones.
  // Resolves false (and says so) if the cloud can't hand one out.
  async function ensureTxnNo() {
    if (!form.elements['txnNo'] || form.elements['txnNo'].value) return true;
    if (!cloudReady()) { toast('Not connected to the cloud — nothing was saved. Check your connection and try again.'); return false; }
    try {
      const token = openToken;
      const seq = await window.Cloud.nextTxnSeq(maxLocalTxnSeq());
      if (token !== openToken) return false;          // left the form meanwhile
      form.elements['txnSeq'].value = String(seq);
      form.elements['txnNo'].value = formatTxnNo(seq);
      return true;
    } catch (err) {
      console.error('Txn number failed', err);
      toast('Not saved — couldn\'t get a transaction number (' + ((err && (err.code || err.message)) || 'unknown') + '). Try again.');
      return false;
    }
  }

  /* ---------- Saving ----------
     Several people work on the same form from different phones, so a save never
     writes the whole form. It works out what changed on this phone since the
     form was loaded (`base`) and applies only that to the latest cloud copy. */
  const SAVE_TIMEOUT = 20000;
  let base = null;       // cloud copy the open form was last in step with
  let openToken = 0;     // changes whenever another form is opened
  let saves = 0;         // saves in progress
  let saveFailing = false;   // the last save didn't reach the cloud
  let canRetry = false;  // the last failure may be temporary (e.g. no signal)
  let saveChain = Promise.resolve();
  const clone = o => JSON.parse(JSON.stringify(o));

  // Names whose values differ between two objects ('' and missing are equal).
  function changedKeys(from = {}, to = {}) {
    return [...new Set([...Object.keys(from), ...Object.keys(to)])]
      .filter(k => (from[k] || '') !== (to[k] || ''));
  }

  // Apply the difference between `from` and `mine` onto the cloud copy `cur`.
  function mergeChanges(cur, from, mine) {
    const next = clone(cur);
    next.fields = next.fields || {};
    next.signatures = next.signatures || {};
    changedKeys(from.fields, mine.fields).forEach(k => {
      if (k !== 'status') next.fields[k] = mine.fields[k] || '';
    });
    changedKeys(from.signatures, mine.signatures).forEach(k => {
      if (mine.signatures[k]) next.signatures[k] = mine.signatures[k];
      else delete next.signatures[k];
    });
    next.receipts = mergeList(cur.receipts, from.receipts, mine.receipts);
    return next;
  }
  function mergeList(cur = [], from = [], mine = []) {
    const kept = cur.filter(x => mine.includes(x) || !from.includes(x));
    return kept.concat(mine.filter(x => !from.includes(x) && !kept.includes(x)));
  }

  // Save the open form. Resolves to the saved record, or null if it couldn't be
  // saved (the user is told, and the form stays as it is).
  // flush: the form is about to be replaced, so capture it right now.
  function persist(status, { quiet = false, flush = false } = {}) {
    clearTimeout(autoSaveTimer);
    autoSaveTimer = null;
    if (!cloudReady()) {
      saveFailing = canRetry = true;
      if (!quiet) toast('Not connected to the cloud — nothing was saved. Check your connection and try again.');
      return Promise.resolve(null);
    }
    if (!state.editingId) state.editingId = genId();    // a retry reuses the same id
    const token = openToken;
    const capture = () => {
      const mine = clone(collect());
      // Not confirmed yet (still typing): leave the amount and payee out.
      if (approvalChangePending()) APPROVED_FIELDS.forEach(k => { mine.fields[k] = base.fields[k] || ''; });
      return { id: state.editingId, from: base, mine, admin: isAdmin };
    };
    const early = flush ? capture() : null;
    saves++;
    const run = saveChain.then(() => {
      if (!early && token !== openToken) return null;   // another form is open now
      return writeChanges(early || capture(), status);
    }).finally(() => { saves--; });
    saveChain = run.catch(() => {});
    return run;
  }

  // What the approvers signed for. Changing it voids their approval, except
  // that an admin may correct the amount without a new approval.
  const APPROVED_FIELDS = ['amount', 'payee'];
  function amountDiffers(a = {}, b = {}) {
    return (parseFloat(a.amount) || 0) !== (parseFloat(b.amount) || 0);
  }
  function approvedFieldsDiffer(a = {}, b = {}, admin = isAdmin) {
    return (!admin && amountDiffers(a, b)) || (a.payee || '').trim() !== (b.payee || '').trim();
  }
  let approvalChangeOk = '';   // the change the user agreed to
  function approvalChangeKey() {
    return [openToken, form.elements['amount'].value, form.elements['payee'].value].join('|');
  }
  // The amount or payee of an approved form was edited and not yet confirmed.
  function approvalChangePending() {
    return !!base && !!(state.signatures.approver1 || state.signatures.approver2)
      && approvedFieldsDiffer(base.fields, collect().fields)
      && approvalChangeOk !== approvalChangeKey();
  }
  // On leaving the amount or payee: confirm the change, or put it back.
  function confirmApprovalChange() {
    const what = isAdmin ? 'payee' : 'amount or payee';
    if (confirm('This form has been signed by an approver. Changing the ' + what + ' removes the approval signatures, and it must be approved again. Continue?')) {
      approvalChangeOk = approvalChangeKey();
      saveDraft(0);
    } else {
      APPROVED_FIELDS.filter(k => !(isAdmin && k === 'amount'))
        .forEach(k => { form.elements[k].value = (base.fields || {})[k] || ''; });
      syncRequestorSame();
      computeExcess();
      saveDraft();
    }
    if (reached('approval')) updateApproverButtons();
  }

  async function writeChanges({ id, from, mine, admin }, status) {
    const now = new Date().toISOString();
    let voided = false;
    const build = cur => {
      voided = false;
      if (!cur && from) throw { code: 'deleted' };
      // Moving a step only counts from the step this phone was showing.
      if (status && from && (cur.status || 'withdrawal') !== (from.status || 'withdrawal')) throw { code: 'moved' };
      const next = mergeChanges(cur || { id, createdAt: now }, from || {}, mine);
      // (A resent submit that had already arrived keeps the step it's at.)
      next.status = (status && (from || !cur) ? status : next.status) || 'withdrawal';
      if (from && approvedFieldsDiffer(from.fields, mine.fields, admin)) {
        ['approver1', 'approver2'].forEach(k => {
          const sig = next.signatures[k];
          // A signature made after the change (new in this save) stands.
          if (!sig || (mine.signatures[k] === sig && (from.signatures || {})[k] !== sig)) return;
          delete next.signatures[k];
          next.fields[k + 'Name'] = '';
          next.fields[k + 'Date'] = '';
          voided = true;
        });
        if (voided) next.status = 'approval';
      }
      next.fields.status = next.status;
      next.updatedAt = now;
      next.rev = (next.rev || 0) + 1;
      if (docChars(next) > FIRESTORE_MAX) throw { code: 'too-large' };
      return next;
    };
    let timer;
    const timeout = new Promise((_, rej) => { timer = setTimeout(() => rej({ code: 'timeout' }), SAVE_TIMEOUT); });
    let record;
    try {
      record = await Promise.race([window.Cloud.change(id, build), timeout]);
    } catch (err) {
      saveFailed(id, err);
      return null;
    } finally { clearTimeout(timer); }
    saveFailing = false;
    const listed = loadRecords().find(r => r.id === id);
    const latest = listed && (listed.rev || 0) > record.rev ? listed : record;
    if (listed) setRecords(loadRecords().map(r => r.id === id ? latest : r));
    else setRecords([latest, ...loadRecords()]);
    if (state.editingId === id) {
      if (from && (isStage() || isDraft())) {
        if (status || voided) { formMode = modeOf(record.status); form.elements['status'].value = record.status; }
        absorb(latest, mine);
      } else if (!from) base = clone(latest);
    }
    if (voided) toast('Amount or payee changed — it needs both approvals again');
    else if (admin && from && amountDiffers(from.fields, mine.fields) && (record.signatures.approver1 || record.signatures.approver2))
      toast('Amount changed by admin — approvals kept');
    return record;
  }

  function saveFailed(id, err) {
    const code = (err && err.code) || (err && err.message) || 'unknown';
    console.error('Cloud save failed', err);
    saveFailing = true;
    const isOpen = state.editingId === id;
    if (code === 'deleted') { if (isOpen) closeDeleted(); return; }
    canRetry = code !== 'moved' && code !== 'too-large';
    if (code === 'moved') { if (isOpen) reloadOpenForm(id); return; }
    toast(code === 'too-large' ? 'Not saved — this form is too large for the cloud. Remove a photo and try again.'
      : code === 'timeout' ? 'Couldn\'t reach the cloud — not saved. Check your connection and try again.'
      : 'Not saved — cloud error (' + code + '). Try again.');
  }

  // Bring another phone's changes into the open form, leaving alone anything
  // edited here that isn't saved yet. `sent` is what this phone just saved.
  function absorb(rec, sent) {
    if (!base || !(isStage() || isDraft())) return;
    const old = base;
    const mine = collect();
    const formShown = currentTab === 'form' && !$('#viewForm').hidden;
    const untouched = (part, k) => {
      const v = mine[part][k] || '';
      const was = (old[part] || {})[k] || '';
      const saved = sent && (sent[part][k] || '');
      return sent && saved !== was ? v === saved : v === was;
    };
    let changed = false;
    base = clone(rec);
    changedKeys(mine.fields, rec.fields).forEach(k => {
      if (k === 'status' || !untouched('fields', k)) return;
      setField(k, (rec.fields || {})[k] || '');
      changed = true;
    });
    changedKeys(mine.signatures, rec.signatures).forEach(k => {
      if (!untouched('signatures', k)) return;
      if ((rec.signatures || {})[k]) state.signatures[k] = rec.signatures[k];
      else delete state.signatures[k];
      changed = true;
    });
    const docs = mergeList(rec.receipts, sent ? sent.receipts : old.receipts, mine.receipts);
    if (docs.join() !== mine.receipts.join()) { state.receipts = docs; changed = true; }

    const st = rec.status || 'withdrawal';
    if (modeOf(st) !== formMode) {                              // someone moved it on
      if (formShown && !autoSaveTimer && sigModal.hidden) reloadOpenForm(rec.id);
      return;
    }
    if (changed) {
      renderSignatures();
      renderReceipts();
      updateConditionals();
      if (formShown) { const y = window.scrollY; showDetails(); window.scrollTo(0, y); }
    }
  }

  function setField(name, value) {
    const el = form.elements[name];
    if (!el) return;
    if (name === 'foType') setFoTypes(value);
    else if (el instanceof RadioNodeList || el.type === 'radio') setRadio(name, value);
    else if (el.type === 'checkbox') el.checked = value === 'on';
    else el.value = value;
  }

  // The open form moved to another step on another phone: show it as it is now.
  async function reloadOpenForm(id) {
    const token = openToken;
    try {
      const rec = await window.Cloud.get(id);
      if (token !== openToken || state.editingId !== id) return;
      if (!rec) { closeDeleted(); return; }
      setRecords(loadRecords().map(r => r.id === id ? rec : r));
      dropPendingSave();
      if (currentTab !== 'form') return;
      openStage(id, rec);
      toast('Updated on another phone — now ' + (STATUS_LABEL[rec.status] || rec.status));
    } catch (err) {
      console.error('Reload failed', err);
      toast('This form was changed on another phone. Reopen it from the Queue.');
    }
  }

  function closeDeleted() {
    const shown = currentTab === 'form';
    dropPendingSave();
    newForm();
    if (shown) { switchTab('queue'); toast('This transaction was deleted'); }
  }

  /* ---------- Required-field validation ---------- */
  // Required fields for the current stage → [{ label, sel }] for anything missing.
  // Everything required up to and including the current step, so changes
  // made through Edit (amount cleared, type changed, signature removed) are
  // caught before the form moves on. Each item names the step it belongs to.
  function missingRequired() {
    const f = collect().fields;
    const miss = [];
    let step = '';
    const need = (ok, label, sel) => { if (!ok) miss.push({ label, sel, step }); };
    const filled = v => !!(v && String(v).trim());
    const positive = v => filled(v) && parseFloat(v) > 0;
    const isCA = radioVal('txnType') === 'Cash Advance';
    const upTo = st => formMode === 'create' ? st === 'create' : (st === 'create' || reached(st));

    if (upTo('create')) {
      step = 'create';
      need(filled(f.txnType), 'Transaction type', '#detailsStep');
      need(filled(f.category), 'Category', '#detailsStep');
      if (radioVal('category') === 'Fast Offering')
        need(filled(f.foRecipient), 'Fast offering recipient', '#foRecipient');
      need(filled(f.activityDate), 'Activity date', '#activityCal');
      need(positive(f.amount), 'Amount', '#amount');
      need(filled(f.payee), 'Payee', '#payee');
      need(filled(f.purpose), 'Payment purpose', '#purpose');
      const same = $('#requestorSame') && $('#requestorSame').checked;
      if (!same) need(filled(f.requestorName), 'Requestor name', '#requestorName');
      need(!!state.signatures.requestor, 'Requestor signature', '.sigpad[data-sig="requestor"]');
    }
    if (upTo('acknowledgement')) {
      step = 'acknowledgement';
      const kind = ackKind().sig;
      if (kind === 'reimburse') need(filled(f.reimburseName), 'Recipient name', '#reimburseName');
      else if (kind === 'caReceive') need(filled(f.caReceiveName), 'Recipient name', '#caReceiveName');
      else if (kind === 'acknowledge') need(filled(f.ackName), 'Received by', '#ackName');
      need(!!state.signatures[kind], 'Acknowledgement signature', `.sigpad[data-sig="${kind}"]`);
      if (kind !== 'foMember' && needsFoMember())
        need(!!state.signatures.foMember, 'Signature of member receiving assistance', '.sigpad[data-sig="foMember"]');
    }
    if (upTo('documents') && isCA) {
      step = 'documents';
      need(state.receipts.length > 0, 'At least one document', '#receiptsCard');
      if ($('#withExcess') && $('#withExcess').checked) {
        const spent = parseFloat(f.caSpent), amt = parseFloat(f.amount) || 0;
        need(filled(f.caSpent) && spent >= 0 && spent <= amt, 'Amount spent (0 up to the amount received)', '[name="caSpent"]');
        need(filled(f.caReturnName), 'Person returning excess cash', '#caReturnName');
        need(!!state.signatures.caReturn, 'Signature of person returning excess', '.sigpad[data-sig="caReturn"]');
        need(filled(f.caBishopName), 'Bishop/President name', '#caBishopName');
        need(!!state.signatures.caBishop, 'Bishop/President signature', '.sigpad[data-sig="caBishop"]');
      }
    }
    if (upTo('approval') && formMode !== 'acknowledgement' && formMode !== 'documents' && formMode !== 'withdrawal') {
      step = 'approval';
      need(!!state.signatures.approver1 && filled(f.approver1Name), '1st approver signature', '#btnApprover1');
      need(!!state.signatures.approver2 && filled(f.approver2Name), '2nd approver signature', '#btnApprover2');
      if (filled(f.approver1Name) && f.approver1Name === f.approver2Name)
        need(false, 'Two different approvers', '#btnApprover2');
      // The Bishop can't approve a reimbursement / cash advance he is receiving.
      if (isSelfApprovalCase()) {
        if (isBishopName(f.approver1Name)) need(false, '1st approver other than the Bishop', '#btnApprover1');
        if (isBishopName(f.approver2Name)) need(false, '2nd approver other than the Bishop', '#btnApprover2');
      }
    }
    if (isSelfApprovalCase() && state.signatures.caBishop && bishopBlockedFor('caBishop')) {
      step = 'documents';
      need(false, 'Counselor name for Bishop/President sign-off', '#caBishopName');
    }
    return miss;
  }

  function clearInvalid() { $$('.is-invalid').forEach(el => el.classList.remove('is-invalid')); }

  // Flag any missing required fields; return true when the stage is complete.
  function validateStage() {
    clearInvalid();
    const miss = missingRequired();
    if (!miss.length) return true;
    if (isStage() && !editAll && miss.some(m => m.step !== formMode)) {
      editAll = true;              // show the earlier step that needs fixing
      showDetails();
    }
    miss.forEach(m => { const el = $(m.sel); if (el) el.classList.add('is-invalid'); });
    const first = $(miss[0].sel);
    if (first && first.scrollIntoView) first.scrollIntoView({ behavior: 'smooth', block: 'center' });
    toast('Fill in: ' + miss.map(m => m.label).join(', '));
    return false;
  }

  // Create → submit a new request (enters the "For Withdrawal" queue).
  let busy = false;   // a submit / step change is in progress
  async function submitRequest() {
    if (busy) return;
    busy = true;
    try { await doSubmitRequest(); } finally { busy = false; }
  }
  async function doSubmitRequest() {
    if (!validateStage()) return;
    const token = openToken;
    if (!await ensureTxnNo()) return;
    if (!await persist('withdrawal')) return;
    toast('Sent for withdrawal');
    if (token !== openToken) return;                  // already on another form
    newForm();
    switchTab('queue');
  }

  async function advanceStage(newStatus, msg) {
    if (busy) return;
    busy = true;
    const token = openToken;
    let saved;
    try { saved = await persist(newStatus); } finally { busy = false; }
    if (!saved || saved.status !== newStatus) return;   // not saved, or sent back for approval
    toast(msg);
    if (token !== openToken) return;                  // already on another form
    dropPendingSave();
    switchTab('queue');
  }
  function markWithdrawn() { if (validateStage()) advanceStage('acknowledgement', 'Marked as withdrawn'); }
  function confirmAck() {
    if (!validateStage()) return;
    // Cash advances (money given out) must upload receipts before approval.
    if (radioVal('txnType') === 'Cash Advance') advanceStage('documents', 'Receipt confirmed — upload documents');
    else advanceStage('approval', 'Receipt confirmed');
  }
  function submitDocs() {
    if (!validateStage()) return;
    advanceStage('approval', 'Documents uploaded');
  }
  function markApproved() {
    if (!validateStage()) return;
    advanceStage('recording', 'Approved — for recording');
  }
  function markRecorded() { if (validateStage()) advanceStage('done', 'Recorded'); }

  // Open a record at its current workflow stage.
  function openStage(id, rec = loadRecords().find(r => r.id === id)) {
    if (!rec) return;
    applyRecord(rec);
    state.editingId = id;
    base = clone(rec);
    editAll = false;
    const st = rec.status || 'withdrawal';
    if (form.elements['status']) form.elements['status'].value = st;
    formMode = modeOf(st);
    switchTab('form');
    setRecordURL(id);
    showLinkScreen(null);
  }

  function updateApproverButtons() {
    checkBishopRule();
    const special = isSelfApprovalCase();
    const n1 = form.elements['approver1Name'] ? form.elements['approver1Name'].value : '';
    const n2 = form.elements['approver2Name'] ? form.elements['approver2Name'].value : '';
    const s1 = !!state.signatures.approver1;
    const s2 = !!state.signatures.approver2;
    const d1 = form.elements['approver1Date'] ? form.elements['approver1Date'].value : '';
    const d2 = form.elements['approver2Date'] ? form.elements['approver2Date'].value : '';
    // Show the name only when the approver is fixed (no options) or already
    // chosen. When a choice will be offered, hide the name to avoid confusion.
    // 1st approver is the Bishop unless it's a self-approval case (then a choice);
    // the 2nd approver is always chosen from options.
    const name1 = n1 || (special ? '' : 'Bishop');
    const name2 = n2 || '';
    $('#ap1Name').textContent = name1; $('#ap1Name').hidden = !name1;
    $('#ap2Name').textContent = name2; $('#ap2Name').hidden = !name2;
    $('#ap1Status').textContent = s1 ? (d1 ? 'Signed · ' + d1 : 'Signed') : 'Tap to sign';
    $('#ap2Status').textContent = s2 ? (d2 ? 'Signed · ' + d2 : 'Signed') : 'Tap to sign';
    $('#btnApprover1').classList.toggle('is-signed', s1);
    $('#btnApprover2').classList.toggle('is-signed', s2);
    if (s1) $('#btnApprover1').classList.remove('is-invalid');
    if (s2) $('#btnApprover2').classList.remove('is-invalid');
  }

  // Approver flow: pick a name (if needed) → capture signature.
  async function startApprover(which) {
    // Never offer the person already signed as the other approver.
    const other = form.elements[which === 1 ? 'approver2Name' : 'approver1Name'].value;
    const notOther = list => list.filter(n => n !== other);
    let name;
    if (which === 1) {
      name = isSelfApprovalCase()
        ? await openChoice('Choose 1st approver', notOther(COUNSELORS))
        : BISHOP;                                   // Bishop signs directly
    } else {
      const opts = isSelfApprovalCase() ? COUNSELORS.concat([EXTRA_APPROVER]) : COUNSELORS;
      name = await openChoice('Choose 2nd approver', notOther(opts));
    }
    if (!name) return;                              // cancelled
    const key = which === 1 ? 'approver1' : 'approver2';
    // The name is recorded only when this person actually signs (Done).
    pendingApprover = { key, name };
    openSigModal(key);
  }
  let pendingApprover = null;

  // Promise-based choice modal
  function openChoice(title, options) {
    return new Promise(resolve => {
      const modal = $('#choiceModal');
      const list = $('#choiceList');
      $('#choiceTitle').textContent = title;
      list.innerHTML = '';
      const finish = (val) => { modal.hidden = true; modal._finish = null; resolve(val); };
      options.forEach(opt => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'choice-opt';
        b.textContent = opt;
        b.addEventListener('click', () => finish(opt));
        list.appendChild(b);
      });
      modal._finish = finish;                       // used by data-close handlers
      modal.hidden = false;
    });
  }

  function renderSummary() {
    const sum = $('#summary');
    if (!sum) return;
    sum.innerHTML = '';
    wizQuestions().forEach(q => {
      const v = q === 'foType' ? foTypeLabel() : radioVal(q);
      if (!v) return;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'sum-chip';
      b.dataset.q = q;
      b.textContent = v;
      sum.appendChild(b);
    });
  }

  // After answering a question, land on the next unanswered one, or details.
  function resumeStage() {
    const qs = wizQuestions();
    const firstUnanswered = qs.findIndex(q => !answered(q));
    if (firstUnanswered === -1) showDetails();       // back to the form (or its stage)
    else showWizardStep(firstUnanswered);
  }

  function applyFormStage() {
    if (formMode === 'wizard') showWizardStep(wizIndex);
    else showDetails();
  }

  // A new request with something in it that hasn't been submitted.
  function hasUnsent() {
    if (isStage() || editStage || base) return false;   // already in the cloud
    if ((autoSaveTimer || saves) && !saveFailing) return false;   // on its way there
    const f = collect().fields;
    return !!(f.amount || f.payee || f.purpose || state.receipts.length || Object.keys(state.signatures).length);
  }
  function okToLeave() {
    return currentTab !== 'form' || busy || !hasUnsent()
      || confirm('This request hasn\'t been submitted. Leave and lose it?');
  }
  function startNew() { if (okToLeave()) { newForm(); switchTab('form'); } }

  function newForm() {
    pendingShareId = null;
    setRecordURL(null);
    resetForm(false);
    formMode = 'wizard';
    renderSummary();
    showWizardStep(0);
  }

  /* ================================================================
     Signature pads
     ================================================================ */
  // Delegated so pads shown/hidden across stages all work.
  function initSigPads() {
    document.addEventListener('click', (e) => {
      const pad = e.target.closest('.sigpad');
      if (!pad || !pad.dataset.sig) return;
      const key = pad.dataset.sig;
      if (e.target.closest('.sigpad__clear')) {
        delete state.signatures[key];
        const dn = SIG_DATE[key];
        if (dn && form.elements[dn]) form.elements[dn].value = '';
        renderSignatures();
        renderStageActions();
        saveDraft();
        return;
      }
      openSigModal(key);
    });
  }

  function renderSignatures() {
    $$('.sigpad').forEach(pad => {
      if (!pad.querySelector('.sigpad__clear')) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'sigpad__clear';
        b.setAttribute('aria-label', 'Clear signature');
        b.textContent = '✕';
        pad.appendChild(b);
      }
      const key = pad.dataset.sig;
      const data = state.signatures[key];
      const clearBtn = pad.querySelector('.sigpad__clear');
      pad.querySelectorAll('img').forEach(i => i.remove());
      if (data) {
        pad.classList.add('has-sig');
        pad.classList.remove('is-invalid');
        const img = new Image();
        img.src = data;
        pad.insertBefore(img, clearBtn);
      } else {
        pad.classList.remove('has-sig');
      }
    });
  }

  /* ----- signature modal / canvas ----- */
  const sigModal = $('#sigModal');
  const sigCanvas = $('#sigCanvas');
  let sigCtx, sigDrawing = false, sigDirty = false, sigLast = null;

  function openSigModal(key) {
    if (bishopBlockedFor(key)) {
      toast('The Bishop is receiving this payment, so he can\'t sign this. Enter a counselor\'s name first.');
      const el = form.elements[key + 'Name'];
      if (key === 'caBishop' && el) { el.value = ''; el.classList.add('is-invalid'); el.focus(); }
      return;
    }
    state.activeSig = key;
    $('#sigModalTitle').textContent = SIG_FIELDS[key] || 'Signature';
    sigModal.hidden = false;
    requestAnimationFrame(() => setupCanvas());
  }
  function closeSigModal() {
    sigModal.hidden = true;
    pendingApprover = null;
    state.activeSig = null;
  }
  // Done turns solid once there's a signature (drawn or already saved).
  function updateSigDone() {
    const ready = sigDirty || !!(state.activeSig && state.signatures[state.activeSig]);
    $('#sigDone').classList.toggle('is-active', ready);
  }

  let sigW = 0, sigH = 0;
  function setupCanvas() {
    const rect = sigCanvas.getBoundingClientRect();
    sigW = rect.width; sigH = rect.height;
    if (!sigW || !sigH) return;
    const dpr = window.devicePixelRatio || 1;
    sigCanvas.width = Math.round(sigW * dpr);
    sigCanvas.height = Math.round(sigH * dpr);
    sigCtx = sigCanvas.getContext('2d');
    sigCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    sigCtx.lineWidth = 2.6;
    sigCtx.lineCap = 'round';
    sigCtx.lineJoin = 'round';
    sigCtx.strokeStyle = '#12233b';
    sigCtx.clearRect(0, 0, sigW, sigH);
    sigDirty = false;
    updateSigDone();
    // Always start blank: drawing over a saved signature merged the strokes.
    // Done without drawing keeps the saved one.
  }

  function sigPos(e) {
    const r = sigCanvas.getBoundingClientRect();
    const p = (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0]) || e;
    return { x: p.clientX - r.left, y: p.clientY - r.top };
  }
  function sigStart(e) {
    e.preventDefault();
    if (!sigCtx) setupCanvas();
    sigDrawing = true;
    sigLast = sigPos(e);
    // dot for taps
    sigCtx.beginPath();
    sigCtx.arc(sigLast.x, sigLast.y, 1.3, 0, Math.PI * 2);
    sigCtx.fillStyle = '#12233b';
    sigCtx.fill();
    sigDirty = true;
    updateSigDone();
    if (sigCanvas.setPointerCapture && e.pointerId != null) {
      try { sigCanvas.setPointerCapture(e.pointerId); } catch {}
    }
  }
  function sigMove(e) {
    if (!sigDrawing) return;
    e.preventDefault();
    const p = sigPos(e);
    sigCtx.beginPath();
    sigCtx.moveTo(sigLast.x, sigLast.y);
    sigCtx.lineTo(p.x, p.y);
    sigCtx.stroke();
    sigLast = p;
    sigDirty = true;
  }
  function sigEnd() { sigDrawing = false; }

  function trimmedSignature() {
    // crop transparent margins for a tighter image
    const w = sigCanvas.width, h = sigCanvas.height;
    const ctx = sigCanvas.getContext('2d');
    const img = ctx.getImageData(0, 0, w, h).data;
    let top = h, left = w, right = 0, bottom = 0, found = false;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (img[(y * w + x) * 4 + 3] > 10) {
          found = true;
          if (x < left) left = x;
          if (x > right) right = x;
          if (y < top) top = y;
          if (y > bottom) bottom = y;
        }
      }
    }
    if (!found) return null;
    const pad = 6;
    top = Math.max(0, top - pad); left = Math.max(0, left - pad);
    right = Math.min(w, right + pad); bottom = Math.min(h, bottom + pad);
    const cw = right - left, ch = bottom - top;
    const k = Math.min(1, 480 / Math.max(cw, ch));   // cap size to keep forms small
    const out = document.createElement('canvas');
    out.width = Math.round(cw * k); out.height = Math.round(ch * k);
    out.getContext('2d').drawImage(sigCanvas, left, top, cw, ch, 0, 0, out.width, out.height);
    return out.toDataURL('image/png');
  }

  /* ================================================================
     Receipts / photo upload
     ================================================================ */
  // Photos live inline in the Firestore document, which is capped at ~1 MB.
  // Keep the whole document (all photos + fields + signatures) under this, and
  // no single photo above the per-photo ceiling, so uploads always fit.
  // Sizes are in stored characters (base64), which is what Firestore counts.
  const FIRESTORE_MAX = 1000 * 1000;  // Firestore's hard limit is 1,048,576 bytes
  const SIG_RESERVE = 160 * 1000;     // room kept for signatures still to come
  const DOC_BUDGET = FIRESTORE_MAX - SIG_RESERVE;
  const PHOTO_MAX  = 300 * 1000;      // largest a single stored photo may be
  const PHOTO_FLOOR = 60 * 1000;      // if less room than this remains, stop adding
  function docChars(obj) { return JSON.stringify(obj).length; }

  // Room left for photos: the budget minus everything already in the form.
  function roomForPhotos() { return DOC_BUDGET - docChars(collect()); }

  // Compress an image, stepping quality/size down until it fits maxBytes.
  async function compressToLimit(file, maxBytes) {
    const steps = [[1100, 0.6], [1100, 0.5], [1000, 0.48], [900, 0.45],
                   [800, 0.42], [700, 0.4], [600, 0.38], [500, 0.36]];
    let out = await compressImage(file, steps[0][0], steps[0][1]);
    for (let i = 1; i < steps.length && out.length > maxBytes; i++) {
      out = await compressImage(file, steps[i][0], steps[i][1]);
    }
    return out;
  }

  async function handleFiles(files) {
    const list = Array.from(files).filter(f => f.type.startsWith('image/'));
    if (!list.length) return;
    let added = 0, blocked = false;
    for (const file of list) {
      const remaining = roomForPhotos();
      if (remaining < PHOTO_FLOOR) { blocked = true; break; }
      let dataURL;
      try { dataURL = await compressToLimit(file, Math.min(PHOTO_MAX, remaining)); }
      catch { continue; }
      // Only reject for room if there's already at least one photo saved.
      if (dataURL.length > remaining && state.receipts.length) { blocked = true; break; }
      state.receipts.push(dataURL);
      $('#receiptsCard').classList.remove('is-invalid');
      renderReceipts();
      saveDraft();
      added++;
    }
    if (added) toast(added === 1 ? 'Receipt added' : added + ' receipts added');
    if (blocked) toast('Storage limit reached for this form — remove a photo to add more');
  }

  function compressImage(file, maxSize, quality) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          let { width, height } = img;
          if (width > maxSize || height > maxSize) {
            const s = maxSize / Math.max(width, height);
            width = Math.round(width * s);
            height = Math.round(height * s);
          }
          const c = document.createElement('canvas');
          c.width = width; c.height = height;
          const cx = c.getContext('2d');
          cx.fillStyle = '#fff';
          cx.fillRect(0, 0, width, height);
          cx.drawImage(img, 0, 0, width, height);
          resolve(c.toDataURL('image/jpeg', quality));
        };
        img.onerror = reject;
        img.src = reader.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  function renderReceipts() {
    const grid = $('#receiptGrid');
    grid.innerHTML = '';
    state.receipts.forEach((src, i) => {
      const el = document.createElement('div');
      el.className = 'receipt';
      el.innerHTML = `<img src="${safeImg(src)}" alt="Receipt ${i + 1}" data-i="${i}"><button type="button" class="receipt__del" data-i="${i}" aria-label="Remove">✕</button>`;
      grid.appendChild(el);
    });
    if (formMode === 'documents') renderStageActions();  // enable/disable Submit documents
    renderApprovalDocs();
  }

  /* ================================================================
     Draft autosave
     ================================================================ */
  // A form already in the cloud saves each change (signatures, photos, fields)
  // straight to the cloud. So does a new request, from its payee or first document.
  let autoSaveTimer = null;
  function saveDraft(delay = 1500) {
    clearTimeout(autoSaveTimer);
    autoSaveTimer = null;
    if (isStage()) renderStageSummary();             // keep the header in step with edits
    const inCloud = state.editingId && (isStage() || isDraft());
    if (!inCloud && !(formMode === 'create' && !base && worthSaving())) return;
    autoSaveTimer = setTimeout(autoSave, delay);
  }
  // A new request saves itself (as Not Submitted) once it has a payee or a document.
  function worthSaving() {
    return !!form.elements['payee'].value.trim() || state.receipts.length > 0;
  }
  const autoStatus = () => formMode === 'create' && !base ? 'draft' : undefined;
  async function autoSave() {
    if (saves) { autoSaveTimer = setTimeout(autoSave, 300); return; }
    autoSaveTimer = null;
    const token = openToken;
    // The other approver may have signed on another phone: finish the step.
    const isNew = !!autoStatus();
    const saved = await persist(autoStatus(), { quiet: saveFailing });
    if (token !== openToken) return;
    if (saved && isNew && saved.status === 'draft' && currentTab === 'form') {
      setRecordURL(saved.id);                         // a reload reopens it
      toast('Saved. Until you submit it, find it in the Queue under Not Submitted.');
    }
    if (saved) finishApproval();
    else if (canRetry && !autoSaveTimer) autoSaveTimer = setTimeout(autoSave, 10000);
  }
  // Save a pending edit now, before the form is replaced or the app is hidden.
  function flushAutoSave() {
    if (autoSaveTimer) persist(autoStatus(), { quiet: true, flush: true });
  }
  function dropPendingSave() { clearTimeout(autoSaveTimer); autoSaveTimer = null; }
  function finishApproval() {
    if (formMode === 'approval' && bothApproversSigned() && sigModal.hidden) markApproved();
  }

  /* ================================================================
     Reset / new
     ================================================================ */
  function resetForm(toastMsg = true) {
    flushAutoSave();
    clearTimeout(advanceTimer);
    openToken++;
    base = null;
    saveFailing = false;
    form.reset();                 // no radio defaults — the wizard requires a choice
    // reset() leaves hidden inputs alone (setting their value moves the
    // default too), so clear them or they leak into the next form: status,
    // transaction number, approver names and dates.
    $$('input[type="hidden"]', form).forEach(el => { el.value = el.name === 'unit' ? 'Kalayaan Ward' : ''; });
    state.signatures = {};
    state.receipts = [];
    state.editingId = null;
    renderSignatures();
    renderReceipts();
    updateConditionals();
    computeExcess();
    editAll = false;
    editStage = null;
    if (toastMsg) toast('New form');
  }

  /* ================================================================
     Queue view (workflow buckets)
     ================================================================ */
  function queueCard(r) {
    const f = r.fields || {};
    const amt = money(f.amount) ? '₱' + money(f.amount) : '—';
    const date = f.activityDate || (r.createdAt ? r.createdAt.slice(0, 10) : '');
    const card = document.createElement('div');
    card.className = 'hcard';
    card.dataset.act = 'stage';
    card.dataset.id = r.id;
    card.innerHTML = `
      <div class="hcard__body">
        <div class="hcard__top">
          <span class="hcard__payee">${escapeHtml(f.payee || 'Untitled')}</span>
          <span class="hcard__amount">${amt}</span>
        </div>
        ${f.txnNo ? `<div class="hcard__txnno">${escapeHtml(f.txnNo)}</div>` : ''}
        <div class="hcard__meta">${escapeHtml([f.txnType, f.category, date].filter(Boolean).join(' · '))}</div>
        ${f.purpose ? `<div class="hcard__meta">${escapeHtml(f.purpose)}</div>` : ''}
        <div class="hcard__actions">
          <button class="btn btn--sm btn--primary" data-act="preview" data-id="${escapeHtml(r.id)}">View PAF</button>
          <button class="btn btn--sm btn--primary" data-act="pdf" data-id="${escapeHtml(r.id)}">Download PDF</button>
          ${isAdmin || r.status === 'draft' ? `<button class="linkbtn linkbtn--danger" data-act="del" data-id="${escapeHtml(r.id)}">Delete</button>` : ''}
        </div>
      </div>
      <span class="hcard__chev">›</span>`;
    return card;
  }

  function renderQueue() {
    const recs = loadRecords();
    const mount = $('#queueList');
    const groups = ['withdrawal', 'acknowledgement', 'documents', 'approval', 'recording'];
    if (recs.some(r => r.status === 'draft')) groups.unshift('draft');   // only when there are any
    const total = recs.filter(r => groups.includes(r.status || 'withdrawal')).length;
    $('#queueEmpty').hidden = total !== 0;
    mount.hidden = total === 0;
    mount.innerHTML = '';
    if (total === 0) return;
    groups.forEach(st => {
      const items = recs.filter(r => (r.status || 'withdrawal') === st);
      const sec = document.createElement('div');
      sec.className = 'queue-group';
      let totalHtml = '';
      if (st === 'withdrawal' && items.length) {
        const total = items.reduce((sum, r) => sum + (parseFloat(r.fields && r.fields.amount) || 0), 0);
        totalHtml = `<span class="queue-total">₱${money(total)} to withdraw</span>`;
      }
      sec.innerHTML = `<div class="queue-head">${STATUS_LABEL[st]} <span class="queue-count">${items.length}</span>${totalHtml}</div>`;
      const list = document.createElement('div');
      list.className = 'history-list';
      if (!items.length) list.innerHTML = '<div class="queue-empty">None</div>';
      else items.forEach(r => list.appendChild(queueCard(r)));
      sec.appendChild(list);
      mount.appendChild(sec);
    });
  }

  /* ================================================================
     History view
     ================================================================ */
  function renderHistory(filter = '') {
    // History holds only completed (recorded) transactions.
    const recs = loadRecords().filter(r => (r.status || 'withdrawal') === 'done');
    const list = $('#historyList');
    const empty = $('#historyEmpty');
    const q = filter.trim().toLowerCase();
    const filtered = q ? recs.filter(r => {
      const f = r.fields || {};
      return [f.txnNo, f.payee, f.unit, f.purpose, f.txnType, f.category]
        .filter(Boolean).join(' ').toLowerCase().includes(q);
    }) : recs;

    list.innerHTML = '';
    empty.hidden = recs.length !== 0;
    if (recs.length === 0) return;

    if (filtered.length === 0) {
      list.innerHTML = `<p class="empty" style="padding:30px">No matches for “${escapeHtml(filter)}”.</p>`;
      return;
    }

    filtered.forEach(r => {
      const f = r.fields || {};
      const amt = money(f.amount) ? '₱' + money(f.amount) : '—';
      const date = f.activityDate || (r.createdAt ? r.createdAt.slice(0, 10) : '');
      const docs = (r.receipts || []);
      const docThumbs = docs.length
        ? `<div class="hcard__docs">${docs.map((src, i) =>
            `<button type="button" class="hdoc" data-act="doc" data-id="${escapeHtml(r.id)}" data-i="${i}"><img src="${safeImg(src)}" alt="Document ${i + 1}"></button>`
          ).join('')}</div>`
        : '';
      const card = document.createElement('div');
      card.className = 'hcard';
      card.innerHTML = `
        <div class="hcard__body">
          <div class="hcard__top">
            <span class="hcard__payee">${escapeHtml(f.payee || 'Untitled')}</span>
            <span class="hcard__amount">${amt}</span>
          </div>
          ${f.txnNo ? `<div class="hcard__txnno">${escapeHtml(f.txnNo)}</div>` : ''}
          <div class="hcard__meta">${escapeHtml(f.unit || '')}${f.unit && date ? ' · ' : ''}${escapeHtml(date)}${f.purpose ? ' · ' + escapeHtml(f.purpose) : ''}</div>
          <div class="hcard__tags">
            <span class="tag tag--type">${escapeHtml(STATUS_LABEL[r.status || 'withdrawal'] || '')}</span>
            ${f.txnType ? `<span class="tag">${escapeHtml(f.txnType)}</span>` : ''}
            ${f.category ? `<span class="tag tag--cat">${escapeHtml(f.category)}</span>` : ''}
            ${docs.length ? `<span class="tag"><svg class="tag__ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg> ${docs.length}</span>` : ''}
          </div>
          ${docThumbs}
          <div class="hcard__actions">
            <button class="linkbtn" data-act="open" data-id="${escapeHtml(r.id)}">Open</button>
            <button class="linkbtn" data-act="preview" data-id="${escapeHtml(r.id)}">View PAF</button>
            <button class="linkbtn" data-act="pdf" data-id="${escapeHtml(r.id)}">Download PDF</button>
            <button class="linkbtn" data-act="dup" data-id="${escapeHtml(r.id)}">Duplicate</button>
            ${isAdmin ? `<button class="linkbtn linkbtn--danger" data-act="del" data-id="${escapeHtml(r.id)}">Delete</button>` : ''}
          </div>
        </div>`;
      list.appendChild(card);
    });
  }

  // Fields a duplicated request must not inherit.
  const DUP_CLEAR = ['requestorDate', 'reimburseName', 'reimburseDate', 'caReceiveName', 'caReceiveDate',
    'withExcess', 'caSpent', 'caReturnName', 'caReturnDate', 'caBishopName', 'caBishopDate',
    'ackName', 'ackDate', 'approver1Name', 'approver1Date', 'approver2Name', 'approver2Date'];

  function historyAction(act, id, idx) {
    const recs = loadRecords();
    const rec = recs.find(r => r.id === id);
    if (!rec && act !== 'del') return;
    switch (act) {
      case 'open':
      case 'stage':
        openStage(id);
        break;
      case 'doc':
        openDocViewer(rec.receipts || [], parseInt(idx, 10) || 0);
        break;
      case 'preview':
        applyRecord(rec);
        state.editingId = id;
        base = clone(rec);
        formMode = modeOf(rec.status || 'withdrawal');
        showPreview();
        break;
      case 'pdf':
        openPdfSheet(rec);
        break;
      case 'dup': {
        applyRecord(rec);
        state.editingId = null;
        // A copy is a fresh request: keep the details, drop every signature and
        // anything filled in at later steps (receipt, approvals, dates).
        state.signatures = {};
        DUP_CLEAR.forEach(n => { const el = form.elements[n]; if (!el) return; if (el.type === 'checkbox') el.checked = false; else el.value = ''; });
        renderSignatures();
        updateConditionals();
        computeExcess();
        if (form.elements['status']) form.elements['status'].value = '';
        if (form.elements['txnNo']) form.elements['txnNo'].value = '';
        if (form.elements['txnSeq']) form.elements['txnSeq'].value = '';
        formMode = 'create';
        switchTab('form');
        showDetails();
        toast('Duplicated');
        saveDraft();
        break;
      }
      case 'del':
        deleteRecord(id);
        break;
    }
  }

  // Clear: throw the new request away, with its saved copy if it has one.
  async function clearRequest() {
    if (busy) return;
    const id = state.editingId;
    if (!confirm(base ? 'Delete this request? It will be removed for everyone.' : 'Clear this request and start over?')) return;
    dropPendingSave();
    const mayBeSaved = !!id && (!!base || saves > 0 || saveFailing);
    const pending = saveChain;
    newForm();
    switchTab('form');
    if (!mayBeSaved || !cloudReady()) return;
    await pending;                                    // let a save under way finish first
    removeDraft(id);
  }
  function removeDraft(id) {
    return window.Cloud.removeDraft(id).then(() => {
      setRecords(loadRecords().filter(r => r.id !== id));
      refreshCurrentView();
      toast('Deleted');
    }).catch(err => {
      console.error('Draft delete failed', err);
      toast(err && err.code === 'submitted'
        ? 'Not deleted — someone has already submitted this request.'
        : 'Not deleted — cloud error. Delete it from the Queue.');
    });
  }

  // Delete a transaction from the cloud (Queue or History): admins can delete
  // any, everyone can delete a request that hasn't been submitted.
  function deleteRecord(id) {
    const rec = loadRecords().find(r => r.id === id);
    if (rec && rec.status === 'draft') {
      if (!confirm('Delete this request? It will be removed for everyone.')) return;
      if (!cloudReady()) { toast('Not connected to the cloud — nothing was deleted.'); return; }
      if (state.editingId === id) { dropPendingSave(); newForm(); }
      removeDraft(id);
      return;
    }
    if (!isAdmin) { toast('Only an admin can delete transactions'); return; }
    if (!confirm('Delete this form?')) return;
    if (!cloudReady()) { toast('Not connected to the cloud — nothing was deleted.'); return; }
    if (state.editingId === id) { dropPendingSave(); newForm(); }
    window.Cloud.remove(id).then(() => {
      setRecords(loadRecords().filter(r => r.id !== id));
      refreshCurrentView();
      toast('Deleted');
    }).catch(err => {
      console.error('Cloud delete failed', err);
      toast('Not deleted — cloud error. Try again.');
    });
  }

  /* ================================================================
     Views / navigation
     ================================================================ */
  let currentTab = 'form';
  function switchTab(tab) {
    currentTab = tab;
    if (tab !== 'form') {
      pendingShareId = null; setRecordURL(null);
      showLinkScreen(null);
      // Leaving a half-changed answer: go back to the step, not to a new form.
      clearTimeout(advanceTimer);
      if (formMode === 'wizard' && editStage) { formMode = editStage; editStage = null; saveDraft(0); }
    }
    $('#viewForm').hidden = tab !== 'form';
    $('#viewQueue').hidden = tab !== 'queue';
    $('#viewHistory').hidden = tab !== 'history';
    $('#viewPreview').hidden = true;
    $('#previewActions').hidden = true;
    $('#tabbar').hidden = false;
    $('#btnBack').hidden = true;
    $('#btnNew').hidden = false;
    $('#btnShare').hidden = true;   // shown again by the form stage if applicable
    $$('.tab').forEach(t => t.classList.toggle('is-active', t.dataset.tab === tab));
    $('#topbarTitle').textContent = tab === 'history' ? 'History' : tab === 'queue' ? 'Queue' : 'Payment Approval';
    if (tab === 'form') applyFormStage();
    else $('#formActions').hidden = true;
    if (tab === 'queue') renderQueue();
    if (tab === 'history') renderHistory($('#historySearch').value);
    window.scrollTo(0, 0);
  }

  function showPreview() {
    $('#previewMount').innerHTML = buildPreviewHTML(collect());
    $('#viewForm').hidden = true;
    $('#viewHistory').hidden = true;
    $('#viewQueue').hidden = true;
    $('#viewPreview').hidden = false;
    $('#formActions').hidden = true;
    $('#previewActions').hidden = false;
    $('#tabbar').hidden = true;
    $('#btnBack').hidden = false;
    $('#btnNew').hidden = true;
    $('#btnShare').hidden = false;
    fitText($('#previewMount'));
    $('#topbarTitle').textContent = 'View PAF';
    window.scrollTo(0, 0);
  }

  function backFromPreview() { switchTab(currentTab); }

  /* ================================================================
     Preview / printable PAF replica
     ================================================================ */
  function money(v) {
    if (v == null || v === '' || !isFinite(v)) return '';
    return Number(v).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function fmtDate(v) { return v || ''; }

  /* Overlay coordinate system — base is the form image: 1260 × 1100 px.
     Positions below are in those pixels; converted to % so the overlay
     scales to any width (screen, print, PNG). */
  const BW = 1260, BH = 1570;
  const px = n => (n / BW * 100);
  const py = n => (n / BH * 100);

  // Absolutely-positioned text (x,y = top-left in base px)
  function T(x, y, text, opt = {}) {
    if (text == null || text === '') return '';
    const cls = 'pf-t' + (opt.bold ? ' pf-b' : '') + (opt.sm ? ' pf-sm' : '');
    const w = opt.w ? `max-width:${px(opt.w)}%;` : '';
    const align = opt.center ? 'text-align:center;transform:translateX(-50%);' : '';
    const fit = opt.h ? ` data-h="${opt.h}" data-y="${y - (opt.up || 0)}"` : '';
    return `<span class="${cls}"${fit} style="left:${px(x)}%;top:${py(y)}%;${w}${align}">${escapeHtml(text)}</span>`;
  }
  // Checkbox ✕ centred on (cx,cy)
  function K(cx, cy, on) {
    return on ? `<span class="pf-x" style="left:${px(cx)}%;top:${py(cy)}%">✕</span>` : '';
  }
  // Shrink text that is taller than its space on the form (long names, long
  // purposes) so it never runs over the printed labels.
  function fitText(root) {
    const sheet = root.querySelector('.paf-fill');
    const unit = sheet ? sheet.getBoundingClientRect().width / BW : 0;
    if (!unit) return;
    root.querySelectorAll('.pf-t[data-h]').forEach(el => {
      const max = +el.dataset.h * unit;
      if (el.getBoundingClientRect().height <= max) return;
      // Text that needs shrinking may start a little higher (opt.up).
      el.style.top = py(+el.dataset.y) + '%';
      el.style.lineHeight = '1.15';
      let size = parseFloat(getComputedStyle(el).fontSize) / (BW * unit) * 100;
      while (el.getBoundingClientRect().height > max && size > 0.6) {
        size -= 0.05;
        el.style.fontSize = size.toFixed(2) + 'cqw';
      }
      if (el.getBoundingClientRect().height > max) {   // can't shrink further
        el.style.maxHeight = py(+el.dataset.h) + '%';
        el.style.overflow = 'hidden';
      }
    });
  }

  // Signature image resting on a line: box (x,y,w,h) in base px
  function S(key, x, y, w, h) {
    const d = previewSigs[key];
    if (!d) return '';
    return `<span class="pf-sig" style="left:${px(x)}%;top:${py(y)}%;width:${px(w)}%;height:${py(h)}%">
      <img src="${safeImg(d)}" alt="signature"></span>`;
  }

  let previewSigs = {};   // signatures of the record being drawn
  function buildPreviewHTML(rec) {
    previewSigs = rec.signatures || {};
    const f = rec.fields;
    const isFO = f.category === 'Fast Offering';
    let o = '';

    // --- transaction type checkboxes ---
    o += K(244, 184, f.txnType === 'Swipe');
    o += K(476, 183, f.txnType === 'Reimbursement');
    o += K(765, 184, f.txnType === 'Cash Advance');

    // --- row 1 ---
    o += T(40, 230, f.unit || 'Kalayaan Ward', { bold: true });
    o += T(610, 238, fmtDate(f.activityDate));
    o += T(905, 236, f.amount ? '₱' + money(f.amount) : '', { bold: true });

    // --- payee + category ---
    o += T(40, 296, f.payee, { bold: true, w: 540, h: 29, up: 3 });
    o += K(618, 301, f.category === 'Budget');
    o += K(725, 301, f.category === 'Fast Offering');
    o += K(861, 301, f.category === 'Other');

    // --- purpose ---
    o += T(40, 356, f.purpose, { w: 545, h: 120, sm: true });

    // --- fast offering ---
    if (isFO) {
      const foSet = (f.foType || '').split(',').map(s => s.trim());
      o += K(620, 394, foSet.includes('Food'));
      o += K(698, 395, foSet.includes('Medical'));
      o += K(791, 396, foSet.includes('Short-Term Shelter (Housing)'));
      o += K(1012, 396, foSet.includes('Utilities'));
      o += K(1099, 397, foSet.includes('Other'));
      o += T(730, 421, f.foRecipient, { w: 300, h: 28, up: 7 });
      o += T(1050, 421, f.foMRN, { w: 170 });
      o += S('foMember', 725, 452, 360, 40);
    }

    // --- requestor ---
    o += T(45, 516, f.requestorName, { sm: true, w: 200, h: 38 });
    o += S('requestor', 250, 508, 170, 44);
    o += T(485, 510, fmtDate(f.requestorDate));

    // --- approvers ---
    o += T(45, 608, f.approver1Name, { sm: true, w: 200, h: 38 });
    o += S('approver1', 250, 600, 170, 44);
    o += T(485, 612, fmtDate(f.approver1Date));
    o += T(615, 608, f.approver2Name, { sm: true, w: 200, h: 38 });
    o += S('approver2', 820, 600, 170, 44);
    o += T(1050, 612, fmtDate(f.approver2Date));

    // --- reimbursement / generic acknowledgement (uses the reimbursement line) ---
    if (f.txnType === 'Reimbursement') {
      o += T(44, 714, f.reimburseName, { sm: true, w: 200, h: 28 });
      o += S('reimburse', 250, 698, 320, 38);
      o += T(615, 712, fmtDate(f.reimburseDate));
    } else if (f.txnType === 'Swipe' && !isFO && rec.signatures && rec.signatures.acknowledge) {
      o += T(44, 714, f.ackName, { sm: true, w: 200, h: 28 });
      o += S('acknowledge', 250, 698, 320, 38);
      o += T(615, 712, fmtDate(f.ackDate));
    }

    // --- cash advance ---
    if (f.txnType === 'Cash Advance') {
      o += T(44, 836, f.caReceiveName, { sm: true, w: 175, h: 30, up: 11 });
      o += S('caReceive', 225, 820, 195, 38);
      o += T(470, 806, fmtDate(f.caReceiveDate), { sm: true });
      o += T(1018, 822, money(f.amount), { bold: true });
      // excess-cash rows only when the transaction has excess cash
      if (f.withExcess === 'on') {
        o += T(44, 896, f.caReturnName, { sm: true, w: 175, h: 30, up: 11 });
        o += S('caReturn', 225, 880, 195, 38);
        o += T(470, 866, fmtDate(f.caReturnDate), { sm: true });
        o += T(1018, 884, money(f.caSpent), { bold: true });
        o += T(44, 956, f.caBishopName, { sm: true, w: 175, h: 30, up: 11 });
        o += S('caBishop', 225, 940, 195, 38);
        o += T(470, 926, fmtDate(f.caBishopDate), { sm: true });
        o += T(1018, 946, money(f.caExcess), { bold: true });
      }
    }

    // (Clerk-use-only boxes are left blank — filled in by the clerk.)

    const txnTag = f.txnNo ? `<span class="pf-txnno">${escapeHtml(f.txnNo)}</span>` : '';

    // Preview shows only the form itself — supporting photos are viewed
    // separately (tap a document to open it) and still ride along in the PDF.
    return `
      <div class="paf-sheet" id="pafSheet">
        <div class="paf-fill">
          <img class="paf-bg" src="assets/paf-form.jpg" alt="Payment Approval Form" crossorigin="anonymous">
          ${txnTag}
          ${o}
        </div>
      </div>`;
  }

  /* ================================================================
     Export: Print + PNG
     ================================================================ */
  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src; s.onload = resolve; s.onerror = reject;
      document.head.appendChild(s);
    });
  }

  // Save a blob to the device. Prefers the share sheet (so phones can save
  // straight to the photo gallery); falls back to a file download.
  async function shareOrDownloadBlob(blob, filename, okMsg) {
    const type = blob.type || 'application/octet-stream';
    try {
      const file = new File([blob], filename, { type });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: filename });
        return;
      }
    } catch (e) {
      if (e && e.name === 'AbortError') return;   // user cancelled the sheet
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 8000);
    if (okMsg) toast(okMsg);
  }

  // Fetch any image src into a blob and save it (to gallery where possible).
  async function saveImageToGallery(src, filename) {
    try {
      const resp = await fetch(src);
      const blob = await resp.blob();
      await shareOrDownloadBlob(blob, filename, 'Saved');
    } catch (e) {
      toast('Could not save — long-press the image to save it');
    }
  }

  /* ---------- Download PDF ----------
     The form on page 1, then one A4 page per document, turned the right way
     up. The app reads the text at each rotation (on this device) to find which
     way is up; the user sees every page first and can turn any by tapping. */
  const OCR = {
    lib:  'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js',
    core: 'https://cdn.jsdelivr.net/npm/tesseract.js-core@5.1.1',
    lang: 'https://cdn.jsdelivr.net/npm/@tesseract.js-data/eng/4.0.0_best_int',
  };
  const knownTurn = new Map();   // document -> degrees, for as long as the app is open
  let pdfJob = null;             // { form, pages, name } behind the open sheet

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('image'));
      img.src = src;
    });
  }
  // The image turned clockwise by deg, with its longer side at most `side` px
  // (or exactly `side` when grow is set).
  function turnedCanvas(img, deg, side = Infinity, grow = false) {
    const W = img.naturalWidth, H = img.naturalHeight, ratio = side / Math.max(W, H);
    const k = grow ? ratio : Math.min(1, ratio), sideways = deg % 180 !== 0;
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round((sideways ? H : W) * k));
    c.height = Math.max(1, Math.round((sideways ? W : H) * k));
    const x = c.getContext('2d');
    x.fillStyle = '#fff';
    x.fillRect(0, 0, c.width, c.height);
    x.translate(c.width / 2, c.height / 2);
    x.rotate(deg * Math.PI / 180);
    x.drawImage(img, -W * k / 2, -H * k / 2, W * k, H * k);
    return c;
  }

  // How many letters of clearly readable words the page has at this rotation.
  async function readableText(worker, img, deg) {
    const { data } = await worker.recognize(turnedCanvas(img, deg, 1400, true), {},
      { text: false, blocks: false, hocr: false, tsv: true });
    return (data.tsv || '').split('\n').reduce((sum, line) => {
      const w = line.split('\t');
      return w[0] === '5' && +w[10] >= 70 && /[A-Za-z]{3,}/.test(w[11] || '') ? sum + w[11].length : sum;
    }, 0);
  }
  // Degrees to turn the page so its text is upright; 0 when it can't tell.
  async function uprightTurn(worker, img) {
    const wide = img.naturalWidth > img.naturalHeight;
    const score = {};
    for (const deg of wide ? [270, 0, 90, 180] : [0, 270, 90, 180]) {   // likeliest first
      score[deg] = await readableText(worker, img, deg);
      if (score[deg] >= 60) return deg;                // plenty of text: that's it
    }
    const best = [270, 90, 180].sort((a, b) => score[b] - score[a])[0];
    return score[best] >= 12 && score[best] >= 3 * score[0] ? best : 0;
  }

  const within = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);

  // Draw the form off screen (so this works from anywhere) as a picture.
  async function drawForm(rec) {
    const host = document.createElement('div');
    host.style.cssText = 'position:fixed;left:-10000px;top:0;width:900px;';
    host.innerHTML = buildPreviewHTML(rec).replace('id="pafSheet"', '');
    document.body.appendChild(host);
    try {
      await Promise.all($$('img', host).map(im => im.decode().catch(() => {
        if (im.classList.contains('paf-bg')) throw new Error('form image');   // never a blank form
      })));
      fitText(host);
      const c = await window.html2canvas(host.querySelector('.paf-fill'),
        { scale: BW * 1.4 / 900, backgroundColor: '#fff', useCORS: true });
      return { data: c.toDataURL('image/jpeg', 0.92), w: c.width, h: c.height };
    } finally { host.remove(); }
  }

  async function openPdfSheet(rec) {
    const job = pdfJob = {
      name: ('PAF_' + (rec.fields.txnNo || rec.fields.payee || 'form')).replace(/[^a-z0-9_\-]+/gi, '_') + '.pdf',
      form: null,
      pages: (rec.receipts || []).map(src => ({ src, deg: knownTurn.get(src) || 0, img: null, turned: null, bad: false, byHand: false })),
    };
    const open = () => pdfJob === job;
    const say = t => { if (open()) $('#pdfStatus').textContent = t; };
    $('#btnPdfDownload').disabled = true;
    $('#pdfModal').hidden = false;
    renderPdfPages();
    say('Preparing the form…');
    try {
      if (!window.html2canvas) await loadScript('https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js');
      if (!window.jspdf) await loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
      job.form = await drawForm(rec);
    } catch (e) {
      console.error('PDF form failed', e);
      say('Couldn\'t prepare the PDF. Check your internet connection, then close this and try again.');
      return;
    }
    if (!open()) return;
    renderPdfPages();

    for (const p of job.pages) {
      try { p.img = await loadImage(safeImg(p.src)); turnPage(p, p.deg); } catch { p.bad = true; }
      if (!open()) return;
    }
    renderPdfPages();

    const todo = job.pages.filter(p => !p.bad && !knownTurn.has(p.src));
    let unchecked = 0, worker = null;
    if (todo.length) {
      say('Getting ready to check which way up the documents are…');
      try {
        if (!window.Tesseract) await within(loadScript(OCR.lib), 30000);
        worker = await within(window.Tesseract.createWorker('eng', 1,
          { corePath: OCR.core, langPath: OCR.lang, cacheMethod: 'none', errorHandler: () => {} }), 60000);
        await worker.setParameters({ tessedit_pageseg_mode: '11' });   // text anywhere on the page
        for (let i = 0; i < todo.length && open(); i++) {
          const p = todo[i];
          say(`Checking which way up the documents are: ${i + 1} of ${todo.length}`);
          const deg = await within(uprightTurn(worker, p.img), 60000);
          if (p.byHand) continue;                      // the user already turned it
          knownTurn.set(p.src, deg);
          turnPage(p, deg);
          if (open()) renderPdfPages();
        }
      } catch (e) {
        console.error('Orientation check failed', e);
        unchecked = todo.filter(p => !knownTurn.has(p.src)).length;
      } finally { if (worker) worker.terminate(); }
    }
    if (!open()) return;
    const bad = job.pages.filter(p => p.bad).length;
    say([bad ? `${bad} document${bad > 1 ? 's' : ''} couldn't be opened and won't be in the PDF.` : '',
      unchecked ? 'Couldn\'t check which way up every document is.' : '',
      job.pages.length > bad ? 'Tap a page if it needs turning.' : (job.pages.length ? '' : 'This form has no documents, so the PDF has just the form.')]
      .filter(Boolean).join(' '));
    $('#btnPdfDownload').disabled = false;
  }

  // Prepare the turned picture now, so Download itself is quick.
  function turnPage(p, deg) {
    p.deg = ((deg % 360) + 360) % 360;
    const jpeg = /^data:image\/jpe?g/.test(p.src);
    const c = p.deg || !jpeg ? turnedCanvas(p.img, p.deg) : null;   // upright photos stay untouched
    p.turned = c ? { data: c.toDataURL('image/jpeg', 0.92), w: c.width, h: c.height }
      : { data: p.src, w: p.img.naturalWidth, h: p.img.naturalHeight };
  }

  function renderPdfPages() {
    const job = pdfJob;
    if (!job) return;
    const pic = d => d ? `<img src="${safeImg(d)}" alt="">` : '…';
    $('#pdfPages').innerHTML =
      `<div class="pdfpage"><div class="pdfpage__box">${pic(job.form && job.form.data)}</div>1 · Form</div>`
      + job.pages.map((p, i) => p.bad
        ? `<div class="pdfpage pdfpage--bad"><div class="pdfpage__box">Couldn't open this document</div>Document ${i + 1}</div>`
        : `<button type="button" class="pdfpage" data-i="${i}" aria-label="Turn document ${i + 1}"><div class="pdfpage__box">${pic(p.turned && p.turned.data)}<span class="pdfpage__turn" aria-hidden="true">↻</span></div>${i + 2} · Document ${i + 1}</button>`
      ).join('');
  }

  function closePdfModal() { $('#pdfModal').hidden = true; pdfJob = null; $('#pdfPages').innerHTML = ''; }

  // A4 page, upright or sideways to suit the picture, which is fitted and centred.
  function addPdfPage(pdf, pic, first) {
    const land = pic.w > pic.h;
    if (!first) pdf.addPage('a4', land ? 'l' : 'p');
    const PW = pdf.internal.pageSize.getWidth(), PH = pdf.internal.pageSize.getHeight(), M = 18;
    const k = Math.min((PW - 2 * M) / pic.w, (PH - 2 * M) / pic.h, 2);   // don't blow up tiny pictures
    pdf.addImage(pic.data, 'JPEG', (PW - pic.w * k) / 2, (PH - pic.h * k) / 2, pic.w * k, pic.h * k);
  }

  async function downloadPdf() {
    const job = pdfJob;
    if (!job || !job.form) return;
    try {
      const pdf = new window.jspdf.jsPDF({ orientation: 'p', unit: 'pt', format: 'a4' });
      addPdfPage(pdf, job.form, true);
      job.pages.filter(p => p.turned).forEach(p => addPdfPage(pdf, p.turned));
      await shareOrDownloadBlob(pdf.output('blob'), job.name, 'PDF downloaded');
    } catch (e) {
      console.error('PDF failed', e);
      toast('Couldn\'t create the PDF. Please try again.');
    }
  }

  async function doPng() {
    const sheet = $('#pafSheet .paf-fill');
    if (!sheet) return;
    toast('Rendering image…');
    try {
      if (!window.html2canvas) {
        await loadScript('https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js');
      }
      // render at the form's native resolution (1260px) regardless of screen size
      const scale = Math.max(1.5, (BW / (sheet.offsetWidth || BW)) * 1.6);
      const canvas = await window.html2canvas(sheet, { scale, backgroundColor: '#fff', useCORS: true });
      const f = collect().fields;
      const name = ('PAF_' + (f.txnNo || f.payee || 'form') + '_' + (f.activityDate || todayISO()))
        .replace(/[^a-z0-9_\-]+/gi, '_');
      canvas.toBlob(blob => { shareOrDownloadBlob(blob, name + '.png', 'Image saved'); }, 'image/png');
    } catch (e) {
      toast('Image export needs internet — use Download PDF');
    }
  }

  /* ================================================================
     Document viewer (History)
     ================================================================ */
  const docState = { list: [], idx: 0 };
  function openDocViewer(list, idx) {
    docState.list = list || [];
    if (!docState.list.length) { toast('No documents attached'); return; }
    docState.idx = Math.max(0, Math.min(idx || 0, docState.list.length - 1));
    $('#docModal').hidden = false;
    renderDocView();
  }
  function closeDocViewer() { $('#docModal').hidden = true; docState.list = []; }
  function renderDocView() {
    const src = docState.list[docState.idx];
    $('#docView').innerHTML = src ? `<img src="${safeImg(src)}" alt="Document ${docState.idx + 1}">` : '';
    $('#docModalTitle').textContent = `Document ${docState.idx + 1} of ${docState.list.length}`;
    const multi = docState.list.length > 1;
    $('#docPrev').hidden = !multi;
    $('#docNext').hidden = !multi;
    $('#docPrev').disabled = docState.idx === 0;
    $('#docNext').disabled = docState.idx === docState.list.length - 1;
  }
  function saveCurrentDoc() {
    const src = docState.list[docState.idx];
    if (src) saveImageToGallery(src, `PAF_document_${docState.idx + 1}.jpg`);
  }

  /* ================================================================
     Share a transaction
     ================================================================ */
  let pendingShareId = null; // a shared #id= waiting for cloud data to arrive

  function b64DecodeUnicode(s) { return decodeURIComponent(escape(atob(s))); }
  function fromUrlSafe(s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return s; }

  async function shareTransaction() {
    const f = collect().fields;
    if (!f.payee && !f.amount && !f.purpose) { toast('Add transaction details first'); return; }

    // The link points at the cloud copy, so it's always short. A request that
    // hasn't been submitted yet is saved as a draft first.
    if (busy) return;
    busy = true;
    try {
      if (!await persist(isStage() ? form.elements['status'].value || undefined : 'draft')) return;
    } finally { busy = false; }
    setRecordURL(state.editingId);
    const url = location.origin + location.pathname + '#id=' + state.editingId;

    if (navigator.share) {
      try {
        await navigator.share({ url });             // just the link, no text blurb
        return;
      } catch (e) {
        if (e && e.name === 'AbortError') return;   // user cancelled
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      toast('Link copied');
    } catch (e) {
      window.prompt('Copy this link:', url);
    }
  }

  // Each open transaction has its own address (#id=...), so a reload or a
  // copied link reopens it. Lists and new forms use the plain address.
  function setRecordURL(id) {
    const url = location.pathname + location.search + (id ? '#id=' + id : '');
    if (location.pathname + location.search + location.hash !== url) history.replaceState(null, '', url);
  }

  // Resolves once Firebase is ready; rejects if it can't load.
  function waitForCloud() {
    if (cloudReady()) return Promise.resolve();
    if (window.Cloud && window.Cloud.failed) return Promise.reject({ code: 'unavailable' });
    return new Promise((resolve, reject) => {
      window.addEventListener('cloud-ready', resolve, { once: true });
      window.addEventListener('cloud-failed', () => reject({ code: 'unavailable' }), { once: true });
    });
  }

  // Full-screen message while a transaction link opens, so nobody lands on the
  // new-request screen by mistake. null hides it.
  const LINK_SCREEN = {
    loading: ['Opening transaction…', ''],
    slow:    ['Still opening…', 'This is taking longer than usual. Check your internet connection.'],
    error:   ['Couldn\'t open the transaction', 'Check your internet connection and try again.'],
    missing: ['Transaction not found', 'It may have been deleted, or the link is incomplete.'],
  };
  let linkTimer;
  function showLinkScreen(kind) {
    clearTimeout(linkTimer);
    document.documentElement.classList.toggle('link-opening', !!kind);
    $('#app').inert = !!kind;
    if (!kind) return;
    const [title, text] = LINK_SCREEN[kind];
    $('#linkTitle').textContent = title;
    $('#linkText').textContent = text;
    $('#linkText').hidden = !text;
    $('#linkSpin').hidden = kind === 'error' || kind === 'missing';
    $('#linkRetry').hidden = kind === 'loading' || kind === 'missing';
    $('#linkQueue').hidden = kind === 'loading';
    if (kind === 'loading') linkTimer = setTimeout(() => showLinkScreen('slow'), 10000);
  }

  // Load one transaction straight from Firestore (much faster than waiting
  // for the whole list, which carries every form's photos).
  async function fetchRecord(id) {
    try {
      await waitForCloud();
      const rec = id.startsWith('_') ? null : await window.Cloud.get(id);
      if (pendingShareId !== id) return;              // opened meanwhile, or user moved on
      if (!rec) {
        pendingShareId = null;
        showLinkScreen('missing');
        return;
      }
      setRecords([rec, ...loadRecords().filter(r => r.id !== id)]);
      pendingShareId = null;
      openStage(id);
    } catch (err) {
      console.error('Load failed', err);
      if (pendingShareId === id) showLinkScreen('error');   // the list may still bring it in
    }
  }

  // Load a shared transaction from the URL hash. Returns true if handled.
  function importFromHash() {
    // Share-by-id: open the saved (cloud) transaction at its current stage.
    const mid = (location.hash || '').match(/[#&]id=([A-Za-z0-9_-]+)/);
    if (mid) {
      const id = mid[1];
      if (loadRecords().find(r => r.id === id)) { openStage(id); return true; }
      pendingShareId = id;
      showLinkScreen('loading');
      fetchRecord(id);
      return true;
    }
    // Self-contained snapshot (#t=...): long links made by older versions still open.
    const m = (location.hash || '').match(/[#&]t=([^&]+)/);
    if (!m) { showLinkScreen(null); return false; }
    try {
      const data = JSON.parse(b64DecodeUnicode(fromUrlSafe(m[1])));
      if (data && data.fields) {
        // Always a new, unsent request: a link can't bring its own number,
        // step or approvals.
        const fields = { ...data.fields };
        ['status', 'txnNo', 'txnSeq', ...DUP_CLEAR.filter(k => k !== 'requestorDate')].forEach(k => delete fields[k]);
        const sig = safeImg((data.signatures || {}).requestor || '');
        applyRecord({ fields, signatures: sig ? { requestor: sig } : {} });
        formMode = 'create';
        history.replaceState(null, '', location.pathname + location.search);  // don't re-import on refresh
        showLinkScreen(null);
        toast('Shared transaction loaded');
        return true;
      }
    } catch (e) {}
    showLinkScreen('missing');                        // a broken or cut-off link
    return false;
  }

  /* ================================================================
     Version history  (reachable at /v<number>, e.g. /v3)
     ================================================================ */
  function renderChangelog(highlight) {
    const mount = $('#changelog');
    if (!mount) return;
    mount.innerHTML = CHANGELOG.slice().reverse().map(e => `
      <div class="changelog__item${e.v === highlight ? ' is-current' : ''}">
        <div class="changelog__v">v${e.v}${e.v === APP_VERSION ? ' <span class="changelog__badge">current</span>' : ''}</div>
        <div class="changelog__notes">${escapeHtml(e.notes)}</div>
      </div>`).join('');
  }
  /* ---------- Admin (can delete transactions) ---------- */
  // Logged in for this page only (nothing is kept on the device). Only the
  // password's SHA-256 is stored here.
  const ADMIN_HASH = '273173e3067b407ce1cc2a8d8f66de6cc35a7ea24a273a1fa693d1c4ab65fa4a';
  let isAdmin = false;
  async function sha256Hex(text) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buf), b => b.toString(16).padStart(2, '0')).join('');
  }
  function renderAdmin() {
    $$('.js-admin').forEach(b => { b.textContent = isAdmin ? 'Admin · Log out' : 'Admin login'; });
    refreshCurrentView();
  }
  function openAdminModal() {
    $('#adminPw').value = '';
    $('#adminError').hidden = true;
    $('#adminModal').hidden = false;
    setTimeout(() => $('#adminPw').focus(), 50);
  }
  function closeAdminModal() { $('#adminModal').hidden = true; }

  function openVersionModal(focusV) {
    renderChangelog(focusV || APP_VERSION);
    $('#versionModal').hidden = false;
    const target = focusV && CHANGELOG.some(e => e.v === focusV) ? focusV : null;
    if (target) {
      const el = $('#changelog .changelog__item.is-current');
      if (el && el.scrollIntoView) el.scrollIntoView({ block: 'center' });
    }
  }
  function closeVersionModal() {
    $('#versionModal').hidden = true;
    // drop a #/v… route so refreshing doesn't reopen it
    if (/^#\/?v/i.test(location.hash)) history.replaceState(null, '', location.pathname + location.search);
  }
  // Parse #/v, #/v3, #v3 → version number (0 = no specific version).
  function versionRoute() {
    const m = (location.hash || '').match(/^#\/?v(\d+)?$/i);
    return m ? (m[1] ? parseInt(m[1], 10) : 0) : null;
  }
  function handleVersionRoute() {
    const n = versionRoute();
    if (n === null) return false;
    openVersionModal(n || APP_VERSION);
    return true;
  }

  /* ================================================================
     Utilities
     ================================================================ */
  function escapeHtml(v) {
    if (v == null) return '';
    return String(v).replace(/[&<>"']/g, c => (
      { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
    ));
  }
  // Today's date in the phone's own timezone (toISOString is UTC, a day early
  // in the Philippines before 8 AM).
  // Only inline image data may be used as an image source (records and links
  // can be written by anyone, so never trust them in HTML).
  function safeImg(u) {
    return /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(u) ? u : '';
  }
  function todayISO() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  let toastTimer;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, 2200);
  }

  /* ================================================================
     Wire up events
     ================================================================ */
  function bind() {
    const WIZ_NAMES = ['txnType', 'category', 'foType'];
    // form input -> conditionals, draft, excess
    form.addEventListener('input', (e) => {
      if (e.target.classList) e.target.classList.remove('is-invalid');
      if (e.target.name === 'txnType' || e.target.name === 'category') updateConditionals();
      if (e.target.name === 'amount' || e.target.name === 'caSpent') computeExcess();
      if (e.target.name === 'payee') { if (reached('approval')) updateApproverButtons(); syncRequestorSame(); }
      if (['payee', 'reimburseName', 'caReceiveName', 'caBishopName'].includes(e.target.name)) checkBishopRule();
      if ((e.target.name === 'reimburseName' || e.target.name === 'caReceiveName') && reached('approval')) updateApproverButtons();
      saveDraft();
    });
    form.addEventListener('change', (e) => {
      if (APPROVED_FIELDS.includes(e.target.name) && approvalChangePending()) { confirmApprovalChange(); return; }
      if (e.target.name === 'requestorSameAsPayee') syncRequestorSame();
      if (e.target.name === 'withExcess') syncCaExcess();
      if (WIZ_NAMES.includes(e.target.name)) {
        updateConditionals();
        renderSummary();
        // auto-advance single-choice questions; foType is multi-select (needs Continue)
        if (formMode === 'wizard' && e.target.name !== 'foType') {
          clearTimeout(advanceTimer);
          advanceTimer = setTimeout(resumeStage, 260);
        }
      }
      saveDraft();
    });

    // Tapping the answer that's already chosen fires no change event: move on.
    WIZ_NAMES.filter(n => n !== 'foType').forEach(n => $$(`input[name="${n}"]`, form).forEach(el => {
      let was = false;
      const opt = el.closest('label') || el;
      opt.addEventListener('pointerdown', () => { was = el.checked; });
      el.addEventListener('click', () => {
        if (was && formMode === 'wizard') { was = false; clearTimeout(advanceTimer); advanceTimer = setTimeout(resumeStage, 150); }
      });
    }));

    // foType (multi-select) → Continue advances to details
    $('#foContinue').addEventListener('click', () => {
      if (answered('foType')) showDetails();
      else toast('Select at least one');
    });

    // wizard back + summary chips + request/approval sub-tabs
    $('#wizBack').addEventListener('click', () => {
      if (wizIndex > 0) showWizardStep(wizIndex - 1);
    });
    $('#summary').addEventListener('click', (e) => {
      const chip = e.target.closest('.sum-chip');
      if (chip) {
        const i = wizQuestions().indexOf(chip.dataset.q);
        if (i >= 0) { if (isStage()) editStage = formMode; showWizardStep(i); }
      }
    });
    // Submit (create) + stage transition buttons
    $('#btnSubmitRequest').addEventListener('click', submitRequest);
    $('#btnMarkWithdrawn').addEventListener('click', markWithdrawn);
    $('#btnConfirmAck').addEventListener('click', confirmAck);
    $('#btnMarkRecorded').addEventListener('click', markRecorded);
    $('#btnFinishApproval').addEventListener('click', markApproved);
    $('#btnSubmitDocs').addEventListener('click', submitDocs);

    // Approver buttons -> choose (if needed) then sign
    $('#btnApprover1').addEventListener('click', () => startApprover(1));
    $('#btnApprover2').addEventListener('click', () => startApprover(2));

    // Choice modal close (backdrop / ✕) -> resolve as cancelled
    $$('#choiceModal [data-close]').forEach(el => el.addEventListener('click', () => {
      const m = $('#choiceModal');
      if (m._finish) m._finish(null);
    }));

    // Other date fields: open the native picker on tap
    $$('input[type="date"]').forEach(el => {
      el.addEventListener('click', () => { try { el.showPicker && el.showPicker(); } catch {} });
    });

    // Inline activity-date calendar
    refreshCalendar();
    $('#activityCal').addEventListener('click', (e) => {
      const nav = e.target.closest('[data-cal]');
      if (nav && nav.dataset.cal === 'edit') {           // reopen from collapsed
        calOpen = true;
        syncCalToValue();
        renderActivity();
        return;
      }
      if (nav) {                                          // month navigation
        if (nav.dataset.cal === 'prev') { if (--cal.m < 0) { cal.m = 11; cal.y--; } }
        else { if (++cal.m > 11) { cal.m = 0; cal.y++; } }
        renderActivity();
        return;
      }
      const day = e.target.closest('.cal-day[data-day]');
      if (day) {                                          // pick a day → collapse
        form.elements['activityDate'].value = isoOf(cal.y, cal.m, +day.dataset.day);
        calOpen = false;
        $('#activityCal').classList.remove('is-invalid');
        renderActivity();
        saveDraft();
      }
    });

    // signature pads
    initSigPads();

    // signature modal — Pointer Events (unified mouse / touch / stylus)
    if (window.PointerEvent) {
      sigCanvas.addEventListener('pointerdown', sigStart, { passive: false });
      sigCanvas.addEventListener('pointermove', sigMove, { passive: false });
      ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => sigCanvas.addEventListener(ev, sigEnd));
    } else {
      ['mousedown', 'touchstart'].forEach(ev => sigCanvas.addEventListener(ev, sigStart, { passive: false }));
      ['mousemove', 'touchmove'].forEach(ev => sigCanvas.addEventListener(ev, sigMove, { passive: false }));
      ['mouseup', 'mouseleave', 'touchend', 'touchcancel'].forEach(ev => sigCanvas.addEventListener(ev, sigEnd));
    }
    window.addEventListener('resize', () => { if (!sigModal.hidden) setupCanvas(); });
    $('#sigClear').addEventListener('click', () => { setupCanvas(); sigDirty = false; });
    $('#sigDone').addEventListener('click', () => {
      const key = state.activeSig;
      const pa = pendingApprover && pendingApprover.key === key ? pendingApprover : null;
      pendingApprover = null;
      const data = sigDirty ? trimmedSignature() : null;
      if (data) {
        state.signatures[key] = data;
        if (pa) form.elements[key + 'Name'].value = pa.name;
        // a new signature is dated today
        const dn = SIG_DATE[key];
        if (dn && form.elements[dn]) form.elements[dn].value = todayISO();
      } else if (pa && pa.name !== form.elements[key + 'Name'].value) {
        // chose a different approver but didn't sign: nothing changes
        toast('Not signed — ' + pa.name + ' needs to sign');
      }
      renderSignatures();
      updateApproverButtons();
      renderStageActions();
      saveDraft();
      closeSigModal();
      if (data) saveDraft(0);                         // don't risk losing a signature
      // Both approvers signed → auto-advance to recording.
      finishApproval();
    });
    $$('#sigModal [data-close]').forEach(el => el.addEventListener('click', closeSigModal));

    // receipts
    $('#receiptInput').addEventListener('change', (e) => { handleFiles(e.target.files); e.target.value = ''; });
    $('#receiptGrid').addEventListener('click', (e) => {
      const btn = e.target.closest('.receipt__del');
      if (btn) {
        state.receipts.splice(+btn.dataset.i, 1);
        renderReceipts();
        saveDraft();
        return;
      }
      const img = e.target.closest('img');
      if (img) openDocViewer(state.receipts, +img.dataset.i || 0);   // larger view + download
    });
    // approval-stage documents: tap to view larger + download
    $('#approvalDocs').addEventListener('click', (e) => {
      const b = e.target.closest('.receipt');
      if (b) openDocViewer(state.receipts, +b.dataset.i || 0);
    });

    // action bar
    $('#btnPreview').addEventListener('click', showPreview);
    $('#btnClear').addEventListener('click', clearRequest);
    $('#btnFormPdf').addEventListener('click', () => openPdfSheet(collect()));
    $('#btnPreviewPdf').addEventListener('click', () => openPdfSheet(collect()));
    $('#btnPng').addEventListener('click', doPng);
    $('#btnPdfDownload').addEventListener('click', downloadPdf);
    $$('#pdfModal [data-close]').forEach(el => el.addEventListener('click', closePdfModal));
    $('#pdfPages').addEventListener('click', (e) => {
      const b = e.target.closest('[data-i]');
      const p = b && pdfJob && pdfJob.pages[+b.dataset.i];
      if (!p || !p.img) return;
      p.byHand = true;
      turnPage(p, p.deg + 90);
      knownTurn.set(p.src, p.deg);
      const y = $('#pdfPages').scrollTop;
      renderPdfPages();
      $('#pdfPages').scrollTop = y;
    });

    // document viewer (History)
    $('#docSave').addEventListener('click', saveCurrentDoc);
    $('#docPrev').addEventListener('click', () => { if (docState.idx > 0) { docState.idx--; renderDocView(); } });
    $('#docNext').addEventListener('click', () => { if (docState.idx < docState.list.length - 1) { docState.idx++; renderDocView(); } });
    $$('#docModal [data-close]').forEach(el => el.addEventListener('click', closeDocViewer));
    $('#btnEditFromPreview').addEventListener('click', () => {
      if (!isStage() && !isDraft()) { backFromPreview(); return; }
      setRecordURL(state.editingId);
      editAll = isStage();
      switchTab('form');
    });
    $('#btnBack').addEventListener('click', backFromPreview);
    $('#linkRetry').addEventListener('click', () => location.reload());
    $('#linkQueue').addEventListener('click', () => switchTab('queue'));
    $('#btnNew').addEventListener('click', startNew);
    window.addEventListener('beforeunload', e => { if (currentTab === 'form' && hasUnsent()) e.preventDefault(); });
    // Phones can close a hidden app without warning: save right away.
    document.addEventListener('visibilitychange', () => { if (document.hidden) flushAutoSave(); });
    window.addEventListener('pagehide', flushAutoSave);
    $('#btnShare').addEventListener('click', shareTransaction);

    // tabs
    $$('.tab').forEach(t => t.addEventListener('click', () => { if (okToLeave()) switchTab(t.dataset.tab); }));
    $('#btnEmptyNew').addEventListener('click', () => { newForm(); switchTab('form'); });
    $('#btnQueueNew').addEventListener('click', () => { newForm(); switchTab('form'); });

    // queue
    $('#queueList').addEventListener('click', (e) => {
      const card = e.target.closest('[data-act]');
      if (!card) return;
      if (card.dataset.act === 'stage') openStage(card.dataset.id);
      else historyAction(card.dataset.act, card.dataset.id);
    });

    // Edit / Done editing: toggle the whole form for this step
    $('#stageSummary').addEventListener('click', (e) => {
      if (!e.target.closest('#btnEditAll')) return;
      editAll = !editAll;
      if (!editAll) saveDraft();
      showDetails();
    });

    // history
    $('#historySearch').addEventListener('input', (e) => renderHistory(e.target.value));
    $('#historyList').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-act]');
      if (btn) historyAction(btn.dataset.act, btn.dataset.id, btn.dataset.i);
    });

    // Hide the fixed bottom tab bar while a text field is focused, so the
    // keyboard doesn't push it up (it would otherwise float above the keyboard).
    const KBD_SEL = 'input:not([type=checkbox]):not([type=radio]):not([type=file]):not([type=date]),textarea';
    document.addEventListener('focusin', (e) => {
      if (e.target.matches && e.target.matches(KBD_SEL)) document.body.classList.add('kbd-open');
    });
    document.addEventListener('focusout', () => {
      setTimeout(() => {
        const a = document.activeElement;
        if (!a || !(a.matches && a.matches(KBD_SEL))) document.body.classList.remove('kbd-open');
      }, 60);
    });

    // pull-to-refresh (queue / history)
    document.addEventListener('touchstart', ptrOnStart, { passive: true });
    document.addEventListener('touchmove', ptrOnMove, { passive: true });
    document.addEventListener('touchend', ptrOnEnd);
    document.addEventListener('touchcancel', ptrOnEnd);

    // version history (bottom of History) + /v<n> route
    $('#historyVersion').textContent = 'v' + APP_VERSION;
    $('#historyVersion').addEventListener('click', () => openVersionModal(APP_VERSION));
    $$('#versionModal [data-close]').forEach(el => el.addEventListener('click', closeVersionModal));
    window.addEventListener('hashchange', handleVersionRoute);

    // admin login / logout
    $$('.js-admin').forEach(b => b.addEventListener('click', () => {
      if (isAdmin) { flushAutoSave(); isAdmin = false; renderAdmin(); toast('Logged out of admin'); }
      else openAdminModal();
    }));
    $$('#adminModal [data-close]').forEach(el => el.addEventListener('click', closeAdminModal));
    $('#adminPw').addEventListener('input', () => { $('#adminError').hidden = true; });
    $('#adminForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      if (await sha256Hex($('#adminPw').value) === ADMIN_HASH) {
        isAdmin = true;
        closeAdminModal();
        renderAdmin();
        toast('Logged in as admin — Delete is now available in Queue and History');
      } else {
        $('#adminError').hidden = false;
        $('#adminPw').select();
      }
    });
    // A different transaction link pasted into an open tab.
    window.addEventListener('hashchange', () => {
      const m = location.hash.match(/[#&]id=([A-Za-z0-9_-]+)/);
      if (m && m[1] !== state.editingId) importFromHash();
    });

    // esc closes modal
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (!sigModal.hidden) closeSigModal();
      if (!$('#docModal').hidden) closeDocViewer();
      if (!$('#versionModal').hidden) closeVersionModal();
      if (!$('#adminModal').hidden) closeAdminModal();
      if (!$('#pdfModal').hidden) closePdfModal();
      const cm = $('#choiceModal');
      if (!cm.hidden && cm._finish) cm._finish(null);
    });
  }

  /* ================================================================
     Init
     ================================================================ */
  // Subscribe to cloud records and mirror them into the local cache.
  function setupCloud() {
    const start = () => {
      if (!window.Cloud || !window.Cloud.enabled) return;
      window.Cloud.subscribe(recs => {
        setRecords(recs);                              // live cloud data
        syncOpenForm();
        // A shared #id= link may have been waiting for the record to sync in.
        if (pendingShareId) {
          const rec = loadRecords().find(r => r.id === pendingShareId);
          if (rec) { const id = pendingShareId; pendingShareId = null; openStage(id); return; }
        }
        refreshCurrentView();                          // live-update queue/history
      }, () => {
        toast('Live updates stopped — reconnecting…');
        setTimeout(start, 5000);
      });
    };
    if (cloudReady()) start();
    else window.addEventListener('cloud-ready', start, { once: true });
    window.addEventListener('cloud-failed', () =>
      toast('Can\'t connect to the cloud. Check your connection and reopen the app.'), { once: true });
  }

  // Keep the open form in step with the cloud (other phones' changes).
  async function syncOpenForm() {
    const id = state.editingId;
    if (!base || !id || saves) return;                 // a save brings its own update
    const rec = loadRecords().find(r => r.id === id);
    if (rec) { if ((rec.rev || 0) >= (base.rev || 0)) absorb(rec); return; }
    try {                                              // gone from the list: make sure
      if (!await window.Cloud.get(id) && state.editingId === id) closeDeleted();
    } catch {}
  }

  // Re-render whichever list view is showing (queue or history).
  function refreshCurrentView() {
    if (currentTab === 'queue') renderQueue();
    else if (currentTab === 'history') renderHistory($('#historySearch').value);
  }

  /* ---------- Pull to refresh (queue / history) ---------- */
  let ptrStartY = null, ptrPulling = false, ptrReady = false, ptrBusy = false;
  const PTR_TRIGGER = 66;   // px pulled to trigger a refresh

  function ptrEligible() {
    return !ptrBusy
      && (currentTab === 'queue' || currentTab === 'history')
      && window.scrollY <= 0
      && sigModal.hidden && $('#docModal').hidden
      && $('#versionModal').hidden && $('#choiceModal').hidden && $('#adminModal').hidden && $('#pdfModal').hidden;
  }
  function ptrReset() {
    const ind = $('#ptr');
    ind.classList.remove('is-ready', 'is-refreshing');
    ind.style.opacity = '';
    ind.style.transform = '';
    ptrReady = false;
  }
  function ptrOnStart(e) {
    if (!ptrEligible()) { ptrStartY = null; return; }
    ptrStartY = e.touches[0].clientY;
    ptrPulling = false;
  }
  function ptrOnMove(e) {
    if (ptrStartY == null || ptrBusy) return;
    const dy = e.touches[0].clientY - ptrStartY;
    if (dy <= 0 || window.scrollY > 0) { if (ptrPulling) ptrReset(); ptrPulling = false; return; }
    ptrPulling = true;
    const pull = Math.min(dy * 0.5, 80);
    const ind = $('#ptr');
    ind.style.opacity = String(Math.min(1, pull / 36));
    ind.style.transform = `translateX(-50%) translateY(${pull}px)`;
    ptrReady = dy >= PTR_TRIGGER;
    ind.classList.toggle('is-ready', ptrReady);
  }
  function ptrOnEnd() {
    if (ptrStartY == null) return;
    const go = ptrPulling && ptrReady;
    ptrStartY = null; ptrPulling = false;
    if (go) doPullRefresh(); else ptrReset();
  }
  async function doPullRefresh() {
    ptrBusy = true;
    const ind = $('#ptr');
    ind.classList.remove('is-ready');
    ind.classList.add('is-refreshing');
    ind.style.opacity = '1';
    ind.style.transform = 'translateX(-50%) translateY(48px)';
    const started = Date.now();
    let ok = false;
    try {
      if (window.Cloud && window.Cloud.enabled && window.Cloud.refresh) {
        const recs = await window.Cloud.refresh();
        if (Array.isArray(recs)) { setRecords(recs); syncOpenForm(); ok = true; }
      }
    } catch (e) { console.error('Refresh failed', e); }
    refreshCurrentView();
    const wait = Math.max(0, 500 - (Date.now() - started));  // keep the spinner visible briefly
    setTimeout(() => { ptrReset(); ptrBusy = false; toast(ok ? 'Refreshed' : 'Couldn\'t refresh — check your connection'); }, wait);
  }

  // Show unexpected errors on screen so problems on a phone can be reported.
  window.addEventListener('error', e => { if (e.message) toast('Error: ' + e.message); });
  window.addEventListener('unhandledrejection', e => {
    const m = e.reason && (e.reason.message || e.reason.code);
    if (m) toast('Error: ' + m);
  });

  /* ---------- Keeping the app up to date ----------
     Browsers and open tabs hold on to an old copy of the app. Ask the site for
     the current version and reload into it, but never while that would
     interrupt someone or lose an unsent request. */
  let updateTold = false;
  async function checkForUpdate() {
    try {
      // cache: 'reload' also replaces the stored page, so the reload gets it.
      const res = await fetch(location.pathname, { cache: 'reload' });
      const m = res.ok && (await res.text()).match(/app\.js\?v=(\d+)/);
      if (!m || +m[1] <= APP_VERSION) return;
    } catch { return; }                                // offline: try again later
    const el = document.activeElement;
    const typing = el && /^(INPUT|TEXTAREA)$/.test(el.tagName);
    const inModal = $$('.modal, .docviewer').some(x => !x.hidden);
    if (hasUnsent()) {
      if (!updateTold) toast('A new version is ready. Submit or share this request, then reopen the app.');
      updateTold = true;
    } else if (!typing && !inModal && !busy && !saves && !autoSaveTimer && !editStage) {
      location.reload();
    }
  }
  function keepUpdated() {
    // Straight after a reload, don't reload again (the site may be mid-update).
    const nav = performance.getEntriesByType('navigation')[0];
    if (!nav || nav.type !== 'reload') checkForUpdate();
    document.addEventListener('visibilitychange', () => { if (!document.hidden) checkForUpdate(); });
    setInterval(() => { if (!document.hidden) checkForUpdate(); }, 5 * 60 * 1000);
  }

  function init() {
    keepUpdated();
    clearOldDeviceData();
    bind();
    updateConditionals();
    // A shared link takes precedence over any local draft (sets formMode itself)
    importFromHash();
    switchTab('form');
    setupCloud();
    handleVersionRoute();   // open version history if the URL is /v<number>
  }

  document.addEventListener('DOMContentLoaded', init);
})();
