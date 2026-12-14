// Keep timestamps stable. Combine at most two lines when the first is
// grammatically unfinished, then reflow at a word boundary in the target.
function normalizeLine(value, from) {
  const text = value.trim().replace(/[‘’ʼ]/gu, "'").replace(/\s+/g, ' ')
  if (from !== 'en') return text
  return text
    .replace(/\bi\b/g, 'I')
    .replace(/\bcan't\b/gi, 'cannot')
    .replace(/\bwon't\b/gi, 'will not')
    .replace(/\bgonna\b/gi, 'going to')
    .replace(/\bwanna\b/gi, 'want to')
    .replace(/\bgotta\b/gi, 'have to')
    .replace(/\b(could|would|should|might|must)'ve\b/gi, '$1 have')
    .replace(/\b(\w{2,})in'(?=\s|$|[.,!?])/gi, '$1ing')
    .replace(/(^|\s)'cause\b/gi, '$1because')
}
function continued(a, b, lang) {
  if (!a || !b || a.length + b.length > 185 || a === b || /[.!?…:;。！？♪]$/u.test(a) || /^[(♪]/.test(b))
    return false
  if (lang === 'en') {
    if (
      /\b(?:the|an?|my|your|their|our|into|to|that|if|when|because|until|without|with|wish|hope|knew|believe|wonder|tell me|tell you|in love with)$/i.test(
        a,
      )
    )
      return true
    return /^(?:where|when|that|until|because|without|if|while|who|as long as|so that)\b/.test(b)
  }
  if (['de', 'es', 'fr', 'it', 'pt', 'tr'].includes(lang)) return /,$/.test(a) && /^\p{Ll}/u.test(b)
  return false
}
function groups(lines, from) {
  const rows = lines.map((line) => normalizeLine(line, from))
  const result = []
  for (let i = 0; i < rows.length; i++) {
    const a = rows[i],
      b = rows[i + 1]
    if (continued(a, b, from)) {
      result.push([a, b])
      i++
    } else result.push([a])
  }
  return result
}
function reflow(text, group) {
  if (group.length === 1) return [text]
  const tokens = text.split(/\s+/)
  if (tokens.length < 2) return null
  const ratio = group[0].length / (group[0].length + group[1].length)
  const pos = Math.max(1, Math.min(tokens.length - 1, Math.round(ratio * tokens.length)))
  return [tokens.slice(0, pos).join(' '), tokens.slice(pos).join(' ')]
}
function cleanTarget(value, original, to, from = 'en') {
  let text = value.trim().replace(/\s+/g, ' ')
  if (!/^[-–—]/.test(original)) text = text.replace(/^[-–—]\s+/, '')
  // Correct pronoun substitutions only when the subject is unambiguous.
  if (from === 'en' && to === 'tr') {
    const pronouns = [
      ['you', 'sensiz'],
      ['me', 'bensiz'],
      ['us', 'bizsiz'],
      ['them', 'onlarsız'],
    ]
    for (const [object, form] of pronouns) {
      if (
        new RegExp('\\bwithout ' + object + '\\b', 'i').test(original) &&
        !/\bwithout (him|her|it)\b/i.test(original)
      )
        text = text.replace(
          /(?:^|\s)(?:[Oo]|[Oo]nun) olmadan(?=\s|$|[.!?,])/u,
          (match) => (match.startsWith(' ') ? ' ' : '') + form,
        )
    }
    if (/\bby my side\b/i.test(original))
      text = text.replace(/(?:[Bb]enim )?[Tt]arafımda(?=\s|$|[.!?,])/u, 'yanımda')
  }
  if (to === 'tr' && /^\p{Lu}/u.test(original))
    text = text.replace(/^\p{Ll}/u, (c) => c.toLocaleUpperCase('tr'))
  return text
}
module.exports = { groups, reflow, cleanTarget }
