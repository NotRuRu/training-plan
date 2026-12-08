// Popups that every screen uses: a form (with Save / Delete / Cancel),
// a list of actions, and the plain popup frame they are built from.

import { escapeHtml, parseDecimal } from './utils.js';

/**
 * Opens a popup. `position` is 'center' (dialogs: forms, summaries, alerts) or
 * 'bottom' (a list of options, which is easier to reach with a thumb).
 * Returns { backdrop, close }. Give `backdrop.onclick` your own click handling.
 */
export function createModal(innerHtml, { tagName = 'div', sheetClass = '', position = 'center' } = {}) {
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop' + (position === 'bottom' ? ' modal-bottom' : '');
  backdrop.innerHTML = `<${tagName} class="sheet ${sheetClass}">${innerHtml}</${tagName}>`;
  document.body.appendChild(backdrop);

  // A centered popup should stay centered in what you can SEE. When the on-screen keyboard
  // opens, the visible area shrinks, so follow it (otherwise the Save button can hide behind the keys).
  const viewport = window.visualViewport;
  let stopFollowing = () => {};
  if (position === 'center' && viewport) {
    const fit = () => {
      backdrop.style.top = viewport.offsetTop + 'px';
      backdrop.style.height = viewport.height + 'px';
    };
    fit();
    viewport.addEventListener('resize', fit);
    viewport.addEventListener('scroll', fit);
    stopFollowing = () => {
      viewport.removeEventListener('resize', fit);
      viewport.removeEventListener('scroll', fit);
    };
  }

  return {
    backdrop,
    close: () => {
      stopFollowing();
      backdrop.remove();
    },
  };
}

/** True when the click was on the dark background or on a button marked data-action="close". */
export function isCloseClick(event, backdrop) {
  return event.target === backdrop || Boolean(event.target.closest('[data-action="close"]'));
}

function renderField(field) {
  const name = escapeHtml(field.name);
  let control;

  if (field.type === 'select') {
    const options = field.options.map(option =>
      `<option ${option == field.value ? 'selected' : ''}>${escapeHtml(option)}</option>`).join('');
    control = `<select name="${name}">${options}</select>`;
  } else if (field.type === 'textarea') {
    control = `<textarea name="${name}" rows="5">${escapeHtml(field.value)}</textarea>`;
  } else {
    // 'decimal' is a text box with the decimal keypad, so a comma can be typed (type="number" refuses it on many phones)
    const numberAttributes = field.type === 'number' ? 'step="any" inputmode="decimal"'
      : field.type === 'decimal' ? 'inputmode="decimal" autocomplete="off"' : '';
    const inputType = field.type === 'decimal' ? 'text' : (field.type || 'text');
    control = `<input name="${name}" type="${inputType}" ${numberAttributes} value="${escapeHtml(field.value)}">`;
  }
  return `<label>${escapeHtml(field.label)}${control}</label>`;
}

/**
 * A form popup.
 *   fields:   [{ name, label, type: 'text' | 'number' | 'decimal' | 'select' | 'textarea', value, options, decimalMark }]
 *             'decimal' accepts a comma or a period; `decimalMark` (',' or '.') is the one that means cents for this person
 *   onSave:   called with an object of the typed values, keyed by field name
 *   onDelete: optional. Adds a Delete button (with a confirmation).
 */
export function showForm({ title, fields, onSave, onDelete }) {
  const { backdrop, close } = createModal(`
    <h2>${escapeHtml(title)}</h2>
    ${fields.map(renderField).join('')}
    <button class="button-primary">Save</button>
    ${onDelete ? '<button type="button" class="button-secondary button-danger" data-action="delete">Delete</button>' : ''}
    <button type="button" class="button-secondary" data-action="close">Cancel</button>`,
  { tagName: 'form' });

  backdrop.onclick = event => {
    if (isCloseClick(event, backdrop)) close();
    if (event.target.dataset.action === 'delete' && confirm('Delete this?')) {
      close();
      onDelete();
    }
  };

  backdrop.querySelector('form').onsubmit = event => {
    event.preventDefault();
    const values = {};
    fields.forEach(field => {
      const text = backdrop.querySelector(`[name="${field.name}"]`).value;
      if (field.type === 'number') values[field.name] = parseFloat(text) || 0;
      else if (field.type === 'decimal') values[field.name] = parseDecimal(text, field.decimalMark);
      else values[field.name] = text.trim();
    });
    close();
    onSave(values);
  };

  const firstInput = backdrop.querySelector('input');
  if (firstInput && !firstInput.value) firstInput.focus();
}

/**
 * A popup with a list of buttons.
 *   actions: [{ label, run, danger }]
 */
export function showActionSheet(title, actions) {
  const buttons = actions.map((action, index) =>
    `<button class="button-secondary ${action.danger ? 'button-danger' : ''}" data-index="${index}">${escapeHtml(action.label)}</button>`);

  const { backdrop, close } = createModal(`
    <h2>${escapeHtml(title)}</h2>
    ${buttons.join('')}
    <button class="button-secondary" data-action="close">Cancel</button>`,
  { position: 'bottom' });

  backdrop.onclick = event => {
    if (isCloseClick(event, backdrop)) return close();
    const button = event.target.closest('[data-index]');
    if (button) {
      close();
      actions[Number(button.dataset.index)].run();
    }
  };
}

/* ----- "Could not save" warning ----- */

let saveWarningHiddenUntil = 0;

/** A red banner at the top. Tap it to hide it for five minutes (so it does not nag on every tap). */
export function showSaveWarning() {
  if (Date.now() < saveWarningHiddenUntil || document.querySelector('.save-warning')) return;

  const banner = document.createElement('button');
  banner.className = 'save-warning';
  banner.textContent = "Your latest changes couldn't be saved. The phone's storage may be full. Export a backup from Progress. Tap to hide.";
  banner.onclick = () => {
    saveWarningHiddenUntil = Date.now() + 5 * 60 * 1000;
    banner.remove();
  };
  document.body.appendChild(banner);
}
