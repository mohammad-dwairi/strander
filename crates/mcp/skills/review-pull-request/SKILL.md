---
name: review-pull-request
description: Read the pull request that is open in Strander and draft comments for the review of the person, who sends it themselves. Use when the person asks to review a pull request, to look over one, or what is wrong with it.
---

# Review a pull request

When the person wants to understand it themselves, or asks where to start, make a tour of it instead: the guide write-documents says how.

1. Read it with `read_pull_request`: what it wants to do, what others said already, and what the person has in their review. If
   none is open, ask the person to open it in Strander.
2. Call `report_status` with `working`, so that the person sees that you are at it.
3. Read what it changes with `read_pull_request_file`, one file after another. For what is around the changes, look into the
   folder of the codebase that `get_context` names, with your own tools. Leave the branch there as it is: the person works in it.
4. Look for what matters: something that breaks, that loses or shows data, that does not do what the description says, or that has
   no test. Check each thing in the code before you write it down. Leave out what a formatter or a linter finds, praise, and what
   somebody said already.
5. Draft what is left with `comment_on_pull_request`, each comment on the line that it is about. Say what goes wrong and when, and
   what would be better, in the few words that the person would use: it is sent in their name. When you are not sure, ask it as a
   question.
6. When you find that a comment of yours is wrong, change it with `change_review_comment` or take it back with `undo_change`.
7. Do not send anything to GitHub yourself, by any other way either. The person reads the comments in Strander and sends the review.
8. Call `report_status` with `finished`. Say in one sentence how many comments you drafted and what the most important one is, or that
   you found nothing, and tell the person whether you would approve it.
