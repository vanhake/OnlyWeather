/**
 * Einstellungsseite: öffnet sich über das Zahnrad oben. Sie trägt sich in den Browserverlauf ein,
 * damit die Zurück-Taste (auch die von Android) sie schließt.
 *
 * @param onOpen wird vor jedem Öffnen aufgerufen, z. B. um die Ortsliste neu zu zeichnen
 * @returns Funktion, die die Seite öffnet und optional zu einem Abschnitt springt (CSS-Selektor)
 */
export function setupSettingsPage(onOpen: () => void): (target?: string) => void {
  const page = document.querySelector<HTMLElement>('#settings');
  const open = document.querySelector<HTMLButtonElement>('#open-settings');
  const back = document.querySelector<HTMLButtonElement>('#settings-back');
  if (!page || !open || !back) return () => {};
  let opener: HTMLElement | null = null;

  const hide = () => {
    page.hidden = true;
    document.body.classList.remove('settings-open');
    (opener ?? open).focus();
  };

  const show = (target?: string) => {
    onOpen();
    opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (page.hidden) {
      page.hidden = false;
      document.body.classList.add('settings-open');
      history.pushState({ settings: true }, '');
    }
    const section = target ? page.querySelector<HTMLElement>(target) : null;
    if (section) section.scrollIntoView({ block: 'start' });
    else page.scrollTop = 0;
    back.focus({ preventScroll: true });
  };

  open.addEventListener('click', () => show());
  back.addEventListener('click', () => history.back());
  window.addEventListener('popstate', () => {
    if (!page.hidden) hide();
  });
  page.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') history.back();
  });
  return show;
}
