import { describe, expect, it } from 'vitest';
import { newTermCandidates } from './djen-terms.js';

describe('termos novos da Prospecção', () => {
  const pub = (text: string) => ({ text });

  it('conta palavras e pares depois de "perit", sem palavra vazia nem termo conhecido', () => {
    const result = newTermCandidates(
      [
        pub('Nomeio perito para avaliar insalubridade e vibração mecânica no setor.'),
        pub('Designo perito com experiência em vibração mecânica.'),
      ],
      ['insalubridade'],
    );
    const terms = result.map((item) => item.term);
    expect(result.find((item) => item.term === 'vibracao mecanica')?.count).toBe(2);
    expect(terms).toContain('vibracao');
    expect(terms).not.toContain('para');
    expect(terms).not.toContain('insalubridade');
    expect(terms.every((term) => term.split(' ').every((word) => word.length >= 4))).toBe(true);
    expect(result[0]?.examples.length).toBeLessThanOrEqual(2);
  });

  it('ignora o que está além de 120 caracteres e limita a 30', () => {
    const far = `perito ${'x '.repeat(70)}distante`;
    expect(newTermCandidates([pub(far)], []).map((item) => item.term)).not.toContain('distante');
    const many = Array.from({ length: 50 }, (_, i) => `palavra${String.fromCharCode(97 + (i % 26))}${i}`);
    expect(newTermCandidates([pub(`perito ${many.join(' ').slice(0, 100)}`)], []).length).toBeLessThanOrEqual(30);
  });

  it('descarta a última palavra cortada pela janela e alinha o exemplo com acentos', () => {
    const text = `Ação: nomeio perito ${'a '.repeat(50)}vibraçãoparcial`;
    const cut = newTermCandidates([pub(text)], []).map((item) => item.term);
    expect(cut.some((term) => term.includes('vibr'))).toBe(false);
    const accented = newTermCandidates([pub('Ação ÁÉÍ nomeio perito de ruído constante')], []);
    expect(accented.find((item) => item.term === 'ruido')?.examples[0]).toContain('perito de ruído');
  });
});
