export function getQuestionNavigation(questions, id) {
  const index = questions.findIndex(item => item.id === id);
  return {
    index, total: questions.length,
    previous: index > 0 ? questions[index - 1] : null,
    next: index >= 0 ? questions[index + 1] ?? null : null,
  };
}
