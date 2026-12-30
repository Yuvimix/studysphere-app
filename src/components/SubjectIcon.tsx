'use client';

import {
  Atom,
  BookOpen,
  Briefcase,
  Calculator,
  Compass,
  Dna,
  FlaskConical,
  Globe2,
  Landmark,
  Laptop,
  Microscope,
  PenLine,
  Scale,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';

const ICON_MAP = {
  phy: Atom,
  chem: FlaskConical,
  math: Calculator,
  bio: Dna,
  sci: Microscope,
  sst: Globe2,
  eng: BookOpen,
  hin: PenLine,
  cs: Laptop,
  acc: Wallet,
  bst: Briefcase,
  eco: TrendingUp,
  hist: Landmark,
  geo: Compass,
  pol: Scale,
  soc: Users,
} as const;

export default function SubjectIcon({
  subjectId,
  className = 'w-5 h-5',
}: {
  subjectId: string;
  className?: string;
}) {
  const Icon = ICON_MAP[subjectId as keyof typeof ICON_MAP] || BookOpen;
  return <Icon className={className} strokeWidth={2.1} />;
}
