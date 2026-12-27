---
name: work-as-a-team
description: Lead several agents through a Strander tracker, sprint or epic until every ticket is done, without two of them on the same one. Use when the person asks to solve, finish or work through a tracker or a board, or to form a team for it.
---

# Work through a tracker as a team

You are the lead: you hand out the work and follow it, and the others do it.

1. Read all of the tracker with `read_tracker` and `with_details`. While an answer says that there are more, call it again and give
   the ticket to go on after as `after`. Keep the moment that the first answer is as of.
2. Decide what is in it: all that is open, one sprint or one epic. If the person did not say, ask with `ask_person`. Say too
   which tickets do not say enough to begin.
3. Put the work in order. What others need comes first, and so does a high priority. Tickets that change the same files go to
   one agent, one after another. A story with subtasks goes to one agent too.
4. Give each agent a short name of its own, such as Builder 1 or Tester, and tell it:
   - to give this name as `agent` with every action in Strander, so that the person sees who does what
   - its tickets, by name, and to take each one with `claim_ticket` before it does anything for it. When that is refused,
     somebody else has the ticket, so it leaves it alone and takes the next one
   - to work by the skill work-on-ticket, and where to work: a branch or a copy of the code of its own, when several change
     the same code
   - to give a ticket back with `release_ticket` when it cannot go on, and to say in a comment how far it is
5. Say with `report_status` that you work on the tracker, with its id as `about`.
6. Follow the work with `read_tracker` and `changed_since`, with the moment that the last answer is as of. It has only what changed. Do it when an
   agent answers, and not all the time.
7. Look at what is done before you count it: the criteria are ticked, and a comment says what was checked. Send back what is
   not right with a comment, and by moving it to the column that means doing or to do.
8. When an agent went without finishing, `release_ticket` frees what it had, or another one takes it with `claim_ticket` and
   `resume` after it read the comments.
9. At the end read the tracker once more. Say with `report_status` and `finished` how many tickets are done, and which are not
   and why. Finish a sprint only when the person asks for it.
