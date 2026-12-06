/**
 * Pesos as people type and read them, and centavos as the module keeps them.
 *
 * ⚠ ONE PARSER for the screens and the tests: "1,250.5" is 125050 centavos,
 * "₱ 1250" is 125000. A third decimal is refused rather than rounded — a
 * payslip that silently drops half a centavo is a payslip nobody can check.
 */

/** "₱1,250.50", "−₱200.00" — always two decimals, so columns line up. */
export function pesoText(centavos: number): string {
  const sign = centavos < 0 ? '−' : '';
  const whole = Math.abs(centavos);
  const pesos = Math.trunc(whole / 100).toLocaleString('en-PH');
  const cents = String(whole % 100).padStart(2, '0');
  return `${sign}₱${pesos}.${cents}`;
}

/** Centavos as the field shows them while editing: 125050 → "1250.50", 125000 → "1250". */
export function pesoInputText(centavos: number): string {
  if (centavos % 100 === 0) return String(centavos / 100);
  return (centavos / 100).toFixed(2);
}

/** What a person typed → centavos, or null when it is not an amount. Blank is null too. */
export function parsePesos(raw: string): number | null {
  const text = raw.replace(/[₱\s,]/gu, '');
  if (!/^\d{1,9}(\.\d{1,2})?$/u.test(text)) return null;
  const [pesos = '0', cents = ''] = text.split('.');
  return Number(pesos) * 100 + Number(cents.padEnd(2, '0'));
}
