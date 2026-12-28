---
name: write-documents
description: Write or change a document, a plan or a scratch in Strander so that it looks right there, with what its Markdown can and cannot do. Use before you write a longer text into Strander, or one that is to be presented.
---

# Write in Strander

Choose what it is. A plan says what is to be done, always in the same sections: the skill plan-the-work has more on it. A document
explains or records something. A canvas shows how things fit together. A scratch is a quick note of the person alone.

1. Look with `search` whether it is there already, and change that one instead of writing a second one.
2. Give it a name that says what is in it. The name stands above the text, so do not repeat it there.
3. Write Markdown with these: headings with ## and ###, lists, numbered lists, task lists with - [ ], quotes, tables, code with the
   name of its language, a line with ---, bold, italic, struck out and code in a line.
4. Leave these out, because they do not work:
   - HTML is shown as text, and an image is not loaded.
   - A link to a web page shows its address, and the person cannot follow it by a click.
   - Mermaid is drawn in a text only as a sequence diagram, in a block of code with the language mermaid. Put any other diagram on a
     canvas with `create_canvas`, and join the two with `link`.
5. Link to a file of the code with [Price.java](strander://code/shop/src/Price.java). `get_context` says what the links of the
   codebase on screen start with: the name of its folder. Then comes the path in it, with %20 for a space. It is to a whole file.
6. Change a part of a text with `replace` in `change_document`, which leaves the rest as the person wrote it. Read the text first and
   name its `revision`. When that is refused, somebody wrote meanwhile: read it again.
7. When the person wants to present it, a new screen starts at each large heading, or where `screens` says. A line with nothing but
   <!-- pagebreak --> starts one too. Keep a screen to what is said in a minute or two.

Write for somebody who was not there: what it is about first, short sentences, and no story of how you got to it.
