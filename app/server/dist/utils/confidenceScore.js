"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.scoreConfidence = scoreConfidence;
/**
 * Score how well a found profile name matches the target attendee.
 *
 * HIGH   — full name AND organisation both match
 * MEDIUM — full name matches (organisation missing or not provided)
 * LOW    — partial / token name match
 */
function scoreConfidence(foundName, targetName, targetOrg) {
    const normalise = (s) => s.toLowerCase().replace(/[^a-z0-9 ]/g, '').trim();
    const fn = normalise(foundName);
    const tn = normalise(targetName);
    const fullNameMatch = fn === tn || fn.includes(tn) || tn.includes(fn);
    if (fullNameMatch) {
        if (targetOrg) {
            const org = normalise(targetOrg);
            const orgMatch = fn.includes(org) || normalise(foundName).includes(org);
            if (orgMatch)
                return 'HIGH';
        }
        return 'MEDIUM';
    }
    // Partial: at least one word from targetName appears in foundName
    const targetWords = tn.split(' ').filter((w) => w.length > 2);
    const anyMatch = targetWords.some((word) => fn.includes(word));
    if (anyMatch)
        return 'LOW';
    return 'LOW';
}
