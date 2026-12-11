const PLATFORM_INTENT = /\b(?:software|qms\s+platforms?|(?:quality|compliance)\s+(?:management\s+)?platforms?|automat(?:ion|e|es|ed|ing))\b/i;
const STANDARD_OR_CERTIFICATION = /\b(?:iso|iatf|certification)\b/i;

function hasPlatformTopicIntent(text) {
  return typeof text === 'string' && PLATFORM_INTENT.test(text);
}

function isPlatformFirstTitle(text) {
  if (typeof text !== 'string') return false;
  const platform = text.search(PLATFORM_INTENT);
  const standard = text.search(STANDARD_OR_CERTIFICATION);
  return platform !== -1 && (standard === -1 || platform < standard);
}

module.exports = { hasPlatformTopicIntent, isPlatformFirstTitle };
