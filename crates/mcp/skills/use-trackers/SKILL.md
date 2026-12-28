---
name: use-trackers
description: Read and keep a tracker in Strander in order, with its tickets, columns, epics and sprints. Use when the person asks how the work stands, or to create, sort, plan or tidy up tickets.
---

# Use a tracker

To do the work of one ticket there is the skill work-on-ticket, to lead several agents work-as-a-team, and to make tickets of a plan
plan-to-tickets. This is for the tracker itself.

1. Read it with `read_tracker`. Each column means to do, doing or done, whatever it is called. The tickets come in the order of the
   person, which is what they want next. The ones that are done come only with `with_done`.
2. Know the kinds. A story is something for a user, a task is work, and a bug is something that is wrong. An epic holds others
   together and is in no sprint. A subtask is a part of one ticket, which it names in `part_of`, and goes where that one goes.
3. When the person asks how the work stands, say what is under way and by whom, what waits, and what is next, and not every ticket.
   Later `changed_since` gives only what changed.
4. Change only what was asked for, with `change_ticket`: the `column`, the `priority`, the `epic`, the `sprint` or the words. Do not
   put the tickets into another order or reword them by the way.
5. Write a ticket that makes sense by itself: the title says what is to be done, the description why, and the `criteria` what has to be
   true at the end.
6. A tracker with `uses_sprints` has a backlog, and one sprint runs at a time. Plan one with `plan_sprint` and put tickets into it with
   `change_ticket`. Start one, or end it with `finish_sprint`, only when the person asks for it.
7. Say something about a ticket with `comment_on_ticket`, and join it with a plan or a document with `link`, and with its pull request
   with `link_pull_request`.
