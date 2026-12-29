'use client';

import type { ReactNode } from 'react';

const SYMBOL_MAP: Record<string, string> = {
  '\\alpha': 'α',
  '\\beta': 'β',
  '\\gamma': 'γ',
  '\\delta': 'δ',
  '\\Delta': 'Δ',
  '\\epsilon': 'ε',
  '\\varepsilon': 'ε',
  '\\theta': 'θ',
  '\\lambda': 'λ',
  '\\mu': 'μ',
  '\\nu': 'ν',
  '\\pi': 'π',
  '\\rho': 'ρ',
  '\\sigma': 'σ',
  '\\tau': 'τ',
  '\\phi': 'φ',
  '\\Phi': 'Φ',
  '\\omega': 'ω',
  '\\Omega': 'Ω',
  '\\int': '∫',
  '\\oint': '∮',
  '\\sum': '∑',
  '\\infty': '∞',
  '\\cdot': '·',
  '\\times': '×',
  '\\div': '÷',
  '\\pm': '±',
  '\\mp': '∓',
  '\\neq': '≠',
  '\\leq': '≤',
  '\\geq': '≥',
  '\\approx': '≈',
  '\\propto': '∝',
  '\\rightarrow': '→',
  '\\to': '→',
  '\\Rightarrow': '⇒',
  '\\leftrightarrow': '↔',
  '\\sin': 'sin',
  '\\cos': 'cos',
  '\\tan': 'tan',
  '\\log': 'log',
  '\\ln': 'ln',
  '\\lim': 'lim',
  '\\left': '',
  '\\right': '',
  '\\deg': '°',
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

    // Handle \sqrt{x}
    if (input.startsWith('\\sqrt{', i)) {
      const inner = readBraced(input, i + 5);
      if (inner) {
        flushText();
        nodes.push(
          <span key={`${keyPrefix}-sq-${tokIdx++}`} className="inline-flex items-baseline mx-0.5">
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
 * Pure-React textbook math formula renderer (zero raw HTML injection / zero XSS).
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
