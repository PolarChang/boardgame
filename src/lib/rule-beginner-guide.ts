import publishedRuleGuides from "./published-rule-guides.json";

export interface BeginnerTermPill {
  termId: string;
  zh: string;
  en: string;
  oneLiner: string;
}

export interface SampleTurnStep {
  stepNumber: number;
  title: string;
  subtitle: string;
  summary: string;
  stateDelta?: string;
  stateDeltaNote?: string;
  twoTurnNote?: string;
  tip?: string;
  imageSrc: string;
  imageAlt: string;
  imageCaption: string;
  page: number;
}

export interface PlayerCountSetupVariant {
  players: string;
  label: string;
  sharedSteps: string[];
  playerSteps: string[];
  sourcePage?: number;
  sourceBlockId?: string;
  missingSourceReason?: string;
}

export interface StructuredSetupSection {
  sharedTitle: string;
  sharedSteps: string[];
  playerTitle: string;
  playerSteps: string[];
  firstTimeTip?: string;
  playerCountVariants?: PlayerCountSetupVariant[];
}

export interface ScoringTableRow {
  category: string;
  howToScore: string;
  pointsNote: string;
}

export interface ScoringQuickTable {
  title: string;
  subtitle: string;
  rows: ScoringTableRow[];
  tiebreaker: string;
}

export interface CoreLoopStep {
  stepNumber: number;
  title: string;
  summary: string;
}

export interface CoreLoopSection {
  title: string;
  subtitle?: string;
  steps: CoreLoopStep[];
  sampleTurnLinkLabel?: string;
}

export interface RuleBeginnerGuide {
  plainGoal: string;
  keyTermsTitle: string;
  keyTerms: BeginnerTermPill[];
  coreLoop?: CoreLoopSection;
  sampleTurnTitle: string;
  sampleTurnIntro: string;
  sampleTurnSteps: SampleTurnStep[];
  setup: StructuredSetupSection;
  scoring: ScoringQuickTable;
}

const GUIDE_MAP = publishedRuleGuides as Record<string, RuleBeginnerGuide>;

/**
 * Return structured beginner-friendly onboarding guide data (plain goal,
 * 5-term cheat sheet, illustrated sample turn, 2-part setup, and scoring table)
 * for a given game, or `null` when none is configured.
 */
export function getRuleBeginnerGuide(gameId: string): RuleBeginnerGuide | null {
  if (!gameId) return null;
  return GUIDE_MAP[gameId] ?? null;
}
