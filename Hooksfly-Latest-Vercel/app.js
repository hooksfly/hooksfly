'use strict';

const contactDialog = document.getElementById('enquiry');
const dialogTriggers = new WeakMap();

function openDialog(dialog) {
  if (!dialog) return;
  let trigger = document.activeElement;
  const previousDialog = trigger?.closest?.('dialog');
  if (previousDialog) trigger = dialogTriggers.get(previousDialog) || trigger;
  document.querySelectorAll('dialog[open]').forEach(open => {
    if (open !== dialog) open.close();
  });
  dialogTriggers.set(dialog, trigger);
  if (!dialog.open) dialog.showModal();
}

document.querySelectorAll('[data-enquire]').forEach(button => {
  button.addEventListener('click', () => openDialog(contactDialog));
});

document.querySelectorAll('dialog').forEach(dialog => {
  dialog.querySelector('.close')?.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right ||
        event.clientY < bounds.top || event.clientY > bounds.bottom) {
      dialog.close();
    }
  });
  dialog.addEventListener('close', () => {
    const trigger = dialogTriggers.get(dialog);
    // Closing About while opening Contact should not move focus out of Contact.
    if (!document.querySelector('dialog[open]')) trigger?.focus();
  });
});

document.getElementById('privacyButton')?.addEventListener('click', () => {
  openDialog(document.getElementById('privacy'));
});
document.getElementById('aboutButton')?.addEventListener('click', () => {
  openDialog(document.getElementById('about'));
});

const year = document.getElementById('year');
if (year) year.textContent = new Date().getFullYear();
