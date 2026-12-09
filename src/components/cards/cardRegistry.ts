import type { ComponentType } from 'react';
import type { YearWallReport } from '../../shared/schema';
import type { WallTheme } from '../../theme/design';
import { MONOGRAPH_H, MONOGRAPH_W, MonographWall } from './MonographWall';
import { PORTRAIT_H, PORTRAIT_W, TerminalBlueprint } from './TerminalBlueprint';

export interface CardRenderProps {
  report: YearWallReport;
  theme: WallTheme;
  animate?: boolean;
}

export type CardLayoutId = 'landscape' | 'portrait';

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
    id: 'landscape',
    label: 'Landscape',
    ratio: '16:10',
    width: MONOGRAPH_W,
    height: MONOGRAPH_H,
    Component: MonographWall,
  },
  {
    id: 'portrait',
    label: 'Portrait',
    ratio: '9:16',
    width: PORTRAIT_W,
    height: PORTRAIT_H,
    Component: TerminalBlueprint,
  },
];
