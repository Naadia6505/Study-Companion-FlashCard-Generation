/**
 * Safely calculates the number of flashcards in a deck object.
 *
 * Checks:
 * 1. deck.cardCount or deck.cardsCount (if stored as a number)
 * 2. deck.flashcards?.length
 * 3. deck.cards?.length
 * 4. deck.qaPairs?.length
 * 5. defaults to 0
 *
 * @param {Object} deck - The deck object to evaluate
 * @returns {number} The count of flashcards
 */
export function getCardCount(deck) {
  if (!deck) return 0
  if (typeof deck.cardCount === 'number') return deck.cardCount
  if (typeof deck.cardsCount === 'number') return deck.cardsCount
  if (Array.isArray(deck.flashcards)) return deck.flashcards.length
  if (Array.isArray(deck.cards)) return deck.cards.length
  if (Array.isArray(deck.qaPairs)) return deck.qaPairs.length
  return 0
}
