---
name: draw-on-canvas
description: Draw how something works or fits together on a canvas in Strander, as a diagram that the person can go on with. Use when the person asks for a diagram, a sketch, a map of the code or of an idea, or for a change of one.
---

# Draw on a canvas

1. Find out what is there. `get_context` names the canvas on screen, and `list_contents` those of the project. Go on with one that
   fits before you make another.
2. Know what you draw. Read the code or the plan first, and draw what is so and not what is usual.
3. Say with `report_status` that you are `working`, with the canvas as `about`.
4. Give a whole diagram as Mermaid: with `create_canvas` for a new canvas, or as the `diagram` of `change_canvas` beside what is there. Choose the
   kind by the question: a flowchart for steps and choices, a class diagram for types, tables for data, states for what one
   thing goes through, and a sequence for who asks whom.
5. Keep one diagram to one question, and to about fifteen parts. Name parts as the code or the person does. Put a word on a line
   when it is not plain why it is there.
6. Change what is there with `change_canvas`, by the ids that `read_items` gives. Do not draw a second one beside an old one that is
   wrong. Use a card or a note for what a shape cannot say, and a group for what belongs together.
7. Leave the places to Strander. Set `tidy` only on a canvas that you made, because it moves what the person put somewhere.
8. Link the canvas with the document that it belongs to with `link`, and call `report_status` with `finished`.
