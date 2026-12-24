const $ = (id) => document.getElementById(id);
let token = '';
let items = [];
let editId = null;

const AVAIL_LABELS = {
  in_stock: 'В наявності',
  reserved: 'Зарезервовано',
  out_of_stock: 'Немає в наявності'
};

const message = (text) => {
  $('message').textContent = text;
};

function logout() {
  token = '';
  items = [];
  editId = null;
  $('kit-form').reset();
  $('form-title').textContent = 'Додати набір';
  $('items').replaceChildren();
  $('cabinet').hidden = true;
  $('logout').hidden = true;
  $('login').hidden = false;
}

async function api(path, method = 'GET', body) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body) headers['Content-Type'] = 'application/json';

  const r = await fetch('/api' + path, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  });

  if (r.status === 401 && token) logout();
  if (!r.ok) {
    const err = await r.json().catch(() => ({}));
    throw new Error(err.error || `HTTP ${r.status}`);
  }
  return r.status === 204 ? null : r.json();
}

const formValues = (form) => Object.fromEntries(new FormData(form));

async function refresh() {
  items = await api('/kits');
  renderStats();
  render();
}

const safe = (fn) => async (e) => {
  e.preventDefault();
  try {
    await fn(e);
  } catch (err) {
    message(err.message);
  }
};

$('register').onclick = safe(async () => {
  if (!$('login').reportValidity()) return;
  await api('/auth/register', 'POST', formValues($('login')));
  message('Реєстрація успішна. Тепер увійдіть.');
});

$('login').onsubmit = safe(async () => {
  const res = await api('/auth/login', 'POST', formValues($('login')));
  token = res.token;
  $('login').reset();
  $('login').hidden = true;
  $('cabinet').hidden = false;
  $('logout').hidden = false;
  message('Вхід виконано успішно');
  await refresh();
});

$('logout').onclick = () => {
  logout();
  message('Ви вийшли з кабінету');
};

$('cancel').onclick = () => {
  editId = null;
  $('kit-form').reset();
  $('form-title').textContent = 'Додати набір';
};

$('kit-form').onsubmit = safe(async () => {
  const data = formValues($('kit-form'));
  data.quantity = Number(data.quantity);
  await api(editId ? `/kits/${editId}` : '/kits', editId ? 'PATCH' : 'POST', data);
  editId = null;
  $('kit-form').reset();
  $('form-title').textContent = 'Додати набір';
  await refresh();
  message('Запис збережено');
});

function renderStats() {
  const totalUnits = items.reduce((sum, x) => sum + x.quantity, 0);
  const inStockCount = items.filter((x) => x.availability === 'in_stock').length;
  $('stats').replaceChildren();

  for (const [val, label] of [
    [items.length, 'Усього позицій'],
    [inStockCount, 'В наявності'],
    [totalUnits, 'Одиниць на складі']
  ]) {
    const box = document.createElement('div');
    box.className = 'stat-box';
    const strong = document.createElement('strong');
    strong.textContent = String(val);
    const span = document.createElement('span');
    span.textContent = label;
    box.append(strong, span);
    $('stats').append(box);
  }
}

function render() {
  const q = $('search').value.trim().toLowerCase();
  const avail = $('filter').value;
  $('items').replaceChildren();

  const filtered = items.filter(
    (x) =>
      (x.name.toLowerCase().includes(q) || x.platform.toLowerCase().includes(q)) &&
      (!avail || x.availability === avail)
  );

  for (const item of filtered) {
    const li = document.createElement('li');
    li.className = 'kit-item';

    const info = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = item.name;
    const meta = document.createElement('span');
    meta.className = 'kit-meta';
    meta.textContent = `${item.platform} · ${item.quantity} шт. · `;
    const badge = document.createElement('span');
    badge.className = 'badge';
    badge.textContent = AVAIL_LABELS[item.availability] || item.availability;
    meta.append(badge);
    info.append(title, meta);

    const btns = document.createElement('div');
    btns.className = 'item-btns';

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'btn-outline';
    editBtn.textContent = 'Редагувати';
    editBtn.onclick = () => {
      editId = item.id;
      $('form-title').textContent = 'Редагувати набір';
      $('kit-form').elements.name.value = item.name;
      $('kit-form').elements.platform.value = item.platform;
      $('kit-form').elements.quantity.value = item.quantity;
      $('kit-form').elements.availability.value = item.availability;
    };

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn-outline';
    delBtn.textContent = 'Видалити';
    delBtn.onclick = safe(async () => {
      if (!confirm(`Видалити набір «${item.name}»?`)) return;
      await api(`/kits/${item.id}`, 'DELETE');
      if (editId === item.id) {
        editId = null;
        $('kit-form').reset();
        $('form-title').textContent = 'Додати набір';
      }
      await refresh();
      message('Набір видалено');
    });

    btns.append(editBtn, delBtn);
    li.append(info, btns);
    $('items').append(li);
  }
}

$('search').oninput = render;
$('filter').onchange = render;
