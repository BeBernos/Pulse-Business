/**
 * Quanto descer uma barra `position: fixed` presa no meio da tela. No iPhone, fechar o teclado pode deixar a área
 * visível deslocada da página: a barra fica alta e anda com a rolagem. `bottom` = fim da barra na página, sem correção.
 * Com o teclado aberto a conta dá negativa: fica 0 (a barra continua atrás do teclado, como sempre).
 */
export const stuckGap = (bottom: number, view: { offsetTop: number; height: number }): number =>
  Math.max(0, Math.round(view.offsetTop + view.height - bottom));

/** Fecha o teclado. No iPhone, tocar num botão não tira o foco do campo. */
export const closeKeyboard = (): void => (document.activeElement as HTMLElement | null)?.blur?.();
