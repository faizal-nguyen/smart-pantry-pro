import type { Config } from "tailwindcss";

export default {
	darkMode: ["class"],
	content: [
		"./pages/**/*.{ts,tsx}",
		"./components/**/*.{ts,tsx}",
		"./app/**/*.{ts,tsx}",
		"./src/**/*.{ts,tsx}",
	],
	prefix: "",
	theme: {
		container: {
			center: true,
			padding: '2rem',
			screens: {
				'2xl': '1400px'
			}
		},
		screens: {
			'xs': '375px',
			'sm': '430px',
			'md': '768px',
			'lg': '1024px',
			'xl': '1280px',
			'2xl': '1536px'
		},
		extend: {
			// Typeset 2026-12-07: each size is the text base plus the role's step (index.css, `--type-base`),
			// so the default sizes are unchanged and every role follows the iOS text size like body text.
			// Line heights are ratios, equal to Tailwind's at the default size, so lines grow with the text.
			fontSize: {
				xs: ['calc(var(--type-base) - 4px)', { lineHeight: '1.3333' }],
				sm: ['calc(var(--type-base) - 2px)', { lineHeight: '1.4286' }],
				base: ['var(--type-base)', { lineHeight: '1.5' }],
				lg: ['calc(var(--type-base) + 2px)', { lineHeight: '1.5556' }],
				xl: ['calc(var(--type-base) + 4px)', { lineHeight: '1.4' }],
				'2xl': ['calc(var(--type-base) + 8px)', { lineHeight: '1.3333' }],
				'3xl': ['calc(var(--type-base) + 14px)', { lineHeight: '1.2' }],
				'4xl': ['calc(var(--type-base) + 20px)', { lineHeight: '1.1111' }],
				'5xl': ['calc(var(--type-base) + 32px)', { lineHeight: '1' }],
				'6xl': ['calc(var(--type-base) + 44px)', { lineHeight: '1' }],
				// Refonte 2026-12-08 : les tailles du prototype kitchen-ui (`text-k15` = 15 px à la taille par
				// défaut). Elles suivent la taille du texte d'iOS comme le reste ; la hauteur de ligne est héritée.
				k12: 'calc(var(--type-base) - 4px)',
				k13: 'calc(var(--type-base) - 3px)',
				k14: 'calc(var(--type-base) - 2px)',
				k15: 'calc(var(--type-base) - 1px)',
				k16: 'calc(var(--type-base) + 0px)',
				k17: 'calc(var(--type-base) + 1px)',
				k18: 'calc(var(--type-base) + 2px)',
				k19: 'calc(var(--type-base) + 3px)',
				k20: 'calc(var(--type-base) + 4px)',
				k22: 'calc(var(--type-base) + 6px)',
				k24: 'calc(var(--type-base) + 8px)',
				k26: 'calc(var(--type-base) + 10px)',
				k28: 'calc(var(--type-base) + 12px)',
				k30: 'calc(var(--type-base) + 14px)',
				k32: 'calc(var(--type-base) + 16px)',
				k34: 'calc(var(--type-base) + 18px)',
				k36: 'calc(var(--type-base) + 20px)',
				k38: 'calc(var(--type-base) + 22px)',
				k40: 'calc(var(--type-base) + 24px)',
			},
			colors: {
				// Refonte 2026-12-08 : palette du prototype kitchen-ui, en clair seulement (le sombre viendra en phase 4).
				ink: { DEFAULT: '#0b0b0f', 2: '#3a3a42', 3: '#6b6b74' },
				line: 'rgba(11, 11, 15, 0.07)',
				canvas: '#f6f6f8',
				peach: { DEFAULT: '#ffeee5', ink: '#c2410c' },
				sky: { DEFAULT: '#e9f2ff', ink: '#1d4ed8' },
				mint: { DEFAULT: '#e3f7ec', ink: '#047857' },
				lilac: { DEFAULT: '#f0ebff', ink: '#6d28d9' },
				lemon: { DEFAULT: '#fff5cc', ink: '#92400e' },
				rose: { DEFAULT: '#ffe9eb', ink: '#be123c' },
				amber: { DEFAULT: '#fff1d6', ink: '#a35200' },
				fresh: '#12b76a',
				soon: '#f59e0b',
				late: '#ef4444',
				border: 'oklch(var(--border) / <alpha-value>)',
				input: 'oklch(var(--input) / <alpha-value>)',
				ring: 'oklch(var(--ring) / <alpha-value>)',
				background: 'oklch(var(--background) / <alpha-value>)',
				foreground: 'oklch(var(--foreground) / <alpha-value>)',
				primary: {
					DEFAULT: 'oklch(var(--primary) / <alpha-value>)',
					foreground: 'oklch(var(--primary-foreground) / <alpha-value>)',
					hover: 'oklch(var(--primary-hover) / <alpha-value>)',
					active: 'oklch(var(--primary-active) / <alpha-value>)'
				},
				secondary: {
					DEFAULT: 'oklch(var(--secondary) / <alpha-value>)',
					foreground: 'oklch(var(--secondary-foreground) / <alpha-value>)',
					hover: 'oklch(var(--secondary-hover) / <alpha-value>)'
				},
				success: {
					DEFAULT: 'oklch(var(--success) / <alpha-value>)',
					foreground: 'oklch(var(--success-foreground) / <alpha-value>)'
				},
				warning: {
					DEFAULT: 'oklch(var(--warning) / <alpha-value>)',
					foreground: 'oklch(var(--warning-foreground) / <alpha-value>)'
				},
				info: {
					DEFAULT: 'oklch(var(--info) / <alpha-value>)',
					foreground: 'oklch(var(--info-foreground) / <alpha-value>)'
				},
				destructive: {
					DEFAULT: 'oklch(var(--destructive) / <alpha-value>)',
					foreground: 'oklch(var(--destructive-foreground) / <alpha-value>)'
				},
				muted: {
					DEFAULT: 'oklch(var(--muted) / <alpha-value>)',
					foreground: 'oklch(var(--muted-foreground) / <alpha-value>)'
				},
				accent: {
					DEFAULT: 'oklch(var(--accent) / <alpha-value>)',
					foreground: 'oklch(var(--accent-foreground) / <alpha-value>)'
				},
				/* PRP-237 PR1 — explicit AI accent name. Same hue as
				   the legacy `accent` slot ; available so callers can
				   read intent (`bg-accent-ai`) instead of generic accent. */
				'accent-ai': {
					DEFAULT: 'oklch(var(--accent-ai) / <alpha-value>)',
					foreground: 'oklch(var(--accent-ai-foreground) / <alpha-value>)'
				},
				/* PRP-237 PR1 — semantic culinary accents. */
				saffron: {
					DEFAULT: 'oklch(var(--saffron) / <alpha-value>)',
					foreground: 'oklch(var(--saffron-foreground) / <alpha-value>)'
				},
				tomato: {
					DEFAULT: 'oklch(var(--tomato) / <alpha-value>)',
					foreground: 'oklch(var(--tomato-foreground) / <alpha-value>)'
				},
				/* PRP-237 PR1 — surface scale (page > muted > raised). */
				surface: {
					DEFAULT: 'oklch(var(--surface) / <alpha-value>)',
					muted: 'oklch(var(--surface-muted) / <alpha-value>)',
					raised: 'oklch(var(--surface-raised) / <alpha-value>)'
				},
				popover: {
					DEFAULT: 'oklch(var(--popover) / <alpha-value>)',
					foreground: 'oklch(var(--popover-foreground) / <alpha-value>)'
				},
				card: {
					DEFAULT: 'oklch(var(--card) / <alpha-value>)',
					foreground: 'oklch(var(--card-foreground) / <alpha-value>)'
				},
				sidebar: {
					DEFAULT: 'oklch(var(--sidebar-background) / <alpha-value>)',
					foreground: 'oklch(var(--sidebar-foreground) / <alpha-value>)',
					primary: 'oklch(var(--sidebar-primary) / <alpha-value>)',
					'primary-foreground': 'oklch(var(--sidebar-primary-foreground) / <alpha-value>)',
					accent: 'oklch(var(--sidebar-accent) / <alpha-value>)',
					'accent-foreground': 'oklch(var(--sidebar-accent-foreground) / <alpha-value>)',
					border: 'oklch(var(--sidebar-border) / <alpha-value>)',
					ring: 'oklch(var(--sidebar-ring) / <alpha-value>)'
				}
			},
			boxShadow: {
				card: '0 1px 2px rgba(11, 11, 15, 0.04), 0 8px 24px -8px rgba(11, 11, 15, 0.1)',
				float: '0 2px 6px rgba(11, 11, 15, 0.06), 0 18px 40px -12px rgba(11, 11, 15, 0.22)',
				hero: '0 30px 60px -20px rgba(40, 20, 0, 0.45)',
			},
			fontFamily: {
				kitchen: ['"Figtree Variable"', '-apple-system', 'system-ui', 'sans-serif'],
			},
			transitionTimingFunction: {
				ios: 'cubic-bezier(0.32, 0.72, 0, 1)',
			},
			borderRadius: {
				lg: 'var(--radius)',
				md: 'calc(var(--radius) - 2px)',
				sm: 'calc(var(--radius) - 4px)'
			},
			keyframes: {
				'accordion-down': {
					from: {
						height: '0'
					},
					to: {
						height: 'var(--radix-accordion-content-height)'
					}
				},
				'accordion-up': {
					from: {
						height: 'var(--radix-accordion-content-height)'
					},
					to: {
						height: '0'
					}
				},
				'pulse-mic': {
					'0%, 100%': {
						transform: 'scale(1)',
						opacity: '1'
					},
					'50%': {
						transform: 'scale(1.1)',
						opacity: '0.8'
					}
				},
				'scan': {
					'0%': { transform: 'translateX(-100%)' },
					'100%': { transform: 'translateX(100%)' }
				}
			},
			animation: {
				'accordion-down': 'accordion-down 0.2s ease-out',
				'accordion-up': 'accordion-up 0.2s ease-out',
				'pulse-mic': 'pulse-mic 1.5s ease-in-out infinite',
				'scan': 'scan 2s ease-in-out infinite'
			}
		}
	},
	plugins: [
		// @ts-expect-error - tailwindcss-animate types not available
		require("tailwindcss-animate")
	],
} satisfies Config;
