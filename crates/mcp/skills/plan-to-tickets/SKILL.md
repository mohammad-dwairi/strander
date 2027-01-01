---
name: plan-to-tickets
description: Turn a plan or another document in Strander into tickets on a tracker, such as epics, stories and tasks with acceptance criteria. Use when the person asks to break a plan down, to fill a board or to create tickets from it.
---

# Turn a plan into tickets

1. Read the plan with `read_items`. If the person did not say which one, `get_context` has the one on screen.
2. Find the trackers of the project with `list_contents`, and read the right one with `read_tracker`. Learn from its tickets
   how large they are here and how they are worded. If the project has several trackers and none is clearly meant, ask with
   `ask_person`. If it has none, ask whether to create one with
   `create_tracker`, and with which key.
3. Do not make what is there already. `search` finds a ticket that says the same.
4. Before you create more than ten tickets, show the list with `ask_person` and let the person agree.
5. Create them with `create_ticket`, in the order in which they are to be done:
   - One epic when they belong together and are more than a few. Name it as the `epic` of the others.
   - Each ticket is one piece of work that can be finished by itself. A step of the plan can be several of them, or a part of
     one.
   - The description says why, and what the plan decided about it. It makes sense without the plan.
   - The criteria say what has to be true at the end, and not how to do it.
   - Give points, a priority or a sprint only if the person asked for it.
6. Link the plan to the epic, or to each ticket when there is no epic, with `link`.
7. Say with `report_status` that you finished, with how many you made and what you left out.
