/**
 * A dish the library already answers gets that recipe, not a list of generic ideas
 * (angles morts 2026-12-08, case auto.01: « Pour jeudi soir, j'ai envie de ramen » received
 * Chicken Katsu Ramen, then « Idées chef hors bibliothèque » once a Web search came back empty).
 * The prompt says so too; these checks hold when the prompt loses.
 */

/** Same title as the app reads to show « Ajouter à mes recettes » (AssistantMessageThread.tsx). */
const OFF_LIBRARY_HEADING = /(?:^|\n)[ \t]*[*#-]*[ \t]*Id[eé]es?\s+chef\s+hors\s+biblioth[eè]que(?:[ \t]*[*:.])*[ \t]*(?=\n|$)/iu;
const LIBRARY_BUCKETS = ['cookable_now', 'almost_cookable', 'recent_suggestions'] as const;
const BEYOND_LIBRARY = /\b(?:idees|plusieurs|d autres|autres (?:idees|plats|recettes)|variantes?|propositions|options|surprends|hors bibliotheque|liens?|sites?|web|internet|en ligne|sources?)\b/u;
const PARAGRAPHS = /\n[ \t]*\n/;
const BOLD_NAME = /^\*\*([^*\n]+)\*\*/u;
const CHEF_PLUS = /^\*\*Le plus du chef/u;

function plain(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

/** The person asks for more than one recipe of theirs: several ideas, other dishes, variants or links. */
export function asksBeyondLibrary(transcript: string): boolean {
  return BEYOND_LIBRARY.test(plain(transcript));
}

/** Library recipes the engine ties to the request (the cards shown under the reply). */
export function libraryMatchNames(result: unknown): string[] {
  if (!result || typeof result !== 'object') return [];
  const value = result as Record<string, unknown>;
  return LIBRARY_BUCKETS.flatMap(key => Array.isArray(value[key])
    ? (value[key] as Array<{ name?: unknown }>).flatMap(recipe => typeof recipe?.name === 'string' && recipe.name.trim() ? [recipe.name] : [])
    : []);
}

/**
 * Drops the ideas section when the reply already proposes one of these library recipes. A final
 * question is kept, and so is « Le plus du chef » unless it is about one of the dropped ideas.
 * A reply that does not name the recipe keeps its ideas: they may be its only proposal.
 */
export function withoutOffLibraryIdeas(text: string, libraryNames: readonly string[]): string {
  const match = OFF_LIBRARY_HEADING.exec(text);
  if (!match) return text;
  const before = text.slice(0, match.index).trimEnd();
  const proposed = plain(before);
  if (!before || !libraryNames.some(name => plain(name) && proposed.includes(plain(name)))) return text;
  const section = text.slice(match.index + match[0].length).split(PARAGRAPHS).map(part => part.trim()).filter(Boolean);
  const ideas = section.flatMap(part => part.split('\n')).flatMap(line => BOLD_NAME.exec(line.trim())?.[1] ?? [])
    .filter(name => !CHEF_PLUS.test(`**${name}**`)).map(plain).filter(Boolean);
  const kept = section.filter(part => CHEF_PLUS.test(part)
    ? !ideas.some(idea => plain(part).includes(idea))
    : !part.startsWith('**') && /\?$/u.test(part));
  return [before, ...kept].join('\n\n');
}
