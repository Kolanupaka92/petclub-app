// Author: Sai Kolanupaka
// Module-level values shared by PetclubApp.jsx and its screens.

// Digital pet passport (scan-a-vaccination-card) is fully built end-to-end —
// backend routes, Claude vision extraction, review UI — and was verified
// live against production. Switched off here, not removed: it costs real
// Anthropic API credits per scan, and the startup doesn't have budget for
// that yet. Flip this back to true once ANTHROPIC_API_KEY has funded
// credits again; no other code changes needed.
export const PET_PASSPORT_ENABLED = false;
