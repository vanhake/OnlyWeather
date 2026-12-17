/**
 * Einstellungsseite: öffnet sich über das Zahnrad oben. Sie trägt sich in den Browserverlauf ein,
 * damit die Zurück-Taste (auch die von Android) sie schließt.
 */
export function setupSettingsPage(onOpen: () => void): void {
  const page = document.querySelector<HTMLElement>('#settings');
  const open = document.querySelector<HTMLButtonElement>('#open-settings');
  const back = document.querySelector<HTMLButtonElement>('#settings-back');
  if (!page || !open || !back) return;
  open.hidden = false;

  const hide = () => {
    page.hidden = true;
    document.body.classList.remove('settings-open');
    open.focus();
  };

  open.addEventListener('click', () => {
    onOpen();
    page.hidden = false;
    document.body.classList.add('settings-open');
    history.pushState({ settings: true }, '');
    back.focus();
  });
  back.addEventListener('click', () => history.back());
  window.addEventListener('popstate', () => {
    if (!page.hidden) hide();
  });
  page.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') history.back();
  });
}
