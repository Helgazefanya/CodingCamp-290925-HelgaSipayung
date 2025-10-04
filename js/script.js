(() => {
  // Elemen
  const form = document.getElementById('todo-form');
  const textInput = document.getElementById('todo-text');
  const dateInput = document.getElementById('todo-date');
  const errorText = document.getElementById('error-text');
  const errorDate = document.getElementById('error-date');
  const addBtn = document.getElementById('add-btn');
  const clearFormBtn = document.getElementById('clear-form');

  const filterText = document.getElementById('filter-text');
  const filterDate = document.getElementById('filter-date');
  const clearFilterBtn = document.getElementById('clear-filter');
  const statusButtons = document.querySelectorAll('.status-btn');

  const todoListEl = document.getElementById('todo-list');
  const emptyMessage = document.getElementById('empty-message');
  const clearAllBtn = document.getElementById('clear-all');
  const clearCompletedBtn = document.getElementById('clear-completed');

  const STORAGE_KEY = 'todo_app_items_v2';

  // State
  let items = loadItems();
  let filterState = { text: '', date: '', status: 'all' };
  let dragSrcIndex = null;

  // Set default date to today if empty
  function setTodayIfEmpty() {
    if (!dateInput.value) {
      const today = new Date();
      dateInput.value = today.toISOString().slice(0, 10);
    }
  }
  setTodayIfEmpty();

  // Event listeners
  form.addEventListener('submit', onSubmit);
  clearFormBtn.addEventListener('click', onClearForm);

  filterText.addEventListener('input', (e) => {
    filterState.text = e.target.value.trim().toLowerCase();
    renderList();
  });

  filterDate.addEventListener('change', (e) => {
    filterState.date = e.target.value;
    renderList();
  });

  clearFilterBtn.addEventListener('click', () => {
    filterText.value = '';
    filterDate.value = '';
    filterState = { text: '', date: '', status: filterState.status };
    renderList();
  });

  statusButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      statusButtons.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      filterState.status = btn.dataset.status;
      renderList();
    });
  });

  clearAllBtn.addEventListener('click', () => {
    if (!confirm('Yakin ingin menghapus semua tugas?')) return;
    items = [];
    saveItems();
    renderList();
  });

  clearCompletedBtn.addEventListener('click', () => {
    if (!confirm('Hapus semua tugas yang sudah selesai?')) return;
    items = items.filter(i => !i.completed);
    saveItems();
    renderList();
  });

  // Submit (tambah)
  function onSubmit(e) {
    e.preventDefault();
    clearErrors();

    const text = textInput.value.trim();
    const date = dateInput.value;

    let valid = true;
    if (!text) {
      errorText.textContent = 'Kolom tugas tidak boleh kosong';
      valid = false;
    } else if (text.length > 200) {
      errorText.textContent = 'Tugas terlalu panjang (maks 200 karakter)';
      valid = false;
    }

    // duplicate title check (case-insensitive)
    const duplicate = items.some(i => i.text.toLowerCase() === text.toLowerCase());
    if (duplicate) {
      errorText.textContent = 'Sudah ada tugas dengan judul yang sama';
      valid = false;
    }

    if (!date) {
      errorDate.textContent = 'Tanggal harus dipilih';
      valid = false;
    } else {
      const d = new Date(date + 'T00:00:00');
      if (Number.isNaN(d.getTime())) {
        errorDate.textContent = 'Format tanggal tidak valid';
        valid = false;
      }
    }

    if (!valid) return;

    const newItem = {
      id: generateId(),
      text,
      date,
      completed: false,
      createdAt: new Date().toISOString()
    };

    // push di depan (tampil paling atas)
    items.unshift(newItem);
    saveItems();
    renderList();
    form.reset();
    setTodayIfEmpty();
    textInput.focus();
  }

  function onClearForm() {
    form.reset();
    clearErrors();
    setTodayIfEmpty();
    textInput.focus();
  }

  function clearErrors() {
    errorText.textContent = '';
    errorDate.textContent = '';
  }

  // Render list with filters and search
  function renderList() {
    // apply status filter
    let filtered = items.filter(i => {
      if (filterState.status === 'completed') return i.completed;
      if (filterState.status === 'active') return !i.completed;
      return true;
    });

    // apply date filter
    if (filterState.date) {
      filtered = filtered.filter(i => i.date === filterState.date);
    }

    // apply text search (within current filtered status & date)
    if (filterState.text) {
      filtered = filtered.filter(i => i.text.toLowerCase().includes(filterState.text));
    }

    // Clear UI
    todoListEl.innerHTML = '';

    if (filtered.length === 0) {
      emptyMessage.style.display = 'block';
      return;
    }
    emptyMessage.style.display = 'none';

    // create items as DOM nodes (preserve order from items array but only show filtered ones)
    filtered.forEach((item, displayIndex) => {
      const li = document.createElement('li');
      li.className = 'todo-item';
      li.setAttribute('draggable', 'true');
      li.dataset.id = item.id;

      // drag events
      li.addEventListener('dragstart', (e) => {
        li.classList.add('dragging');
        dragSrcIndex = items.findIndex(it => it.id === item.id);
        e.dataTransfer.effectAllowed = 'move';
      });
      li.addEventListener('dragend', () => {
        li.classList.remove('dragging');
        dragSrcIndex = null;
      });

      li.addEventListener('dragover', (e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
      });

      li.addEventListener('drop', (e) => {
        e.preventDefault();
        const targetId = li.dataset.id;
        const targetIndex = items.findIndex(it => it.id === targetId);
        if (dragSrcIndex === null || targetIndex === -1) return;
        // move element from dragSrcIndex to targetIndex
        moveItemInArray(items, dragSrcIndex, targetIndex);
        saveItems();
        renderList();
      });

      // left: checkbox + info
      const left = document.createElement('div');
      left.className = 'todo-left';

      const check = document.createElement('button');
      check.className = 'check' + (item.completed ? ' checked' : '');
      check.setAttribute('aria-label', item.completed ? 'Tandai belum selesai' : 'Tandai selesai');
      const chkInput = document.createElement('input');
      chkInput.type = 'checkbox';
      chkInput.checked = !!item.completed;
      const tick = document.createElement('span');
      tick.className = 'tick';
      tick.textContent = '✓';
      if (item.completed) tick.style.display = 'inline';
      check.appendChild(chkInput);
      check.appendChild(tick);

      check.addEventListener('click', () => {
        item.completed = !item.completed;
        saveItems();
        renderList();
      });

      const info = document.createElement('div');
      info.className = 'todo-info';

      const txt = document.createElement('div');
      txt.className = 'todo-text' + (item.completed ? ' completed' : '');
      txt.textContent = item.text;
      txt.title = item.text;

      const dt = document.createElement('div');
      dt.className = 'todo-date';
      dt.textContent = formatDateReadable(item.date);

      info.appendChild(txt);
      info.appendChild(dt);

      left.appendChild(check);
      left.appendChild(info);

      // actions: drag handle, edit, copy, delete
      const actions = document.createElement('div');
      actions.className = 'item-actions';

      const dragHandle = document.createElement('div');
      dragHandle.className = 'drag-handle';
      dragHandle.title = 'Seret untuk mengubah urutan';
      dragHandle.textContent = '≡';
      dragHandle.setAttribute('aria-hidden', 'true');

      // edit button
      const editBtn = document.createElement('button');
      editBtn.className = 'icon-btn';
      editBtn.textContent = 'Ubah';
      editBtn.addEventListener('click', () => {
        openInlineEditor(li, item);
      });

      // copy button
      const copyBtn = document.createElement('button');
      copyBtn.className = 'icon-btn';
      copyBtn.textContent = 'Salin';
      copyBtn.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(`${item.text} - ${item.date}`);
          const prev = copyBtn.textContent;
          copyBtn.textContent = 'Disalin';
          setTimeout(() => (copyBtn.textContent = prev), 1100);
        } catch {
          alert('Tidak dapat menyalin ke clipboard');
        }
      });

      // delete button
      const delBtn = document.createElement('button');
      delBtn.className = 'icon-btn';
      delBtn.textContent = 'Hapus';
      delBtn.addEventListener('click', () => {
        if (!confirm('Hapus tugas ini?')) return;
        items = items.filter(it => it.id !== item.id);
        saveItems();
        renderList();
      });

      actions.appendChild(dragHandle);
      actions.appendChild(editBtn);
      actions.appendChild(copyBtn);
      actions.appendChild(delBtn);

      li.appendChild(left);
      li.appendChild(actions);
      todoListEl.appendChild(li);
    });

    // After rendering, attach row-level dragover listeners to enable dropping between items
    // (Handled per-li drop above for simplicity)
  }

  // Inline editor: replace content of li with inputs then save/cancel
  function openInlineEditor(li, item) {
    // build editor nodes
    li.innerHTML = ''; // clear
    const editorLeft = document.createElement('div');
    editorLeft.className = 'todo-left';

    const dummyCheck = document.createElement('div');
    dummyCheck.style.width = '20px';

    const editorInfo = document.createElement('div');
    editorInfo.style.display = 'flex';
    editorInfo.style.flexDirection = 'column';
    editorInfo.style.gap = '6px';
    editorInfo.style.flex = '1';

    const inputText = document.createElement('input');
    inputText.type = 'text';
    inputText.value = item.text;
    inputText.style.padding = '8px';
    inputText.style.borderRadius = '8px';
    inputText.style.border = '1px solid #e6eef8';

    const inputDate = document.createElement('input');
    inputDate.type = 'date';
    inputDate.value = item.date;
    inputDate.style.padding = '8px';
    inputDate.style.borderRadius = '8px';
    inputDate.style.border = '1px solid #e6eef8';
    inputDate.style.width = '180px';

    editorInfo.appendChild(inputText);
    editorInfo.appendChild(inputDate);

    editorLeft.appendChild(dummyCheck);
    editorLeft.appendChild(editorInfo);

    const editorActions = document.createElement('div');
    editorActions.className = 'item-actions';

    const saveBtn = document.createElement('button');
    saveBtn.className = 'icon-btn';
    saveBtn.textContent = 'Simpan';

    const cancelBtn = document.createElement('button');
    cancelBtn.className = 'icon-btn';
    cancelBtn.textContent = 'Batal';

    editorActions.appendChild(saveBtn);
    editorActions.appendChild(cancelBtn);

    li.appendChild(editorLeft);
    li.appendChild(editorActions);

    inputText.focus();
    inputText.select();

    saveBtn.addEventListener('click', () => {
      const newText = inputText.value.trim();
      const newDate = inputDate.value;
      if (!newText) return alert('Judul tidak boleh kosong');
      if (!newDate) return alert('Tanggal harus dipilih');

      // duplicate check excluding current item
      const duplicate = items.some(i => i.id !== item.id && i.text.toLowerCase() === newText.toLowerCase());
      if (duplicate) return alert('Sudah ada tugas dengan judul yang sama');

      // apply changes
      item.text = newText;
      item.date = newDate;
      saveItems();
      renderList();
    });

    cancelBtn.addEventListener('click', () => {
      renderList();
    });
  }

  // Util: move element in array
  function moveItemInArray(arr, fromIndex, toIndex) {
    if (fromIndex === toIndex) return;
    const element = arr.splice(fromIndex, 1)[0];
    arr.splice(toIndex, 0, element);
  }

  // Date formatting
  function formatDateReadable(isoDate) {
    try {
      const d = new Date(isoDate + 'T00:00:00');
      const options = { day: 'numeric', month: 'short', year: 'numeric' };
      return d.toLocaleDateString('id-ID', options);
    } catch {
      return isoDate;
    }
  }

  // Save / load
  function saveItems() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch (err) {
      console.error('Gagal menyimpan ke localStorage', err);
    }
  }
  function loadItems() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed;
    } catch (err) {
      console.error('Gagal membaca dari storage', err);
      return [];
    }
  }

  // ID util
  function generateId() {
    return 'id-' + Math.random().toString(36).slice(2, 9) + '-' + Date.now().toString(36);
  }

  // initialize
  renderList();

  // expose for debugging
  window._todoApp = {
    get items() { return items; },
    save() { saveItems(); },
    clear() { items = []; saveItems(); renderList(); }
  };
})();
