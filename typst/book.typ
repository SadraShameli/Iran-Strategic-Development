#import "@preview/cmarker:0.1.10"
#import "highlight.typ": highlighted
#import "persian.typ": chapter-label, part-label
#import "template.typ": book-part, book-style, labelled, planned-entry, sections-below, title-page

#let manifest = yaml("/content/book/book.yml")
#let content-root = "/content/book/"

#show: book-style.with(title: manifest.title)

#title-page(
  manifest.title,
  manifest.at("volume", default: none),
  manifest.at("subtitle", default: none),
)
#show outline.entry: it => link(
  it.element.location(),
  it.indented(it.prefix(), [#it.body() #box(width: 1fr, it.fill)#sym.wj#h(0.4em)#sym.wj#it.page()]),
)
#outline(title: [فهرست مطالب], indent: auto)

#let split-title(source) = {
  let lines = source.split("\n")
  let index = lines.position(line => line.starts-with("# "))
  if index == none { (none, source) } else { (lines.at(index), lines.slice(index + 1).join("\n")) }
}

#let words-only(attrs, body) = body

#let without-html = (
  "a", "blockquote", "code", "dd", "dl", "dt", "em", "figcaption", "figure",
  "h1", "h2", "h3", "h4", "h5", "h6", "li", "mark", "ol", "s", "strong",
  "sub", "sup", "table", "td", "tfoot", "th", "thead", "tr", "ul",
).map(tag => (tag, words-only)).to-dict() + (
  br: ("void", attrs => [ ]),
  hr: ("void", attrs => none),
  img: ("void", attrs => none),
  svg: ("raw-text", (attrs, body) => none),
)

#let existing-link(target, body) = {
  if target == "" {
    body
  } else if type(target) == label {
    context if query(target).len() == 1 { link(target, body) } else { body }
  } else {
    link(target, body)
  }
}

#let image-description(source, alt: none, ..options) = alt

#let render(markdown, level, prefix) = cmarker.render(
  markdown,
  smart-punctuation: false,
  h1-level: level,
  label-prefix: prefix,
  raw-typst: false,
  html: without-html,
  scope: (image: image-description, link: existing-link),
)

#let written-entry(path, level, label, prefix) = {
  let (title, body) = split-title(read(content-root + path))
  show heading.where(level: level): set heading(numbering: labelled(label))
  highlighted({
    if title != none { render(title, level, prefix) }
    sections-below(level, render(body, level, prefix))
  })
}

#let planned-title(planned) = if planned == true { none } else { planned }

#let chapter-entry(chapter, level, number) = {
  let label = chapter-label(number)
  if type(chapter) == str {
    written-entry(chapter, level, label, "c" + str(number) + "-")
  } else {
    planned-entry(level, label, planned-title(chapter.planned), [این فصل هنوز نوشته نشده است.])
  }
}

#let note-entry(note, number) = {
  if "file" in note {
    written-entry(note.file, 1, note.note, "n" + str(number) + "-")
  } else {
    planned-entry(1, note.note, planned-title(note.planned), [این یادداشت هنوز نوشته نشده است.])
  }
}

#let chapter-number = manifest.at("firstChapter", default: 1)
#let part-number = 0
#let note-number = 0
#for entry in manifest.contents {
  if type(entry) == dictionary and "part" in entry {
    part-number += 1
    book-part(part-label(part-number), entry.part)
    for chapter in entry.chapters {
      chapter-entry(chapter, 2, chapter-number)
      chapter-number += 1
    }
  } else if type(entry) == dictionary and "note" in entry {
    note-number += 1
    note-entry(entry, note-number)
  } else {
    chapter-entry(entry, 1, chapter-number)
    chapter-number += 1
  }
}
