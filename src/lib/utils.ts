import { clsx, type ClassValue } from "clsx"
import { extendTailwindMerge } from "tailwind-merge"

/**
 * Les tailles de texte de la nouvelle interface (text-k12 … text-k40, tailwind.config.ts) : sans elles,
 * tailwind-merge les prend pour des couleurs et efface la taille dès qu'une couleur text-* suit.
 */
const KITCHEN_TEXT_SIZES = ['k12', 'k13', 'k14', 'k15', 'k16', 'k17', 'k18', 'k19', 'k20', 'k22', 'k24', 'k26', 'k28', 'k30', 'k32', 'k34', 'k36', 'k38', 'k40'];

const twMerge = extendTailwindMerge({
  extend: { classGroups: { 'font-size': [{ text: KITCHEN_TEXT_SIZES }] } },
})

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// Platform utility for cross-platform styling
export const Platform = {
  select<T>(
    platformValues: {
      ios?: T;
      android?: T;
      web?: T;
      default: T;
    }
  ): T {
    // In a web environment, always return web or default
    return platformValues.web ?? platformValues.default;
  },
  
  OS: 'web' as const,
  
  isWeb: true,
  isIOS: false,
  isAndroid: false,
};
