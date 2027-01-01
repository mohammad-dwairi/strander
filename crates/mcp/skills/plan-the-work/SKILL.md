---
name: plan-the-work
description: Turn a conversation, an idea or a problem into a plan in Strander that the person can read and correct. Use when the person asks to plan something or to write a plan down.
---

# Plan the work

A plan in Strander is a document, with the headings of the template that the person has for one: Goal, Approach, Decisions, Steps
and Open questions. What is open in the project as a whole is kept in its questions, where every agent and the person find it later. It is written for the person, who reads it once and decides.

1. Find the project with `list_projects`: the one with the folder that you work in. If none has it, `get_context` says which one
   the person has open.
2. Look for what is there already with `search`. If a plan for this exists, change it with `change_document` instead of
   writing a second one.
3. Read what the plan depends on: the documents and tickets that you found, what is decided and open in `list_questions`, and the code in the folder that `get_context`
   names, with your own tools.
4. If the answer to one question changes the whole plan, ask it with `ask_person`, and offer choices. Add every other one that the person has to
   answer with `add_question`, with the answers that you see and the one that you would choose, unless it is there already.
5. Write it with `create_document`, with a heading of ## for each of these. Leave out one that has nothing to say:
   - **Goal**: what is true for the person or their users once this is done. No solution yet.
   - **Approach**: the way there, in a few sentences.
   - **Decisions**: each with its reason, and with what was not chosen. Leave out what was never in doubt.
   - **Steps**: a task list with - [ ], in the order in which they are done. Each is one line that begins with a verb and can be
     checked when it is done. Tick one once it is.
   - **Open questions**: which of the questions of the project the plan depends on, one line each. Leave the answers to these.

   Where it is about a file of the code, link the name of the file with an address such as
   strander://code/shop/src/Price.java, whose start `get_context` gives. A link such as
   strander://tracker/ID, strander://item/ID or strander://ticket/ID, with an id that you read, leads to what is in Strander.
   Alone in its paragraph it shows the tracker, the canvas or the document as it is by then, so never copy one into the plan.
6. Link it with `link` to the documents it came from.
7. Say with `report_status` that you finished, and which question matters most.
