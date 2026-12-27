#let accent = rgb("#1f4e79")
#let muted = luma(110)

#let entry-headings = heading.where(outlined: true)

#let labelled(label) = (..numbers) => label + ":"

#let numbered(it) = {
  if it.numbering != none {
    counter(heading).display(it.numbering)
    if it.body != [] { [ ] }
  }
  it.body
}

#let running-header = context {
  let page = here().page()
  if query(entry-headings).any(entry => entry.location().page() == page) { return }
  let previous = query(entry-headings.before(here()))
  if previous.len() == 0 { return }
  let current = previous.last()
  if current.has("label") and current.label == <book-part> { return }
  set text(size: 8.5pt, fill: muted)
  align(center, numbered(current))
  v(-0.6em)
  line(length: 100%, stroke: 0.4pt + luma(170))
}

#let page-footer = context {
  if here().page() == 1 { return }
  set text(size: 9pt, fill: muted)
  align(center, counter(page).display("۱"))
}

#let book-style(title: none, body) = {
  set document(title: title)
  set text(
    font: ("Vazirmatn", "Libertinus Serif", "New Computer Modern Math"),
    size: 10.5pt,
    lang: "fa",
    dir: rtl,
  )
  set par(justify: true, leading: 0.95em, spacing: 1.15em)
  set page(
    width: 170mm,
    height: 240mm,
    margin: (x: 20mm, top: 24mm, bottom: 22mm),
    numbering: "۱",
    header: running-header,
    footer: page-footer,
  )
  set heading(numbering: none)
  show outline: it => {
    show heading: set text(size: 18pt, weight: "bold", fill: accent)
    it
  }
  show entry-headings: it => {
    pagebreak(weak: true)
    v(28mm)
    block(text(size: 22pt, weight: "bold", fill: accent, numbered(it)))
    v(10mm)
  }
  show <book-part>: it => {
    pagebreak(weak: true)
    v(1fr)
    align(center, text(size: 24pt, weight: "bold", fill: accent, numbered(it)))
    v(2fr)
    pagebreak(weak: true)
  }
  show heading: set block(above: 1.6em, below: 0.9em)
  show heading: set par(justify: false)
  set list(indent: 0.4em, body-indent: 0.6em)
  set enum(indent: 0.4em, body-indent: 0.6em)
  show quote.where(block: true): it => block(
    width: 100%,
    fill: luma(245),
    stroke: (right: 2pt + accent),
    inset: (x: 12pt, y: 8pt),
    it.body,
  )
  set table(stroke: 0.5pt + luma(170), inset: 6pt)
  show table.cell.where(y: 0): set text(weight: "bold")
  body
}

#let sections-below(entry-level, body) = {
  set heading(outlined: false, bookmarked: true)
  show heading.where(level: entry-level): set heading(level: entry-level + 1, numbering: none)
  show heading.where(level: entry-level + 1): set text(size: 14pt, weight: "bold", fill: accent)
  show heading.where(level: entry-level + 2): set text(size: 12pt, weight: "bold")
  show heading.where(level: entry-level + 3): set text(size: 10.5pt, weight: "bold")
  body
}

#let title-page(title, volume, subtitle) = {
  align(center + horizon)[
    #text(size: 28pt, weight: "bold", fill: accent, title)
    #if volume != none {
      v(6mm)
      text(size: 16pt, fill: muted, volume)
    }
    #if subtitle != none {
      v(8mm)
      text(size: 15pt, subtitle)
    }
  ]
  pagebreak()
}

#let book-part(label, title) = [#heading(level: 1, numbering: labelled(label), title) <book-part>]

#let planned-entry(level, label, title, placeholder) = {
  if title == none {
    heading(level: level, label)
  } else {
    heading(level: level, numbering: labelled(label), title)
  }
  text(fill: muted, placeholder)
}
