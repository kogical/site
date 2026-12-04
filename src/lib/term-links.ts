/**
 * Delegated touch + Escape handler for inline <TermLink> glossary tooltips.
 * Bundled into the existing SolidJS island so there are no extra <script> tags
 * and <TermLink> itself stays 100% static HTML.
 */
export function initTermLinks(): () => void {
  const isTouchLike = () => window.matchMedia('(hover: none), (pointer: coarse)').matches;

  const closeAll = (except?: Element | null) => {
    document.querySelectorAll<HTMLElement>('[data-term-wrap][data-open]').forEach((el) => {
      if (el !== except) {
        el.removeAttribute('data-open');
        const card = el.querySelector<HTMLElement>('[data-term-card]');
        if (card) card.style.removeProperty('--term-shift');
      }
    });
  };

  const clampCard = (wrap: Element) => {
    const card = wrap.querySelector<HTMLElement>('[data-term-card]');
    if (!card) return;
    card.style.setProperty('--term-shift', '0px');
    const rect = card.getBoundingClientRect();
    const pad = 16;
    if (rect.left < pad) {
      card.style.setProperty('--term-shift', `${Math.ceil(pad - rect.left)}px`);
    } else if (rect.right > window.innerWidth - pad) {
      card.style.setProperty('--term-shift', `${Math.floor(window.innerWidth - pad - rect.right)}px`);
    }
  };

  const onClick = (e: MouseEvent) => {
    const target = e.target as Element | null;
    const trigger = target?.closest('[data-term-trigger]');
    if (trigger && isTouchLike()) {
      e.preventDefault();
      const wrap = trigger.closest('[data-term-wrap]');
      if (!wrap) return;
      const wasOpen = wrap.hasAttribute('data-open');
      closeAll(wasOpen ? null : wrap);
      if (!wasOpen) {
        wrap.setAttribute('data-open', '');
        requestAnimationFrame(() => clampCard(wrap));
      }
      return;
    }

    if (!target?.closest('[data-term-wrap]')) {
      closeAll();
    }
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') closeAll();
  };

  document.addEventListener('click', onClick);
  document.addEventListener('keydown', onKeyDown);

  return () => {
    document.removeEventListener('click', onClick);
    document.removeEventListener('keydown', onKeyDown);
  };
}
