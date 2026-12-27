// Pembantu halaman yang dikongsi: cari elemen, tapis teks untuk HTML, mesej ringkas.
export const $ = id => document.getElementById(id);
export const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const isTyping = () => /INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName);
export const presenting = () => document.body.classList.contains('show');

let timer;
export function say(text, ms = 3200) {
  const e = $('toast');
  e.textContent = text;
  if (document.querySelector('dialog[open]')) { // mesej biasa akan tersorok di belakang dialog
    e.popover = 'manual';
    if (e.showPopover && !e.matches(':popover-open')) e.showPopover();
  } else e.removeAttribute('popover');
  e.classList.add('on');
  clearTimeout(timer);
  timer = setTimeout(() => e.classList.remove('on'), ms);
}

// Panel bawah pada skrin kecil: 'cat', 'props' atau null untuk tutup.
export const openSheet = id => ['cat', 'props'].forEach(k => $(k).classList.toggle('open', k === id));
export const toggleSheet = id => openSheet($(id).classList.contains('open') ? null : id);
