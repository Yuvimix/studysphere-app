'use client';

import type { ReactNode } from 'react';

const SYMBOL_MAP: Record<string, string> = {
  '\\alpha': 'α',
  '\\beta': 'β',
  '\\gamma': 'γ',
  '\\Gamma': 'Γ',
  '\\delta': 'δ',
  '\\Delta': 'Δ',
  '\\epsilon': 'ε',
  '\\varepsilon': 'ε',
  '\\zeta': 'ζ',
  '\\eta': 'η',
  '\\theta': 'θ',
  '\\Theta': 'Θ',
  '\\kappa': 'κ',
  '\\lambda': 'λ',
  '\\Lambda': 'Λ',
  '\\mu': 'μ',
  '\\nu': 'ν',
  '\\xi': 'ξ',
  '\\pi': 'π',
  '\\Pi': 'Π',
  '\\rho': 'ρ',
  '\\sigma': 'σ',
  '\\Sigma': 'Σ',
  '\\tau': 'τ',
  '\\phi': 'φ',
  '\\varphi': 'φ',
  '\\Phi': 'Φ',
  '\\chi': 'χ',
  '\\psi': 'ψ',
  '\\Psi': 'Ψ',
  '\\omega': 'ω',
  '\\Omega': 'Ω',
  '\\hbar': 'ℏ',
  '\\partial': '∂',
  '\\nabla': '∇',
  '\\int': '∫',
  '\\oint': '∮',
  '\\sum': '∑',
  '\\prod': '∏',
  '\\infty': '∞',
  '\\cdot': '·',
  '\\times': '×',
  '\\div': '÷',
  '\\pm': '±',
  '\\mp': '∓',
  '\\neq': '≠',
  '\\ne': '≠',
  '\\equiv': '≡',
  '\\leq': '≤',
  '\\le': '≤',
  '\\geq': '≥',
  '\\ge': '≥',
  '\\ll': '≪',
  '\\gg': '≫',
  '\\approx': '≈',
  '\\sim': '∼',
  '\\propto': '∝',
  '\\rightarrow': '→',
  '\\to': '→',
  '\\leftarrow': '←',
  '\\Rightarrow': '⇒',
  '\\Leftarrow': '⇐',
  '\\Leftrightarrow': '⇔',
  '\\leftrightarrow': '↔',
  '\\rightleftharpoons': '⇌',
  '\\uparrow': '↑',
  '\\downarrow': '↓',
  '\\angle': '∠',
  '\\triangle': '△',
  '\\perp': '⊥',
  '\\parallel': '∥',
  '\\in': '∈',
  '\\notin': '∉',
  '\\subset': '⊂',
  '\\subseteq': '⊆',
  '\\cup': '∪',
  '\\cap': '∩',
  '\\emptyset': '∅',
  '\\forall': '∀',
  '\\exists': '∃',
  '\\therefore': '∴',
  '\\because': '∵',
  '\\sin': 'sin',
  '\\cos': 'cos',
  '\\tan': 'tan',
  '\\cot': 'cot',
  '\\sec': 'sec',
  '\\csc': 'csc',
  '\\log': 'log',
  '\\ln': 'ln',
  '\\lim': 'lim',
  '\\max': 'max',
  '\\min': 'min',
  '\\left': '',
  '\\right': '',
  '\\deg': '°',
  '\\circ': '°',
  '\\angstrom': 'Å',
  '\\ldots': '…',
  '\\cdots': '⋯',
};

function readBraced(str: string, start: number): { content: string; end: number } | null {
  if (str[start] !== '{') return null;
  let depth = 0;
  for (let i = start; i < str.length; i++) {
    if (str[i] === '{') depth++;
    else if (str[i] === '}') {
      depth--;
      if (depth === 0) {
        return { content: str.slice(start + 1, i), end: i + 1 };
      }
    }
  }
  return null;
}

function readBracketed(str: string, start: number): { content: string; end: number } | null {
  if (str[start] !== '[') return null;
  const end = str.indexOf(']', start + 1);
  if (end === -1) return null;
  return { content: str.slice(start + 1, end), end: end + 1 };
}

function renderTokens(input: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  let i = 0;
  let textBuf = '';
  let tokIdx = 0;

  const flushText = () => {
    if (textBuf) {
      nodes.push(<span key={`${keyPrefix}-t-${tokIdx++}`}>{textBuf}</span>);
      textBuf = '';
    }
  };

  while (i < input.length) {
    // Handle escaped punctuation like \%, \, \;
    if (input[i] === '\\' && i + 1 < input.length) {
      const nextCh = input[i + 1];
      if (nextCh === '%') {
        textBuf += '%';
        i += 2;
        continue;
      }
      if (nextCh === ',' || nextCh === ';') {
        textBuf += '\u2009';
        i += 2;
        continue;
      }
      if (nextCh === ' ') {
        textBuf += ' ';
        i += 2;
        continue;
      }
    }

    // Handle \frac{a}{b}
    if (input.startsWith('\\frac{', i)) {
      const num = readBraced(input, i + 5);
      if (num && input[num.end] === '{') {
        const den = readBraced(input, num.end);
        if (den) {
          flushText();
          nodes.push(
            <span
              key={`${keyPrefix}-f-${tokIdx++}`}
              className="inline-flex flex-col items-center align-middle mx-0.5 leading-none"
              style={{ fontSize: '0.88em', verticalAlign: 'middle' }}
            >
              <span className="px-1 pb-0.5 border-b border-current/60" style={{ borderBottomWidth: '1.2px' }}>
                {renderTokens(num.content, `${keyPrefix}-fn-${tokIdx}`)}
              </span>
              <span className="px-1 pt-0.5">{renderTokens(den.content, `${keyPrefix}-fd-${tokIdx}`)}</span>
            </span>,
          );
          i = den.end;
          continue;
        }
      }
    }

    // Handle \sqrt[n]{x} and \sqrt{x}
    if (input.startsWith('\\sqrt', i)) {
      let cursor = i + 5;
      let rootIdx: string | null = null;
      if (input[cursor] === '[') {
        const br = readBracketed(input, cursor);
        if (br) {
          rootIdx = br.content;
          cursor = br.end;
        }
      }
      if (input[cursor] === '{') {
        const inner = readBraced(input, cursor);
        if (inner) {
          flushText();
          nodes.push(
            <span key={`${keyPrefix}-sq-${tokIdx++}`} className="inline-flex items-baseline mx-0.5">
              {rootIdx && <sup className="text-[0.65em] mr-0.5 leading-none">{rootIdx}</sup>}
              <span>√</span>
              <span className="border-t border-current/70 px-0.5">
                {renderTokens(inner.content, `${keyPrefix}-sqi-${tokIdx}`)}
              </span>
            </span>,
          );
          i = inner.end;
          continue;
        }
      }
    }

    // Handle \vec{x}, \hat{i}, \bar{x}
    let matchedSpecial = false;
    for (const [cmd, mark] of [
      ['\\vec{', '→'],
      ['\\hat{', 'ˆ'],
      ['\\bar{', '¯'],
    ] as const) {
      if (input.startsWith(cmd, i)) {
        const inner = readBraced(input, i + cmd.length - 1);
        if (inner) {
          flushText();
          nodes.push(
            <span
              key={`${keyPrefix}-acc-${tokIdx++}`}
              className="relative inline-flex flex-col items-center leading-none mx-0.5"
            >
              <span className="text-[0.62em] leading-none -mb-0.5" aria-hidden="true">
                {mark}
              </span>
              <span>{renderTokens(inner.content, `${keyPrefix}-ai-${tokIdx}`)}</span>
            </span>,
          );
          i = inner.end;
          matchedSpecial = true;
          break;
        }
      }
    }
    if (matchedSpecial) continue;

    // Handle \text{...} and \mathrm{...}
    for (const cmd of ['\\text{', '\\mathrm{'] as const) {
      if (input.startsWith(cmd, i)) {
        const inner = readBraced(input, i + cmd.length - 1);
        if (inner) {
          flushText();
          nodes.push(
            <span key={`${keyPrefix}-rm-${tokIdx++}`} className="font-sans text-[0.94em]">
              {inner.content}
            </span>,
          );
          i = inner.end;
          matchedSpecial = true;
          break;
        }
      }
    }
    if (matchedSpecial) continue;

    // Handle LaTeX commands
    if (input[i] === '\\') {
      const match = input.slice(i).match(/^\\[a-zA-Z]+/);
      if (match) {
        const cmd = match[0];
        if (cmd in SYMBOL_MAP) {
          textBuf += SYMBOL_MAP[cmd];
          i += cmd.length;
          continue;
        }
      }
    }

    // Handle superscript ^{...} or ^x
    if (input[i] === '^') {
      const braced = readBraced(input, i + 1);
      if (braced) {
        flushText();
        nodes.push(
          <sup key={`${keyPrefix}-sp-${tokIdx++}`} className="text-[0.74em] leading-none">
            {renderTokens(braced.content, `${keyPrefix}-spi-${tokIdx}`)}
          </sup>,
        );
        i = braced.end;
        continue;
      }
      if (i + 1 < input.length && /[a-zA-Z0-9+-]/.test(input[i + 1])) {
        flushText();
        nodes.push(
          <sup key={`${keyPrefix}-spc-${tokIdx++}`} className="text-[0.74em] leading-none">
            {input[i + 1]}
          </sup>,
        );
        i += 2;
        continue;
      }
    }

    // Handle subscript _{...} or _x
    if (input[i] === '_') {
      const braced = readBraced(input, i + 1);
      if (braced) {
        flushText();
        nodes.push(
          <sub key={`${keyPrefix}-sb-${tokIdx++}`} className="text-[0.74em] leading-none">
            {renderTokens(braced.content, `${keyPrefix}-sbi-${tokIdx}`)}
          </sub>,
        );
        i = braced.end;
        continue;
      }
      if (i + 1 < input.length && /[a-zA-Z0-9+-]/.test(input[i + 1])) {
        flushText();
        nodes.push(
          <sub key={`${keyPrefix}-sbc-${tokIdx++}`} className="text-[0.74em] leading-none">
            {input[i + 1]}
          </sub>,
        );
        i += 2;
        continue;
      }
    }

    textBuf += input[i];
    i++;
  }

  flushText();
  return nodes;
}

/**
 * Pure-React textbook math & chemistry formula renderer (zero raw HTML injection / zero XSS, offline-ready).
 */
export default function MathText({ text, className = '' }: { text: string; className?: string }) {
  return (
    <span
      className={`font-serif tracking-[0.01em] inline-flex flex-wrap items-center gap-x-0.5 ${className}`}
    >
      {renderTokens(text, 'm')}
    </span>
  );
}
