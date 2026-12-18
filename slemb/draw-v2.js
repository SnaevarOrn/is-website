(() => {
  'use strict';
  if (!window.slemb) return;
  const {int, shuffle, copy, announce, reducedMotion} = window.slemb;
  const el = (tag, text, className) => {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  };
  const fmt = new Intl.NumberFormat('is-IS');
  const pct = new Intl.NumberFormat('is-IS', {style:'percent', maximumFractionDigits:2});
  const chips = values => {
    const list = el('div', undefined, 'chips');
    for (const value of values) list.append(el('span', String(value), 'chip'));
    return list;
  };

  function setup(id, run) {
    const form = document.getElementById(id);
    if (!form) return;
    const mode = form.closest('.mode');
    const result = mode.querySelector('.result');
    const copyBtn = form.querySelector('[data-copy]');
    const history = mode.querySelector('[data-history]');
    const copyStatus = el('p', '', 'muted');
    copyStatus.setAttribute('role', 'status');
    copyStatus.setAttribute('data-draw-copy-status', '');
    result.after(copyStatus);
    let copyText = '';
    function invalidate() {
      copyText = '';
      copyBtn.disabled = true;
      copyStatus.textContent = '';
    }
    form.addEventListener('input', invalidate);
    copyBtn.addEventListener('click', () => { if (copyText) copy(copyText, copyStatus); });
    const set = (text, detail, historyText = text) => {
      announce(result, '');
      result.classList.remove('pop');
      result.append(el('strong', text));
      if (detail) result.append(detail);
      if (!reducedMotion()) {
        void result.offsetWidth;
        result.classList.add('pop');
      }
      copyText = historyText;
      copyBtn.disabled = false;
      copyStatus.textContent = '';
      if (history) {
        const historyList = history.querySelector('ol');
        const summary = historyText.length > 250 ? historyText.slice(0, 249) + '…' : historyText;
        historyList.prepend(el('li', summary));
        if (historyList.children.length > 6) historyList.lastElementChild.remove();
        history.hidden = false;
      }
    };
    const error = message => {
      announce(result, message);
      result.classList.remove('pop');
      invalidate();
    };
    form.addEventListener('submit', event => {
      event.preventDefault();
      run(form.elements, set, error);
    });
    return {form, mode, error};
  }

  setup('draw-numbers', (input, set, error) => {
    const min = input.min.valueAsNumber;
    const max = input.max.valueAsNumber;
    const count = input.count.valueAsNumber;
    const span = max - min + 1;
    if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max) || min > max)
      return error('Sláðu inn heiltölur þar sem „Frá“ er ekki hærra en „Til“.');
    if (span > 0x100000000 || !Number.isInteger(count) || count < 1 || count > 100)
      return error('Dragðu 1 til 100 tölur úr bili með mest 4.294.967.296 gildum.');
    if (!input.repeat.checked && count > span)
      return error('Það eru ekki nógu margar ólíkar tölur í bilinu. Stækkaðu bilið eða leyfðu endurtekningu.');
    const values = [];
    if (input.repeat.checked) {
      for (let i = 0; i < count; i++) values.push(int(min, max));
    } else {
      // Sample a virtual array using a partial Fisher–Yates shuffle.
      const swaps = new Map();
      for (let i = 0; i < count; i++) {
        const j = int(i, span - 1);
        const chosen = swaps.get(j) ?? j;
        swaps.set(j, swaps.get(i) ?? i);
        swaps.delete(i);
        values.push(min + chosen);
      }
    }
    if (input.sort.checked) values.sort((a, b) => a - b);
    set(count === 1 ? fmt.format(values[0]) : fmt.format(count) + ' dregnar tölur',
      count === 1 ? null : chips(values.map(v => fmt.format(v))), values.join(', '));
  });

  function weights(value) {
    const lines = value.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    if (lines.length < 2 || lines.length > 100) return 'Settu inn 2 til 100 valkosti.';
    const options = [];
    for (let i = 0; i < lines.length; i++) {
      const match = lines[i].match(/^(.+?)\s*\|\s*(\d+(?:[.,]\d{1,6})?|[.,]\d{1,6})$/u);
      const weight = match ? Number(match[2].replace(',', '.')) : NaN;
      if (!match || !match[1].trim() || !(weight > 0 && weight <= 1e6))
        return 'Færsla ' + (i + 1) + ': Notaðu „valkostur | vægi“ þar sem vægi er á bilinu 0,000001 til 1.000.000.';
      options.push({name: match[1].trim(), weight: Math.round(weight * 1e6)});
    }
    return options;
  }
  const weighted = setup('draw-weighted', (input, set, error) => {
    const options = weights(input.entries.value);
    if (typeof options === 'string') return error(options);
    const total = options.reduce((sum, option) => sum + option.weight, 0);
    // For totals above one uint32, combine two independently sampled chunks.
    const limit = 0x20000000000000;
    const cut = limit - (limit % total);
    let token;
    do { token = int(0, 0x1fffff) * 0x100000000 + int(0, 0xffffffff); } while (token >= cut);
    let ticket = token % total;
    for (const option of options) {
      if (ticket < option.weight) {
        const chance = option.weight / total;
        set(option.name, el('p', (chance < 0.0001 ? 'Minna en 0,01%' : pct.format(chance)) + ' líkur'));
        return;
      }
      ticket -= option.weight;
    }
  });
  if (weighted) {
    const {form, mode, error} = weighted;
    const chances = mode.querySelector('[data-chances]');
    const odds = form.querySelector('[data-odds]');
    odds.setAttribute('aria-expanded','false');
    function hideOdds() {
      chances.hidden = true;
      chances.replaceChildren();
      odds.textContent = 'Sjá líkur';
      odds.setAttribute('aria-expanded','false');
    }
    form.elements.entries.addEventListener('input', hideOdds);
    odds.addEventListener('click', () => {
      if (!chances.hidden) return hideOdds();
      const options = weights(form.elements.entries.value);
      if (typeof options === 'string') return error(options);
      const total = options.reduce((sum, option) => sum + option.weight, 0);
      for (const {name, weight} of options) {
        const chance = weight / total;
        chances.append(el('li', name + ': ' + (chance < 0.0001 ? '< 0,01%' : pct.format(chance)), 'chip'));
      }
      chances.hidden = false;
      odds.textContent = 'Fela líkur';
      odds.setAttribute('aria-expanded','true');
    });
  }

  const namesFrom = value => value.split(/\r?\n/).map(name => name.trim()).filter(Boolean);
  const names = setup('draw-names', (input, set, error) => {
    const entries = namesFrom(input.entries.value);
    const n = input.count.valueAsNumber;
    const teams = input.action.value === 'teams';
    const repeats = !teams && input.repeat.checked;
    if (!entries.length) return error('Settu að minnsta kosti eitt nafn á listann.');
    if (entries.length > 400) return error('Listinn má innihalda að hámarki 400 nöfn.');
    if (!Number.isInteger(n) || n < (teams ? 2 : 1) || n > 100 || (!repeats && n > entries.length))
      return error(teams ? 'Veldu að minnsta kosti tvö lið og ekki fleiri lið en nöfn.' : 'Veldu fjölda á bilinu 1 til 100 og ekki fleiri en eru á listanum.');
    if (!teams) {
      const picked = repeats ? Array.from({length:n}, () => entries[int(0, entries.length - 1)]) : shuffle(entries).slice(0,n);
      set(n === 1 ? picked[0] : n + ' nöfn dregin', n === 1 ? null : chips(picked), picked.join('\n'));
      return;
    }
    const mixed = shuffle(entries);
    const list = el('ol');
    const groups = Array.from({length:n}, () => []);
    mixed.forEach((name, i) => groups[i % n].push(name));
    const label = groups.map((group,i) => 'Lið ' + (i + 1) + ': ' + group.join(', '));
    for (const group of label) list.append(el('li', group));
    set(n + ' lið', list, label.join('\n'));
  });
  if (names) {
    const {form} = names;
    const {action, count, entries, repeat} = form.elements;
    const counter = form.querySelector('[data-count]');
    const updateCount = () => { counter.textContent = namesFrom(entries.value).length + ' nöfn. Hver lína er ein færsla.'; };
    entries.addEventListener('input', updateCount);
    action.addEventListener('change', () => {
      const teams = action.value === 'teams';
      form.querySelector('[data-quantity]').textContent = teams ? 'Fjöldi liða' : 'Fjöldi nafna';
      form.querySelector('.primary').textContent = teams ? 'Skipta í lið' : 'Draga nöfn';
      count.min = teams ? '2' : '1';
      form.querySelector('[data-name-repeat]').hidden = teams;
      repeat.disabled = teams;
      if (teams && count.valueAsNumber < 2) count.value = '2';
    });
    updateCount();
  }

  const dice = setup('draw-dice', (input, set, error) => {
    const expression = input.expression.value.trim();
    const match = expression.match(/^(\d{0,2})\s*[dD]\s*(\d{1,4})(?:\s*([+−-])\s*(\d{1,4}))?$/u);
    const count = match ? Number(match[1] || '1') : 0;
    const sides = match ? Number(match[2]) : 0;
    if (!match || count < 1 || count > 50 || sides < 2 || sides > 1000)
      return error('Prófaðu formúluna „2d20+3“. Þú getur kastað 1–50 teningum með 2–1.000 hliðar hver.');
    const mod = match[3] ? Number(match[4]) * (match[3] === '+' ? 1 : -1) : 0;
    const rolls = Array.from({length:count}, () => int(1, sides));
    const total = rolls.reduce((sum, roll) => sum + roll, mod);
    const modifier = mod ? ' ' + (mod > 0 ? '+ ' : '− ') + fmt.format(Math.abs(mod)) : '';
    set(fmt.format(total) + ' samtals', chips(rolls.map(v => fmt.format(v)).concat(modifier ? [modifier.trim()] : [])),
      expression + ': ' + rolls.join(' + ') + modifier + ' = ' + total);
  });
  if (dice) {
    for (const button of dice.form.querySelectorAll('[data-dice]')) button.addEventListener('click', () => {
      dice.form.elements.expression.value = button.dataset.dice;
      dice.form.requestSubmit();
    });
  }
})();