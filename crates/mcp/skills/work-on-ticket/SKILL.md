---
name: work-on-ticket
description: Take a ticket of a Strander tracker, such as PAY-12, from the board to done, in the code that belongs to its project. Use when the person asks to work on, implement or fix a ticket.
---

# Work on a ticket

1. Read it with `read_ticket`, also its comments. Read the documents it is linked to with `read_items`. When it waits for a
   question that is still open, do not begin: tell the person which one. Go by what is decided.
2. If it does not say enough to begin, ask with `ask_person`. Do not guess what the person wants.
   When something comes up on the way that can wait but is hard to change later, add it with `add_question` and go on with the rest.
3. Call `report_status` with `working`, and with the ticket as `about`, so that the person sees where you are.
4. Take it with `claim_ticket`, which moves it to the column that means doing. When somebody else has it, tell whoever gave it to
   you and leave it alone.
5. Find the code: `list_projects` names the folders of the codebases of each project. Work in the one of the project that the
   ticket is in, with your own tools and by the rules of that repository. Find
   these first: in CLAUDE.md, in AGENTS.md or wherever else it keeps what it tells agents.
6. Tick a criterion with `change_criterion` once you checked that it is met, and not before. Leave one that is not met, and say
   why in a comment.
7. Write what the next person needs to know with `comment_on_ticket`: what changed, what you checked and what is left. Do not
   retell how you got there. When you cannot finish it, give it back with `release_ticket`.
8. When the change is in a pull request, link the ticket to it with `link_pull_request`, so that the board shows what became of
   it. When Strander says that the person did not turn this on, leave it at the comment.
9. Move the ticket to the column that means done only when every criterion is met and the person does not want to look first.
   If the board has a column for review, that is the place.
10. Call `report_status` with `finished` and one sentence for the person.
