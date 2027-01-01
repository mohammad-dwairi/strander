---
name: write-documents
description: Write or change a document, a scratch, a page of HTML or a tour of code or of a pull request in Strander so that it looks right there, with what its Markdown and its HTML can and cannot do. Use before you write a longer text into Strander, one that is to be presented, a report with a layout of its own, or a tour.
---

# Write in Strander

Choose what it is. A document explains or records something. A plan is one too:
the skill plan-the-work has the headings of it. A canvas shows how things fit together. A page of HTML is a finished thing to look at, and a tour leads through code: see below. A scratch is a quick note of the person alone.

1. Look with `search` whether it is there already, and change that one instead of writing a second one.
2. Give it a name that says what is in it. The name stands above the text, so do not repeat it there.
3. Write Markdown with these: headings with ## and ###, lists, numbered lists, task lists with - [ ], quotes, tables, code with the
   name of its language, a line with ---, bold, italic, struck out and code in a line. An answer and a note stand out,
   a table can be a comparison, a chart or a plan over time, and a numbered list a walkthrough. Mermaid is drawn: see below.
4. Leave this out, because it does not work: HTML in a document is shown as text, and an image is not loaded.
5. Link to a file of the code with [Price.java](strander://code/shop/src/Price.java). `get_context` says what the links of the
   codebase on screen start with: the name of its folder. Then comes the path in it, with %20 for a space. It can name
   lines of it, which Strander then follows: see the walkthrough below.
   Link to what is in Strander too, and show it as it is now: see below.
6. Change a part of a text with `replace` in `change_document`, which leaves the rest as the person wrote it. Read the text first and
   name its `revision`. When that is refused, somebody wrote meanwhile: read it again.
   Your changes are in the document at once, as a version that the person compares with the one before, word by word. So change nothing that
   nobody asked for, and say in `note` what you changed and why: "Shorter, and the cache is explained". What you change within ten minutes
   is one version. A document that you read says which version it is at, and whether the person typed since.
7. When the person asks you to look at their comments on a document, `read_comments` has them, each with the words that it is about. Do what
   they ask with `change_document`, and name in each part of `replace` the `comment` that it is for: what you change without one is shown to
   the person apart, as something that they did not ask for. Say with `answer_comment` what you did not do and why, or ask back. Leave the
   comments open. The person closes them.
8. When the person wants to present it, a new screen starts at each large heading, or where `screens` says. A line with nothing but
   <!-- pagebreak --> starts one too. Keep a screen to what is said in a minute or two.

Write for somebody who was not there: what it is about first, short sentences, and no story of how you got to it.

## Say what matters with an answer or a note

An answer shows a question with the short answer in large letters. Begin a spike, a decision or an explanation with one, so that who
reads nothing else knows the result:

    <!-- answer -->
    > **Can we keep the connection open between payments?**
    >
    > Yes. The bank keeps one open for ten minutes, and the driver takes a closed one back by itself.
    >
    > - Confidence: medium
    > - Decided: 11 December 2026

- The comment stands right above the quote, and all of the first line is bold.
- What is large is the first sentence, when it has 32 characters at most and ends with a full stop: "Yes.", "Not in this release.",
  "PostgreSQL 18." Then comes why, in a few sentences.
- The list at its end has the facts, each a name, a colon and a word or two. Confidence is low, medium or high. Say what you know,
  and leave out the others.
- Without an answer it says "Not answered yet". Leave an open question like this, with a fact such as "Needed by: the June release", and write the
  answer into it once there is one.

A note is beside the text: something that a reader has to know and that would hold up the sentence.

    > [!WARNING] Not in the first week of a month
    > The bank closes connections then.

- [!NOTE] is for what is good to know, [!TIP] for what helps, and [!WARNING] for what goes wrong otherwise. A title is optional.
- [!NOTE]- with a title is closed until the reader opens it. Take it for how something was measured, or for a long output.
- Two or three in a document are read, and ten are not. What the text is about is no note.
- Both stand at the top of the text, and not in a list or in a quote.

## Show numbers, options and phases out of a table

One comment right above a table says what it is shown as. The table stays what it is, and the person writes in its cells.

    <!-- comparison -->
    | | **Keep it open** | A pool |
    | --- | --- | --- |
    | Faster | Yes, by 180 ms | Yes |
    | Works with two banks | Yes | No, one only |
    | Work | Two days | A week |

- **comparison** is for options beside each other: one column each, and a row for each question that decides. The bold name is the option
  that was chosen: one at most, and none while it is open. A cell that begins with Yes, No or Partly gets a sign.

      <!-- chart: bars -->
      | Step | Now, ms | Before, ms |
      | --- | --- | --- |
      | Connect | 12 | 180 |
      | Book | 420 | 480 |

- **chart: bars** compares things, and **chart: line** shows how something went over time, with a row for each moment. The first column has the
  names, and each other one is a row of numbers, four at most. What stands behind a comma in its name is the unit.
- **chart: numbers** shows a few key numbers in large letters: a row for each, with the columns "Now" and, if you know it, "Before". Three or
  four are enough. Here the unit belongs to the name of the row, such as "Payment, ms".
- **phases** shows a plan over time, with a row for each phase. Its days are written like 2027-01-12, and the last column links to the work,
  which is an epic in most cases, or a tracker or a ticket:

      <!-- phases -->
      | Phase | From | To | Work |
      | --- | --- | --- | --- |
      | Measure | 2027-01-12 | 2027-01-22 | [Measure the checkout](strander://ticket/0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e01) |

  Strander says by itself what is done, under way or late, out of that work. So never write it down, and create the epic first with
  `create_ticket` if there is none.
- Write only numbers that you measured or read, and say below the chart where they are from. Different units go into different charts.
- What a chart cannot show, such as a cell without a number in a line of key numbers, stays a table.
- All of them stand at the top of the text, and not in a list or in a quote.

## Draw how things fit together

A block of code with the language mermaid is drawn in the text, in the look of Strander:

    ~~~mermaid
    flowchart LR
      shop([Checkout]) --> ask{Is the price known?}
      ask -->|Yes| pay[Pay]
      ask -->|No| prices[(Prices)]
      prices --> pay
    ~~~

- It can be a flowchart, a sequenceDiagram, a stateDiagram-v2, a classDiagram or an erDiagram, and nothing else of Mermaid. Colors, styles, icons
  and links in it are left out.
- Five to twelve parts are understood at a glance. A text is a narrow column, so take flowchart TB once more than four parts stand in a row.
- What cannot be read is shown as code with the number of the line that is wrong. Look at the item again once you wrote one, and keep names with
  brackets or signs in quotes: a["Price (net)"].
- A diagram that the person will move about and add to, or a large one, belongs on a canvas: `create_canvas` takes the same Mermaid. A link to it
  that is alone in its paragraph shows it in the text.

## Lead somebody through the code

A walkthrough explains how something works, step by step, each with the code that it is about. It is a numbered list below one comment.
Take it for how a request goes through the code, for a change that others should understand, or for what somebody new has to know.

    <!-- walkthrough -->
    1. **The shop asks for the price**

       One request for each article, one after another. With forty articles that is most of the time.

       [Price.java](strander://code/shop/src/Price.java?at=4f1c2ab09d3e5f60718293a4b5c6d7e8f9012345#L18-L23)

    2. **The bank answers in any order**

       So the sum is made only when all of them are there.

- A step begins with a bold title. Below it, three spaces in, stand a few sentences and what it shows, with a blank line between them.
- A link that is alone in its paragraph is a card there too: lines of a file, a canvas, a tracker or another document. One for each step
  stands beside its words in a wide window.
- **#L18-L23** at the end of a link to a file are its lines, and #L18 is one. Show the 5 to 25 lines that the step is about and never paste
  them. **?at=** has the whole hash of the commit in which you counted them, which git rev-parse HEAD says. With it Strander finds the lines
  again when the code moves, and tells the reader when they changed since. Leave it out when the file has changes that are not committed.
- When you are asked to bring one up to date, read the lines as they are now, correct the words, and then name the new commit and lines.
- Three to eight steps are read to the end. Say why something is so, because the code says what it does.
- It stands at the top of the text, and not in a list or in a quote. Steps that somebody has to do are a task list or tickets instead.

## Make a tour of the code

A tour is a presentation: one step fills the window, with your text in large letters at the left and the lines of the code beside it.
Take one with `create_tour` when somebody wants to know how a feature works, where to start in a codebase, or what to read
first. A walkthrough is for a few lines within a document, and a tour when the code is what is read.

1. Read all of the code first, and find the way through it that explains it: from what sets it off to what comes out for a feature, and
   from the outside in for a codebase. Leave out files that nobody needs for it.
2. Its `text` is the opening: what this is and where it starts and ends, in two or three sentences, and a mermaid block of
   how the parts fit together, or a canvas that stands alone in its paragraph. The drawing stands beside the words. Keep it to eight parts.
3. A step has one idea, 3 to 25 lines that show it, and a few short paragraphs, or a list when the code goes on like one. Its text can have all that a
   document has, and one that is really long scrolls. Say why the code is as it is, and what would go wrong otherwise. Five to twelve steps are read to the end.
4. Lead from the words to the code. Make a phrase a link to the lines that it is about, and these light up when the reader points at it:
   While somebody pays it [is busy](strander://code/shop/src/pages/basket.ts#L8). Two to five in a step, each a few words of the sentence itself and never
   "line 8", to lines within those of the step. Put no ?at= into them: they are counted in the commit of the step.
   A link to another file brings that in the place of the code, for as long as the reader wants.
5. A step without a file has all of the window for its text. Take one where a drawing says it better than code, such as what happens when two things come at once:
   a sentence or two, and then a mermaid block, or a canvas alone in its paragraph.
6. Its title says what there is to understand, "The card is charged once", and never the name of a function alone.
7. The file of a step begins with the name of the folder of the codebase, as in a link to a file: shop/src/price.ts. Count the lines in the file as it is,
   and give the `commit` of git rev-parse HEAD. When a file has changes that are not committed, say so to the person: without a commit
   Strander cannot follow its lines.
8. To bring one up to date, read it with `read_items` and ask git diff for each step's file since its `commit`. Correct what is not
   true any more with `change_steps`, and give the lines as they are in the new `commit` for each step that you looked at, also those of the links in its text. Leave the others alone.

### Of a pull request

Make one when somebody wants to be walked through a pull request, or does not know where to start in it. Its steps show what was changed in their lines.

1. Read it with `read_pull_request` and `read_pull_request_file` when the person has it open in Strander, and with your own tools otherwise. Give
   its number as `pull_request` and its `head` as `commit`: count the lines as they are in that commit.
2. Its `text` says what is different for somebody once it is merged, and why. A drawing of before and after helps more than a list of files.
3. Lead in the order in which it is understood, and not in that of the files: often from the test that says what has to be true, to the change itself, to
   what follows from it. Several changes that are one idea are one step on the lines that show it best, with links to the others.
4. For lines that were taken out, count them before the change and say so in the step. Give the `base` of the pull request too. The links of such a step are counted there as well.
5. Leave out what nobody has to read, such as a lockfile. Strander names the files that no step is about.
6. Say where to look twice, and why: what can go wrong, or what you would ask the author. It is no review: do not judge all of it.
7. When it got other commits, bring only the steps up to date whose lines these changed, with the new `head` as `commit`.

## Show what is in Strander

A link can lead to what is kept there: strander://item/ID for a document, a canvas, a page or a tour, strander://tracker/ID,
strander://ticket/ID and strander://project/ID. An ID is one that you read there and never made up. The words of the link are the name
of what it leads to.

- **In a sentence** it is a link that the person can press. So is one to a file of the code.
- **Alone in its paragraph** it is a card that shows what it leads to, as that is by then: the open tickets of a tracker, the drawing
  of a canvas, the start of a document or a file. With ?as=link at the end of its address it stays a link there too, and with ?as=card it is
  a small card with the name alone.
- In a list, a table or a quote there are no cards, but in the steps of a walkthrough there are.
- The card of a tracker is short. ?show=open at the end of its address lists everything open, in the running sprint if there is one.
  The others are ?show=progress, with how far each epic is, ?show=under-way, ?show=done, ?show=bugs and ?show=backlog. Take one when the text is about just that.

A link to a page of the web works the same for every site and opens in the browser when the person presses it. Alone in its paragraph it is a
link, and <!-- link: card --> in the line above it makes it a small card with its words and its site.

Use a card where the reader has to see the thing to follow the text, and one for each thing. Never copy tickets, a diagram or code into
a text when a card can show them: the copy is wrong tomorrow. One good example:

    Checkout got slower with the last release. What we measured is in [Load test](strander://item/0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f).

    [Payments](strander://tracker/0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ec1)

    ## How a payment goes

    [The flow](strander://item/0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e12)

    The time is lost in [Price.java](strander://code/shop/src/Price.java).

## Make a page of HTML

The person sees a page as one finished thing and never its code. Take one with `create_page` when the layout itself says something: a
drawing with labels, a report of one screen. A comparison or a chart alone is a table in a document. For a text that the person goes on writing, take a document, and show the
page in it with a link that stands alone: they cannot write in a page, only you can change it.

1. Write what stands in the body, and one <style> at its start. It begins well by itself: Strander's typefaces, its sizes and its
   colors, in the light and the dark theme. Style only what is special about this page.
2. Take the colors by their names, never as numbers, so that the page follows the theme and the color of its project:
   - words: var(--text-strong), var(--text-default), var(--text-muted)
   - grounds: var(--bg-panel) is that of the page, var(--bg-raised) and var(--bg-card) lie on it. Lines: var(--line-soft)
   - what matters: var(--accent). Several things in a chart: var(--graph-blue), and -yellow, -purple, -green, -orange, -cyan
   - better and worse: var(--text-added) and var(--text-removed), with a word beside them and not by the color alone
   - typefaces: var(--font-display) for a large number or a title, var(--font-code) for code
3. A page is sealed. What opens and closes is a <details>. Nothing is loaded, so a picture is SVG in the page or a data: address, and
   there is no <link>, no @import and no <iframe>. A link in it leads nowhere: put links into the document around it.
   Code in one <script> runs only in the tab of the page, once the person presses Run. Before that, and in a document, the page is
   a still picture, so write into the HTML what is to be seen then. Take code only for what the reader changes, such as a slider
   for a number, and never to draw what stands still. It reaches no network, keeps nothing and has no eval, no alert and no clipboard.
4. Let it fit a narrow window and a wide one: flex-wrap or repeat(auto-fit, minmax(240px, 1fr)), a viewBox for each SVG, no fixed
   width. Give each SVG role="img" and an aria-label that says what it shows.
5. Begin with what the reader should take away, and leave out what decorates: no gradients, no row of equal cards, no emoji.
6. Change a part with `replace` in `change_page`. When numbers change often, show the tracker or the canvas in a document instead.

One good example:

    <style>
      .now { display: flex; flex-wrap: wrap; gap: 8px 48px; margin: 28px 0 }
      .now b { display: block; font: 700 44px/1.1 var(--font-display); color: var(--text-strong) }
      .now span { color: var(--text-muted) }
    </style>
    <h1>Checkout answers in 380 ms</h1>
    <p>It took 910 ms before the prices came in one request. Everybody who pays with a card notices it.</p>
    <div class="now">
      <div><b>380 ms</b><span>half of all payments, before 910</span></div>
      <div><b>1.2 s</b><span>the slowest of a hundred, before 3.4</span></div>
    </div>
    <figure>
      <svg viewBox="0 0 640 96" role="img" aria-label="910 ms in April, 380 ms in June">
        <rect y="8" width="640" height="32" rx="3" fill="var(--line-control)"/>
        <rect y="56" width="267" height="32" rx="3" fill="var(--accent)"/>
        <text x="12" y="30" font-size="15" fill="var(--text-strong)">April 910 ms</text>
        <text x="279" y="78" font-size="15" fill="var(--text-strong)">June 380 ms</text>
      </svg>
      <figcaption>Half of all payments took no longer than this.</figcaption>
    </figure>
    <details><summary>How it was measured</summary><p>Every payment of one week, on the server.</p></details>
