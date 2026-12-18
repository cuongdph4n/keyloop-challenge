const STAGES = ["new", "contacted", "qualified", "closed"];
const NOTE_REQUIRED_STAGES = ["qualified", "closed"];

// A lead moves forward one stage at a time, or can be closed from any open stage.
const nextStages = (current) => {
  const index = STAGES.indexOf(current);
  if (index === -1 || current === "closed") {
    return [];
  }

  const next = STAGES[index + 1];
  return next === "closed" ? ["closed"] : [next, "closed"];
};

const isNoteRequired = (stage) => NOTE_REQUIRED_STAGES.includes(stage);

const allowedTransitions = (current) =>
  nextStages(current).map((status) => ({
    status,
    noteRequired: isNoteRequired(status),
  }));

module.exports = { STAGES, nextStages, isNoteRequired, allowedTransitions };
