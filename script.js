(() => {
  'use strict';
  const c = window.MADEX_CONFIG;
  const api = window.MADExAPI;
  const auth = window.MADExAuth;
  const $ = id => document.getElementById(id);

  let connected = false;
  let busy = false;
  let currentRecordRow = null;
  let originalPayments = [0, 0, 0];
  let masterStudent = null;
  let recordMode = 'new';
  let knownTeams = [];
  let knownBatches = [];
  let busAssignments = [];
  let originalBusNo = '';

  const moneyIds = ['payment1', 'payment2', 'payment3'];
  // INFORMATION columns: J/L/N are amounts; K/M/O are dates.
  const amountCols = [9, 11, 13]; // zero-based row indexes
  const dateCols = [10, 12, 14];
  const defaultBatches = ['Batch 1', 'Batch 2', 'Batch 3'];

  const dateToday = () => {
    const d = new Date();
    return [String(d.getMonth() + 1).padStart(2, '0'),
      String(d.getDate()).padStart(2, '0'), d.getFullYear()].join('/');
  };
  const digitsOnly = value => String(value || '').replace(/\D/g, '').slice(0, 11);
  const formatStudentId = value => {
    const d = digitsOnly(value);
    if (d.length <= 4) return d;
    if (d.length <= 6) return d.slice(0, 4) + '-' + d.slice(4);
    return d.slice(0, 4) + '-' + d.slice(4, 6) + '-' + d.slice(6);
  };
  const normalizedId = value => digitsOnly(value);
  const normalizedText = value => String(value ?? '').replace(/\s+/g, ' ').trim().toLocaleLowerCase();
  const parseMoney = value => {
    const cleaned = String(value ?? '').replace(/[₱,\s]/g, '');
    if (!cleaned) return 0;
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : NaN;
  };
  const formatMoney = value => Number(value || 0).toLocaleString('en-PH', {
    minimumFractionDigits: 2, maximumFractionDigits: 2
  });
  const php = value => Number(value || 0).toLocaleString('en-PH', {
    style: 'currency', currency: 'PHP', minimumFractionDigits: 2, maximumFractionDigits: 2
  });
  const setStatus = (message, error = false) => {
    $('status').textContent = message || '';
    $('status').style.color = error ? '#d34b5b' : '';
  };
  const requireConnection = () => {
    if (!connected) throw Error('Please connect Google first.');
  };
  const setBusy = value => {
    busy = value;
    document.querySelectorAll('button').forEach(button => {
      if (button.id !== 'themeBtn') button.disabled = value || (button.id === 'saveBtn' && !masterStudent);
    });
  };
  async function runTask(fn) {
    if (busy) return;
    setBusy(true);
    try { await fn(); }
    catch (error) {
      setStatus(error?.message || String(error), true);
      if (!connected) $('connectionStatus').textContent = error?.message || String(error);
    }
    finally { setBusy(false); }
  }

  function updatePaymentTotal() {
    const amounts = moneyIds.map(id => {
      const n = parseMoney($(id).value);
      return Number.isFinite(n) ? n : 0;
    });
    $('totalPaid').textContent = php(amounts.reduce((sum, n) => sum + n, 0));
  }
  function readPaymentInputs() {
    return moneyIds.map(id => {
      const n = parseMoney($(id).value);
      if (!Number.isFinite(n) || n < 0) throw Error('Please enter valid non-negative payment amounts.');
      return n;
    });
  }
  function formatPaymentInput(input) {
    const raw = input.value.trim();
    if (!raw) return;
    const n = parseMoney(raw);
    if (!Number.isFinite(n) || n < 0) {
      setStatus('Please enter a valid payment amount.', true);
      return;
    }
    input.value = formatMoney(n);
    updatePaymentTotal();
  }

  function updateBusCount() {
    const selectedBus = normalizedText($('busNo').value);
    if (!selectedBus) {
      $('busCount').value = '0';
      return;
    }
    let count = busAssignments.filter(item => normalizedText(item.busNo) === selectedBus).length;

    // Include the student currently being registered if this is a new record
    // or if an existing student is being moved into this bus.
    if (masterStudent) {
      const sameAsOriginal = normalizedText(originalBusNo) === selectedBus;
      if (recordMode === 'new' || !sameAsOriginal) count += 1;
    }
    $('busCount').value = String(count);
  }

  async function loadBusAssignments() {
    const [ids, buses] = await Promise.all([
      api.read(c.informationSheet, 'A2:A'),
      api.read(c.informationSheet, 'Q2:Q')
    ]);
    busAssignments = [];
    const length = Math.max(ids.length, buses.length);
    for (let i = 0; i < length; i++) {
      const id = String(ids[i]?.[0] ?? '').trim();
      const busNo = String(buses[i]?.[0] ?? '').trim();
      if (id && busNo) busAssignments.push({ id, busNo });
    }
    updateBusCount();
  }

  async function refreshBusCount() {
    if (!connected) return;
    await loadBusAssignments();
  }

  function resetForm() {
    [
      'studentName', 'course', 'section', 'age', 'contactNo', 'otherStatus',
      'otherBatch', 'payment1', 'payment2', 'payment3', 'otherTeam',
      'busNo', 'remarks'
    ].forEach(id => $(id).value = '');
    $('gender').value = '';
    $('paymentStatus').value = '';
    $('batch').value = '';
    $('team').value = '';
    $('otherStatusWrap').classList.add('hidden');
    $('otherBatchWrap').classList.add('hidden');
    $('otherTeamWrap').classList.add('hidden');
    moneyIds.forEach(id => $(id).value = '');
    originalPayments = [0, 0, 0];
    originalBusNo = '';
    currentRecordRow = null;
    masterStudent = null;
    recordMode = 'new';
    $('saveBtn').textContent = 'SUBMIT';
    $('saveBtn').disabled = true;
    updatePaymentTotal();
    updateBusCount();
  }

  function setLoadedPayments(values) {
    originalPayments = values.map(value => {
      const n = parseMoney(value);
      return Number.isFinite(n) ? n : 0;
    });
    moneyIds.forEach((id, index) => {
      $(id).value = originalPayments[index] ? formatMoney(originalPayments[index]) : '';
    });
    updatePaymentTotal();
  }

  function idForSearch() {
    const id = $('studentId').value;
    if (!/^\d{4}-\d{2}-\d{5}$/.test(id)) {
      throw Error('Enter a complete 11-digit Student Number, for example 2021-07-00227.');
    }
    return id;
  }

  async function loadRecordCount() {
    const rows = await api.read(c.informationSheet, 'A2:A');
    const count = rows.filter(row => String(row[0] ?? '').trim() !== '').length;
    $('recordCount').textContent = count.toLocaleString('en-PH');
  }

  async function loadTeams(selectedValue = '') {
    // Team is column R in the revised INFORMATION layout.
    const rows = await api.read(c.informationSheet, 'R2:R');
    const unique = new Map();
    rows.forEach(row => {
      const name = String(row[0] ?? '').trim();
      if (name) {
        const key = normalizedText(name);
        if (!unique.has(key)) unique.set(key, name);
      }
    });
    knownTeams = [...unique.values()].sort((a, b) => a.localeCompare(b));
    const select = $('team');
    select.innerHTML = '<option value="">Select team</option>';
    knownTeams.forEach(name => {
      const option = document.createElement('option');
      option.value = name;
      option.textContent = name;
      select.appendChild(option);
    });
    const other = document.createElement('option');
    other.value = '__OTHER__';
    other.textContent = 'Other';
    select.appendChild(other);

    if (selectedValue) {
      const match = knownTeams.find(name => normalizedText(name) === normalizedText(selectedValue));
      if (match) {
        select.value = match;
        $('otherTeamWrap').classList.add('hidden');
        $('otherTeam').value = '';
      } else {
        select.value = '__OTHER__';
        $('otherTeamWrap').classList.remove('hidden');
        $('otherTeam').value = selectedValue;
      }
    } else {
      select.value = '';
      $('otherTeamWrap').classList.add('hidden');
      $('otherTeam').value = '';
    }
  }

  async function loadBatches(selectedValue = '') {
    // Batch is column H. Keep Batch 1-3 as standard choices and retain
    // any additional custom batch names already used in INFORMATION.
    const rows = await api.read(c.informationSheet, 'H2:H');
    const unique = new Map();
    defaultBatches.forEach(name => unique.set(normalizedText(name), name));
    rows.forEach(row => {
      const name = String(row[0] ?? '').trim();
      if (name && !unique.has(normalizedText(name))) unique.set(normalizedText(name), name);
    });
    knownBatches = [...unique.values()];
    const select = $('batch');
    select.innerHTML = '<option value="">Select batch</option>';
    knownBatches.forEach(name => {
      const option = document.createElement('option');
      option.value = name;
      option.textContent = name;
      select.appendChild(option);
    });
    const other = document.createElement('option');
    other.value = '__OTHER__';
    other.textContent = 'Other';
    select.appendChild(other);

    if (selectedValue) {
      const match = knownBatches.find(name => normalizedText(name) === normalizedText(selectedValue));
      if (match) {
        select.value = match;
        $('otherBatchWrap').classList.add('hidden');
        $('otherBatch').value = '';
      } else {
        select.value = '__OTHER__';
        $('otherBatchWrap').classList.remove('hidden');
        $('otherBatch').value = selectedValue;
      }
    } else {
      select.value = '';
      $('otherBatchWrap').classList.add('hidden');
      $('otherBatch').value = '';
    }
  }

  function setPaymentStatus(value) {
    const known = ['Initial', '2nd Payment', '3rd Payment', 'Full Payment'];
    if (known.includes(value)) {
      $('paymentStatus').value = value;
      $('otherStatus').value = '';
      $('otherStatusWrap').classList.add('hidden');
    } else if (value) {
      $('paymentStatus').value = 'Other';
      $('otherStatus').value = value;
      $('otherStatusWrap').classList.remove('hidden');
    } else {
      $('paymentStatus').value = '';
      $('otherStatus').value = '';
      $('otherStatusWrap').classList.add('hidden');
    }
  }

  function selectedBatch() {
    const value = $('batch').value;
    if (value === '__OTHER__') {
      const newBatch = $('otherBatch').value.trim();
      if (!newBatch) throw Error('Please enter the new batch name.');
      const existing = knownBatches.find(name => normalizedText(name) === normalizedText(newBatch));
      return existing || newBatch;
    }
    if (!value) throw Error('Please select a Batch.');
    return value.trim();
  }

  async function searchStudent() {
    requireConnection();
    const id = idForSearch();
    resetForm();
    $('studentId').value = id;
    setStatus('Searching student records…');

    // RECORD tab: A = Student Number, B = Student Name, C = Course.
    const masterRows = await api.read(c.recordSheet, 'A2:C');
    const master = masterRows.find(row => normalizedId(row[0]) === normalizedId(id));
    await loadRecordCount();
    if (!master) {
      setStatus('Student Number was not found in the RECORD tab. Please check the number.', true);
      return;
    }

    masterStudent = { id, name: String(master[1] || '').trim(), course: String(master[2] || '').trim() };
    $('studentName').value = masterStudent.name;
    $('course').value = masterStudent.course;

    // INFORMATION tab: A:S, with P intentionally left untouched by writes.
    const infoRows = await api.read(c.informationSheet, 'A2:S');
    let foundIndex = -1;
    for (let i = 0; i < infoRows.length; i++) {
      if (normalizedId(infoRows[i][0]) === normalizedId(id)) {
        foundIndex = i;
        break;
      }
    }

    if (foundIndex >= 0) {
      const row = infoRows[foundIndex];
      currentRecordRow = foundIndex + 2;
      recordMode = 'existing';
      $('section').value = row[3] || '';
      $('gender').value = row[4] || '';
      $('age').value = row[5] || '';
      $('contactNo').value = row[6] || '';
      await loadBatches(String(row[7] || '').trim());
      setPaymentStatus(String(row[8] || '').trim());
      setLoadedPayments([row[9], row[11], row[13]]);
      $('busNo').value = row[16] || '';
      originalBusNo = String(row[16] || '').trim();
      $('remarks').value = row[18] || '';
      await loadTeams(String(row[17] || '').trim());
      $('saveBtn').textContent = 'UPDATE';
      await loadBusAssignments();
      setStatus('Existing registration record loaded. You can edit the information and click UPDATE.');
    } else {
      recordMode = 'new';
      currentRecordRow = null;
      originalBusNo = '';
      await Promise.all([loadBatches(), loadTeams(), loadBusAssignments()]);
      $('saveBtn').textContent = 'SUBMIT';
      setStatus('Student found in RECORD, but no INFORMATION record exists. Complete the form and click SUBMIT.');
      updateBusCount();
    }
    $('saveBtn').disabled = false;
  }

  function selectedTeam() {
    const value = $('team').value;
    if (value === '__OTHER__') {
      const newTeam = $('otherTeam').value.trim();
      if (!newTeam) throw Error('Please enter the new team name.');
      const existing = knownTeams.find(name => normalizedText(name) === normalizedText(newTeam));
      return existing || newTeam;
    }
    if (!value) return '';
    return value.trim();
  }

  function selectedPaymentStatus() {
    const value = $('paymentStatus').value;
    if (value === 'Other') {
      const custom = $('otherStatus').value.trim();
      if (!custom) throw Error('Please specify the Other payment status.');
      return custom;
    }
    if (!value) throw Error('Please select a Payment Status.');
    return value;
  }

  function buildRow(existingRow = []) {
    const payments = readPaymentInputs();
    const row = Array(19).fill('');
    row[0] = masterStudent.id;                // A Student Number
    row[1] = masterStudent.name;              // B Student Name
    row[2] = masterStudent.course;            // C Course
    row[3] = $('section').value.trim();       // D Section
    row[4] = $('gender').value;               // E Gender
    row[5] = $('age').value.trim();           // F Age
    row[6] = $('contactNo').value.trim();     // G Contact Number
    row[7] = selectedBatch();                 // H Batch
    row[8] = selectedPaymentStatus();         // I Payment Status

    payments.forEach((amount, index) => {
      const amountCol = amountCols[index];
      const dateCol = dateCols[index];
      row[amountCol] = amount === 0 && !$(moneyIds[index]).value.trim() ? '' : amount;

      const oldAmount = originalPayments[index] || 0;
      const changed = Math.abs(amount - oldAmount) > 0.000001;
      const previousDate = existingRow[dateCol] || '';
      if (!existingRow.length) {
        row[dateCol] = amount > 0 ? dateToday() : '';
      } else if (amount === 0 && !$(moneyIds[index]).value.trim()) {
        row[dateCol] = '';
      } else if (changed && amount > 0) {
        row[dateCol] = dateToday();
      } else {
        row[dateCol] = previousDate;
      }
    });

    // P (index 15) is deliberately never written or changed.
    row[16] = $('busNo').value.trim();        // Q Bus No.
    row[17] = selectedTeam();                 // R Team
    row[18] = $('remarks').value.trim();      // S Other Remarks
    return row;
  }

  async function saveRecord() {
    requireConnection();
    if (!masterStudent) throw Error('Search for a Student Number first.');

    const allRows = await api.read(c.informationSheet, 'A2:S');
    const matchingIndex = allRows.findIndex(row => normalizedId(row[0]) === normalizedId(masterStudent.id));
    const wasUpdate = recordMode === 'existing';

    if (wasUpdate && matchingIndex < 0) {
      throw Error('This student record is no longer in INFORMATION. Search again before saving.');
    }
    if (!wasUpdate && matchingIndex >= 0) {
      throw Error('A record for this student was just added. Please search again; the form will load as UPDATE.');
    }

    const existingRow = wasUpdate ? allRows[matchingIndex] : [];
    const row = buildRow(existingRow);
    let rowNumber;

    if (wasUpdate) {
      rowNumber = matchingIndex + 2;
    } else {
      let lastDataIndex = -1;
      allRows.forEach((item, index) => {
        if (String(item[0] ?? '').trim()) lastDataIndex = index;
      });
      rowNumber = lastDataIndex + 3; // A2 is index 0; next row follows last non-empty Student Number.
    }

    // Update A:O and Q:S together. Column P is intentionally omitted so its
    // existing content/formulas are not overwritten.
    await api.batchWrite([
      { tab: c.informationSheet, range: 'A' + rowNumber + ':O' + rowNumber, values: [row.slice(0, 15)] },
      { tab: c.informationSheet, range: 'Q' + rowNumber + ':S' + rowNumber, values: [row.slice(16, 19)] }
    ]);

    const savedStudentName = masterStudent.name;
    let refreshWarning = '';
    try {
      await Promise.all([loadRecordCount(), loadTeams(), loadBatches(), loadBusAssignments()]);
    } catch (refreshError) {
      refreshWarning = ' The record was saved, but a summary/dropdown could not refresh: ' + refreshError.message;
    }

    resetForm();
    $('studentId').value = '';
    setStatus('✓ ' + savedStudentName + (wasUpdate ? ' is Updated.' : ' is Recorded.') + refreshWarning, Boolean(refreshWarning));
  }

  async function connect() {
    await auth.connect();
    try {
      const email = await api.getAuthEmail();
      const allowed = (c.allowedEmails || []).map(value => String(value).trim().toLowerCase());
      if (c.requireAllowedEmail && !allowed.includes(email)) {
        throw Error('This Google account is not on the allowed list: ' + email);
      }

      connected = true;
      $('connectionStatus').textContent = 'Connected: ' + email;
      $('connectBtn').classList.add('hidden');
      $('disconnectBtn').classList.remove('hidden');
      $('saveBtn').disabled = true;

      await Promise.all([loadRecordCount(), loadTeams(), loadBatches(), loadBusAssignments()]);
      $('registrationForm').classList.remove('hidden');
      setStatus('Google connected. Search a Student Number to begin.');
    } catch (error) {
      disconnect(error.message);
      throw error;
    }
  }

  function disconnect(message = 'Disconnected. Connect Google to begin.') {
    auth.disconnect();
    connected = false;
    $('registrationForm').classList.add('hidden');
    resetForm();
    $('studentId').value = '';
    $('connectionStatus').textContent = message;
    $('connectBtn').classList.remove('hidden');
    $('disconnectBtn').classList.add('hidden');
    $('recordCount').textContent = '0';
    knownTeams = [];
    knownBatches = [];
    busAssignments = [];
    $('team').innerHTML = '<option value="">Select team</option><option value="__OTHER__">Other</option>';
    $('batch').innerHTML = '<option value="">Select batch</option><option>Batch 1</option><option>Batch 2</option><option>Batch 3</option><option value="__OTHER__">Other</option>';
    setStatus('');
  }

  // Format Student Number as the user types or pastes.
  $('studentId').addEventListener('input', event => {
    const input = event.target;
    const before = input.value;
    const start = input.selectionStart;
    input.value = formatStudentId(before);
    const delta = input.value.length - before.length;
    try {
      const pos = Math.max(0, Math.min(input.value.length, (start ?? input.value.length) + delta));
      input.setSelectionRange(pos, pos);
    } catch (_) {}
    if (masterStudent && normalizedId(input.value) !== normalizedId(masterStudent.id)) resetForm();
  });

  $('searchBtn').addEventListener('click', () => runTask(searchStudent));
  $('saveBtn').addEventListener('click', () => runTask(saveRecord));
  $('connectBtn').addEventListener('click', () => runTask(connect));
  $('disconnectBtn').addEventListener('click', () => disconnect());

  $('paymentStatus').addEventListener('change', () => {
    const isOther = $('paymentStatus').value === 'Other';
    $('otherStatusWrap').classList.toggle('hidden', !isOther);
    if (!isOther) $('otherStatus').value = '';
  });

  $('batch').addEventListener('change', () => {
    const isOther = $('batch').value === '__OTHER__';
    $('otherBatchWrap').classList.toggle('hidden', !isOther);
    if (!isOther) $('otherBatch').value = '';
    else $('otherBatch').focus();
  });
  $('batch').addEventListener('focus', () => {
    if (connected && !busy) {
      const selected = $('batch').value === '__OTHER__' ? $('otherBatch').value : $('batch').value;
      loadBatches(selected).catch(error => setStatus(error.message, true));
    }
  });

  $('team').addEventListener('focus', () => {
    if (connected && !busy) {
      const selected = $('team').value === '__OTHER__' ? $('otherTeam').value : $('team').value;
      loadTeams(selected).catch(error => setStatus(error.message, true));
    }
  });
  $('team').addEventListener('change', () => {
    const isOther = $('team').value === '__OTHER__';
    $('otherTeamWrap').classList.toggle('hidden', !isOther);
    if (!isOther) $('otherTeam').value = '';
    else $('otherTeam').focus();
  });

  $('busNo').addEventListener('input', updateBusCount);
  $('busNo').addEventListener('change', () => {
    if (connected) refreshBusCount().catch(error => setStatus(error.message, true));
  });

  moneyIds.forEach(id => {
    $(id).addEventListener('input', updatePaymentTotal);
    $(id).addEventListener('blur', () => formatPaymentInput($(id)));
  });
  $('studentId').addEventListener('keydown', event => {
    if (event.key === 'Enter') { event.preventDefault(); runTask(searchStudent); }
  });
  $('themeBtn').addEventListener('click', () => {
    document.documentElement.classList.toggle('dark');
    $('themeBtn').textContent = document.documentElement.classList.contains('dark') ? '☀ LIGHT' : '☾ DARK';
  });
  document.querySelectorAll('input,select,textarea').forEach(element => {
    if (element.id !== 'studentId') element.addEventListener('input', () => {
      if (masterStudent && recordMode === 'existing') $('saveBtn').textContent = 'UPDATE';
    });
  });
})();
