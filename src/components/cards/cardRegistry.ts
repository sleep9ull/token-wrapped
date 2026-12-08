import type { ComponentType } from 'react';
import type { YearWallReport } from '../../shared/schema';
import type { WallTheme } from '../../theme/design';
import { MONOGRAPH_H, MONOGRAPH_W, MonographWall } from './MonographWall';
import { PORTRAIT_H, PORTRAIT_W, SpecimenCard } from './SpecimenCard';
import { DossierGrid } from './DossierGrid';
import { TerminalBlueprint } from './TerminalBlueprint';

export interface CardRenderProps {
  report: YearWallReport;
  theme: WallTheme;
}

export type CardLayoutId = 'monograph' | 'specimen' | 'dossier' | 'terminal';

export interface CardLayoutDef {
  id: CardLayoutId;
  label: string;
  ratio: string;
  width: number;
  height: number;
  Component: ComponentType<CardRenderProps>;
}

export const CARD_LAYOUTS: CardLayoutDef[] = [
  {
    id: 'monograph',
    label: 'Monograph Wall',
    ratio: '16:10',
    width: MONOGRAPH_W,
    height: MONOGRAPH_H,
    Component: MonographWall,
  },
  {
    id: 'specimen',
    label: 'Specimen 9:16',
    ratio: '9:16',
    width: PORTRAIT_W,
    height: PORTRAIT_H,
    Component: SpecimenCard,
  },
  {
    id: 'dossier',
    label: 'Dossier Grid',
    ratio: '9:16',
    width: PORTRAIT_W,
    height: PORTRAIT_H,
    Component: DossierGrid,
  },
  {
    id: 'terminal',
    label: 'Blueprint Dark',
    ratio: '9:16',
    width: PORTRAIT_W,
    height: PORTRAIT_H,
    Component: TerminalBlueprint,
  },
];
