#let search-pattern = sys.inputs.at("highlight", default: none)
#let word-pattern = sys.inputs.at("highlight-word", default: none)
#let hit-fill = rgb("#ffd54f")

#let in-body-area() = {
  let y = here().position().y
  y >= page.margin.top and y <= page.height - page.margin.bottom
}

#let search-hit(body) = context {
  if in-body-area() [#highlight(fill: hit-fill, body)<search-hit>] else { body }
}

#let highlighted(body) = {
  if search-pattern == none {
    body
  } else {
    let whole-word = if word-pattern == none { none } else { regex(word-pattern) }
    show regex(search-pattern): it => {
      if whole-word == none or it.text.match(whole-word) != none {
        search-hit(it)
      } else {
        it
      }
    }
    body
  }
}
