// Les réponses de personnalisation encore lues (usePersonalization, nutritionProfile). Les étapes de
// l'ancien accueil sont parties avec l'ancienne interface (2026-12-12).
export interface OnboardingAnswer {
  stepId: string;
  value: any;
  timestamp: Date;
}

export interface PersonalizationData {
  householdSize: string;
  householdConfig?: string;
  dietaryPreferences: string[];
  cookingLevel: number;
  goals: string[];
  initialInventoryScan?: boolean;
  onboardingCompletedAt: Date;
}
