import { Editor } from "../../../components/editor";
import { type PlanDraft, sectionWords } from "../../../records/item";
import { Decisions } from "./decisions";
import type { Fresh } from "./fresh";
import { SectionHeading } from "./section-heading";
import { Steps } from "./steps";

interface PlanFormProps {
  readonly plan: PlanDraft;
  readonly fresh?: Fresh;
  readonly wasBlank: boolean;
  readonly isInCard: boolean;
  readonly onChange: (plan: PlanDraft) => void;
}

/** Every plan has the same sections in the same order, also the ones without words so far. */
export function PlanForm({
  plan,
  fresh,
  wasBlank,
  isInCard,
  onChange,
}: PlanFormProps) {
  const text = (
    name: "goal" | "approach" | "openQuestions",
    placeholder: string,
  ) => (
    <section>
      <SectionHeading name={name} fresh={fresh} />
      <Editor
        label={sectionWords[name]}
        text={plan[name]}
        onChange={(text) => onChange({ ...plan, [name]: text })}
        level={3}
        placeholder={placeholder}
        maxLength={10_000}
        isInCard={isInCard}
        autoFocus={(wasBlank || isInCard) && name === "goal"}
        marked={fresh?.get(sectionWords[name])?.letters}
      />
    </section>
  );
  return (
    <>
      {text("goal", "What is true once this is done?")}
      {text("approach", "How will you get there?")}
      <Decisions
        decisions={plan.decisions}
        fresh={fresh}
        onChange={(decisions) => onChange({ ...plan, decisions })}
      />
      <Steps
        steps={plan.steps}
        fresh={fresh}
        onChange={(steps) => onChange({ ...plan, steps })}
      />
      {text("openQuestions", "What do you not know yet?")}
    </>
  );
}
