/**
 * Utility functions for converting society names to URL-safe slugs
 */

import type { SocietyDatabase } from '@/lib/data/societies-database';

/**
 * Convert society name to URL-safe slug.
 * Same rules as the society-scraper (scripts/lib/slug.ts), so scraped
 * content/societies/<slug>.json files match these URLs exactly.
 * "Próspera" -> "prospera"
 * "The Mu" -> "the-mu"
 * "Don't Die" -> "dont-die"
 * "build_republic" -> "buildrepublic"
 */
export function societyNameToSlug(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFD') // Decompose accented characters
    .replace(/[\u0300-\u036f]/g, '') // Remove diacritical marks
    .replace(/[^a-z0-9\s-]/g, '') // Drop punctuation
    .trim()
    .replace(/\s+/g, '-') // Spaces to hyphens
    .replace(/-+/g, '-');
}

/**
 * Find a society by its URL slug
 * Returns the society if found, null otherwise
 */
export function findSocietyBySlug(
  slug: string,
  societies: SocietyDatabase[]
): SocietyDatabase | null {
  return societies.find(s => societyNameToSlug(s.name) === slug) || null;
}
